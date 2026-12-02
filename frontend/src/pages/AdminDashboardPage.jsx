import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  LogOut,
  RefreshCw,
  Search,
  Shield,
} from "lucide-react";
import ChatBuddyLogo from "../assets/ChatBuddyLogo";
import StatsCards from "../components/admin/StatsCards";
import UserTable from "../components/admin/UserTable";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import useDebounce from "../hooks/useDebounce";
import { adminApi } from "../services/api";

export default function AdminDashboardPage() {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 12,
    total: 0,
    totalPages: 1,
  });

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);

  const [loadingStats, setLoadingStats] = useState(true);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [actionUserId, setActionUserId] = useState(null);

  const loadDashboard = useCallback(async () => {
    setLoadingStats(true);
    try {
      const res = await adminApi.getDashboard();
      setStats(res.stats);
    } catch (err) {
      showToast(err.message || "Failed to load dashboard metrics.", "error");
    } finally {
      setLoadingStats(false);
    }
  }, [showToast]);

  const loadUsers = useCallback(async () => {
    setLoadingUsers(true);
    try {
      const res = await adminApi.getUsers({
        search: debouncedSearch,
        role: roleFilter,
        status: statusFilter,
        page,
        limit: 12,
      });
      setUsers(res.users || []);
      setPagination(
        res.pagination || { page: 1, limit: 12, total: 0, totalPages: 1 }
      );
    } catch (err) {
      showToast(err.message || "Failed to load users.", "error");
    } finally {
      setLoadingUsers(false);
    }
  }, [debouncedSearch, roleFilter, statusFilter, page, showToast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleToggleStatus = async (targetUser) => {
    setActionUserId(targetUser._id);
    try {
      const nextStatus = !targetUser.isActive;
      await adminApi.updateUserStatus(targetUser._id, nextStatus);
      showToast(
        `${targetUser.name} has been ${nextStatus ? "activated" : "deactivated"}.`,
        "success"
      );
      await Promise.all([loadDashboard(), loadUsers()]);
    } catch (err) {
      showToast(err.message || "Failed to update user status.", "error");
    } finally {
      setActionUserId(null);
    }
  };

  const handleDeleteUser = async (targetUser) => {
    const confirmed = window.confirm(
      `Permanently delete ${targetUser.name} (${targetUser.email}) and their private chats? This action cannot be undone.`
    );
    if (!confirmed) return;

    setActionUserId(targetUser._id);
    try {
      await adminApi.deleteUser(targetUser._id);
      showToast(`${targetUser.name} deleted.`, "info");
      await Promise.all([loadDashboard(), loadUsers()]);
    } catch (err) {
      showToast(err.message || "Failed to delete user.", "error");
    } finally {
      setActionUserId(null);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <div className="cb-admin-page">
      <header className="cb-admin-header">
        <div className="cb-admin-brand">
          <ChatBuddyLogo size={36} showText />
          <span className="cb-admin-pill">
            <Shield size={14} /> Admin Dashboard
          </span>
        </div>

        <div className="cb-admin-header-actions">
          <Link to="/" className="cb-btn cb-btn-ghost">
            <ArrowLeft size={16} /> Back to Chats
          </Link>
          <button
            type="button"
            className="cb-btn cb-btn-ghost"
            onClick={() => {
              loadDashboard();
              loadUsers();
            }}
            disabled={loadingStats || loadingUsers}
          >
            <RefreshCw size={16} /> Refresh
          </button>
          <button
            type="button"
            className="cb-btn cb-btn-danger-outline"
            onClick={handleLogout}
          >
            <LogOut size={16} /> Logout
          </button>
        </div>
      </header>

      <div className="cb-admin-container">
        <div className="cb-admin-intro">
          <div>
            <h1>Platform Overview</h1>
            <p>
              Signed in as <strong>{user?.name}</strong> ({user?.email})
            </p>
          </div>
        </div>

        <StatsCards stats={stats} />

        <section className="cb-admin-panel">
          <div className="cb-admin-panel-head">
            <div>
              <h2>Registered Users</h2>
              <p>{pagination.total} total matching accounts</p>
            </div>

            <div className="cb-admin-filters">
              <div className="cb-search-box cb-admin-search">
                <Search size={16} />
                <input
                  type="text"
                  placeholder="Search name or email..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                />
              </div>

              <select
                className="cb-select"
                value={roleFilter}
                onChange={(e) => {
                  setRoleFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All Roles</option>
                <option value="user">Users</option>
                <option value="admin">Admins</option>
              </select>

              <select
                className="cb-select"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All Statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Deactivated</option>
              </select>
            </div>
          </div>

          <UserTable
            users={users}
            currentUserId={user?._id}
            loading={loadingUsers}
            actionUserId={actionUserId}
            onToggleStatus={handleToggleStatus}
            onDeleteUser={handleDeleteUser}
          />

          <div className="cb-pagination-bar">
            <span>
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <div className="cb-pagination-btns">
              <button
                type="button"
                className="cb-btn cb-btn-ghost cb-btn-sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft size={16} /> Prev
              </button>
              <button
                type="button"
                className="cb-btn cb-btn-ghost cb-btn-sm"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
