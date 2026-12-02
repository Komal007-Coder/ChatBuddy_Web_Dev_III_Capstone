import { useState } from "react";
import { Users } from "lucide-react";

const AVATAR_COLORS = [
  "#00a884",
  "#128c7e",
  "#0284c7",
  "#7c3aed",
  "#db2777",
  "#d97706",
  "#059669",
  "#4f46e5",
];

const getInitials = (name = "") => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "CB";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const pickColor = (name = "") => {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
};

export default function Avatar({
  src = "",
  name = "",
  size = 42,
  isOnline = false,
  isGroup = false,
  showStatus = false,
}) {
  const [imgError, setImgError] = useState(false);

  return (
    <div
      className="cb-avatar-wrap"
      style={{ width: size, height: size, minWidth: size }}
    >
      {src && !imgError ? (
        <img
          src={src}
          alt={name || "Avatar"}
          className="cb-avatar-img"
          onError={() => setImgError(true)}
        />
      ) : (
        <div
          className="cb-avatar-fallback"
          style={{
            backgroundColor: isGroup ? "#0f766e" : pickColor(name),
            fontSize: Math.max(12, Math.round(size * 0.36)),
          }}
        >
          {isGroup && !name ? <Users size={Math.round(size * 0.48)} /> : getInitials(name)}
        </div>
      )}

      {showStatus && (
        <span
          className={`cb-status-dot ${isOnline ? "online" : "offline"}`}
          title={isOnline ? "Online" : "Offline"}
        />
      )}
    </div>
  );
}
