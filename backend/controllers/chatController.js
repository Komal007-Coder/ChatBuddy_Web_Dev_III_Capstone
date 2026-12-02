const mongoose = require("mongoose");
const Chat = require("../models/Chat");
const User = require("../models/User");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { getIO } = require("../services/presenceStore");
const {
  populateChatQuery,
  getUnreadCountForChat,
  getUserChatsWithUnread,
  assertChatMembership,
  createAndDispatchMessage,
} = require("../services/chatService");

/**
 * POST /api/chats
 * Access an existing 1-to-1 private chat or create a new one.
 */
const accessOrCreatePrivateChat = asyncHandler(async (req, res) => {
  const { userId } = req.body;

  if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
    throw new ApiError(400, "A valid recipient userId is required.", "INVALID_ID");
  }

  if (userId.toString() === req.user._id.toString()) {
    throw new ApiError(
      400,
      "You cannot start a private chat with yourself.",
      "SELF_CHAT_NOT_ALLOWED"
    );
  }

  const targetUser = await User.findOne({ _id: userId, isActive: true });
  if (!targetUser) {
    throw new ApiError(404, "Target user not found or inactive.", "USER_NOT_FOUND");
  }

  const existingChat = await populateChatQuery(
    Chat.findOne({
      chatType: "private",
      participants: { $all: [req.user._id, targetUser._id], $size: 2 },
    })
  ).lean();

  if (existingChat) {
    const unreadCount = await getUnreadCountForChat(req.user._id, existingChat._id);
    return res.status(200).json({
      success: true,
      isNew: false,
      chat: { ...existingChat, unreadCount },
    });
  }

  const createdChat = await Chat.create({
    chatType: "private",
    participants: [req.user._id, targetUser._id],
  });

  const populatedChat = await populateChatQuery(Chat.findById(createdChat._id)).lean();
  const chatWithUnread = { ...populatedChat, unreadCount: 0 };

  const io = getIO();
  if (io) {
    io.to(`user:${req.user._id.toString()}`)
      .to(`user:${targetUser._id.toString()}`)
      .emit("chat:new", chatWithUnread);
  }

  res.status(201).json({
    success: true,
    isNew: true,
    chat: chatWithUnread,
  });
});

/**
 * GET /api/chats
 * Get all chats for the authenticated user with unread counts.
 */
const getUserChats = asyncHandler(async (req, res) => {
  const chats = await getUserChatsWithUnread(req.user._id);
  res.status(200).json({
    success: true,
    chats,
  });
});

/**
 * GET /api/chats/:chatId
 */
const getChatById = asyncHandler(async (req, res) => {
  await assertChatMembership(req.params.chatId, req.user._id);
  const chat = await populateChatQuery(Chat.findById(req.params.chatId)).lean();
  const unreadCount = await getUnreadCountForChat(req.user._id, chat._id);

  res.status(200).json({
    success: true,
    chat: { ...chat, unreadCount },
  });
});

/**
 * POST /api/chats/group
 */
const createGroupChat = asyncHandler(async (req, res) => {
  const { chatName, participants, groupPicture, groupDescription } = req.body;

  if (!chatName || typeof chatName !== "string" || chatName.trim().length < 2) {
    throw new ApiError(
      400,
      "Group name must be at least 2 characters long.",
      "VALIDATION_ERROR"
    );
  }

  if (!Array.isArray(participants) || participants.length < 1) {
    throw new ApiError(
      400,
      "Please select at least one member to create a group.",
      "VALIDATION_ERROR"
    );
  }

  const currentUserIdStr = req.user._id.toString();
  const uniqueOtherIds = [
    ...new Set(
      participants
        .map((id) => id?.toString())
        .filter((id) => id && id !== currentUserIdStr)
    ),
  ];

  if (uniqueOtherIds.length < 1) {
    throw new ApiError(
      400,
      "Please add at least one other user to the group.",
      "VALIDATION_ERROR"
    );
  }

  for (const id of uniqueOtherIds) {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new ApiError(400, `Invalid member ID: ${id}`, "INVALID_ID");
    }
  }

  const validUsers = await User.find({
    _id: { $in: uniqueOtherIds },
    isActive: true,
  }).select("_id");

  if (validUsers.length !== uniqueOtherIds.length) {
    throw new ApiError(
      400,
      "One or more selected members could not be found or are inactive.",
      "INVALID_MEMBERS"
    );
  }

  const allParticipantIds = [req.user._id, ...validUsers.map((u) => u._id)];

  const groupChat = await Chat.create({
    chatType: "group",
    chatName: chatName.trim(),
    groupPicture: typeof groupPicture === "string" ? groupPicture.trim() : "",
    groupDescription:
      typeof groupDescription === "string" ? groupDescription.trim() : "",
    participants: allParticipantIds,
    groupAdmin: [req.user._id],
  });

  // Notify participants of the new group before dispatching system message
  const initialPopulated = await populateChatQuery(Chat.findById(groupChat._id)).lean();
  const io = getIO();
  if (io) {
    for (const p of initialPopulated.participants) {
      io.to(`user:${p._id.toString()}`).emit("chat:new", {
        ...initialPopulated,
        unreadCount: 0,
      });
    }
  }

  await createAndDispatchMessage({
    chatId: groupChat._id,
    senderId: req.user._id,
    content: `${req.user.name} created group "${groupChat.chatName}"`,
    messageType: "system",
  });

  const finalChat = await populateChatQuery(Chat.findById(groupChat._id)).lean();

  res.status(201).json({
    success: true,
    message: "Group chat created successfully.",
    chat: { ...finalChat, unreadCount: 0 },
  });
});

/**
 * PATCH /api/chats/:chatId
 * Update group info or admin status (groupAdmin only).
 */
const updateGroupChat = asyncHandler(async (req, res) => {
  const chat = await assertChatMembership(req.params.chatId, req.user._id);

  if (chat.chatType !== "group") {
    throw new ApiError(
      400,
      "Only group chats can be updated.",
      "NOT_A_GROUP_CHAT"
    );
  }

  if (!chat.isAdmin(req.user._id)) {
    throw new ApiError(
      403,
      "Only group admins can modify group settings.",
      "NOT_GROUP_ADMIN"
    );
  }

  const { chatName, groupPicture, groupDescription, promoteUserId, demoteUserId } =
    req.body;

  if (chatName !== undefined) {
    if (typeof chatName !== "string" || chatName.trim().length < 2) {
      throw new ApiError(
        400,
        "Group name must be at least 2 characters long.",
        "VALIDATION_ERROR"
      );
    }
    chat.chatName = chatName.trim();
  }

  if (groupPicture !== undefined) {
    chat.groupPicture = typeof groupPicture === "string" ? groupPicture.trim() : "";
  }

  if (groupDescription !== undefined) {
    chat.groupDescription =
      typeof groupDescription === "string" ? groupDescription.trim().slice(0, 250) : "";
  }

  if (promoteUserId && mongoose.Types.ObjectId.isValid(promoteUserId)) {
    if (!chat.isParticipant(promoteUserId)) {
      throw new ApiError(400, "User is not a member of this group.", "NOT_CHAT_MEMBER");
    }
    if (!chat.isAdmin(promoteUserId)) {
      chat.groupAdmin.push(promoteUserId);
    }
  }

  if (demoteUserId && mongoose.Types.ObjectId.isValid(demoteUserId)) {
    if (chat.groupAdmin.length <= 1 && chat.isAdmin(demoteUserId)) {
      throw new ApiError(
        400,
        "Group must have at least one admin.",
        "LAST_ADMIN_REQUIRED"
      );
    }
    chat.groupAdmin = chat.groupAdmin.filter(
      (id) => id.toString() !== demoteUserId.toString()
    );
  }

  await chat.save();

  const updatedChat = await populateChatQuery(Chat.findById(chat._id)).lean();

  const io = getIO();
  if (io) {
    for (const participant of updatedChat.participants) {
      const pid = participant._id.toString();
      const unreadCount = await getUnreadCountForChat(pid, chat._id);
      io.to(`user:${pid}`).emit("chat:updated", {
        ...updatedChat,
        unreadCount,
      });
    }
  }

  const unreadCount = await getUnreadCountForChat(req.user._id, chat._id);

  res.status(200).json({
    success: true,
    message: "Group updated successfully.",
    chat: { ...updatedChat, unreadCount },
  });
});

/**
 * POST /api/chats/:chatId/members
 */
const addGroupMembers = asyncHandler(async (req, res) => {
  const chat = await assertChatMembership(req.params.chatId, req.user._id);

  if (chat.chatType !== "group") {
    throw new ApiError(400, "Cannot add members to a private chat.", "NOT_A_GROUP_CHAT");
  }

  if (!chat.isAdmin(req.user._id)) {
    throw new ApiError(403, "Only group admins can add members.", "NOT_GROUP_ADMIN");
  }

  const rawIds = Array.isArray(req.body.userIds)
    ? req.body.userIds
    : req.body.userId
    ? [req.body.userId]
    : [];

  if (rawIds.length === 0) {
    throw new ApiError(400, "Please provide userIds to add.", "VALIDATION_ERROR");
  }

  const existingSet = new Set(chat.participants.map((p) => p.toString()));
  const newIds = [...new Set(rawIds.map((id) => id?.toString()))].filter(
    (id) => id && mongoose.Types.ObjectId.isValid(id) && !existingSet.has(id)
  );

  if (newIds.length === 0) {
    throw new ApiError(
      400,
      "All selected users are already members of this group.",
      "ALREADY_MEMBERS"
    );
  }

  const usersToAdd = await User.find({
    _id: { $in: newIds },
    isActive: true,
  }).select("_id name");

  if (usersToAdd.length === 0) {
    throw new ApiError(404, "No valid active users found to add.", "USER_NOT_FOUND");
  }

  for (const user of usersToAdd) {
    chat.participants.push(user._id);
  }
  await chat.save();

  const addedNames = usersToAdd.map((u) => u.name).join(", ");
  await createAndDispatchMessage({
    chatId: chat._id,
    senderId: req.user._id,
    content: `${req.user.name} added ${addedNames}`,
    messageType: "system",
  });

  const updatedChat = await populateChatQuery(Chat.findById(chat._id)).lean();
  const io = getIO();
  if (io) {
    for (const user of usersToAdd) {
      io.to(`user:${user._id.toString()}`).emit("chat:new", {
        ...updatedChat,
        unreadCount: 1,
      });
    }
    for (const participant of updatedChat.participants) {
      const pid = participant._id.toString();
      const unreadCount = await getUnreadCountForChat(pid, chat._id);
      io.to(`user:${pid}`).emit("chat:updated", {
        ...updatedChat,
        unreadCount,
      });
    }
  }

  const unreadCount = await getUnreadCountForChat(req.user._id, chat._id);

  res.status(200).json({
    success: true,
    message: "Members added successfully.",
    chat: { ...updatedChat, unreadCount },
  });
});

/**
 * DELETE /api/chats/:chatId/members/:userId
 */
const removeGroupMember = asyncHandler(async (req, res) => {
  const { chatId, userId } = req.params;
  const chat = await assertChatMembership(chatId, req.user._id);

  if (chat.chatType !== "group") {
    throw new ApiError(
      400,
      "Cannot remove members from a private chat.",
      "NOT_A_GROUP_CHAT"
    );
  }

  if (!chat.isParticipant(userId)) {
    throw new ApiError(404, "User is not a member of this group.", "NOT_CHAT_MEMBER");
  }

  const isSelfRemoval = req.user._id.toString() === userId.toString();
  if (!isSelfRemoval && !chat.isAdmin(req.user._id)) {
    throw new ApiError(
      403,
      "Only group admins can remove other members.",
      "NOT_GROUP_ADMIN"
    );
  }

  const targetUser = await User.findById(userId).select("name").lean();

  chat.participants = chat.participants.filter(
    (p) => p.toString() !== userId.toString()
  );
  chat.groupAdmin = chat.groupAdmin.filter(
    (a) => a.toString() !== userId.toString()
  );

  // Ensure remaining members always have at least one admin
  if (chat.participants.length > 0 && chat.groupAdmin.length === 0) {
    chat.groupAdmin.push(chat.participants[0]);
  }

  if (chat.participants.length === 0) {
    await Chat.findByIdAndDelete(chat._id);
    return res.status(200).json({
      success: true,
      message: "Group deleted as no members remain.",
      chat: null,
    });
  }

  await chat.save();

  const systemText = isSelfRemoval
    ? `${req.user.name} left the group`
    : `${req.user.name} removed ${targetUser?.name || "a member"}`;

  await createAndDispatchMessage({
    chatId: chat._id,
    senderId: req.user._id,
    content: systemText,
    messageType: "system",
  });

  const updatedChat = await populateChatQuery(Chat.findById(chat._id)).lean();
  const io = getIO();
  if (io) {
    io.to(`user:${userId.toString()}`).emit("chat:removed", {
      chatId: chat._id.toString(),
    });
    for (const participant of updatedChat.participants) {
      const pid = participant._id.toString();
      const unreadCount = await getUnreadCountForChat(pid, chat._id);
      io.to(`user:${pid}`).emit("chat:updated", {
        ...updatedChat,
        unreadCount,
      });
    }
  }

  res.status(200).json({
    success: true,
    message: isSelfRemoval ? "You left the group." : "Member removed successfully.",
    chat: isSelfRemoval ? null : updatedChat,
  });
});

module.exports = {
  accessOrCreatePrivateChat,
  getUserChats,
  getChatById,
  createGroupChat,
  updateGroupChat,
  addGroupMembers,
  removeGroupMember,
};
