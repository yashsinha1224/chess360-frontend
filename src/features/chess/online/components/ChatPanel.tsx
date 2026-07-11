'use client';
import { useRef, useState } from 'react';

export function ChatPanel() {
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<{ sender: string; text: string }[]>([]);
  const chatScrollRef = useRef<HTMLDivElement>(null);

  const scrollChat = () =>
    setTimeout(() => {
      if (chatScrollRef.current) chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }, 50);

  const sendChatMsg = () => {
    if (!chatInput.trim()) return;
    setChatMessages(p => [...p, { sender: 'You', text: chatInput.trim() }]);
    setChatInput('');
    scrollChat();
  };

  return (
    <div
      className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl"
      style={{ background: 'rgba(26,29,23,0.80)', border: '1px solid rgba(238,238,210,0.09)' }}
    >
      <div
        className="shrink-0 px-[18px] py-[11px] text-[11px] uppercase tracking-[0.1em] text-[#5a6254]"
        style={{ borderBottom: '1px solid rgba(238,238,210,0.08)' }}
      >
        Chat
      </div>
      <div ref={chatScrollRef} className="chess-chat-scroll flex flex-1 flex-col gap-2 overflow-y-auto p-3">
        {chatMessages.length === 0 && <span className="text-xs italic text-[#3a4034]">No messages yet</span>}
        {chatMessages.map((msg, i) => (
          <div key={i} className={`flex flex-col ${msg.sender === 'You' ? 'items-end' : 'items-start'}`}>
            <div
              className="max-w-[88%] rounded-[9px] px-3 py-[7px]"
              style={{ background: msg.sender === 'You' ? 'rgba(118,150,86,0.2)' : 'rgba(238,238,210,0.05)' }}
            >
              <div className="mb-[3px] text-[10px] text-[#5a6254]">{msg.sender}</div>
              <div className="text-[13px] text-[#e8e4d8]">{msg.text}</div>
            </div>
          </div>
        ))}
      </div>
      <div className="flex shrink-0 gap-2 p-[10px_12px]" style={{ borderTop: '1px solid rgba(238,238,210,0.08)' }}>
        <input
          className="min-w-0 flex-1 rounded-[7px] border border-[rgba(238,238,210,0.13)] bg-[#1e211b] px-3 py-2 font-['Georgia',serif] text-[13px] text-[#eeeed2] outline-none focus:border-[rgba(118,150,86,0.55)]"
          type="text"
          placeholder="Say something..."
          value={chatInput}
          onChange={e => setChatInput(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') sendChatMsg();
          }}
        />
        <button
          className="h-9 shrink-0 rounded-[7px] border-none bg-[#769656] px-4 text-base leading-9 text-white transition-colors hover:bg-[#86a862]"
          onClick={sendChatMsg}
        >
          ↑
        </button>
      </div>
    </div>
  );
}
