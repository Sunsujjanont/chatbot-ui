'use client';

import { useEffect, useRef, useState } from 'react';

type ChatMessage = {
  role: 'user' | 'assistant';
  content: string;
};

const starterMessages: ChatMessage[] = [
  {
    role: 'assistant',
    content: 'สวัสดีครับ! ผมคือผู้ช่วย AI ของบริษัท ซีพีเอส คอนซัลทิ่ง จำกัด ถามได้เลยครับ',
  },
];

export default function HomePage() {
  const [messages, setMessages] = useState<ChatMessage[]>(starterMessages);
  const [input, setInput] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  // Auto scroll ลงล่างสุดเมื่อมีข้อความใหม่
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async (): Promise<void> => {
    const trimmed = input.trim();
    if (!trimmed || loading) return;

    // เพิ่มข้อความผู้ใช้
    const userMessage: ChatMessage = {
      role: 'user',
      content: trimmed,
    };

    const baseMessages = [...messages, userMessage];
    setMessages([...baseMessages, { role: 'assistant', content: '' }]);
    setInput('');
    setLoading(true);

    try {
      // เรียก API route
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages: baseMessages,
        }),
      });

      if (!response.ok || !response.body) {
        throw new Error('Failed to get response');
      }

      // อ่าน streaming response
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let assistantText = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        // แยก JSON lines จาก stream
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmedLine = line.trim();
          if (!trimmedLine) continue;

          try {
            const parsed = JSON.parse(trimmedLine);
            const token = parsed.message?.content || '';

            if (token) {
              assistantText += token;
              // อัปเดตข้อความแบบ real-time
              setMessages([
                ...baseMessages,
                {
                  role: 'assistant',
                  content: assistantText,
                },
              ]);
            }
          } catch {
            // ignore malformed chunk
          }
        }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      setMessages([
        ...baseMessages,
        {
          role: 'assistant',
          content: `Error: ${message}`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  // ส่งข้อความเมื่อกด Enter (ไม่ต้องกด Shift)
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>): void => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage();
    }
  };

  // ล้างประวัติแชท
  const clearChat = (): void => {
    if (loading) return;
    setMessages(starterMessages);
  };

  return (
    <html lang="en">
    <body>
    <main className="page">
      <section className="chat-card">
        <div className="chat-header">
          <div>
            <h1>บริษัท ซีพีเอส คอนซัลทิ่ง จำกัด</h1>
          </div>
          <button className="secondary-btn" onClick={clearChat} type="button">
            ล้าง
          </button>
        </div>

        <div className="messages">
          {messages.map((msg, index) => (
            <div
              key={index}
              className={`message-row ${msg.role === 'user' ? 'user' : 'assistant'}`}
            >
              <div className="message-bubble">
                <div className="message-role">
                  {msg.role === 'user' ? 'คุณ' : 'ผู้ช่วย'}
                </div>
                <div className="message-text">{msg.content}</div>
              </div>
            </div>
          ))}
          {loading && (
            <div className="typing-indicator">ผู้ช่วยกำลังพิมพ์...</div>
          )}
          <div ref={bottomRef} />
        </div>

        <div className="composer">
          <textarea
            placeholder="ถามเกี่ยวกับระบบ..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={3}
          />
          <button
            className="primary-btn"
            onClick={() => void sendMessage()}
            disabled={loading}
            type="button"
          >
            {loading ? 'กำลังส่ง...' : 'ส่ง'}
          </button>
        </div>
      </section>
    </main>
    </body>
    </html>
  );
}