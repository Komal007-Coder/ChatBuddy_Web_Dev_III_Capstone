import { useEffect, useState } from "react";
import { UserCog, X } from "lucide-react";
import { usersApi } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import Avatar from "../common/Avatar";

export default function ProfileModal({ isOpen, onClose }) {
  const { user, updateUserState } = useAuth();
  const { showToast } = useToast();

  const [name, setName] = useState("");
  const [about, setAbout] = useState("");
  const [profilePicture, setProfilePicture] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen && user) {
      setName(user.name || "");
      setAbout(user.about || "");
      setProfilePicture(user.profilePicture || "");
    }
  }, [isOpen, user]);

  if (!isOpen || !user) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      showToast("Name must be at least 2 characters.", "error");
      return;
    }

    setSaving(true);
    try {
      const res = await usersApi.updateProfile({
        name: name.trim(),
        about: about.trim(),
        profilePicture: profilePicture.trim(),
      });
      updateUserState(res.user);
      showToast("Profile updated successfully!", "success");
      onClose();
    } catch (err) {
      showToast(err.message || "Failed to update profile.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="cb-modal-backdrop" onClick={onClose}>
      <div className="cb-modal" onClick={(e) => e.stopPropagation()}>
        <div className="cb-modal-header">
          <div className="cb-modal-title-row">
            <UserCog size={20} className="cb-text-accent" />
            <h3>Profile & Settings</h3>
          </div>
          <button type="button" className="cb-icon-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="cb-modal-form">
          <div className="cb-profile-preview">
            <Avatar src={profilePicture} name={name || user.name} size={76} />
            <div>
              <p className="cb-profile-email">{user.email}</p>
              <span className="cb-role-badge">{user.role}</span>
            </div>
          </div>

          <div className="cb-form-group">
            <label htmlFor="profileName">Display Name</label>
            <input
              id="profileName"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              minLength={2}
              maxLength={60}
              required
            />
          </div>

          <div className="cb-form-group">
            <label htmlFor="profileAbout">About</label>
            <input
              id="profileAbout"
              type="text"
              value={about}
              onChange={(e) => setAbout(e.target.value)}
              maxLength={140}
              placeholder="Hey there! I am using ChatBuddy."
            />
          </div>

          <div className="cb-form-group">
            <label htmlFor="profilePicUrl">Profile Picture URL</label>
            <input
              id="profilePicUrl"
              type="url"
              value={profilePicture}
              onChange={(e) => setProfilePicture(e.target.value)}
              placeholder="https://example.com/avatar.jpg"
            />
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
              disabled={saving}
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
