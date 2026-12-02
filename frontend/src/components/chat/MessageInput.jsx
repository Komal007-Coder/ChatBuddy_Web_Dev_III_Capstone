import { useEffect, useRef, useState } from "react";
import { Send, Smile } from "lucide-react";
import { useChat } from "../../context/ChatContext";
import { useSocket } from "../../context/SocketContext";
import { useToast } from "../../context/ToastContext";
import EmojiPickerPopover from "./EmojiPickerPopover";

export default function MessageInput({ chatId }) {
  const { sendMessage } = useChat();
  const { socket, isConnected } = useSocket();
  const { showToast } = useToast();

  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);

  const isTypingRef = useRef(false);
  const lastTypingEmitRef = useRef(0);
  const stopTypingTimeoutRef = useRef(null);
  const emojiContainerRef = useRef(null);
  const inputRef = useRef(null);

  const emitStopTyping = () => {
    if (stopTypingTimeoutRef.current) {
      clearTimeout(stopTypingTimeoutRef.current);
      stopTypingTimeoutRef.current = null;
    }
    if (isTypingRef.current && socket && isConnected && chatId) {
      socket.emit("typing:stop", { chatId });
      isTypingRef.current = false;
    }
  };

  useEffect(() => {
    setText("");
    setShowEmoji(false);
    isTypingRef.current = false;
    return () => {
      emitStopTyping();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatId]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (
        emojiContainerRef.current &&
        !emojiContainerRef.current.contains(e.target)
      ) {
        setShowEmoji(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleChange = (e) => {
    const value = e.target.value;
    setText(value);

    if (!socket || !isConnected || !chatId) return;

    if (!value.trim()) {
      emitStopTyping();
      return;
    }

    const now = Date.now();
    if (!isTypingRef.current || now - lastTypingEmitRef.current > 2000) {
      socket.emit("typing:start", { chatId });
      isTypingRef.current = true;
      lastTypingEmitRef.current = now;
    }

    if (stopTypingTimeoutRef.current) {
      clearTimeout(stopTypingTimeoutRef.current);
    }
    stopTypingTimeoutRef.current = setTimeout(() => {
      emitStopTyping();
    }, 1500);
  };

  const handleSend = async (e) => {
    if (e) e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || sending || !chatId) return;

    setSending(true);
    emitStopTyping();
    setShowEmoji(false);

    try {
      await sendMessage(chatId, trimmed);
      setText("");
      inputRef.current?.focus();
    } catch (err) {
      showToast(err.message || "Failed to send message.", "error");
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleEmojiSelect = (emoji) => {
    setText((prev) => `${prev}${emoji}`);
    inputRef.current?.focus();
  };

  return (
    <form className="cb-message-input-bar" onSubmit={handleSend}>
      <div className="cb-emoji-anchor" ref={emojiContainerRef}>
        <button
          type="button"
          className={`cb-icon-btn ${showEmoji ? "active" : ""}`}
          onClick={() => setShowEmoji((prev) => !prev)}
          title="Insert emoji"
          aria-label="Insert emoji"
        >
          <Smile size={22} />
        </button>
        {showEmoji && <EmojiPickerPopover onSelect={handleEmojiSelect} />}
      </div>

      <textarea
        ref={inputRef}
        className="cb-message-textarea"
        placeholder="Type a message..."
        rows={1}
        value={text}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        maxLength={4000}
      />

      <button
        type="submit"
        className="cb-send-btn"
        disabled={!text.trim() || sending}
        title="Send message"
        aria-label="Send message"
      >
        <Send size={19} />
      </button>
    </form>
  );
}
