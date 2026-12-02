import { MessageCircle } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useChat } from "../../context/ChatContext";
import { useSocket } from "../../context/SocketContext";
import { formatChatListTime } from "../../utils/formatTime";
import { getChatDisplayInfo } from "../../utils/validators";
import Avatar from "../common/Avatar";
import Ticks from "../common/Ticks";

export default function ChatList({ chats }) {
  const { user } = useAuth();
  const { activeChat, selectChat, loadingChats, typingByChat } = useChat();
  const { isUserOnline } = useSocket();

  if (loadingChats && chats.length === 0) {
    return (
      <div className="cb-empty-list">
        <div className="cb-spinner" />
        <p>Loading conversations...</p>
      </div>
    );
  }

  if (chats.length === 0) {
    return (
      <div className="cb-empty-list">
        <MessageCircle size={32} className="cb-muted-icon" />
        <p>No conversations yet</p>
        <span>Click New Chat above to start messaging.</span>
      </div>
    );
  }

  return (
    <div className="cb-chat-list">
      {chats.map((chat) => {
        const info = getChatDisplayInfo(chat, user?._id);
        const isActive = activeChat?._id === chat._id;
        const isOnline =
          !info.isGroup && info.otherUser
            ? isUserOnline(info.otherUser._id)
            : false;
        const typingUsers = typingByChat[chat._id] || [];
        const lastMsg = chat.lastMessage;
        const lastSenderId = lastMsg?.sender?._id || lastMsg?.sender;
        const isOwnLast = lastSenderId === user?._id;

        return (
          <button
            key={chat._id}
            type="button"
            className={`cb-chat-item ${isActive ? "active" : ""}`}
            onClick={() => selectChat(chat)}
          >
            <Avatar
              src={info.avatar}
              name={info.title}
              size={46}
              isGroup={info.isGroup}
              showStatus={!info.isGroup}
              isOnline={isOnline}
            />

            <div className="cb-chat-item-body">
              <div className="cb-chat-item-top">
                <span className="cb-chat-item-name">{info.title}</span>
                <span
                  className={`cb-chat-time ${
                    chat.unreadCount > 0 ? "has-unread" : ""
                  }`}
                >
                  {formatChatListTime(lastMsg?.createdAt || chat.updatedAt)}
                </span>
              </div>

              <div className="cb-chat-item-bottom">
                {typingUsers.length > 0 ? (
                  <span className="cb-chat-typing-preview">
                    {info.isGroup
                      ? `${typingUsers[0].name} is typing...`
                      : "typing..."}
                  </span>
                ) : (
                  <span className="cb-chat-preview">
                    {lastMsg ? (
                      <>
                        {isOwnLast && lastMsg.messageType !== "system" && (
                          <Ticks
                            message={lastMsg}
                            currentUserId={user?._id}
                            participants={chat.participants}
                          />
                        )}
                        {info.isGroup &&
                          lastMsg.messageType !== "system" &&
                          lastMsg.sender?.name && (
                            <strong className="cb-preview-sender">
                              {isOwnLast ? "You" : lastMsg.sender.name.split(" ")[0]}:{" "}
                            </strong>
                          )}
                        <span>{lastMsg.content}</span>
                      </>
                    ) : (
                      <em>No messages yet</em>
                    )}
                  </span>
                )}

                {chat.unreadCount > 0 && (
                  <span className="cb-unread-badge">
                    {chat.unreadCount > 99 ? "99+" : chat.unreadCount}
                  </span>
                )}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
