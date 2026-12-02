import { useEffect, useState } from "react";
import { Search, X, MessageSquarePlus } from "lucide-react";
import { usersApi } from "../../services/api";
import { useChat } from "../../context/ChatContext";
import { useSocket } from "../../context/SocketContext";
import { useToast } from "../../context/ToastContext";
import useDebounce from "../../hooks/useDebounce";
import Avatar from "../common/Avatar";

export default function NewChatModal({ isOpen, onClose }) {
  const { startPrivateChat } = useChat();
  const { isUserOnline } = useSocket();
  const { showToast } = useToast();

  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounce(query, 250);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [creatingId, setCreatingId] = useState(null);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;

    const loadUsers = async () => {
      setLoading(true);
      try {
        const res = debouncedQuery.trim()
          ? await usersApi.search(debouncedQuery.trim())
          : await usersApi.getAll(30);
        if (active) setUsers(res.users || []);
      } catch (err) {
        if (active) showToast(err.message || "Failed to fetch users.", "error");
      } finally {
        if (active) setLoading(false);
      }
    };

    loadUsers();
    return () => {
      active = false;
    };
  }, [isOpen, debouncedQuery, showToast]);

  if (!isOpen) return null;

  const handleSelectUser = async (targetUser) => {
    if (creatingId) return;
    setCreatingId(targetUser._id);
    try {
      await startPrivateChat(targetUser._id);
      onClose();
    } catch (err) {
      showToast(err.message || "Could not start chat.", "error");
    } finally {
      setCreatingId(null);
    }
  };

  return (
    <div className="cb-modal-backdrop" onClick={onClose}>
      <div className="cb-modal" onClick={(e) => e.stopPropagation()}>
        <div className="cb-modal-header">
          <div className="cb-modal-title-row">
            <MessageSquarePlus size={20} className="cb-text-accent" />
            <h3>New Conversation</h3>
          </div>
          <button type="button" className="cb-icon-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="cb-modal-search">
          <Search size={16} />
          <input
            type="text"
            placeholder="Search registered users by name or email..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
        </div>

        <div className="cb-modal-list">
          {loading ? (
            <div className="cb-empty-inline">Searching users...</div>
          ) : users.length === 0 ? (
            <div className="cb-empty-inline">No matching users found.</div>
          ) : (
            users.map((u) => (
              <button
                key={u._id}
                type="button"
                className="cb-modal-user-row"
                disabled={creatingId === u._id}
                onClick={() => handleSelectUser(u)}
              >
                <Avatar
                  src={u.profilePicture}
                  name={u.name}
                  size={42}
                  showStatus
                  isOnline={isUserOnline(u._id)}
                />
                <div className="cb-modal-user-meta">
                  <span className="cb-user-name">{u.name}</span>
                  <span className="cb-user-sub">{u.about || u.email}</span>
                </div>
                <span className="cb-pill-action">
                  {creatingId === u._id ? "Opening..." : "Chat"}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
