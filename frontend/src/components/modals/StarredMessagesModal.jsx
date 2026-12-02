import { useEffect, useState } from "react";
import { ArrowUpRight, Star, X } from "lucide-react";
import { messagesApi } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useChat } from "../../context/ChatContext";
import { useToast } from "../../context/ToastContext";
import { formatChatListTime, formatMessageTime } from "../../utils/formatTime";
import { getChatDisplayInfo } from "../../utils/validators";
import Avatar from "../common/Avatar";

export default function StarredMessagesModal({ isOpen, onClose }) {
  const { user } = useAuth();
  const { jumpToMessage, toggleStar } = useChat();
  const { showToast } = useToast();

  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;

    const loadStarred = async () => {
      setLoading(true);
      try {
        const res = await messagesApi.getStarred();
        if (active) setMessages(res.messages || []);
      } catch (err) {
        if (active) showToast(err.message || "Failed to load starred messages.", "error");
      } finally {
        if (active) setLoading(false);
      }
    };

    loadStarred();
    return () => {
      active = false;
    };
  }, [isOpen, showToast]);

  if (!isOpen) return null;

  const handleUnstar = async (messageId) => {
    try {
      await toggleStar(messageId);
      setMessages((prev) => prev.filter((m) => m._id !== messageId));
      showToast("Removed from starred messages.", "info");
    } catch (err) {
      showToast(err.message || "Failed to unstar message.", "error");
    }
  };

  const handleJump = async (msg) => {
    const chatId = msg.chatId?._id || msg.chatId;
    try {
      await jumpToMessage(chatId, msg._id);
      onClose();
    } catch (err) {
      showToast(err.message || "Could not open message.", "error");
    }
  };

  return (
    <div className="cb-modal-backdrop" onClick={onClose}>
      <div className="cb-modal cb-modal-lg" onClick={(e) => e.stopPropagation()}>
        <div className="cb-modal-header">
          <div className="cb-modal-title-row">
            <Star size={20} className="cb-star-gold" fill="currentColor" />
            <h3>Starred Messages</h3>
          </div>
          <button type="button" className="cb-icon-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="cb-modal-list">
          {loading ? (
            <div className="cb-empty-inline">Loading starred messages...</div>
          ) : messages.length === 0 ? (
            <div className="cb-empty-inline">
              No starred messages yet. Hover over any message and click the star icon to save it here.
            </div>
          ) : (
            messages.map((msg) => {
              const chatInfo = getChatDisplayInfo(msg.chatId, user?._id);
              return (
                <div key={msg._id} className="cb-starred-card">
                  <div className="cb-starred-card-top">
                    <div className="cb-starred-sender">
                      <Avatar
                        src={msg.sender?.profilePicture}
                        name={msg.sender?.name}
                        size={30}
                      />
                      <div>
                        <span className="cb-starred-author">
                          {msg.sender?._id === user?._id ? "You" : msg.sender?.name}
                        </span>
                        <span className="cb-starred-chat-name">
                          {" "}
                          in {chatInfo.title}
                        </span>
                      </div>
                    </div>
                    <span className="cb-starred-date">
                      {formatChatListTime(msg.createdAt)} ·{" "}
                      {formatMessageTime(msg.createdAt)}
                    </span>
                  </div>

                  <p className="cb-starred-content">{msg.content}</p>

                  <div className="cb-starred-actions">
                    <button
                      type="button"
                      className="cb-text-btn"
                      onClick={() => handleJump(msg)}
                    >
                      <ArrowUpRight size={14} /> Go to message
                    </button>
                    <button
                      type="button"
                      className="cb-text-btn danger"
                      onClick={() => handleUnstar(msg._id)}
                    >
                      <Star size={14} /> Unstar
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
