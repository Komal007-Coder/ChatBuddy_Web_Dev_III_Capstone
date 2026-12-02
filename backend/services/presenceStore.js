/**
 * Tracks active Socket.IO connections per userId so multiple browser tabs
 * for the same user are handled accurately.
 */
const userSocketsMap = new Map();

let ioInstance = null;

const setIO = (io) => {
  ioInstance = io;
};

const getIO = () => ioInstance;

const addUserSocket = (userId, socketId) => {
  const key = userId.toString();
  let sockets = userSocketsMap.get(key);
  const wasOffline = !sockets || sockets.size === 0;
  if (!sockets) {
    sockets = new Set();
    userSocketsMap.set(key, sockets);
  }
  sockets.add(socketId);
  return wasOffline;
};

const removeUserSocket = (userId, socketId) => {
  const key = userId.toString();
  const sockets = userSocketsMap.get(key);
  if (!sockets) {
    return false;
  }
  sockets.delete(socketId);
  if (sockets.size === 0) {
    userSocketsMap.delete(key);
    return true;
  }
  return false;
};

const isUserOnline = (userId) => {
  const sockets = userSocketsMap.get(userId.toString());
  return Boolean(sockets && sockets.size > 0);
};

const getOnlineUserIds = () => {
  return Array.from(userSocketsMap.keys());
};

const getUserSocketIds = (userId) => {
  const sockets = userSocketsMap.get(userId.toString());
  return sockets ? Array.from(sockets) : [];
};

module.exports = {
  setIO,
  getIO,
  addUserSocket,
  removeUserSocket,
  isUserOnline,
  getOnlineUserIds,
  getUserSocketIds,
};
