"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";

const SUGGESTED_PROMPTS = [
  "What was last year's profit margin?",
  "How did revenue grow over the last 5 years?",
  "Compare net income vs. operating cash flow.",
  "Who is the CEO?",
];

export function CompanyChat({
  cik,
  companyName,
}: {
  cik: string;
  companyName: string;
}) {
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        body: { cik },
      }),
    [cik]
  );

  const { messages, sendMessage, status, stop, error } = useChat({
    transport,
  });

  const isLoading = status === "submitted" || status === "streaming";

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages, status]);

  function submitText(text: string) {
    const trimmed = text.trim();
    if (!trimmed || isLoading) return;
    sendMessage({ text: trimmed });
    setInput("");
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    submitText(input);
  }

  return (
    <section className="mt-10 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-900/50 px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          <h2 className="text-sm font-semibold text-zinc-100">
            Ask AI about {companyName}
          </h2>
        </div>
        <span className="rounded-full border border-zinc-800 bg-zinc-900 px-2.5 py-0.5 text-[11px] font-medium text-zinc-400">
          SEC Table Data · v1
        </span>
      </div>

    {/* Messages area */}
      <div
        ref={scrollRef}
        className="max-h-[28rem] min-h-[14rem] space-y-4 overflow-y-auto px-5 py-5 [scrollbar-color:theme(colors.zinc.700)_transparent] [scrollbar-width:thin]"
      >
        {messages.length === 0 ? (
          <div className="flex h-full min-h-[11rem] items-center justify-center">
            <p className="text-center text-sm text-zinc-500">
              Ask about revenue, net income, margins, assets, liabilities, or
              operating cash flow.
            </p>
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${
                m.role === "user" ? "items-end" : "items-start"
              }`}
            >
              <span className="mb-1 px-1 text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                {m.role === "user" ? "You" : "Analyst AI"}
              </span>

              <div
                className={
                  m.role === "user"
                    ? "max-w-[82%] rounded-2xl rounded-tr-sm bg-zinc-100 px-4 py-2.5 text-sm leading-relaxed text-zinc-900"
                    : "max-w-[92%] rounded-2xl rounded-tl-sm border border-zinc-800 bg-zinc-900/80 px-4 py-3 text-sm leading-relaxed text-zinc-200"
                }
              >
                {m.parts.map((part, i) => {
                  if (part.type !== "text") return null;

                  if (m.role === "user") {
                    return (
                      <p key={i} className="whitespace-pre-wrap">
                        {part.text}
                      </p>
                    );
                  }

                  return (
                    <ReactMarkdown
                      key={i}
                      components={{
                        h1: ({ children }) => (
                          <h3 className="mb-2 mt-3 text-sm font-semibold text-zinc-100 first:mt-0">
                            {children}
                          </h3>
                        ),
                        h2: ({ children }) => (
                          <h3 className="mb-2 mt-3 text-sm font-semibold text-zinc-100 first:mt-0">
                            {children}
                          </h3>
                        ),
                        h3: ({ children }) => (
                          <h3 className="mb-1.5 mt-3 text-sm font-semibold text-zinc-100 first:mt-0">
                            {children}
                          </h3>
                        ),
                        p: ({ children }) => (
                          <p className="mb-2.5 text-zinc-200 last:mb-0">
                            {children}
                          </p>
                        ),
                        ul: ({ children }) => (
                          <ul className="mb-2.5 list-disc space-y-1 pl-5 text-zinc-300 last:mb-0">
                            {children}
                          </ul>
                        ),
                        ol: ({ children }) => (
                          <ol className="mb-2.5 list-decimal space-y-1 pl-5 text-zinc-300 last:mb-0">
                            {children}
                          </ol>
                        ),
                        li: ({ children }) => (
                          <li className="leading-relaxed">{children}</li>
                        ),
                        strong: ({ children }) => (
                          <strong className="font-semibold text-zinc-100">
                            {children}
                          </strong>
                        ),
                        code: ({ children }) => (
                          <code className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-xs text-zinc-100">
                            {children}
                          </code>
                        ),
                        hr: () => (
                          <hr className="my-3 border-zinc-800" />
                        ),
                      }}
                    >
                      {part.text}
                    </ReactMarkdown>
                  );
                })}
              </div>
            </div>
          ))
        )}

        {isLoading && (
          <div className="flex items-center gap-2 px-1 text-xs text-zinc-500">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-zinc-400" />
            {status === "submitted" ? "Analyzing SEC figures..." : "Writing..."}
          </div>
        )}
      </div>

      {/* Error banner */}
      {error && (
        <div className="mx-5 mb-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs text-red-400">
          {error.message || "Something went wrong. Please try again."}
        </div>
      )}

      {/* Horizontal scroll prompt chips (persistent, zero layout shift) */}
      <div className="flex gap-2 overflow-x-auto border-t border-zinc-800/80 bg-zinc-900/20 px-4 py-2.5 whitespace-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {SUGGESTED_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={isLoading}
            onClick={() => submitText(prompt)}
            className="shrink-0 rounded-full border border-zinc-800 bg-zinc-900/70 px-3 py-1.5 text-xs text-zinc-300 transition-colors hover:border-zinc-700 hover:bg-zinc-800 hover:text-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Input bar */}
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 border-t border-zinc-800 bg-zinc-900/40 px-4 py-3"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about margins, growth, assets, cash flow..."
          className="flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-600 focus:outline-none"
        />
        {isLoading ? (
          <button
            type="button"
            onClick={stop}
            className="rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-medium text-zinc-200 transition-colors hover:bg-zinc-800"
          >
            Stop
          </button>
        ) : (
          <button
            type="submit"
            disabled={!input.trim()}
            className="rounded-lg bg-zinc-100 px-4 py-2 text-xs font-semibold text-zinc-900 transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Send
          </button>
        )}
      </form>
    </section>
  );
}