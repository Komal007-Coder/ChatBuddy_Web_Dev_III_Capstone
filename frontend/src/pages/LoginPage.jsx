import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import ChatBuddyLogo from "../assets/ChatBuddyLogo";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { validateEmail, validatePassword } from "../utils/validators";

export default function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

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
      const data = await login({ email: email.trim(), password });
      showToast(`Welcome back, ${data.user.name}!`, "success");
      navigate(data.user.role === "admin" ? "/admin" : "/", { replace: true });
    } catch (err) {
      setError(err.message || "Invalid email or password.");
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
            Sign in to continue your real-time conversations
          </p>
        </div>

        {error && (
          <div className="cb-auth-alert error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="cb-auth-form" noValidate>
          <div className="cb-auth-field">
            <label htmlFor="loginEmail">Email Address</label>
            <div className="cb-input-icon-wrap">
              <Mail size={17} />
              <input
                id="loginEmail"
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
            <label htmlFor="loginPassword">Password</label>
            <div className="cb-input-icon-wrap">
              <Lock size={17} />
              <input
                id="loginPassword"
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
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

          <button
            type="submit"
            className="cb-btn cb-btn-primary cb-btn-block"
            disabled={submitting}
          >
            {submitting ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <div className="cb-auth-footer">
          <span>Don&apos;t have an account?</span>
          <Link to="/register">Create Account</Link>
        </div>
      </div>
    </div>
  );
}
