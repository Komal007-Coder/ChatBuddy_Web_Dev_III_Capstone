import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  LogOut,
  MessageSquarePlus,
  Search,
  Settings,
  Shield,
  Star,
  Users,
  WifiOff,
  X,
} from "lucide-react";
import ChatBuddyLogo from "../../assets/ChatBuddyLogo";
import { useAuth } from "../../context/AuthContext";
import { useChat } from "../../context/ChatContext";
import { useSocket } from "../../context/SocketContext";
import { useToast } from "../../context/ToastContext";
import useDebounce from "../../hooks/useDebounce";
import { usersApi } from "../../services/api";
import Avatar from "../common/Avatar";
import ChatList from "./ChatList";

export default function Sidebar({
  onOpenNewChat,
  onOpenCreateGroup,
  onOpenStarred,
  onOpenProfile,
}) {
  const { user, logout } = useAuth();
  const { chats, startPrivateChat } = useChat();
  const { isConnected, isUserOnline } = useSocket();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState("");
  const debouncedQuery = useDebounce(searchQuery, 250);
  const [matchedUsers, setMatchedUsers] = useState([]);
  const [searchingUsers, setSearchingUsers] = useState(false);

  useEffect(() => {
    const trimmed = debouncedQuery.trim();
    if (!trimmed) {
      setMatchedUsers([]);
      return;
    }

    let active = true;
    const runSearch = async () => {
      setSearchingUsers(true);
      try {
        const res = await usersApi.search(trimmed);
        if (active) setMatchedUsers(res.users || []);
      } catch (_err) {
        if (active) setMatchedUsers([]);
      } finally {
        if (active) setSearchingUsers(false);
      }
    };

    runSearch();
    return () => {
      active = false;
    };
  }, [debouncedQuery]);

  const handleStartUserChat = async (targetUserId) => {
    try {
      await startPrivateChat(targetUserId);
      setSearchQuery("");
    } catch (err) {
      showToast(err.message || "Could not open chat.", "error");
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const filteredChats = searchQuery.trim()
    ? chats.filter((chat) => {
        const q = searchQuery.trim().toLowerCase();
        if (chat.chatType === "group") {
          return chat.chatName?.toLowerCase().includes(q);
        }
        const other = chat.participants?.find((p) => p._id !== user?._id);
        return (
          other?.name?.toLowerCase().includes(q) ||
          other?.email?.toLowerCase().includes(q)
        );
      })
    : chats;

  return (
    <aside className="cb-sidebar">
      <div className="cb-sidebar-top">
        <div className="cb-brand-row">
          <ChatBuddyLogo size={32} showText />
          {!isConnected && (
            <span className="cb-offline-pill" title="Reconnecting to real-time server">
              <WifiOff size={13} /> Reconnecting
            </span>
          )}
        </div>

        <div className="cb-sidebar-actions">
          <button
            type="button"
            className="cb-icon-btn"
            title="New Chat"
            onClick={onOpenNewChat}
          >
            <MessageSquarePlus size={19} />
          </button>
          <button
            type="button"
            className="cb-icon-btn"
            title="New Group"
            onClick={onOpenCreateGroup}
          >
            <Users size={19} />
          </button>
          <button
            type="button"
            className="cb-icon-btn"
            title="Starred Messages"
            onClick={onOpenStarred}
          >
            <Star size={19} />
          </button>
          {user?.role === "admin" && (
            <button
              type="button"
              className="cb-icon-btn cb-admin-shortcut"
              title="Admin Dashboard"
              onClick={() => navigate("/admin")}
            >
              <Shield size={19} />
            </button>
          )}
          <button
            type="button"
            className="cb-icon-btn"
            title="Profile & Settings"
            onClick={onOpenProfile}
          >
            <Settings size={19} />
          </button>
          <button
            type="button"
            className="cb-icon-btn"
            title="Logout"
            onClick={handleLogout}
          >
            <LogOut size={19} />
          </button>
        </div>
      </div>

      <div className="cb-user-strip" onClick={onOpenProfile} role="button" tabIndex={0}>
        <Avatar
          src={user?.profilePicture}
          name={user?.name}
          size={38}
          showStatus
          isOnline={isConnected}
        />
        <div className="cb-user-strip-info">
          <span className="cb-user-strip-name">{user?.name}</span>
          <span className="cb-user-strip-about">
            {user?.about || "Hey there! I am using ChatBuddy."}
          </span>
        </div>
      </div>

      <div className="cb-search-box-wrap">
        <div className="cb-search-box">
          <Search size={16} />
          <input
            type="text"
            placeholder="Search chats or users..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button
              type="button"
              className="cb-clear-input-btn"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
            >
              <X size={15} />
            </button>
          )}
        </div>
      </div>

      <div className="cb-sidebar-scroll">
        <ChatList chats={filteredChats} />

        {searchQuery.trim() && (
          <div className="cb-user-search-section">
            <div className="cb-section-label">
              {searchingUsers ? "Searching people..." : "People on ChatBuddy"}
            </div>
            {matchedUsers.length === 0 && !searchingUsers ? (
              <div className="cb-empty-inline">No matching users found.</div>
            ) : (
              matchedUsers.map((u) => (
                <button
                  key={u._id}
                  type="button"
                  className="cb-chat-item"
                  onClick={() => handleStartUserChat(u._id)}
                >
                  <Avatar
                    src={u.profilePicture}
                    name={u.name}
                    size={44}
                    showStatus
                    isOnline={isUserOnline(u._id)}
                  />
                  <div className="cb-chat-item-body">
                    <div className="cb-chat-item-top">
                      <span className="cb-chat-item-name">{u.name}</span>
                      <span className="cb-pill-mini">Message</span>
                    </div>
                    <div className="cb-chat-item-bottom">
                      <span className="cb-chat-preview">{u.email}</span>
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
