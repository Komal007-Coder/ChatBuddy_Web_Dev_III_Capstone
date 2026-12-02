const mongoose = require("mongoose");
const Chat = require("../models/Chat");
const Message = require("../models/Message");
const ApiError = require("../utils/ApiError");
const { getIO, isUserOnline } = require("./presenceStore");

const USER_PUBLIC_FIELDS = "name email profilePicture about role isActive lastSeen";

const populateChatQuery = (query) => {
  return query
    .populate("participants", USER_PUBLIC_FIELDS)
    .populate("groupAdmin", USER_PUBLIC_FIELDS)
    .populate({
      path: "lastMessage",
      populate: {
        path: "sender",
        select: USER_PUBLIC_FIELDS,
      },
    });
};

/**
 * Computes unread message counts per chat for a specific user via MongoDB aggregation.
 */
const getUnreadCountsMap = async (userId, chatIds) => {
  if (!chatIds || chatIds.length === 0) {
    return new Map();
  }

  const userObjectId = new mongoose.Types.ObjectId(userId);
  const chatObjectIds = chatIds.map((id) => new mongoose.Types.ObjectId(id));

  const results = await Message.aggregate([
    {
      $match: {
        chatId: { $in: chatObjectIds },
        sender: { $ne: userObjectId },
        seenBy: { $ne: userObjectId },
      },
    },
    {
      $group: {
        _id: "$chatId",
        count: { $sum: 1 },
      },
    },
  ]);

  const map = new Map();
  for (const row of results) {
    map.set(row._id.toString(), row.count);
  }
  return map;
};

const getUnreadCountForChat = async (userId, chatId) => {
  const count = await Message.countDocuments({
    chatId,
    sender: { $ne: userId },
    seenBy: { $ne: userId },
  });
  return count;
};

const getUserChatsWithUnread = async (userId) => {
  const chats = await populateChatQuery(
    Chat.find({ participants: userId }).sort({ updatedAt: -1 })
  ).lean();

  const chatIds = chats.map((c) => c._id);
  const unreadMap = await getUnreadCountsMap(userId, chatIds);

  return chats.map((chat) => ({
    ...chat,
    unreadCount: unreadMap.get(chat._id.toString()) || 0,
  }));
};

const assertChatMembership = async (chatId, userId) => {
  const chat = await Chat.findById(chatId);
  if (!chat) {
    throw new ApiError(404, "Chat not found.", "CHAT_NOT_FOUND");
  }
  if (!chat.isParticipant(userId)) {
    throw new ApiError(
      403,
      "Access denied. You are not a member of this chat.",
      "NOT_CHAT_MEMBER"
    );
  }
  return chat;
};

/**
 * Persists a message, marks delivered for currently online recipients,
 * updates the chat's lastMessage, and broadcasts Socket.IO events.
 */
const createAndDispatchMessage = async ({
  chatId,
  senderId,
  content,
  messageType = "text",
  clientTempId = null,
}) => {
  const trimmedContent = typeof content === "string" ? content.trim() : "";
  if (!trimmedContent) {
    throw new ApiError(400, "Message content cannot be empty.", "EMPTY_MESSAGE");
  }

  const chat = await assertChatMembership(chatId, senderId);
  const senderStr = senderId.toString();

  const onlineRecipientIds = chat.participants
    .map((p) => p.toString())
    .filter((pid) => pid !== senderStr && isUserOnline(pid));

  const messageDoc = await Message.create({
    chatId: chat._id,
    sender: senderId,
    content: trimmedContent,
    messageType,
    deliveredTo: onlineRecipientIds,
    seenBy: [senderId],
  });

  chat.lastMessage = messageDoc._id;
  chat.updatedAt = new Date();
  await chat.save();

  const populatedMessage = await Message.findById(messageDoc._id)
    .populate("sender", USER_PUBLIC_FIELDS)
    .lean();

  const updatedChat = await populateChatQuery(Chat.findById(chat._id)).lean();

  const io = getIO();
  if (io) {
    const messagePayload = {
      ...populatedMessage,
      ...(clientTempId ? { clientTempId } : {}),
    };

    // Chain room targets so Socket.IO deduplicates sockets present in both rooms
    let newMsgTarget = io.to(chat._id.toString());
    for (const participant of updatedChat.participants) {
      newMsgTarget = newMsgTarget.to(`user:${participant._id.toString()}`);
    }
    newMsgTarget.emit("message:new", messagePayload);

    for (const participant of updatedChat.participants) {
      const pid = participant._id.toString();
      const userRoom = `user:${pid}`;

      const unreadCount =
        pid === senderStr ? 0 : await getUnreadCountForChat(pid, chat._id);

      io.to(userRoom).emit("chat:updated", {
        ...updatedChat,
        unreadCount,
      });

      if (pid !== senderStr) {
        io.to(userRoom).emit("unread:updated", {
          chatId: chat._id.toString(),
          unreadCount,
        });
      }
    }

    if (onlineRecipientIds.length > 0) {
      io.to(chat._id.toString())
        .to(`user:${senderStr}`)
        .emit("message:delivered", {
          chatId: chat._id.toString(),
          messageId: populatedMessage._id.toString(),
          deliveredTo: onlineRecipientIds,
        });
    }
  }

  return populatedMessage;
};

/**
 * Marks all unread messages from other participants in a chat as seen by userId
 * and notifies participants in real time.
 */
const markChatMessagesAsSeen = async (chatId, userId, targetMessageIds = null) => {
  const chat = await assertChatMembership(chatId, userId);

  const filter = {
    chatId: chat._id,
    sender: { $ne: userId },
    seenBy: { $ne: userId },
  };

  if (Array.isArray(targetMessageIds) && targetMessageIds.length > 0) {
    filter._id = { $in: targetMessageIds };
  }

  const messagesToUpdate = await Message.find(filter).select("_id").lean();
  const updatedIds = messagesToUpdate.map((m) => m._id.toString());

  if (updatedIds.length > 0) {
    await Message.updateMany(
      { _id: { $in: updatedIds } },
      {
        $addToSet: {
          seenBy: userId,
          deliveredTo: userId,
        },
      }
    );
  }

  const unreadCount = await getUnreadCountForChat(userId, chat._id);

  const io = getIO();
  if (io) {
    if (updatedIds.length > 0) {
      const seenPayload = {
        chatId: chat._id.toString(),
        seenByUserId: userId.toString(),
        messageIds: updatedIds,
      };
      let seenTarget = io.to(chat._id.toString());
      for (const participant of chat.participants) {
        seenTarget = seenTarget.to(`user:${participant.toString()}`);
      }
      seenTarget.emit("message:seen", seenPayload);
    }

    io.to(`user:${userId.toString()}`).emit("unread:updated", {
      chatId: chat._id.toString(),
      unreadCount,
    });
  }

  return { updatedIds, unreadCount };
};

module.exports = {
  USER_PUBLIC_FIELDS,
  populateChatQuery,
  getUnreadCountsMap,
  getUnreadCountForChat,
  getUserChatsWithUnread,
  assertChatMembership,
  createAndDispatchMessage,
  markChatMessagesAsSeen,
};
