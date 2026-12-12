import React, { useEffect, useRef, useState } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import { ChatMessage } from '@shared/types';

interface ChatPanelProps {
  messages: ChatMessage[];
  onSend: (text: string) => void;
}

export const ChatPanel: React.FC<ChatPanelProps> = ({ messages, onSend }) => {
  const [draft, setDraft] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    onSend(draft.trim());
    setDraft('');
  };

  return (
    <div className="bg-[#1a1729] border border-violet-500/20 rounded-2xl p-3.5 shadow-xl flex flex-col h-[250px]">
      <div className="flex items-center gap-1.5 mb-2.5">
        <MessageSquare className="w-3.5 h-3.5 text-violet-400" />
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Room Chat</h3>
      </div>

      <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 mb-2.5">
        {messages.length === 0 ? (
          <div className="text-xs text-slate-500 text-center py-6">No messages yet. Say hi!</div>
        ) : (
          messages.map((m) => (
            <div key={m.id} className="text-xs leading-snug bg-[#110f1b]/70 rounded-lg px-2.5 py-1.5">
              <span className="font-bold mr-1.5" style={{ color: m.senderColor }}>
                {m.senderName}:
              </span>
              <span className="text-slate-200 break-words">{m.text}</span>
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={handleSubmit} className="flex gap-1.5">
        <input
          type="text"
          maxLength={240}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Type a message..."
          className="flex-1 bg-[#110f1b] border border-violet-500/25 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-violet-400"
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          className="px-2.5 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-40 text-white cursor-pointer transition"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
};
