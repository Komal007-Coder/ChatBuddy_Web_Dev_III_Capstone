const mongoose = require("mongoose");
const User = require("../models/User");
const Chat = require("../models/Chat");
const Message = require("../models/Message");
const { verifyAccessToken } = require("../services/tokenService");
const {
  setIO,
  addUserSocket,
  removeUserSocket,
  getOnlineUserIds,
} = require("../services/presenceStore");
const {
  assertChatMembership,
  createAndDispatchMessage,
  markChatMessagesAsSeen,
} = require("../services/chatService");

const markUndeliveredMessagesOnConnect = async (io, userId) => {
  try {
    const userChats = await Chat.find({ participants: userId }).select("_id").lean();
    const chatIds = userChats.map((c) => c._id);
    if (chatIds.length === 0) return;

    const pendingMessages = await Message.find({
      chatId: { $in: chatIds },
      sender: { $ne: userId },
      deliveredTo: { $ne: userId },
    })
      .select("_id chatId sender")
      .lean();

    if (pendingMessages.length === 0) return;

    const messageIds = pendingMessages.map((m) => m._id);
    await Message.updateMany(
      { _id: { $in: messageIds } },
      { $addToSet: { deliveredTo: userId } }
    );

    const userIdStr = userId.toString();
    for (const msg of pendingMessages) {
      io.to(msg.chatId.toString())
        .to(`user:${msg.sender.toString()}`)
        .emit("message:delivered", {
          chatId: msg.chatId.toString(),
          messageId: msg._id.toString(),
          deliveredTo: [userIdStr],
        });
    }
  } catch (err) {
    console.error("Failed to update delivery status on connect:", err.message);
  }
};

const initializeSocket = (io) => {
  setIO(io);

  // JWT Authentication middleware for Socket.IO handshake
  io.use(async (socket, next) => {
    try {
      const authHeader = socket.handshake.headers?.authorization;
      const bearerToken =
        authHeader && authHeader.startsWith("Bearer ")
          ? authHeader.split(" ")[1]
          : null;
      const token = socket.handshake.auth?.token || bearerToken;

      if (!token) {
        return next(new Error("NO_TOKEN"));
      }

      const decoded = verifyAccessToken(token);
      const user = await User.findById(decoded.sub).select(
        "name email profilePicture role isActive lastSeen"
      );

      if (!user) {
        return next(new Error("USER_NOT_FOUND"));
      }

      if (!user.isActive) {
        return next(new Error("ACCOUNT_DEACTIVATED"));
      }

      socket.user = user;
      return next();
    } catch (err) {
      if (err.name === "TokenExpiredError") {
        return next(new Error("TOKEN_EXPIRED"));
      }
      return next(new Error("INVALID_TOKEN"));
    }
  });

  io.on("connection", async (socket) => {
    const userId = socket.user._id.toString();
    socket.join(`user:${userId}`);

    const cameOnline = addUserSocket(userId, socket.id);

    // Join all existing chat rooms for this user
    try {
      const userChats = await Chat.find({ participants: socket.user._id })
        .select("_id")
        .lean();
      for (const chat of userChats) {
        socket.join(chat._id.toString());
      }
    } catch (err) {
      console.error("Error auto-joining user chat rooms:", err.message);
    }

    // Mark offline messages as delivered now that user has an active connection
    markUndeliveredMessagesOnConnect(io, socket.user._id);

    if (cameOnline) {
      io.emit("user:status", {
        userId,
        isOnline: true,
        lastSeen: new Date().toISOString(),
      });
    }

    // Send initial online user list to the newly connected socket
    socket.emit("user:status", {
      onlineUserIds: getOnlineUserIds(),
    });

    socket.on("user:online", (callback) => {
      const onlineUserIds = getOnlineUserIds();
      socket.emit("user:status", { onlineUserIds });
      if (typeof callback === "function") {
        callback({ onlineUserIds });
      }
    });

    socket.on("chat:join", async (payload = {}, callback) => {
      try {
        const { chatId } = payload;
        if (!chatId || !mongoose.Types.ObjectId.isValid(chatId)) {
          if (typeof callback === "function") {
            callback({ success: false, message: "Invalid chatId" });
          }
          return;
        }
        await assertChatMembership(chatId, socket.user._id);
        socket.join(chatId.toString());
        if (typeof callback === "function") {
          callback({ success: true, chatId });
        }
      } catch (err) {
        if (typeof callback === "function") {
          callback({ success: false, message: err.message });
        }
      }
    });

    socket.on("chat:leave", ({ chatId } = {}) => {
      if (!chatId) return;
      socket.leave(chatId.toString());
      socket.to(chatId.toString()).emit("typing", {
        chatId: chatId.toString(),
        user: { _id: userId, name: socket.user.name },
        isTyping: false,
      });
    });

    socket.on("message:send", async (payload = {}, callback) => {
      try {
        const { chatId, content, messageType, clientTempId } = payload;
        if (!chatId || !mongoose.Types.ObjectId.isValid(chatId)) {
          throw new Error("Invalid chatId");
        }
        const message = await createAndDispatchMessage({
          chatId,
          senderId: socket.user._id,
          content,
          messageType: messageType === "system" ? "system" : "text",
          clientTempId: clientTempId || null,
        });
        if (typeof callback === "function") {
          callback({ success: true, message });
        }
      } catch (err) {
        if (typeof callback === "function") {
          callback({ success: false, message: err.message });
        }
      }
    });

    socket.on("typing:start", async ({ chatId } = {}) => {
      try {
        if (!chatId || !mongoose.Types.ObjectId.isValid(chatId)) return;
        const chat = await assertChatMembership(chatId, socket.user._id);
        const typingPayload = {
          chatId: chatId.toString(),
          user: { _id: userId, name: socket.user.name },
          isTyping: true,
        };
        let target = socket.to(chatId.toString());
        for (const p of chat.participants) {
          const pid = p.toString();
          if (pid !== userId) {
            target = target.to(`user:${pid}`);
          }
        }
        target.emit("typing", typingPayload);
      } catch (_err) {
        // Ignore unauthorized or invalid typing events
      }
    });

    socket.on("typing:stop", async ({ chatId } = {}) => {
      try {
        if (!chatId || !mongoose.Types.ObjectId.isValid(chatId)) return;
        const chat = await assertChatMembership(chatId, socket.user._id);
        const typingPayload = {
          chatId: chatId.toString(),
          user: { _id: userId, name: socket.user.name },
          isTyping: false,
        };
        let target = socket.to(chatId.toString());
        for (const p of chat.participants) {
          const pid = p.toString();
          if (pid !== userId) {
            target = target.to(`user:${pid}`);
          }
        }
        target.emit("typing", typingPayload);
      } catch (_err) {
        // Ignore unauthorized or invalid typing events
      }
    });

    socket.on("message:seen", async (payload = {}, callback) => {
      try {
        const { chatId, messageIds } = payload;
        if (!chatId || !mongoose.Types.ObjectId.isValid(chatId)) {
          throw new Error("Invalid chatId");
        }
        const result = await markChatMessagesAsSeen(
          chatId,
          socket.user._id,
          messageIds
        );
        if (typeof callback === "function") {
          callback({ success: true, ...result });
        }
      } catch (err) {
        if (typeof callback === "function") {
          callback({ success: false, message: err.message });
        }
      }
    });

    socket.on("disconnect", async () => {
      const wentOffline = removeUserSocket(userId, socket.id);
      if (wentOffline) {
        const lastSeen = new Date();
        try {
          await User.findByIdAndUpdate(userId, { lastSeen });
        } catch (err) {
          console.error("Failed to update lastSeen on disconnect:", err.message);
        }

        io.emit("user:status", {
          userId,
          isOnline: false,
          lastSeen: lastSeen.toISOString(),
        });
      }
    });
  });
};

module.exports = initializeSocket;
