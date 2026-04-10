import { useEffect, useState } from "react";
import { io } from "socket.io-client";
import { api } from "../services/api";

const socket = io("http://localhost:5000", { autoConnect: false });

export const ChatPage = () => {
  const [conversations, setConversations] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [selected, setSelected] = useState("");
  const [messages, setMessages] = useState([]);
  const [newConversationTitle, setNewConversationTitle] = useState("");
  const [selectedContact, setSelectedContact] = useState("");
  const [messageDraft, setMessageDraft] = useState("");
  const [statusMessage, setStatusMessage] = useState("");

  const loadConversations = async () => {
    const response = await api.get("/chat/conversations");
    const items = response.data.data?.items ?? [];
    setConversations(items);
    if (!selected && items[0]?._id) setSelected(items[0]._id);
  };

  const loadContacts = async () => {
    const response = await api.get("/chat/contacts");
    const items = response.data.data ?? [];
    setContacts(items);
    if (!selectedContact && items[0]?._id) setSelectedContact(items[0]._id);
  };

  useEffect(() => {
    socket.connect();
    Promise.all([loadConversations(), loadContacts()]).catch(() => {
      setStatusMessage("Unable to load chat data.");
    });
    return () => socket.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selected) return;
    api
      .get(`/chat/messages/${selected}`)
      .then((res) => setMessages(res.data.data ?? []))
      .catch(() => setStatusMessage("Unable to load messages."));
    socket.emit("join-conversation", selected);
    const handler = (message) => {
      if (message.conversationId === selected) {
        setMessages((prev) => [...prev, message]);
      }
    };
    socket.on("chat-message", handler);
    return () => socket.off("chat-message", handler);
  }, [selected]);

  const onCreateConversation = async (event) => {
    event.preventDefault();
    setStatusMessage("");
    try {
      const response = await api.post("/chat/conversations", {
        type: "direct",
        title: newConversationTitle.trim(),
        participants: selectedContact ? [selectedContact] : []
      });
      const created = response.data.data;
      setNewConversationTitle("");
      await loadConversations();
      if (created?._id) setSelected(created._id);
      setStatusMessage("Conversation ready.");
    } catch (error) {
      setStatusMessage(error.response?.data?.message ?? "Unable to create conversation.");
    }
  };

  const onSendMessage = async (event) => {
    event.preventDefault();
    setStatusMessage("");
    if (!selected) {
      setStatusMessage("Select a conversation first.");
      return;
    }
    if (!messageDraft.trim()) return;

    try {
      const response = await api.post("/chat/messages", {
        conversationId: selected,
        content: messageDraft.trim()
      });
      const message = response.data.data;
      setMessageDraft("");
      setMessages((prev) => [...prev, message]);
      socket.emit("chat-message", message);
      await loadConversations();
    } catch (error) {
      setStatusMessage(error.response?.data?.message ?? "Unable to send message.");
    }
  };

  return (
    <div className="grid twoCol">
      <div className="panel reveal">
        <h2>Conversations</h2>
        <form className="chatForm" onSubmit={onCreateConversation}>
          <select value={selectedContact} onChange={(event) => setSelectedContact(event.target.value)}>
            <option value="">Select Contact</option>
            {contacts.map((contact) => (
              <option key={contact._id} value={contact._id}>
                {`${contact.firstName ?? ""} ${contact.lastName ?? ""}`.trim() || contact.email}
              </option>
            ))}
          </select>
          <input
            value={newConversationTitle}
            placeholder="Conversation title (optional)"
            onChange={(event) => setNewConversationTitle(event.target.value)}
          />
          <button type="submit">Start Chat</button>
        </form>
        {conversations.map((conversation) => (
          <button className="blockBtn" key={conversation._id} onClick={() => setSelected(conversation._id)}>
            {conversation.title || conversation.type}
          </button>
        ))}
      </div>
      <div className="panel reveal delay1">
        <h2>Messages</h2>
        <div className="chatMessages">
        {messages.map((message) => (
          <p key={message._id}>
            <strong>{message.senderId?.firstName ?? "User"}: </strong>
            {message.content}
          </p>
        ))}
        </div>
        <form className="chatComposer" onSubmit={onSendMessage}>
          <input value={messageDraft} placeholder="Write a reply..." onChange={(event) => setMessageDraft(event.target.value)} />
          <button type="submit">Send</button>
        </form>
        {statusMessage ? <p className={statusMessage.includes("ready") ? "successText" : "error"}>{statusMessage}</p> : null}
      </div>
    </div>
  );
};
