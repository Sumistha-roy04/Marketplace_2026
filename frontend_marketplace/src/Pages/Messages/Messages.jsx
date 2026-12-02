// Messages: conversation list on the left, live chat thread on the right.
// On phones only one side shows at a time.
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, MessageSquare, Send } from "lucide-react";
import Header from "../../components/Header.jsx";
import { chatAPI } from "../../services/api.js";
import { getSocket } from "../../utility/socket.js";
import { formatCurrency } from "../../utility/currency.js";

const currentUserId = () => {
  try {
    const u = JSON.parse(localStorage.getItem("user") || "null");
    return String(u?.id || u?._id || "");
  } catch {
    return "";
  }
};

const timeLabel = (date) => {
  const d = new Date(date);
  const today = new Date().toDateString() === d.toDateString();
  return today
    ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString([], { day: "numeric", month: "short" });
};

function Thread({ conversation, me, onBack, onSent }) {
  const [messages, setMessages] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [otherTyping, setOtherTyping] = useState(false);
  const bottomRef = useRef(null);
  const typingTimer = useRef(null);
  const lastTypingSent = useRef(0);
  const id = conversation.id;

  useEffect(() => {
    let active = true;
    chatAPI
      .getMessages(id)
      .then((res) => {
        if (!active) return;
        setMessages(res.data.messages);
        setHasMore(res.data.hasMore);
        setLoading(false);
        chatAPI.markRead(id).catch(() => {});
      })
      .catch(() => {
        if (!active) return;
        setError("Couldn't load messages.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  // Live updates for this conversation
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return undefined;
    const onMessage = (msg) => {
      if (msg.conversationId !== id) return;
      setMessages((list) => (list.some((m) => m.id === msg.id) ? list : [...list, msg]));
      setOtherTyping(false);
      if (msg.sender !== me) chatAPI.markRead(id).catch(() => {});
    };
    const onTyping = ({ conversationId }) => {
      if (conversationId !== id) return;
      setOtherTyping(true);
      clearTimeout(typingTimer.current);
      typingTimer.current = setTimeout(() => setOtherTyping(false), 3000);
    };
    socket.on("message", onMessage);
    socket.on("typing", onTyping);
    return () => {
      socket.off("message", onMessage);
      socket.off("typing", onTyping);
      clearTimeout(typingTimer.current);
    };
  }, [id, me]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length, otherTyping]);

  const loadOlder = async () => {
    if (!messages.length) return;
    const res = await chatAPI.getMessages(id, messages[0].createdAt);
    setMessages((list) => [...res.data.messages, ...list]);
    setHasMore(res.data.hasMore);
  };

  const onChange = (e) => {
    setText(e.target.value);
    // Tell the other person we're typing, at most every 2 seconds
    const now = Date.now();
    if (now - lastTypingSent.current > 2000) {
      lastTypingSent.current = now;
      getSocket()?.emit("typing", { conversationId: id });
    }
  };

  const send = async (e) => {
    e.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setError("");
    try {
      const res = await chatAPI.sendMessage(id, body);
      const msg = res.data.message;
      setMessages((list) => (list.some((m) => m.id === msg.id) ? list : [...list, msg]));
      setText("");
      onSent(id, msg);
    } catch (err) {
      setError(err.response?.data?.message || "Message not sent. Please try again.");
    } finally {
      setSending(false);
    }
  };

  const p = conversation.product;
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3">
        <button onClick={onBack} className="rounded-full p-1 text-slate-500 hover:bg-slate-100 md:hidden" aria-label="Back to conversations">
          <ArrowLeft size={20} />
        </button>
        {p?.image && <img src={p.image} alt="" className="h-10 w-10 rounded-lg object-cover" />}
        <div className="min-w-0">
          <p className="truncate font-semibold text-slate-900">{conversation.otherUser.name}</p>
          {p && (
            <a href={`/product/${p.id}`} className="block truncate text-xs text-slate-500 hover:text-brand-700">
              {p.title} · {formatCurrency(p.price)}
              {p.status === "sold" && " · Sold"}
            </a>
          )}
        </div>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto bg-slate-50 px-4 py-4" aria-live="polite">
        {hasMore && (
          <button onClick={loadOlder} className="mx-auto block text-xs font-medium text-brand-700 hover:underline">
            Load earlier messages
          </button>
        )}
        {loading && <p className="text-center text-sm text-slate-400">Loading…</p>}
        {!loading && messages.length === 0 && (
          <p className="pt-10 text-center text-sm text-slate-400">
            Say hello and ask about {p?.title || "the item"}.
          </p>
        )}
        {messages.map((m) => {
          const mine = m.sender === me;
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm ${mine ? "rounded-br-sm bg-brand-600 text-white" : "rounded-bl-sm bg-white text-slate-900 shadow-sm"}`}>
                <p className="whitespace-pre-wrap break-words">{m.text}</p>
                <p className={`mt-1 text-right text-[10px] ${mine ? "text-brand-100" : "text-slate-400"}`}>{timeLabel(m.createdAt)}</p>
              </div>
            </div>
          );
        })}
        {otherTyping && <p className="text-xs italic text-slate-400">{conversation.otherUser.name} is typing…</p>}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={send} className="flex items-end gap-2 border-t border-slate-200 bg-white p-3">
        <textarea
          value={text}
          onChange={onChange}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) send(e);
          }}
          rows={1}
          maxLength={1000}
          placeholder="Write a message"
          aria-label="Message"
          className="max-h-32 flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
        <button type="submit" disabled={!text.trim() || sending} aria-label="Send" className="rounded-xl bg-brand-600 p-2.5 text-white hover:bg-brand-700 disabled:opacity-40">
          <Send size={18} />
        </button>
      </form>
      {error && <p className="bg-white px-3 pb-2 text-xs text-red-600" role="alert">{error}</p>}
    </div>
  );
}

export default function Messages() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const selectedId = params.get("c");
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const me = currentUserId();

  const load = useCallback(() => {
    return chatAPI
      .listConversations()
      .then((res) => {
        setConversations(res.data.conversations);
        setError("");
      })
      .catch(() => setError("Couldn't load your conversations."))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!localStorage.getItem("token")) {
      navigate("/login");
      return undefined;
    }
    load();
    const socket = getSocket();
    socket?.on("message", load);
    socket?.on("read", load);
    return () => {
      socket?.off("message", load);
      socket?.off("read", load);
    };
  }, [load, navigate]);

  const selected = conversations.find((c) => c.id === selectedId);

  const onSent = (conversationId, msg) => {
    setConversations((list) => {
      const updated = list.map((c) =>
        c.id === conversationId ? { ...c, lastMessage: { text: msg.text, sender: msg.sender, createdAt: msg.createdAt } } : c
      );
      return [...updated.filter((c) => c.id === conversationId), ...updated.filter((c) => c.id !== conversationId)];
    });
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <Header
        activePage="messages"
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        onSearchSubmit={(e) => {
          e.preventDefault();
          navigate(searchQuery.trim() ? `/search?q=${encodeURIComponent(searchQuery.trim())}` : "/search");
        }}
        onPostAdClick={() => navigate("/post-ad")}
      />
      <div className="mx-auto w-full max-w-6xl flex-1 px-0 py-0 md:px-4 md:py-6">
        <div className="flex h-[calc(100vh-205px)] min-h-[420px] md:h-[calc(100vh-230px)] overflow-hidden border-slate-200 bg-white md:rounded-2xl md:border">
          <aside className={`${selected ? "hidden md:flex" : "flex"} w-full flex-col border-r border-slate-200 md:w-80`}>
            <h1 className="border-b border-slate-200 px-4 py-3 text-lg font-semibold text-slate-900">Messages</h1>
            <div className="flex-1 overflow-y-auto">
              {loading && <p className="p-4 text-sm text-slate-400">Loading…</p>}
              {error && (
                <p className="p-4 text-sm text-red-600">
                  {error} <button onClick={load} className="font-semibold underline">Retry</button>
                </p>
              )}
              {!loading && !error && conversations.length === 0 && (
                <div className="p-6 text-center text-sm text-slate-500">
                  <MessageSquare className="mx-auto mb-2 text-slate-300" size={36} />
                  No conversations yet. Open a listing and tap “Chat with seller”.
                </div>
              )}
              {conversations.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setParams({ c: c.id })}
                  className={`flex w-full items-center gap-3 border-b border-slate-100 px-4 py-3 text-left hover:bg-slate-50 ${c.id === selectedId ? "bg-brand-50" : ""}`}
                >
                  {c.product?.image ? (
                    <img src={c.product.image} alt="" className="h-11 w-11 flex-shrink-0 rounded-lg object-cover" />
                  ) : (
                    <div className="h-11 w-11 flex-shrink-0 rounded-lg bg-slate-200" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-slate-900">{c.otherUser.name}</p>
                      {c.lastMessage && <span className="flex-shrink-0 text-[11px] text-slate-400">{timeLabel(c.lastMessage.createdAt)}</span>}
                    </div>
                    <p className="truncate text-xs text-slate-500">{c.product?.title || "Listing removed"}</p>
                    <div className="flex items-center justify-between gap-2">
                      <p className={`truncate text-xs ${c.unread ? "font-semibold text-slate-900" : "text-slate-400"}`}>
                        {c.lastMessage ? `${c.lastMessage.sender === me ? "You: " : ""}${c.lastMessage.text}` : "No messages yet"}
                      </p>
                      {c.unread > 0 && (
                        <span className="flex-shrink-0 rounded-full bg-brand-600 px-1.5 text-[10px] font-bold leading-4 text-white">{c.unread}</span>
                      )}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </aside>
          <section className={`${selected ? "flex" : "hidden md:flex"} min-w-0 flex-1 flex-col`}>
            {selected ? (
              <Thread key={selected.id} conversation={selected} me={me} onBack={() => setParams({})} onSent={onSent} />
            ) : (
              <div className="flex flex-1 items-center justify-center text-sm text-slate-400">Choose a conversation</div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
