import { forwardRef, useState } from "react";
import { Star } from "lucide-react";
import { formatMessageTime } from "../../utils/formatTime";
import Ticks from "../common/Ticks";

const SENDER_COLORS = [
  "#0284c7",
  "#7c3aed",
  "#db2777",
  "#d97706",
  "#059669",
  "#4f46e5",
];

const getSenderColor = (name = "") => {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return SENDER_COLORS[Math.abs(hash) % SENDER_COLORS.length];
};

const MessageBubble = forwardRef(function MessageBubble(
  {
    message,
    currentUserId,
    isGroup,
    participants,
    isHighlighted,
    onToggleStar,
  },
  ref
) {
  const [starring, setStarring] = useState(false);

  if (message.messageType === "system") {
    return (
      <div ref={ref} className="cb-system-msg-row">
        <span className="cb-system-msg">{message.content}</span>
      </div>
    );
  }

  const senderId = message.sender?._id || message.sender;
  const isOwn = senderId === currentUserId;
  const isStarred = (message.starredBy || []).some(
    (id) => String(id) === String(currentUserId)
  );

  const handleStarClick = async () => {
    if (starring) return;
    setStarring(true);
    try {
      await onToggleStar(message._id);
    } finally {
      setStarring(false);
    }
  };

  return (
    <div
      ref={ref}
      className={`cb-msg-row ${isOwn ? "own" : "incoming"} ${
        isHighlighted ? "highlighted" : ""
      }`}
    >
      <div className={`cb-msg-bubble ${isOwn ? "own" : "incoming"}`}>
        {isGroup && !isOwn && message.sender?.name && (
          <div
            className="cb-msg-sender-name"
            style={{ color: getSenderColor(message.sender.name) }}
          >
            {message.sender.name}
          </div>
        )}

        <div className="cb-msg-content">{message.content}</div>

        <div className="cb-msg-meta">
          {isStarred && (
            <Star
              size={12}
              className="cb-star-gold"
              fill="currentColor"
              title="Starred message"
            />
          )}
          <span className="cb-msg-time">{formatMessageTime(message.createdAt)}</span>
          {isOwn && (
            <Ticks
              message={message}
              currentUserId={currentUserId}
              participants={participants}
            />
          )}
        </div>

        <button
          type="button"
          className={`cb-msg-star-action ${isStarred ? "starred" : ""}`}
          onClick={handleStarClick}
          disabled={starring}
          title={isStarred ? "Unstar message" : "Star message"}
          aria-label={isStarred ? "Unstar message" : "Star message"}
        >
          <Star size={14} fill={isStarred ? "currentColor" : "none"} />
        </button>
      </div>
    </div>
  );
});

export default MessageBubble;
