import { MessageSquare, Plus, Search, Send } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { EmptyState, Modal, formatDateTime } from '../../components/CommonUI';
import { useAuth } from '../../contexts/AuthContext';
import { DashboardShell } from '../../layouts/DashboardShell';
import { apiRequest } from '../../services/apiClient';

export function MessagesPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [messageInput, setMessageInput] = useState('');
  const [sending, setSending] = useState(false);

  const [newChatOpen, setNewChatOpen] = useState(false);
  const [directoryQuery, setDirectoryQuery] = useState('');
  const [directoryUsers, setDirectoryUsers] = useState([]);

  const loadConversations = useCallback(async () => {
    const data = await apiRequest('/api/v1/messages/conversations');
    setConversations(data.conversations || []);
    return data.conversations || [];
  }, []);

  const loadMessages = useCallback(async (conversationId) => {
    if (!conversationId) return;
    const data = await apiRequest(`/api/v1/messages/conversations/${conversationId}`);
    setMessages(data.messages || []);
  }, []);

  useEffect(() => {
    const targetRecipient = searchParams.get('recipientId');
    (async () => {
      if (targetRecipient) {
        try {
          const started = await apiRequest('/api/v1/messages/conversations', {
            method: 'POST',
            body: { recipientId: targetRecipient },
          });
          await loadConversations();
          setActiveId(started.conversation.id);
          await loadMessages(started.conversation.id);
          return;
        } catch {
          // Fall through
        }
      }
      const list = await loadConversations();
      if (list.length > 0) {
        setActiveId((prev) => prev || list[0].id);
      }
    })();
  }, [searchParams, loadConversations, loadMessages]);

  useEffect(() => {
    if (activeId) loadMessages(activeId);
  }, [activeId, loadMessages]);

  useEffect(() => {
    if (!newChatOpen) return;
    apiRequest(`/api/v1/messages/directory?q=${encodeURIComponent(directoryQuery)}`).then((d) =>
      setDirectoryUsers(d.users || [])
    );
  }, [newChatOpen, directoryQuery]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!messageInput.trim() || !activeId) return;
    setSending(true);
    try {
      await apiRequest(`/api/v1/messages/conversations/${activeId}`, {
        method: 'POST',
        body: { body: messageInput.trim() },
      });
      setMessageInput('');
      await loadMessages(activeId);
      await loadConversations();
    } finally {
      setSending(false);
    }
  };

  const handleStartDirect = async (recipientId) => {
    const data = await apiRequest('/api/v1/messages/conversations', {
      method: 'POST',
      body: { recipientId },
    });
    setNewChatOpen(false);
    await loadConversations();
    setActiveId(data.conversation.id);
    await loadMessages(data.conversation.id);
  };

  const activeConv = conversations.find((c) => c.id === activeId);

  return (
    <DashboardShell>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold">Internal Messages</h1>
            <p className="text-sm text-[#64748B] dark:text-slate-400">
              Direct conversations with verified students, teachers, and marketplace sellers.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setNewChatOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            <span>New Message</span>
          </button>
        </div>

        <div className="grid h-[640px] overflow-hidden rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 md:grid-cols-12">
          <div className="border-r border-slate-200 dark:border-slate-800 md:col-span-4 overflow-y-auto">
            {conversations.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500">
                No conversations yet. Start one using New Message.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {conversations.map((conv) => {
                  const other = conv.participants?.[0];
                  return (
                    <button
                      key={conv.id}
                      type="button"
                      onClick={() => setActiveId(conv.id)}
                      className={`block w-full px-4 py-3.5 text-left transition-colors ${
                        conv.id === activeId
                          ? 'bg-blue-50/80 dark:bg-blue-950/30'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm truncate">
                          {other?.name || conv.title || 'Campus Member'}
                        </span>
                        {conv.unread && (
                          <span className="text-[11px] font-semibold text-[#2563EB]">Unread</span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
                        {conv.lastMessage?.body || 'No messages yet'}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex flex-col md:col-span-8 min-h-0">
            {!activeConv ? (
              <div className="flex-1 flex items-center justify-center p-6">
                <EmptyState
                  icon={MessageSquare}
                  title="Select a conversation"
                  description="Choose an existing thread on the left or start a direct chat with any verified member."
                />
              </div>
            ) : (
              <>
                <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-3.5">
                  <div className="font-semibold text-sm">
                    {activeConv.participants?.[0]?.name || 'Campus Member'}
                  </div>
                  <div className="text-xs text-slate-500">
                    {activeConv.participants?.[0]?.role}
                    {activeConv.participants?.[0]?.profile?.department
                      ? ` · ${activeConv.participants[0].profile.department}`
                      : ''}
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-5 space-y-3">
                  {messages.map((msg) => {
                    const mine = msg.senderId === user?.id;
                    return (
                      <div key={msg.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                        <div
                          className={`max-w-[75%] rounded-xl px-4 py-2.5 text-sm ${
                            mine
                              ? 'bg-[#2563EB] text-white'
                              : 'border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {msg.body}
                        </div>
                        <span className="mt-1 text-[11px] text-slate-400 font-mono">
                          {formatDateTime(msg.createdAt)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <form
                  onSubmit={handleSend}
                  className="border-t border-slate-200 dark:border-slate-800 p-4 flex gap-3"
                >
                  <input
                    type="text"
                    value={messageInput}
                    onChange={(e) => setMessageInput(e.target.value)}
                    placeholder="Write a message..."
                    className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={sending || !messageInput.trim()}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                  >
                    <Send className="h-4 w-4" />
                    <span>Send</span>
                  </button>
                </form>
              </>
            )}
          </div>
        </div>

        <Modal open={newChatOpen} onClose={() => setNewChatOpen(false)} title="Start Conversation">
          <div className="space-y-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={directoryQuery}
                onChange={(e) => setDirectoryQuery(e.target.value)}
                placeholder="Search students or staff by name or department..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-9 pr-3 py-2 text-sm"
              />
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {directoryUsers.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => handleStartDirect(u.id)}
                  className="flex w-full items-center justify-between py-2.5 px-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg"
                >
                  <div>
                    <div className="text-sm font-semibold">{u.name}</div>
                    <div className="text-xs text-slate-500">
                      {u.role}
                      {u.profile?.department ? ` · ${u.profile.department}` : ''}
                    </div>
                  </div>
                  <span className="text-xs font-medium text-[#2563EB]">Message</span>
                </button>
              ))}
            </div>
          </div>
        </Modal>
      </div>
    </DashboardShell>
  );
}
