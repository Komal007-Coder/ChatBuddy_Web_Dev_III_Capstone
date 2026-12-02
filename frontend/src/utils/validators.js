export const validateEmail = (email) => {
  if (!email || !email.trim()) return "Email is required.";
  const pattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!pattern.test(email.trim())) return "Please enter a valid email address.";
  return "";
};

export const validatePassword = (password) => {
  if (!password) return "Password is required.";
  if (password.length < 6) return "Password must be at least 6 characters.";
  return "";
};

export const validateName = (name) => {
  if (!name || !name.trim()) return "Full name is required.";
  if (name.trim().length < 2) return "Name must be at least 2 characters.";
  if (name.trim().length > 60) return "Name cannot exceed 60 characters.";
  return "";
};

export const getChatDisplayInfo = (chat, currentUserId) => {
  if (!chat) {
    return {
      title: "Chat",
      subtitle: "",
      avatar: "",
      otherUser: null,
      isGroup: false,
    };
  }

  if (chat.chatType === "group") {
    return {
      title: chat.chatName || "Unnamed Group",
      subtitle: `${chat.participants?.length || 0} members`,
      avatar: chat.groupPicture || "",
      otherUser: null,
      isGroup: true,
    };
  }

  const otherUser =
    chat.participants?.find((p) => p._id !== currentUserId) ||
    chat.participants?.[0] ||
    null;

  return {
    title: otherUser?.name || "ChatBuddy User",
    subtitle: otherUser?.about || "",
    avatar: otherUser?.profilePicture || "",
    otherUser,
    isGroup: false,
  };
};
