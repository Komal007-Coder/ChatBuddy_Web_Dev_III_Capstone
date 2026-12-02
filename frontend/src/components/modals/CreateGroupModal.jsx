import { useEffect, useState } from "react";
import { Check, Search, Users, X } from "lucide-react";
import { usersApi } from "../../services/api";
import { useChat } from "../../context/ChatContext";
import { useToast } from "../../context/ToastContext";
import useDebounce from "../../hooks/useDebounce";
import Avatar from "../common/Avatar";

export default function CreateGroupModal({ isOpen, onClose }) {
  const { createGroup } = useChat();
  const { showToast } = useToast();

  const [chatName, setChatName] = useState("");
  const [groupDescription, setGroupDescription] = useState("");
  const [groupPicture, setGroupPicture] = useState("");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 250);
  const [users, setUsers] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;

    const loadUsers = async () => {
      setLoadingUsers(true);
      try {
        const res = debouncedSearch.trim()
          ? await usersApi.search(debouncedSearch.trim())
          : await usersApi.getAll(40);
        if (active) setUsers(res.users || []);
      } catch (err) {
        if (active) showToast(err.message || "Failed to load users.", "error");
      } finally {
        if (active) setLoadingUsers(false);
      }
    };

    loadUsers();
    return () => {
      active = false;
    };
  }, [isOpen, debouncedSearch, showToast]);

  if (!isOpen) return null;

  const toggleMember = (userId) => {
    setSelectedIds((prev) =>
      prev.includes(userId)
        ? prev.filter((id) => id !== userId)
        : [...prev, userId]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (chatName.trim().length < 2) {
      showToast("Group name must be at least 2 characters.", "error");
      return;
    }
    if (selectedIds.length < 1) {
      showToast("Please select at least 1 member.", "error");
      return;
    }

    setSubmitting(true);
    try {
      await createGroup({
        chatName: chatName.trim(),
        groupDescription: groupDescription.trim(),
        groupPicture: groupPicture.trim(),
        participants: selectedIds,
      });
      showToast("Group created!", "success");
      setChatName("");
      setGroupDescription("");
      setGroupPicture("");
      setSelectedIds([]);
      setSearch("");
      onClose();
    } catch (err) {
      showToast(err.message || "Failed to create group.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="cb-modal-backdrop" onClick={onClose}>
      <div className="cb-modal cb-modal-lg" onClick={(e) => e.stopPropagation()}>
        <div className="cb-modal-header">
          <div className="cb-modal-title-row">
            <Users size={20} className="cb-text-accent" />
            <h3>Create New Group</h3>
          </div>
          <button type="button" className="cb-icon-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="cb-modal-form">
          <div className="cb-form-group">
            <label htmlFor="groupName">Group Name *</label>
            <input
              id="groupName"
              type="text"
              placeholder="e.g., B.Tech Project Team"
              value={chatName}
              onChange={(e) => setChatName(e.target.value)}
              maxLength={80}
              required
            />
          </div>

          <div className="cb-form-row-2">
            <div className="cb-form-group">
              <label htmlFor="groupDesc">Description (optional)</label>
              <input
                id="groupDesc"
                type="text"
                placeholder="What's this group about?"
                value={groupDescription}
                onChange={(e) => setGroupDescription(e.target.value)}
                maxLength={250}
              />
            </div>

            <div className="cb-form-group">
              <label htmlFor="groupPic">Group Picture URL (optional)</label>
              <input
                id="groupPic"
                type="url"
                placeholder="https://..."
                value={groupPicture}
                onChange={(e) => setGroupPicture(e.target.value)}
              />
            </div>
          </div>

          <div className="cb-form-group">
            <label>
              Select Members ({selectedIds.length} selected)
            </label>
            <div className="cb-modal-search">
              <Search size={16} />
              <input
                type="text"
                placeholder="Search users to add..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="cb-modal-list cb-modal-list-compact">
            {loadingUsers ? (
              <div className="cb-empty-inline">Loading users...</div>
            ) : users.length === 0 ? (
              <div className="cb-empty-inline">No users found.</div>
            ) : (
              users.map((u) => {
                const isSelected = selectedIds.includes(u._id);
                return (
                  <button
                    key={u._id}
                    type="button"
                    className={`cb-modal-user-row ${isSelected ? "selected" : ""}`}
                    onClick={() => toggleMember(u._id)}
                  >
                    <Avatar src={u.profilePicture} name={u.name} size={38} />
                    <div className="cb-modal-user-meta">
                      <span className="cb-user-name">{u.name}</span>
                      <span className="cb-user-sub">{u.email}</span>
                    </div>
                    <span className={`cb-check-circle ${isSelected ? "checked" : ""}`}>
                      {isSelected && <Check size={14} />}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          <div className="cb-modal-footer">
            <button
              type="button"
              className="cb-btn cb-btn-ghost"
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="cb-btn cb-btn-primary"
              disabled={submitting}
            >
              {submitting ? "Creating..." : "Create Group"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
