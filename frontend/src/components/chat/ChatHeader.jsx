import { ArrowLeft, Info, Search } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useChat } from "../../context/ChatContext";
import { useSocket } from "../../context/SocketContext";
import { formatLastSeen } from "../../utils/formatTime";
import { getChatDisplayInfo } from "../../utils/validators";
import Avatar from "../common/Avatar";

export default function ChatHeader({ onToggleSearch, isSearchOpen }) {
  const { user } = useAuth();
  const {
    activeChat,
    selectChat,
    typingByChat,
    showRightPanel,
    setShowRightPanel,
  } = useChat();
  const { isUserOnline } = useSocket();

  if (!activeChat) return null;

  const info = getChatDisplayInfo(activeChat, user?._id);
  const isOnline =
    !info.isGroup && info.otherUser ? isUserOnline(info.otherUser._id) : false;
  const typingUsers = typingByChat[activeChat._id] || [];

  let statusText = "";
  if (typingUsers.length > 0) {
    statusText = info.isGroup
      ? `${typingUsers.map((u) => u.name.split(" ")[0]).join(", ")} ${
          typingUsers.length > 1 ? "are" : "is"
        } typing...`
      : "typing...";
  } else if (info.isGroup) {
    const names = (activeChat.participants || [])
      .slice(0, 4)
      .map((p) => (p._id === user?._id ? "You" : p.name.split(" ")[0]));
    statusText =
      activeChat.participants.length > 4
        ? `${names.join(", ")} +${activeChat.participants.length - 4} more`
        : names.join(", ");
  } else if (isOnline) {
    statusText = "online";
  } else {
    statusText = formatLastSeen(info.otherUser?.lastSeen);
  }

  return (
    <header className="cb-chat-header">
      <div className="cb-chat-header-left">
        <button
          type="button"
          className="cb-icon-btn cb-mobile-back"
          onClick={() => selectChat(null)}
          aria-label="Back to chats"
        >
          <ArrowLeft size={20} />
        </button>

        <div
          className="cb-chat-header-info"
          onClick={() => setShowRightPanel((prev) => !prev)}
          role="button"
          tabIndex={0}
        >
          <Avatar
            src={info.avatar}
            name={info.title}
            size={42}
            isGroup={info.isGroup}
            showStatus={!info.isGroup}
            isOnline={isOnline}
          />
          <div className="cb-chat-header-text">
            <h2>{info.title}</h2>
            <p
              className={`cb-chat-status ${
                typingUsers.length > 0 || isOnline ? "active" : ""
              }`}
            >
              {statusText}
            </p>
          </div>
        </div>
      </div>

      <div className="cb-chat-header-actions">
        <button
          type="button"
          className={`cb-icon-btn ${isSearchOpen ? "active" : ""}`}
          title="Search messages in chat"
          onClick={onToggleSearch}
        >
          <Search size={19} />
        </button>
        <button
          type="button"
          className={`cb-icon-btn ${showRightPanel ? "active" : ""}`}
          title="Chat info"
          onClick={() => setShowRightPanel((prev) => !prev)}
        >
          <Info size={19} />
        </button>
      </div>
    </header>
  );
}
