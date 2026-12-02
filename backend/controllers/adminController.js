const User = require("../models/User");
const Chat = require("../models/Chat");
const Message = require("../models/Message");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { escapeRegex } = require("../middleware/validateMiddleware");
const {
  getIO,
  getOnlineUserIds,
  getUserSocketIds,
} = require("../services/presenceStore");

/**
 * GET /api/admin/dashboard
 */
const getDashboardStats = asyncHandler(async (_req, res) => {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const [
    totalUsers,
    activeUsers,
    adminUsers,
    totalChats,
    groupChats,
    totalMessages,
    messagesToday,
    recentUsers,
  ] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ isActive: true }),
    User.countDocuments({ role: "admin" }),
    Chat.countDocuments(),
    Chat.countDocuments({ chatType: "group" }),
    Message.countDocuments(),
    Message.countDocuments({ createdAt: { $gte: startOfToday } }),
    User.find()
      .select("name email profilePicture role isActive lastSeen createdAt")
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
  ]);

  res.status(200).json({
    success: true,
    stats: {
      totalUsers,
      activeUsers,
      inactiveUsers: totalUsers - activeUsers,
      adminUsers,
      onlineUsers: getOnlineUserIds().length,
      totalChats,
      privateChats: totalChats - groupChats,
      groupChats,
      totalMessages,
      messagesToday,
    },
    recentUsers,
  });
});

/**
 * GET /api/admin/users?search=&role=&status=&page=1&limit=20
 */
const getAllUsers = asyncHandler(async (req, res) => {
  const search = (req.query.search || "").trim();
  const role = req.query.role;
  const status = req.query.status;
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
  const skip = (page - 1) * limit;

  const filter = {};

  if (search) {
    const regex = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ name: regex }, { email: regex }];
  }

  if (role === "user" || role === "admin") {
    filter.role = role;
  }

  if (status === "active") {
    filter.isActive = true;
  } else if (status === "inactive") {
    filter.isActive = false;
  }

  const [total, users] = await Promise.all([
    User.countDocuments(filter),
    User.find(filter)
      .select("name email profilePicture about role isActive lastSeen createdAt updatedAt")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
  ]);

  const onlineSet = new Set(getOnlineUserIds());
  const enrichedUsers = users.map((user) => ({
    ...user,
    isOnline: onlineSet.has(user._id.toString()),
  }));

  res.status(200).json({
    success: true,
    users: enrichedUsers,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  });
});

/**
 * PATCH /api/admin/users/:userId/status
 */
const updateUserStatus = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  const { isActive } = req.body;

  if (typeof isActive !== "boolean") {
    throw new ApiError(
      400,
      "Please provide a boolean isActive value.",
      "VALIDATION_ERROR"
    );
  }

  if (userId === req.user._id.toString() && !isActive) {
    throw new ApiError(
      400,
      "You cannot deactivate your own admin account.",
      "SELF_DEACTIVATION_BLOCKED"
    );
  }

  const user = await User.findById(userId).select("+refreshTokens");
  if (!user) {
    throw new ApiError(404, "User not found.", "USER_NOT_FOUND");
  }

  user.isActive = isActive;
  if (!isActive) {
    // Revoke all refresh tokens so deactivated user cannot refresh session
    user.refreshTokens = [];
  }
  await user.save({ validateBeforeSave: false });

  // Force-disconnect active sockets if deactivated
  if (!isActive) {
    const io = getIO();
    if (io) {
      const socketIds = getUserSocketIds(userId);
      for (const sid of socketIds) {
        const sock = io.sockets.sockets.get(sid);
        if (sock) {
          sock.emit("account:deactivated", {
            message: "Your account has been deactivated by an administrator.",
          });
          sock.disconnect(true);
        }
      }
    }
  }

  res.status(200).json({
    success: true,
    message: `User ${isActive ? "activated" : "deactivated"} successfully.`,
    user: user.toSafeObject(),
  });
});

/**
 * DELETE /api/admin/users/:userId
 */
const deleteUser = asyncHandler(async (req, res) => {
  const { userId } = req.params;

  if (userId === req.user._id.toString()) {
    throw new ApiError(
      400,
      "You cannot delete your own account from the admin panel.",
      "SELF_DELETE_BLOCKED"
    );
  }

  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, "User not found.", "USER_NOT_FOUND");
  }

  if (user.role === "admin") {
    const adminCount = await User.countDocuments({ role: "admin" });
    if (adminCount <= 1) {
      throw new ApiError(
        400,
        "Cannot delete the last remaining administrator.",
        "LAST_ADMIN_PROTECTED"
      );
    }
  }

  // Disconnect active sockets of deleted user
  const io = getIO();
  if (io) {
    const socketIds = getUserSocketIds(userId);
    for (const sid of socketIds) {
      const sock = io.sockets.sockets.get(sid);
      if (sock) {
        sock.disconnect(true);
      }
    }
  }

  // Delete private chats belonging to this user and their messages
  const privateChats = await Chat.find({
    chatType: "private",
    participants: user._id,
  }).select("_id");
  const privateChatIds = privateChats.map((c) => c._id);

  if (privateChatIds.length > 0) {
    await Message.deleteMany({ chatId: { $in: privateChatIds } });
    await Chat.deleteMany({ _id: { $in: privateChatIds } });
  }

  // Remove user from any group chats
  const groupChats = await Chat.find({
    chatType: "group",
    participants: user._id,
  });

  for (const group of groupChats) {
    group.participants = group.participants.filter(
      (p) => p.toString() !== userId
    );
    group.groupAdmin = group.groupAdmin.filter((a) => a.toString() !== userId);

    if (group.participants.length === 0) {
      await Message.deleteMany({ chatId: group._id });
      await Chat.findByIdAndDelete(group._id);
    } else {
      if (group.groupAdmin.length === 0) {
        group.groupAdmin.push(group.participants[0]);
      }
      await group.save();
    }
  }

  await Message.deleteMany({ sender: user._id });
  await User.findByIdAndDelete(user._id);

  res.status(200).json({
    success: true,
    message: "User and associated data deleted successfully.",
  });
});

module.exports = {
  getDashboardStats,
  getAllUsers,
  updateUserStatus,
  deleteUser,
};
