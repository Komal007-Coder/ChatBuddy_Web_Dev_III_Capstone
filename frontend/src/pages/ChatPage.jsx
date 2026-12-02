import { useState } from "react";
import { useChat } from "../context/ChatContext";
import Sidebar from "../components/chat/Sidebar";
import ChatArea from "../components/chat/ChatArea";
import RightPanel from "../components/chat/RightPanel";
import NewChatModal from "../components/modals/NewChatModal";
import CreateGroupModal from "../components/modals/CreateGroupModal";
import StarredMessagesModal from "../components/modals/StarredMessagesModal";
import ProfileModal from "../components/modals/ProfileModal";

export default function ChatPage() {
  const { activeChat, showRightPanel } = useChat();

  const [newChatOpen, setNewChatOpen] = useState(false);
  const [createGroupOpen, setCreateGroupOpen] = useState(false);
  const [starredOpen, setStarredOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  return (
    <div className="cb-app-shell">
      <div className="cb-app-top-ribbon" />

      <div
        className={`cb-workspace ${activeChat ? "has-active-chat" : ""} ${
          showRightPanel && activeChat ? "has-right-panel" : ""
        }`}
      >
        <Sidebar
          onOpenNewChat={() => setNewChatOpen(true)}
          onOpenCreateGroup={() => setCreateGroupOpen(true)}
          onOpenStarred={() => setStarredOpen(true)}
          onOpenProfile={() => setProfileOpen(true)}
        />
        <ChatArea />
        <RightPanel />
      </div>

      <NewChatModal isOpen={newChatOpen} onClose={() => setNewChatOpen(false)} />
      <CreateGroupModal
        isOpen={createGroupOpen}
        onClose={() => setCreateGroupOpen(false)}
      />
      <StarredMessagesModal
        isOpen={starredOpen}
        onClose={() => setStarredOpen(false)}
      />
      <ProfileModal isOpen={profileOpen} onClose={() => setProfileOpen(false)} />
    </div>
  );
}
