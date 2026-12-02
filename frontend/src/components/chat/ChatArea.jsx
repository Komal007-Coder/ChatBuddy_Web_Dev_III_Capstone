import { Fragment, useEffect, useRef, useState } from "react";
import { Lock, Search, X } from "lucide-react";
import ChatBuddyLogo from "../../assets/ChatBuddyLogo";
import { useAuth } from "../../context/AuthContext";
import { useChat } from "../../context/ChatContext";
import { useToast } from "../../context/ToastContext";
import useDebounce from "../../hooks/useDebounce";
import { messagesApi } from "../../services/api";
import { formatDateDivider, formatMessageTime } from "../../utils/formatTime";
import ChatHeader from "./ChatHeader";
import MessageBubble from "./MessageBubble";
import MessageInput from "./MessageInput";

export default function ChatArea() {
  const { user } = useAuth();
  const {
    activeChat,
    activeMessages,
    activePagination,
    loadingMessages,
    typingByChat,
    highlightedMessageId,
    loadOlderMessages,
    toggleStar,
    jumpToMessage,
  } = useChat();
  const { showToast } = useToast();

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedQuery = useDebounce(searchQuery, 300);
  const [searchResults, setSearchResults] = useState([]);
  const [searchPagination, setSearchPagination] = useState({
    page: 1,
    total: 0,
    hasMore: false,
  });
  const [searching, setSearching] = useState(false);

  const messagesEndRef = useRef(null);
  const messageRefs = useRef({});
  const lastChatIdRef = useRef(null);
  const prevLengthRef = useRef(0);

  useEffect(() => {
    setSearchOpen(false);
    setSearchQuery("");
    setSearchResults([]);
    prevLengthRef.current = 0;
  }, [activeChat?._id]);

  // Auto-scroll to bottom on chat open or new incoming/outgoing message
  useEffect(() => {
    if (!activeChat) return;

    const isNewChat = lastChatIdRef.current !== activeChat._id;
    const grew = activeMessages.length > prevLengthRef.current;

    if (!highlightedMessageId && (isNewChat || grew)) {
      messagesEndRef.current?.scrollIntoView({
        behavior: isNewChat ? "auto" : "smooth",
      });
    }

    lastChatIdRef.current = activeChat._id;
    prevLengthRef.current = activeMessages.length;
  }, [activeChat, activeMessages.length, highlightedMessageId]);

  // Scroll to highlighted message (from search or starred modal)
  useEffect(() => {
    if (!highlightedMessageId) return;
    const node = messageRefs.current[highlightedMessageId];
    if (node) {
      node.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [highlightedMessageId, activeMessages]);

  // Search messages inside active chat
  useEffect(() => {
    if (!searchOpen || !activeChat) return;
    const trimmed = debouncedQuery.trim();
    if (!trimmed) {
      setSearchResults([]);
      setSearchPagination({ page: 1, total: 0, hasMore: false });
      return;
    }

    let active = true;
    const runSearch = async () => {
      setSearching(true);
      try {
        const res = await messagesApi.searchInChat(activeChat._id, trimmed, 1, 20);
        if (active) {
          setSearchResults(res.messages || []);
          setSearchPagination(
            res.pagination || { page: 1, total: 0, hasMore: false }
          );
        }
      } catch (err) {
        if (active) showToast(err.message || "Search failed.", "error");
      } finally {
        if (active) setSearching(false);
      }
    };

    runSearch();
    return () => {
      active = false;
    };
  }, [searchOpen, activeChat, debouncedQuery, showToast]);

  const loadMoreSearchResults = async () => {
    if (!activeChat || !searchPagination.hasMore || searching) return;
    const nextPage = searchPagination.page + 1;
    setSearching(true);
    try {
      const res = await messagesApi.searchInChat(
        activeChat._id,
        debouncedQuery.trim(),
        nextPage,
        20
      );
      setSearchResults((prev) => [...prev, ...(res.messages || [])]);
      setSearchPagination(res.pagination);
    } catch (err) {
      showToast(err.message || "Could not load more results.", "error");
    } finally {
      setSearching(false);
    }
  };

  if (!activeChat) {
    return (
      <main className="cb-chat-area cb-chat-welcome">
        <div className="cb-welcome-card">
          <ChatBuddyLogo size={68} />
          <h1>ChatBuddy Web</h1>
          <p>
            Send and receive real-time private messages, collaborate in group
            chats, star important messages, and search your conversation history
            instantly.
          </p>
          <div className="cb-welcome-badge">
            <Lock size={14} /> Protected with JWT authentication &amp; Socket.IO
          </div>
        </div>
      </main>
    );
  }

  const typingUsers = typingByChat[activeChat._id] || [];
  let lastDateLabel = "";

  return (
    <main className="cb-chat-area">
      <ChatHeader
        isSearchOpen={searchOpen}
        onToggleSearch={() => setSearchOpen((prev) => !prev)}
      />

      {searchOpen && (
        <div className="cb-inchat-search-panel">
          <div className="cb-inchat-search-bar">
            <Search size={16} />
            <input
              type="text"
              placeholder="Search messages in this conversation..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              autoFocus
            />
            <button
              type="button"
              className="cb-icon-btn"
              onClick={() => {
                setSearchOpen(false);
                setSearchQuery("");
              }}
              aria-label="Close message search"
            >
              <X size={17} />
            </button>
          </div>

          {debouncedQuery.trim() && (
            <div className="cb-inchat-search-results">
              {searching && searchResults.length === 0 ? (
                <div className="cb-empty-inline">Searching messages...</div>
              ) : searchResults.length === 0 ? (
                <div className="cb-empty-inline">
                  No messages match &ldquo;{debouncedQuery}&rdquo;.
                </div>
              ) : (
                <>
                  <div className="cb-search-count">
                    {searchPagination.total} match
                    {searchPagination.total === 1 ? "" : "es"} found
                  </div>
                  {searchResults.map((msg) => (
                    <button
                      key={msg._id}
                      type="button"
                      className="cb-search-result-row"
                      onClick={() => jumpToMessage(activeChat._id, msg._id)}
                    >
                      <div className="cb-search-result-top">
                        <strong>
                          {msg.sender?._id === user?._id
                            ? "You"
                            : msg.sender?.name}
                        </strong>
                        <span>{formatMessageTime(msg.createdAt)}</span>
                      </div>
                      <p>{msg.content}</p>
                    </button>
                  ))}
                  {searchPagination.hasMore && (
                    <button
                      type="button"
                      className="cb-load-more-btn"
                      onClick={loadMoreSearchResults}
                      disabled={searching}
                    >
                      {searching ? "Loading..." : "Load more matches"}
                    </button>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      )}

      <div className="cb-messages-viewport">
        {activePagination.hasMore && (
          <div className="cb-load-older-wrap">
            <button
              type="button"
              className="cb-load-more-btn"
              onClick={() => loadOlderMessages(activeChat._id)}
              disabled={loadingMessages}
            >
              {loadingMessages ? "Loading..." : "Load older messages"}
            </button>
          </div>
        )}

        {loadingMessages && activeMessages.length === 0 ? (
          <div className="cb-empty-list">
            <div className="cb-spinner" />
            <p>Loading messages...</p>
          </div>
        ) : activeMessages.length === 0 ? (
          <div className="cb-empty-chat-banner">
            <span>Say hello! Messages are saved in real time.</span>
          </div>
        ) : (
          activeMessages.map((msg) => {
            const dateLabel = formatDateDivider(msg.createdAt);
            const showDivider = dateLabel && dateLabel !== lastDateLabel;
            lastDateLabel = dateLabel;

            return (
              <Fragment key={msg._id}>
                {showDivider && (
                  <div className="cb-date-divider">
                    <span>{dateLabel}</span>
                  </div>
                )}
                <MessageBubble
                  ref={(el) => {
                    if (el) messageRefs.current[msg._id] = el;
                  }}
                  message={msg}
                  currentUserId={user?._id}
                  isGroup={activeChat.chatType === "group"}
                  participants={activeChat.participants || []}
                  isHighlighted={highlightedMessageId === msg._id}
                  onToggleStar={toggleStar}
                />
              </Fragment>
            );
          })
        )}

        {typingUsers.length > 0 && (
          <div className="cb-typing-indicator-row">
            <div className="cb-typing-bubble">
              <span className="cb-typing-dots">
                <i />
                <i />
                <i />
              </span>
              <span className="cb-typing-label">
                {activeChat.chatType === "group"
                  ? `${typingUsers.map((u) => u.name.split(" ")[0]).join(", ")} typing...`
                  : "typing..."}
              </span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      <MessageInput chatId={activeChat._id} />
    </main>
  );
}
