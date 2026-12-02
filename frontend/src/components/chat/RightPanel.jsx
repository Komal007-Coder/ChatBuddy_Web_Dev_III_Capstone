import { useEffect, useState } from "react";
import {
  Check,
  Edit3,
  Image as ImageIcon,
  LogOut,
  ShieldCheck,
  Star,
  UserMinus,
  UserPlus,
  X,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useChat } from "../../context/ChatContext";
import { useSocket } from "../../context/SocketContext";
import { useToast } from "../../context/ToastContext";
import { messagesApi, usersApi } from "../../services/api";
import { formatLastSeen, formatMessageTime } from "../../utils/formatTime";
import { getChatDisplayInfo } from "../../utils/validators";
import Avatar from "../common/Avatar";

export default function RightPanel() {
  const { user } = useAuth();
  const {
    activeChat,
    showRightPanel,
    setShowRightPanel,
    updateGroup,
    addGroupMembers,
    removeGroupMember,
    jumpToMessage,
  } = useChat();
  const { isUserOnline } = useSocket();
  const { showToast } = useToast();

  const [starredInChat, setStarredInChat] = useState([]);
  const [editingGroup, setEditingGroup] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [groupDesc, setGroupDesc] = useState("");
  const [showAddMember, setShowAddMember] = useState(false);
  const [availableUsers, setAvailableUsers] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!showRightPanel || !activeChat) return;

    setEditingGroup(false);
    setShowAddMember(false);
    setGroupName(activeChat.chatName || "");
    setGroupDesc(activeChat.groupDescription || "");

    let active = true;
    messagesApi
      .getStarred(activeChat._id)
      .then((res) => {
        if (active) setStarredInChat(res.messages || []);
      })
      .catch(() => {
        if (active) setStarredInChat([]);
      });

    return () => {
      active = false;
    };
  }, [showRightPanel, activeChat]);

  if (!showRightPanel || !activeChat) return null;

  const info = getChatDisplayInfo(activeChat, user?._id);
  const isGroupAdmin =
    info.isGroup &&
    (activeChat.groupAdmin || []).some(
      (a) => (a._id || a).toString() === user?._id
    );

  const handleSaveGroup = async (e) => {
    e.preventDefault();
    if (groupName.trim().length < 2) {
      showToast("Group name must be at least 2 characters.", "error");
      return;
    }
    setSaving(true);
    try {
      await updateGroup(activeChat._id, {
        chatName: groupName.trim(),
        groupDescription: groupDesc.trim(),
      });
      setEditingGroup(false);
      showToast("Group details updated.", "success");
    } catch (err) {
      showToast(err.message || "Failed to update group.", "error");
    } finally {
      setSaving(false);
    }
  };

  const openAddMembers = async () => {
    setShowAddMember((prev) => !prev);
    try {
      const res = await usersApi.getAll(50);
      const memberIds = new Set(
        (activeChat.participants || []).map((p) => p._id)
      );
      setAvailableUsers((res.users || []).filter((u) => !memberIds.has(u._id)));
    } catch (err) {
      showToast(err.message || "Failed to load users.", "error");
    }
  };

  const handleAddSingleMember = async (targetUserId) => {
    try {
      await addGroupMembers(activeChat._id, [targetUserId]);
      setAvailableUsers((prev) => prev.filter((u) => u._id !== targetUserId));
      showToast("Member added to group.", "success");
    } catch (err) {
      showToast(err.message || "Failed to add member.", "error");
    }
  };

  const handleRemoveMember = async (targetUserId) => {
    try {
      await removeGroupMember(activeChat._id, targetUserId);
      showToast(
        targetUserId === user?._id ? "Left group." : "Member removed.",
        "info"
      );
    } catch (err) {
      showToast(err.message || "Failed to update group membership.", "error");
    }
  };

  const handleToggleAdmin = async (memberId, currentlyAdmin) => {
    try {
      await updateGroup(
        activeChat._id,
        currentlyAdmin ? { demoteUserId: memberId } : { promoteUserId: memberId }
      );
      showToast(
        currentlyAdmin ? "Admin role removed." : "Promoted to group admin.",
        "success"
      );
    } catch (err) {
      showToast(err.message || "Could not update admin role.", "error");
    }
  };

  return (
    <aside className="cb-right-panel">
      <div className="cb-right-header">
        <h3>{info.isGroup ? "Group Info" : "Contact Info"}</h3>
        <button
          type="button"
          className="cb-icon-btn"
          onClick={() => setShowRightPanel(false)}
          aria-label="Close info panel"
        >
          <X size={20} />
        </button>
      </div>

      <div className="cb-right-scroll">
        <div className="cb-right-hero">
          <Avatar
            src={info.avatar}
            name={info.title}
            size={84}
            isGroup={info.isGroup}
            showStatus={!info.isGroup}
            isOnline={!info.isGroup && info.otherUser ? isUserOnline(info.otherUser._id) : false}
          />
          <h4>{info.title}</h4>
          <p className="cb-right-sub">
            {info.isGroup
              ? `Group · ${activeChat.participants?.length || 0} members`
              : isUserOnline(info.otherUser?._id)
              ? "Online"
              : formatLastSeen(info.otherUser?.lastSeen)}
          </p>
        </div>

        {!info.isGroup && info.otherUser && (
          <div className="cb-right-card">
            <span className="cb-right-label">About</span>
            <p className="cb-right-value">
              {info.otherUser.about || "Hey there! I am using ChatBuddy."}
            </p>
            <span className="cb-right-label" style={{ marginTop: 12 }}>
              Email
            </span>
            <p className="cb-right-value">{info.otherUser.email}</p>
          </div>
        )}

        {info.isGroup && (
          <div className="cb-right-card">
            <div className="cb-right-card-head">
              <span className="cb-right-label">Group Details</span>
              {isGroupAdmin && !editingGroup && (
                <button
                  type="button"
                  className="cb-text-btn"
                  onClick={() => setEditingGroup(true)}
                >
                  <Edit3 size={14} /> Edit
                </button>
              )}
            </div>

            {editingGroup ? (
              <form onSubmit={handleSaveGroup} className="cb-inline-edit-form">
                <input
                  type="text"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="Group name"
                  required
                />
                <input
                  type="text"
                  value={groupDesc}
                  onChange={(e) => setGroupDesc(e.target.value)}
                  placeholder="Group description"
                />
                <div className="cb-inline-edit-actions">
                  <button
                    type="button"
                    className="cb-btn cb-btn-ghost cb-btn-sm"
                    onClick={() => setEditingGroup(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="cb-btn cb-btn-primary cb-btn-sm"
                    disabled={saving}
                  >
                    <Check size={14} /> Save
                  </button>
                </div>
              </form>
            ) : (
              <p className="cb-right-value">
                {activeChat.groupDescription || "No group description added."}
              </p>
            )}
          </div>
        )}

        {info.isGroup && (
          <div className="cb-right-card">
            <div className="cb-right-card-head">
              <span className="cb-right-label">
                Members ({activeChat.participants?.length || 0})
              </span>
              {isGroupAdmin && (
                <button
                  type="button"
                  className="cb-text-btn"
                  onClick={openAddMembers}
                >
                  <UserPlus size={14} /> Add
                </button>
              )}
            </div>

            {showAddMember && (
              <div className="cb-add-member-box">
                {availableUsers.length === 0 ? (
                  <p className="cb-muted-small">All active users are already in this group.</p>
                ) : (
                  availableUsers.map((u) => (
                    <div key={u._id} className="cb-member-row">
                      <Avatar src={u.profilePicture} name={u.name} size={30} />
                      <span className="cb-member-name">{u.name}</span>
                      <button
                        type="button"
                        className="cb-pill-mini"
                        onClick={() => handleAddSingleMember(u._id)}
                      >
                        + Add
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}

            <div className="cb-members-list">
              {(activeChat.participants || []).map((member) => {
                const isMemberAdmin = (activeChat.groupAdmin || []).some(
                  (a) => (a._id || a).toString() === member._id
                );
                const isSelf = member._id === user?._id;
                return (
                  <div key={member._id} className="cb-member-row">
                    <Avatar
                      src={member.profilePicture}
                      name={member.name}
                      size={34}
                      showStatus
                      isOnline={isUserOnline(member._id)}
                    />
                    <div className="cb-member-info">
                      <span className="cb-member-name">
                        {member.name} {isSelf ? "(You)" : ""}
                      </span>
                      {isMemberAdmin && (
                        <span className="cb-admin-tag">Group Admin</span>
                      )}
                    </div>

                    {isGroupAdmin && !isSelf && (
                      <div className="cb-member-actions">
                        <button
                          type="button"
                          className="cb-icon-btn-sm"
                          title={isMemberAdmin ? "Remove admin" : "Make admin"}
                          onClick={() =>
                            handleToggleAdmin(member._id, isMemberAdmin)
                          }
                        >
                          <ShieldCheck size={15} />
                        </button>
                        <button
                          type="button"
                          className="cb-icon-btn-sm danger"
                          title="Remove member"
                          onClick={() => handleRemoveMember(member._id)}
                        >
                          <UserMinus size={15} />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              className="cb-leave-group-btn"
              onClick={() => handleRemoveMember(user?._id)}
            >
              <LogOut size={15} /> Leave Group
            </button>
          </div>
        )}

        <div className="cb-right-card">
          <div className="cb-right-card-head">
            <span className="cb-right-label">
              <Star size={13} className="cb-star-gold" fill="currentColor" />{" "}
              Starred in this chat ({starredInChat.length})
            </span>
          </div>
          {starredInChat.length === 0 ? (
            <p className="cb-muted-small">No starred messages in this conversation.</p>
          ) : (
            <div className="cb-right-starred-list">
              {starredInChat.slice(0, 6).map((msg) => (
                <button
                  key={msg._id}
                  type="button"
                  className="cb-right-starred-item"
                  onClick={() => jumpToMessage(activeChat._id, msg._id)}
                >
                  <div className="cb-right-starred-meta">
                    <strong>
                      {msg.sender?._id === user?._id ? "You" : msg.sender?.name}
                    </strong>
                    <span>{formatMessageTime(msg.createdAt)}</span>
                  </div>
                  <p>{msg.content}</p>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="cb-right-card">
          <span className="cb-right-label">Shared Media &amp; Docs</span>
          <div className="cb-shared-media-placeholder">
            <ImageIcon size={22} />
            <span>No shared media files yet</span>
          </div>
        </div>
      </div>
    </aside>
  );
}
