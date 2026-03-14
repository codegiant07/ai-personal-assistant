import { useEffect, useRef } from "react";
import MessageBubble from "./MessageBubble";

export default function ChatBox({ messages, isLoading }) {
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  return (
    <div className="flex-1 overflow-y-auto px-4 py-3">
      {messages.length === 0 && (
        <div className="flex items-center justify-center h-full text-gray-600 text-sm">
          Tap the mic and say something to Maya!
        </div>
      )}

      {messages.map((msg, i) => (
        <MessageBubble key={i} text={msg.text} isUser={msg.isUser} />
      ))}

      {isLoading && (
        <div className="flex justify-start mb-3">
          <div className="bg-gray-800 px-4 py-3 rounded-2xl rounded-bl-md flex gap-1.5">
            <span className="typing-dot w-2 h-2 bg-purple-400 rounded-full inline-block" />
            <span className="typing-dot w-2 h-2 bg-purple-400 rounded-full inline-block" />
            <span className="typing-dot w-2 h-2 bg-purple-400 rounded-full inline-block" />
          </div>
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  );
}
