const mongoose = require("mongoose");
const Chat = require("../models/Chat");
const Message = require("../models/Message");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { escapeRegex } = require("../middleware/validateMiddleware");
const {
  USER_PUBLIC_FIELDS,
  assertChatMembership,
  createAndDispatchMessage,
  markChatMessagesAsSeen,
} = require("../services/chatService");

/**
 * POST /api/messages
 */
const sendMessage = asyncHandler(async (req, res) => {
  const { chatId, content, messageType, clientTempId } = req.body;

  if (!chatId || !mongoose.Types.ObjectId.isValid(chatId)) {
    throw new ApiError(400, "Valid chatId is required.", "INVALID_ID");
  }

  const message = await createAndDispatchMessage({
    chatId,
    senderId: req.user._id,
    content,
    messageType: messageType === "system" ? "system" : "text",
    clientTempId: clientTempId || null,
  });

  res.status(201).json({
    success: true,
    message,
  });
});

/**
 * GET /api/messages/:chatId
 */
const getMessages = asyncHandler(async (req, res) => {
  const { chatId } = req.params;
  await assertChatMembership(chatId, req.user._id);

  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 200);
  const skip = (page - 1) * limit;

  const [total, rawMessages] = await Promise.all([
    Message.countDocuments({ chatId }),
    Message.find({ chatId })
      .populate("sender", USER_PUBLIC_FIELDS)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
  ]);

  const messages = rawMessages.reverse();
  const hasMore = skip + rawMessages.length < total;

  res.status(200).json({
    success: true,
    messages,
    pagination: {
      page,
      limit,
      total,
      hasMore,
    },
  });
});

/**
 * PATCH /api/messages/:messageId/seen
 */
const markMessageSeen = asyncHandler(async (req, res) => {
  const { messageId } = req.params;
  const targetMessage = await Message.findById(messageId);
  if (!targetMessage) {
    throw new ApiError(404, "Message not found.", "MESSAGE_NOT_FOUND");
  }

  await assertChatMembership(targetMessage.chatId, req.user._id);

  const result = await markChatMessagesAsSeen(targetMessage.chatId, req.user._id, [
    targetMessage._id,
  ]);

  const updatedMessage = await Message.findById(messageId)
    .populate("sender", USER_PUBLIC_FIELDS)
    .lean();

  res.status(200).json({
    success: true,
    message: updatedMessage,
    ...result,
  });
});

/**
 * PATCH /api/messages/:messageId/star
 * Toggles starred state exclusively for the requesting user.
 */
const toggleStarMessage = asyncHandler(async (req, res) => {
  const { messageId } = req.params;
  const message = await Message.findById(messageId);

  if (!message) {
    throw new ApiError(404, "Message not found.", "MESSAGE_NOT_FOUND");
  }

  await assertChatMembership(message.chatId, req.user._id);

  const userIdStr = req.user._id.toString();
  const alreadyStarred = message.starredBy.some((id) => id.toString() === userIdStr);

  const updateOp = alreadyStarred
    ? { $pull: { starredBy: req.user._id } }
    : { $addToSet: { starredBy: req.user._id } };

  const updatedMessage = await Message.findByIdAndUpdate(messageId, updateOp, {
    new: true,
  })
    .populate("sender", USER_PUBLIC_FIELDS)
    .lean();

  res.status(200).json({
    success: true,
    isStarred: !alreadyStarred,
    message: updatedMessage,
  });
});

/**
 * GET /api/messages/starred
 */
const getStarredMessages = asyncHandler(async (req, res) => {
  const { chatId } = req.query;

  const userChats = await Chat.find({ participants: req.user._id })
    .select("_id")
    .lean();
  const allowedChatIds = userChats.map((c) => c._id);

  const filter = {
    starredBy: req.user._id,
    chatId: { $in: allowedChatIds },
  };

  if (chatId) {
    if (!mongoose.Types.ObjectId.isValid(chatId)) {
      throw new ApiError(400, "Invalid chatId filter.", "INVALID_ID");
    }
    await assertChatMembership(chatId, req.user._id);
    filter.chatId = new mongoose.Types.ObjectId(chatId);
  }

  const messages = await Message.find(filter)
    .populate("sender", USER_PUBLIC_FIELDS)
    .populate({
      path: "chatId",
      select: "chatType chatName groupPicture participants",
      populate: {
        path: "participants",
        select: USER_PUBLIC_FIELDS,
      },
    })
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();

  res.status(200).json({
    success: true,
    messages,
  });
});

/**
 * GET /api/messages/search/:chatId?q=&page=1&limit=20
 * Uses MongoDB text index for keyword search with partial-match fallback.
 */
const searchMessagesInChat = asyncHandler(async (req, res) => {
  const { chatId } = req.params;
  await assertChatMembership(chatId, req.user._id);

  const queryText = (req.query.q || "").trim();
  if (!queryText) {
    return res.status(200).json({
      success: true,
      messages: [],
      pagination: { page: 1, limit: 20, total: 0, hasMore: false },
    });
  }

  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 50);
  const skip = (page - 1) * limit;

  const chatObjectId = new mongoose.Types.ObjectId(chatId);

  // Primary query using MongoDB text index
  const textFilter = {
    chatId: chatObjectId,
    $text: { $search: queryText },
  };

  let total = await Message.countDocuments(textFilter);
  let messages = [];

  if (total > 0) {
    messages = await Message.find(textFilter, {
      score: { $meta: "textScore" },
    })
      .populate("sender", USER_PUBLIC_FIELDS)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();
  } else {
    // Substring fallback for partial-word queries or stop-words
    const regexFilter = {
      chatId: chatObjectId,
      content: new RegExp(escapeRegex(queryText), "i"),
    };
    total = await Message.countDocuments(regexFilter);
    messages = await Message.find(regexFilter)
      .populate("sender", USER_PUBLIC_FIELDS)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();
  }

  res.status(200).json({
    success: true,
    messages,
    pagination: {
      page,
      limit,
      total,
      hasMore: skip + messages.length < total,
    },
  });
});

module.exports = {
  sendMessage,
  getMessages,
  markMessageSeen,
  toggleStarMessage,
  getStarredMessages,
  searchMessagesInChat,
};
