import { Trash2, UserCheck, UserX } from "lucide-react";
import { formatLastSeen } from "../../utils/formatTime";
import Avatar from "../common/Avatar";

export default function UserTable({
  users,
  currentUserId,
  loading,
  actionUserId,
  onToggleStatus,
  onDeleteUser,
}) {
  if (loading) {
    return (
      <div className="cb-admin-empty">
        <div className="cb-spinner" />
        <p>Loading users...</p>
      </div>
    );
  }

  if (users.length === 0) {
    return (
      <div className="cb-admin-empty">
        <p>No users match the selected filters.</p>
      </div>
    );
  }

  return (
    <div className="cb-table-wrap">
      <table className="cb-admin-table">
        <thead>
          <tr>
            <th>User</th>
            <th>Role</th>
            <th>Account Status</th>
            <th>Presence / Last Seen</th>
            <th>Joined</th>
            <th className="cb-th-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => {
            const isSelf = u._id === currentUserId;
            const busy = actionUserId === u._id;
            return (
              <tr key={u._id}>
                <td>
                  <div className="cb-table-user">
                    <Avatar
                      src={u.profilePicture}
                      name={u.name}
                      size={38}
                      showStatus
                      isOnline={u.isOnline}
                    />
                    <div>
                      <div className="cb-table-name">
                        {u.name} {isSelf && <span className="cb-self-tag">You</span>}
                      </div>
                      <div className="cb-table-email">{u.email}</div>
                    </div>
                  </div>
                </td>
                <td>
                  <span className={`cb-badge role-${u.role}`}>{u.role}</span>
                </td>
                <td>
                  <span
                    className={`cb-badge ${
                      u.isActive ? "status-active" : "status-inactive"
                    }`}
                  >
                    {u.isActive ? "Active" : "Deactivated"}
                  </span>
                </td>
                <td className="cb-table-muted">
                  {u.isOnline ? (
                    <span className="cb-online-text">Online now</span>
                  ) : (
                    formatLastSeen(u.lastSeen)
                  )}
                </td>
                <td className="cb-table-muted">
                  {new Date(u.createdAt).toLocaleDateString()}
                </td>
                <td className="cb-td-right">
                  <div className="cb-table-actions">
                    <button
                      type="button"
                      className={`cb-btn cb-btn-sm ${
                        u.isActive ? "cb-btn-warn" : "cb-btn-primary"
                      }`}
                      disabled={isSelf || busy}
                      onClick={() => onToggleStatus(u)}
                      title={
                        isSelf
                          ? "Cannot modify own status"
                          : u.isActive
                          ? "Deactivate user"
                          : "Activate user"
                      }
                    >
                      {u.isActive ? (
                        <>
                          <UserX size={14} /> Deactivate
                        </>
                      ) : (
                        <>
                          <UserCheck size={14} /> Activate
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      className="cb-btn cb-btn-sm cb-btn-danger"
                      disabled={isSelf || busy}
                      onClick={() => onDeleteUser(u)}
                      title={isSelf ? "Cannot delete own account" : "Delete user"}
                    >
                      <Trash2 size={14} /> Delete
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
