const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const ACCESS_TOKEN_KEY = "chatbuddy_access_token";
const REFRESH_TOKEN_KEY = "chatbuddy_refresh_token";

export const getAccessToken = () => localStorage.getItem(ACCESS_TOKEN_KEY);
export const getRefreshToken = () => localStorage.getItem(REFRESH_TOKEN_KEY);

export const setTokens = (accessToken, refreshToken) => {
  if (accessToken) localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  if (refreshToken) localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
};

export const clearTokens = () => {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
};

let onSessionExpiredCallback = null;
export const setOnSessionExpired = (cb) => {
  onSessionExpiredCallback = cb;
};

let refreshPromise = null;

export const refreshSessionToken = async () => {
  if (refreshPromise) {
    return refreshPromise;
  }

  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    clearTokens();
    if (onSessionExpiredCallback) onSessionExpiredCallback();
    throw new Error("No refresh token available.");
  }

  refreshPromise = (async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ refreshToken }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        clearTokens();
        if (onSessionExpiredCallback) onSessionExpiredCallback();
        throw new Error(data.message || "Session expired. Please log in again.");
      }

      setTokens(data.accessToken, data.refreshToken);
      return data;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
};

export const apiRequest = async (endpoint, options = {}, _retry = false) => {
  const { body, headers = {}, skipAuth = false, ...rest } = options;

  const requestHeaders = {
    "Content-Type": "application/json",
    ...headers,
  };

  if (!skipAuth) {
    const token = getAccessToken();
    if (token) {
      requestHeaders.Authorization = `Bearer ${token}`;
    }
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...rest,
      headers: requestHeaders,
      credentials: "include",
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (networkErr) {
    throw new Error(
      "Unable to reach ChatBuddy server. Please check your connection."
    );
  }

  const data = await response.json().catch(() => ({}));

  if (
    response.status === 401 &&
    !skipAuth &&
    !_retry &&
    (data.code === "TOKEN_EXPIRED" || getRefreshToken())
  ) {
    await refreshSessionToken();
    return apiRequest(endpoint, options, true);
  }

  if (!response.ok) {
    const error = new Error(data.message || "Request failed.");
    error.status = response.status;
    error.code = data.code;
    throw error;
  }

  return data;
};

export const authApi = {
  register: (payload) =>
    apiRequest("/auth/register", {
      method: "POST",
      body: payload,
      skipAuth: true,
    }),
  login: (payload) =>
    apiRequest("/auth/login", {
      method: "POST",
      body: payload,
      skipAuth: true,
    }),
  logout: (refreshToken) =>
    apiRequest("/auth/logout", {
      method: "POST",
      body: { refreshToken },
      skipAuth: true,
    }),
  me: () => apiRequest("/auth/me"),
};

export const usersApi = {
  getAll: (limit = 50) => apiRequest(`/users?limit=${limit}`),
  search: (q) => apiRequest(`/users/search?q=${encodeURIComponent(q)}`),
  getById: (id) => apiRequest(`/users/${id}`),
  updateProfile: (payload) =>
    apiRequest("/users/profile", { method: "PATCH", body: payload }),
};

export const chatsApi = {
  accessPrivate: (userId) =>
    apiRequest("/chats", { method: "POST", body: { userId } }),
  getAll: () => apiRequest("/chats"),
  getById: (chatId) => apiRequest(`/chats/${chatId}`),
  createGroup: (payload) =>
    apiRequest("/chats/group", { method: "POST", body: payload }),
  updateGroup: (chatId, payload) =>
    apiRequest(`/chats/${chatId}`, { method: "PATCH", body: payload }),
  addMembers: (chatId, userIds) =>
    apiRequest(`/chats/${chatId}/members`, {
      method: "POST",
      body: { userIds },
    }),
  removeMember: (chatId, userId) =>
    apiRequest(`/chats/${chatId}/members/${userId}`, {
      method: "DELETE",
    }),
};

export const messagesApi = {
  send: (payload) =>
    apiRequest("/messages", { method: "POST", body: payload }),
  getByChat: (chatId, page = 1, limit = 50) =>
    apiRequest(`/messages/${chatId}?page=${page}&limit=${limit}`),
  markSeen: (messageId) =>
    apiRequest(`/messages/${messageId}/seen`, { method: "PATCH" }),
  toggleStar: (messageId) =>
    apiRequest(`/messages/${messageId}/star`, { method: "PATCH" }),
  getStarred: (chatId = "") =>
    apiRequest(
      chatId
        ? `/messages/starred?chatId=${encodeURIComponent(chatId)}`
        : "/messages/starred"
    ),
  searchInChat: (chatId, q, page = 1, limit = 20) =>
    apiRequest(
      `/messages/search/${chatId}?q=${encodeURIComponent(q)}&page=${page}&limit=${limit}`
    ),
};

export const adminApi = {
  getDashboard: () => apiRequest("/admin/dashboard"),
  getUsers: ({ search = "", role = "", status = "", page = 1, limit = 15 } = {}) => {
    const params = new URLSearchParams({
      search,
      role,
      status,
      page: String(page),
      limit: String(limit),
    });
    return apiRequest(`/admin/users?${params.toString()}`);
  },
  updateUserStatus: (userId, isActive) =>
    apiRequest(`/admin/users/${userId}/status`, {
      method: "PATCH",
      body: { isActive },
    }),
  deleteUser: (userId) =>
    apiRequest(`/admin/users/${userId}`, { method: "DELETE" }),
};
