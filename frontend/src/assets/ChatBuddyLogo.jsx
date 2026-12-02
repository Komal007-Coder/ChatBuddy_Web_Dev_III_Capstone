export default function ChatBuddyLogo({ size = 36, showText = false }) {
  return (
    <div className="cb-logo-wrap">
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="ChatBuddy Logo"
      >
        <defs>
          <linearGradient id="cbGrad" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#00a884" />
            <stop offset="100%" stopColor="#075e54" />
          </linearGradient>
        </defs>
        <rect width="48" height="48" rx="14" fill="url(#cbGrad)" />
        <path
          d="M24 11C16.268 11 10 16.596 10 23.5C10 26.57 11.24 29.38 13.3 31.55L11.6 36.8L17.25 34.7C19.3 35.53 21.59 36 24 36C31.732 36 38 30.404 38 23.5C38 16.596 31.732 11 24 11Z"
          fill="white"
          fillOpacity="0.96"
        />
        <circle cx="19" cy="23.5" r="2.1" fill="#00a884" />
        <circle cx="24" cy="23.5" r="2.1" fill="#00a884" />
        <circle cx="29" cy="23.5" r="2.1" fill="#00a884" />
      </svg>
      {showText && <span className="cb-logo-text">ChatBuddy</span>}
    </div>
  );
}
