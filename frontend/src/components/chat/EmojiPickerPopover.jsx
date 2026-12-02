const EMOJI_GROUPS = [
  {
    label: "Smileys",
    emojis: [
      "😀", "😃", "😄", "😁", "😅", "😂", "🤣", "😊",
      "😇", "🙂", "😉", "😍", "🥰", "😘", "😋", "😎",
      "🤩", "🥳", "🤔", "😴", "😭", "😤", "😮", "🙏",
    ],
  },
  {
    label: "Gestures & Symbols",
    emojis: [
      "👍", "👎", "👏", "🙌", "🤝", "✌️", "🤞", "💪",
      "❤️", "🧡", "💛", "💚", "💙", "🔥", "✨", "🎉",
      "🚀", "⭐", "✅", "❌", "💡", "📌", "☕", "💻",
    ],
  },
];

export default function EmojiPickerPopover({ onSelect }) {
  return (
    <div className="cb-emoji-popover" role="dialog" aria-label="Emoji picker">
      {EMOJI_GROUPS.map((group) => (
        <div key={group.label} className="cb-emoji-group">
          <span className="cb-emoji-label">{group.label}</span>
          <div className="cb-emoji-grid">
            {group.emojis.map((emoji) => (
              <button
                key={emoji}
                type="button"
                className="cb-emoji-btn"
                onClick={() => onSelect(emoji)}
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
