"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Coffee,
  Send,
  Sparkles,
  Trash2,
  User,
} from "lucide-react";
import {
  INITIAL_ASSISTANT_MESSAGE,
  SUGGESTED_QUESTIONS,
} from "@/lib/store-data";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

interface ChatAssistantProps {
  queuedQuestion: { text: string; seq: number } | null;
  onBusyChange?: (busy: boolean) => void;
}

function formatNowTime(): string {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function createInitialMessages(): ChatMessage[] {
  return [
    {
      id: "welcome",
      role: "assistant",
      content: INITIAL_ASSISTANT_MESSAGE,
      timestamp: "Barista",
    },
  ];
}

export function ChatAssistant({
  queuedQuestion,
  onBusyChange,
}: ChatAssistantProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(createInitialMessages);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [apiConfigured, setApiConfigured] = useState<boolean | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const lastHandledSeqRef = useRef<number>(0);

  useEffect(() => {
    onBusyChange?.(isLoading);
  }, [isLoading, onBusyChange]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  useEffect(() => {
    let active = true;
    fetch("/api/chat")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && typeof data.configured === "boolean") {
          setApiConfigured(data.configured);
        }
      })
      .catch(() => {
        // Ignore passive status check failures
      });
    return () => {
      active = false;
    };
  }, []);

  async function sendMessage(rawText: string) {
    const text = rawText.trim();
    if (!text || isLoading) return;

    setError(null);

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      role: "user",
      content: text,
      timestamp: formatNowTime(),
    };

    const nextHistory = [...messages, userMessage];
    setMessages(nextHistory);
    setInput("");
    setIsLoading(true);

    try {
      // Exclude the synthetic welcome greeting only if desired, or keep clean role/content pairs
      const payloadMessages = nextHistory.map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: payloadMessages }),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        const errMsg =
          data?.error ||
          `Unable to get a response (HTTP ${response.status}). Please try again.`;
        setError(errMsg);
        if (response.status === 503) {
          setApiConfigured(false);
        }
        return;
      }

      const replyText =
        typeof data?.message === "string" ? data.message.trim() : "";

      if (!replyText) {
        setError("Received an empty reply from the barista. Please try again.");
        return;
      }

      setApiConfigured(true);

      const assistantMessage: ChatMessage = {
        id: `assistant-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        role: "assistant",
        content: replyText,
        timestamp: formatNowTime(),
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch {
      setError(
        "Network error while contacting Daily Brew's AI assistant. Please check your connection and try again."
      );
    } finally {
      setIsLoading(false);
      inputRef.current?.focus();
    }
  }

  useEffect(() => {
    if (queuedQuestion && queuedQuestion.seq !== lastHandledSeqRef.current) {
      lastHandledSeqRef.current = queuedQuestion.seq;
      void sendMessage(queuedQuestion.text);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queuedQuestion]);

  function handleClearChat() {
    if (isLoading) return;
    setMessages(createInitialMessages());
    setError(null);
    setInput("");
    inputRef.current?.focus();
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void sendMessage(input);
  }

  return (
    <section
      aria-label="Daily Brew AI Chat"
      className="flex h-[640px] max-h-[82vh] min-h-[500px] flex-col overflow-hidden rounded-2xl border border-[#E5D5C3] bg-[#FFFDF9] shadow-md shadow-[#2B1B12]/5"
    >
      {/* Chat Header */}
      <header className="flex items-center justify-between gap-3 border-b border-[#EDE0D1] bg-[#F7EFE4] px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2B1B12] text-[#F6E8D8] shadow-xs">
            <Coffee className="h-5 w-5" aria-hidden="true" />
            <span
              className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#F7EFE4] bg-emerald-500"
              aria-hidden="true"
            />
          </div>
          <div>
            <h2 className="font-display text-lg font-semibold leading-tight text-[#2B1B12]">
              Daily Brew Barista
            </h2>
            <p className="text-xs text-[#785742]">
              AI Coffee Assistant • Menu, prices &amp; hours
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleClearChat}
          disabled={isLoading || messages.length <= 1}
          title="Clear conversation"
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#DECBB6] bg-white/80 px-3 py-1.5 text-xs font-semibold text-[#5C3D2B] transition-colors hover:border-[#C67D3B] hover:bg-white hover:text-[#2B1B12] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Clear chat</span>
        </button>
      </header>

      {/* Optional Configuration Notice when no API key is detected */}
      {apiConfigured === false && (
        <div
          role="status"
          className="flex items-start gap-2.5 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-950 sm:px-6"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
            aria-hidden="true"
          />
          <p className="leading-relaxed">
            <strong>API key required:</strong> Add{" "}
            <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[11px]">
              GEMINI_API_KEY
            </code>{" "}
            or{" "}
            <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[11px]">
              OPENAI_API_KEY
            </code>{" "}
            to <code className="font-mono text-[11px]">.env.local</code> and
            restart the server to enable live AI responses.
          </p>
        </div>
      )}

      {/* Messages Area */}
      <div className="chat-scroll flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-6">
        {messages.map((msg) => {
          const isUser = msg.role === "user";

          return (
            <div
              key={msg.id}
              className={`flex items-end gap-2.5 ${
                isUser ? "justify-end" : "justify-start"
              }`}
            >
              {!isUser && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EFE2D3] text-[#4A2E20] ring-1 ring-[#DECBB6]">
                  <Coffee className="h-4 w-4" aria-hidden="true" />
                </div>
              )}

              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-xs sm:max-w-[78%] ${
                  isUser
                    ? "rounded-br-sm bg-[#2B1B12] text-[#FAF6F0]"
                    : "rounded-bl-sm border border-[#E7D8C6] bg-[#FAF6F0] text-[#2B1B12]"
                }`}
              >
                <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                <span
                  className={`mt-1.5 block text-[10px] font-medium ${
                    isUser ? "text-[#D4BBA3] text-right" : "text-[#8D6E59]"
                  }`}
                >
                  {isUser ? `You • ${msg.timestamp}` : msg.timestamp}
                </span>
              </div>

              {isUser && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#C67D3B] text-white shadow-xs">
                  <User className="h-4 w-4" aria-hidden="true" />
                </div>
              )}
            </div>
          );
        })}

        {/* Typing Indicator */}
        {isLoading && (
          <div
            aria-live="polite"
            className="flex items-end gap-2.5 justify-start"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EFE2D3] text-[#4A2E20] ring-1 ring-[#DECBB6]">
              <Coffee className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="rounded-2xl rounded-bl-sm border border-[#E7D8C6] bg-[#FAF6F0] px-4 py-3 shadow-xs">
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1" aria-hidden="true">
                  <span className="typing-dot h-2 w-2 rounded-full bg-[#8C5832]" />
                  <span className="typing-dot h-2 w-2 rounded-full bg-[#8C5832]" />
                  <span className="typing-dot h-2 w-2 rounded-full bg-[#8C5832]" />
                </div>
                <span className="text-xs font-medium text-[#7B5A44]">
                  Barista is typing…
                </span>
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Inline Error Banner */}
      {error && (
        <div
          role="alert"
          className="mx-4 mb-2 flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-900 sm:mx-6"
        >
          <div className="flex items-start gap-2">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-red-600"
              aria-hidden="true"
            />
            <p className="leading-relaxed">{error}</p>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            className="shrink-0 font-semibold text-red-700 hover:text-red-900"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Suggested Question Buttons + Input Bar */}
      <div className="border-t border-[#EDE0D1] bg-[#FBF7F1] px-4 pb-4 pt-3 sm:px-6">
        <div className="mb-3">
          <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#8C6D56]">
            <Sparkles className="h-3 w-3 text-[#C67D3B]" aria-hidden="true" />
            <span>Suggested questions</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SUGGESTED_QUESTIONS.map((question) => (
              <button
                key={question}
                type="button"
                disabled={isLoading}
                onClick={() => void sendMessage(question)}
                className="rounded-full border border-[#DECBB6] bg-white px-3 py-1.5 text-xs font-medium text-[#4A2E20] transition-all hover:border-[#C67D3B] hover:bg-[#FFF5EA] hover:text-[#2B1B12] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {question}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <label htmlFor="chat-input" className="sr-only">
            Ask Daily Brew barista a question
          </label>
          <input
            id="chat-input"
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about our menu, prices, hours, or recommendations…"
            maxLength={2000}
            disabled={isLoading}
            className="flex-1 rounded-xl border border-[#DBC7B1] bg-white px-4 py-3 text-sm text-[#2B1B12] placeholder:text-[#9D826E] focus:border-[#C67D3B] focus:outline-none focus:ring-2 focus:ring-[#C67D3B]/25 disabled:bg-[#F5EFE7] disabled:opacity-75"
          />
          <button
            type="submit"
            disabled={isLoading || input.trim().length === 0}
            aria-label="Send message"
            className="inline-flex h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#2B1B12] px-4 text-sm font-semibold text-[#FAF6F0] shadow-xs transition-all hover:bg-[#43291C] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C67D3B] disabled:cursor-not-allowed disabled:opacity-45 sm:px-5"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </div>
    </section>
  );
}
