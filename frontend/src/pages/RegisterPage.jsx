import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Eye, EyeOff, Image as ImageIcon, Lock, Mail, User } from "lucide-react";
import ChatBuddyLogo from "../assets/ChatBuddyLogo";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import {
  validateEmail,
  validateName,
  validatePassword,
} from "../utils/validators";

export default function RegisterPage() {
  const { isAuthenticated, register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [profilePicture, setProfilePicture] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const nameErr = validateName(name);
    if (nameErr) {
      setError(nameErr);
      return;
    }

    const emailErr = validateEmail(email);
    if (emailErr) {
      setError(emailErr);
      return;
    }

    const passErr = validatePassword(password);
    if (passErr) {
      setError(passErr);
      return;
    }

    setSubmitting(true);
    try {
      await register({
        name: name.trim(),
        email: email.trim(),
        password,
        profilePicture: profilePicture.trim(),
      });
      showToast("Account created! Welcome to ChatBuddy.", "success");
      navigate("/", { replace: true });
    } catch (err) {
      setError(err.message || "Registration failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="cb-auth-page">
      <div className="cb-auth-banner" />
      <div className="cb-auth-card">
        <div className="cb-auth-brand">
          <ChatBuddyLogo size={46} showText />
          <p className="cb-auth-subtitle">
            Create your ChatBuddy account to start chatting live
          </p>
        </div>

        {error && (
          <div className="cb-auth-alert error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="cb-auth-form" noValidate>
          <div className="cb-auth-field">
            <label htmlFor="regName">Full Name</label>
            <div className="cb-input-icon-wrap">
              <User size={17} />
              <input
                id="regName"
                type="text"
                placeholder="Aarav Sharma"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                required
              />
            </div>
          </div>

          <div className="cb-auth-field">
            <label htmlFor="regEmail">Email Address</label>
            <div className="cb-input-icon-wrap">
              <Mail size={17} />
              <input
                id="regEmail"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </div>
          </div>

          <div className="cb-auth-field">
            <label htmlFor="regPassword">Password</label>
            <div className="cb-input-icon-wrap">
              <Lock size={17} />
              <input
                id="regPassword"
                type={showPassword ? "text" : "password"}
                placeholder="Minimum 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                required
              />
              <button
                type="button"
                className="cb-pass-toggle"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>

          <div className="cb-auth-field">
            <label htmlFor="regPic">Profile Picture URL (optional)</label>
            <div className="cb-input-icon-wrap">
              <ImageIcon size={17} />
              <input
                id="regPic"
                type="url"
                placeholder="https://example.com/photo.jpg"
                value={profilePicture}
                onChange={(e) => setProfilePicture(e.target.value)}
              />
            </div>
          </div>

          <button
            type="submit"
            className="cb-btn cb-btn-primary cb-btn-block"
            disabled={submitting}
          >
            {submitting ? "Creating Account..." : "Create Account"}
          </button>
        </form>

        <div className="cb-auth-footer">
          <span>Already have an account?</span>
          <Link to="/login">Sign In</Link>
        </div>
      </div>
    </div>
  );
}
