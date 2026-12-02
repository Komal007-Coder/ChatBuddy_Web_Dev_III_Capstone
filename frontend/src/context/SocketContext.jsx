import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { io } from "socket.io-client";
import { useAuth } from "./AuthContext";
import { useToast } from "./ToastContext";
import { getAccessToken, refreshSessionToken } from "../services/api";

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || "http://localhost:5000";

const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const { user, isAuthenticated, logout } = useAuth();
  const { showToast } = useToast();

  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState(new Set());
  const socketRef = useRef(null);

  useEffect(() => {
    if (!isAuthenticated || !user) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      setSocket(null);
      setIsConnected(false);
      setOnlineUsers(new Set());
      return;
    }

    const token = getAccessToken();
    const newSocket = io(SOCKET_URL, {
      auth: { token },
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1500,
    });

    socketRef.current = newSocket;
    setSocket(newSocket);

    newSocket.on("connect", () => {
      setIsConnected(true);
      newSocket.emit("user:online");
    });

    newSocket.on("disconnect", () => {
      setIsConnected(false);
    });

    newSocket.on("user:status", (payload = {}) => {
      if (Array.isArray(payload.onlineUserIds)) {
        setOnlineUsers(new Set(payload.onlineUserIds));
        return;
      }
      if (payload.userId) {
        setOnlineUsers((prev) => {
          const next = new Set(prev);
          if (payload.isOnline) {
            next.add(payload.userId);
          } else {
            next.delete(payload.userId);
          }
          return next;
        });
      }
    });

    newSocket.on("account:deactivated", (payload) => {
      showToast(
        payload?.message || "Your account has been deactivated.",
        "error"
      );
      logout();
    });

    newSocket.on("connect_error", async (err) => {
      setIsConnected(false);
      if (err.message === "TOKEN_EXPIRED" || err.message === "INVALID_TOKEN") {
        try {
          const refreshed = await refreshSessionToken();
          newSocket.auth = { token: refreshed.accessToken };
          newSocket.connect();
        } catch (_refreshErr) {
          showToast("Session expired. Please sign in again.", "error");
        }
      } else if (err.message === "ACCOUNT_DEACTIVATED") {
        showToast("Your account has been deactivated.", "error");
        logout();
      }
    });

    return () => {
      newSocket.disconnect();
      socketRef.current = null;
      setSocket(null);
      setIsConnected(false);
    };
  }, [isAuthenticated, user?._id, logout, showToast]);

  const isUserOnline = (userId) => {
    if (!userId) return false;
    return onlineUsers.has(userId.toString());
  };

  return (
    <SocketContext.Provider
      value={{
        socket,
        isConnected,
        onlineUsers,
        isUserOnline,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export const useSocket = () => {
  const ctx = useContext(SocketContext);
  if (!ctx) {
    throw new Error("useSocket must be used within a SocketProvider");
  }
  return ctx;
};
