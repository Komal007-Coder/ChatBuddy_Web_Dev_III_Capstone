import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { chatsApi, messagesApi } from "../services/api";
import { useAuth } from "./AuthContext";
import { useSocket } from "./SocketContext";
import { useToast } from "./ToastContext";

const ChatContext = createContext(null);

const sortChatsByLatest = (chatList) => {
  return [...chatList].sort(
    (a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0)
  );
};

export function ChatProvider({ children }) {
  const { user, isAuthenticated } = useAuth();
  const { socket, isConnected } = useSocket();
  const { showToast } = useToast();

  const [chats, setChats] = useState([]);
  const [activeChat, setActiveChat] = useState(null);
  const [messagesByChat, setMessagesByChat] = useState({});
  const [loadingChats, setLoadingChats] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [typingByChat, setTypingByChat] = useState({});
  const [showRightPanel, setShowRightPanel] = useState(false);
  const [highlightedMessageId, setHighlightedMessageId] = useState(null);

  const activeChatRef = useRef(null);
  const typingTimeoutsRef = useRef({});

  useEffect(() => {
    activeChatRef.current = activeChat;
  }, [activeChat]);

  const fetchChats = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoadingChats(true);
    try {
      const data = await chatsApi.getAll();
      setChats(sortChatsByLatest(data.chats || []));
    } catch (err) {
      showToast(err.message || "Failed to load conversations.", "error");
    } finally {
      setLoadingChats(false);
    }
  }, [isAuthenticated, showToast]);

  useEffect(() => {
    if (isAuthenticated) {
      fetchChats();
    } else {
      setChats([]);
      setActiveChat(null);
      setMessagesByChat({});
      setTypingByChat({});
      setShowRightPanel(false);
    }
  }, [isAuthenticated, fetchChats]);

  const loadMessagesForChat = useCallback(
    async (chatId, page = 1, limit = 50) => {
      if (!chatId) return;
      setLoadingMessages(true);
      try {
        const data = await messagesApi.getByChat(chatId, page, limit);
        const fetched = data.messages || [];

        setMessagesByChat((prev) => {
          const existing = prev[chatId]?.items || [];
          const merged =
            page === 1
              ? fetched
              : [
                  ...fetched.filter(
                    (m) => !existing.some((ex) => ex._id === m._id)
                  ),
                  ...existing,
                ];

          return {
            ...prev,
            [chatId]: {
              items: merged,
              page,
              hasMore: Boolean(data.pagination?.hasMore),
              total: data.pagination?.total || merged.length,
            },
          };
        });
      } catch (err) {
        showToast(err.message || "Failed to load messages.", "error");
      } finally {
        setLoadingMessages(false);
      }
    },
    [showToast]
  );

  const markChatAsSeen = useCallback(
    (chatId) => {
      if (!chatId || !socket || !isConnected) return;
      socket.emit("message:seen", { chatId });
      setChats((prev) =>
        prev.map((c) => (c._id === chatId ? { ...c, unreadCount: 0 } : c))
      );
    },
    [socket, isConnected]
  );

  const selectChat = useCallback(
    async (chat) => {
      if (!chat) {
        if (activeChatRef.current && socket) {
          socket.emit("chat:leave", { chatId: activeChatRef.current._id });
        }
        setActiveChat(null);
        return;
      }

      if (activeChatRef.current && activeChatRef.current._id !== chat._id && socket) {
        socket.emit("chat:leave", { chatId: activeChatRef.current._id });
      }

      setActiveChat(chat);
      if (socket) {
        socket.emit("chat:join", { chatId: chat._id });
      }

      await loadMessagesForChat(chat._id, 1, 50);
      markChatAsSeen(chat._id);
    },
    [socket, loadMessagesForChat, markChatAsSeen]
  );

  const loadOlderMessages = useCallback(
    async (chatId) => {
      const current = messagesByChat[chatId];
      if (!current || !current.hasMore || loadingMessages) return;
      await loadMessagesForChat(chatId, current.page + 1, 50);
    },
    [messagesByChat, loadingMessages, loadMessagesForChat]
  );

  // Real-time Socket.IO subscriptions
  useEffect(() => {
    if (!socket || !user) return;

    const handleChatNew = (newChat) => {
      setChats((prev) => {
        if (prev.some((c) => c._id === newChat._id)) return prev;
        return sortChatsByLatest([newChat, ...prev]);
      });
      socket.emit("chat:join", { chatId: newChat._id });
    };

    const handleChatUpdated = (updatedChat) => {
      setChats((prev) => {
        const exists = prev.some((c) => c._id === updatedChat._id);
        const isCurrentlyActive = activeChatRef.current?._id === updatedChat._id;
        const normalizedChat = isCurrentlyActive
          ? { ...updatedChat, unreadCount: 0 }
          : updatedChat;

        const next = exists
          ? prev.map((c) => (c._id === updatedChat._id ? normalizedChat : c))
          : [normalizedChat, ...prev];
        return sortChatsByLatest(next);
      });

      if (activeChatRef.current?._id === updatedChat._id) {
        setActiveChat((prev) => ({
          ...updatedChat,
          unreadCount: 0,
        }));
      }
    };

    const handleChatRemoved = ({ chatId }) => {
      setChats((prev) => prev.filter((c) => c._id !== chatId));
      if (activeChatRef.current?._id === chatId) {
        setActiveChat(null);
        setShowRightPanel(false);
        showToast("You were removed from this group.", "info");
      }
    };

    const handleMessageNew = (message) => {
      const chatId = message.chatId;
      setMessagesByChat((prev) => {
        const current = prev[chatId] || {
          items: [],
          page: 1,
          hasMore: false,
          total: 0,
        };
        if (current.items.some((m) => m._id === message._id)) {
          return prev;
        }
        return {
          ...prev,
          [chatId]: {
            ...current,
            items: [...current.items, message],
            total: current.total + 1,
          },
        };
      });

      const senderId = message.sender?._id || message.sender;
      if (
        activeChatRef.current?._id === chatId &&
        senderId !== user._id
      ) {
        socket.emit("message:seen", {
          chatId,
          messageIds: [message._id],
        });
      }
    };

    const handleMessageDelivered = ({ chatId, messageId, deliveredTo }) => {
      setMessagesByChat((prev) => {
        const current = prev[chatId];
        if (!current) return prev;
        return {
          ...prev,
          [chatId]: {
            ...current,
            items: current.items.map((msg) => {
              if (msg._id !== messageId) return msg;
              const merged = new Set([
                ...(msg.deliveredTo || []).map(String),
                ...(deliveredTo || []).map(String),
              ]);
              return { ...msg, deliveredTo: Array.from(merged) };
            }),
          },
        };
      });
    };

    const handleMessageSeen = ({ chatId, seenByUserId, messageIds }) => {
      const idSet = new Set((messageIds || []).map(String));
      setMessagesByChat((prev) => {
        const current = prev[chatId];
        if (!current) return prev;
        return {
          ...prev,
          [chatId]: {
            ...current,
            items: current.items.map((msg) => {
              if (!idSet.has(msg._id.toString())) return msg;
              const seenSet = new Set([...(msg.seenBy || []).map(String), seenByUserId]);
              const deliveredSet = new Set([
                ...(msg.deliveredTo || []).map(String),
                seenByUserId,
              ]);
              return {
                ...msg,
                seenBy: Array.from(seenSet),
                deliveredTo: Array.from(deliveredSet),
              };
            }),
          },
        };
      });
    };

    const handleUnreadUpdated = ({ chatId, unreadCount }) => {
      const isActive = activeChatRef.current?._id === chatId;
      setChats((prev) =>
        prev.map((c) =>
          c._id === chatId ? { ...c, unreadCount: isActive ? 0 : unreadCount } : c
        )
      );
    };

    const handleTyping = ({ chatId, user: typingUser, isTyping }) => {
      if (!typingUser || typingUser._id === user._id) return;

      const timerKey = `${chatId}:${typingUser._id}`;
      if (typingTimeoutsRef.current[timerKey]) {
        clearTimeout(typingTimeoutsRef.current[timerKey]);
        delete typingTimeoutsRef.current[timerKey];
      }

      setTypingByChat((prev) => {
        const existing = prev[chatId] || [];
        const filtered = existing.filter((u) => u._id !== typingUser._id);
        return {
          ...prev,
          [chatId]: isTyping ? [...filtered, typingUser] : filtered,
        };
      });

      if (isTyping) {
        typingTimeoutsRef.current[timerKey] = setTimeout(() => {
          setTypingByChat((prev) => ({
            ...prev,
            [chatId]: (prev[chatId] || []).filter((u) => u._id !== typingUser._id),
          }));
        }, 5000);
      }
    };

    const handleUserStatus = ({ userId, isOnline, lastSeen }) => {
      if (!userId || isOnline || !lastSeen) return;
      const updateParticipants = (participants = []) =>
        participants.map((p) => (p._id === userId ? { ...p, lastSeen } : p));

      setChats((prev) =>
        prev.map((c) => ({
          ...c,
          participants: updateParticipants(c.participants),
        }))
      );

      setActiveChat((prev) =>
        prev
          ? { ...prev, participants: updateParticipants(prev.participants) }
          : prev
      );
    };

    socket.on("chat:new", handleChatNew);
    socket.on("chat:updated", handleChatUpdated);
    socket.on("chat:removed", handleChatRemoved);
    socket.on("message:new", handleMessageNew);
    socket.on("message:delivered", handleMessageDelivered);
    socket.on("message:seen", handleMessageSeen);
    socket.on("unread:updated", handleUnreadUpdated);
    socket.on("typing", handleTyping);
    socket.on("user:status", handleUserStatus);

    return () => {
      socket.off("chat:new", handleChatNew);
      socket.off("chat:updated", handleChatUpdated);
      socket.off("chat:removed", handleChatRemoved);
      socket.off("message:new", handleMessageNew);
      socket.off("message:delivered", handleMessageDelivered);
      socket.off("message:seen", handleMessageSeen);
      socket.off("unread:updated", handleUnreadUpdated);
      socket.off("typing", handleTyping);
      socket.off("user:status", handleUserStatus);
    };
  }, [socket, user, showToast]);

  const startPrivateChat = useCallback(
    async (userId) => {
      const data = await chatsApi.accessPrivate(userId);
      const chat = data.chat;
      setChats((prev) => {
        const exists = prev.some((c) => c._id === chat._id);
        return sortChatsByLatest(exists ? prev : [chat, ...prev]);
      });
      await selectChat(chat);
      return chat;
    },
    [selectChat]
  );

  const createGroup = useCallback(
    async (payload) => {
      const data = await chatsApi.createGroup(payload);
      const chat = data.chat;
      setChats((prev) => {
        const exists = prev.some((c) => c._id === chat._id);
        return sortChatsByLatest(exists ? prev : [chat, ...prev]);
      });
      await selectChat(chat);
      return chat;
    },
    [selectChat]
  );

  const updateGroup = useCallback(async (chatId, payload) => {
    const data = await chatsApi.updateGroup(chatId, payload);
    const updated = data.chat;
    setChats((prev) =>
      sortChatsByLatest(prev.map((c) => (c._id === chatId ? updated : c)))
    );
    if (activeChatRef.current?._id === chatId) {
      setActiveChat(updated);
    }
    return updated;
  }, []);

  const addGroupMembers = useCallback(async (chatId, userIds) => {
    const data = await chatsApi.addMembers(chatId, userIds);
    const updated = data.chat;
    setChats((prev) =>
      sortChatsByLatest(prev.map((c) => (c._id === chatId ? updated : c)))
    );
    if (activeChatRef.current?._id === chatId) {
      setActiveChat(updated);
    }
    return updated;
  }, []);

  const removeGroupMember = useCallback(
    async (chatId, userId) => {
      const data = await chatsApi.removeMember(chatId, userId);
      if (userId === user?._id || !data.chat) {
        setChats((prev) => prev.filter((c) => c._id !== chatId));
        if (activeChatRef.current?._id === chatId) {
          setActiveChat(null);
          setShowRightPanel(false);
        }
        return null;
      }
      const updated = data.chat;
      setChats((prev) =>
        sortChatsByLatest(prev.map((c) => (c._id === chatId ? updated : c)))
      );
      if (activeChatRef.current?._id === chatId) {
        setActiveChat(updated);
      }
      return updated;
    },
    [user?._id]
  );

  const sendMessage = useCallback(
    async (chatId, content) => {
      const trimmed = content.trim();
      if (!trimmed) return null;

      if (socket && isConnected) {
        return new Promise((resolve, reject) => {
          socket.emit(
            "message:send",
            { chatId, content: trimmed },
            (ack) => {
              if (ack?.success) {
                resolve(ack.message);
              } else {
                reject(new Error(ack?.message || "Failed to send message."));
              }
            }
          );
        });
      }

      const data = await messagesApi.send({ chatId, content: trimmed });
      return data.message;
    },
    [socket, isConnected]
  );

  const toggleStar = useCallback(async (messageId) => {
    const data = await messagesApi.toggleStar(messageId);
    const updated = data.message;
    const chatId = updated.chatId;

    setMessagesByChat((prev) => {
      const current = prev[chatId];
      if (!current) return prev;
      return {
        ...prev,
        [chatId]: {
          ...current,
          items: current.items.map((m) => (m._id === messageId ? updated : m)),
        },
      };
    });

    return data;
  }, []);

  const jumpToMessage = useCallback(
    async (chatId, messageId) => {
      let targetChat = chats.find((c) => c._id === chatId);
      if (!targetChat) {
        const res = await chatsApi.getById(chatId);
        targetChat = res.chat;
      }

      if (activeChatRef.current?._id !== chatId) {
        await selectChat(targetChat);
      }

      // Ensure message is loaded in state; fetch deeper page if needed
      let loaded = messagesByChat[chatId]?.items || [];
      if (!loaded.some((m) => m._id === messageId)) {
        const res = await messagesApi.getByChat(chatId, 1, 200);
        setMessagesByChat((prev) => ({
          ...prev,
          [chatId]: {
            items: res.messages || [],
            page: 1,
            hasMore: Boolean(res.pagination?.hasMore),
            total: res.pagination?.total || 0,
          },
        }));
      }

      setHighlightedMessageId(messageId);
      setTimeout(() => {
        setHighlightedMessageId((curr) => (curr === messageId ? null : curr));
      }, 2800);
    },
    [chats, messagesByChat, selectChat]
  );

  const activeMessages = activeChat
    ? messagesByChat[activeChat._id]?.items || []
    : [];
  const activePagination = activeChat
    ? messagesByChat[activeChat._id] || { hasMore: false, page: 1, total: 0 }
    : { hasMore: false, page: 1, total: 0 };

  return (
    <ChatContext.Provider
      value={{
        chats,
        activeChat,
        activeMessages,
        activePagination,
        loadingChats,
        loadingMessages,
        typingByChat,
        showRightPanel,
        setShowRightPanel,
        highlightedMessageId,
        fetchChats,
        selectChat,
        startPrivateChat,
        createGroup,
        updateGroup,
        addGroupMembers,
        removeGroupMember,
        sendMessage,
        loadOlderMessages,
        toggleStar,
        jumpToMessage,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
}

export const useChat = () => {
  const ctx = useContext(ChatContext);
  if (!ctx) {
    throw new Error("useChat must be used within a ChatProvider");
  }
  return ctx;
};
