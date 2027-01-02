"use client";

import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type Msg = { role: "user" | "assistant"; content: string };
type Chat = { id: string; title: string; messages: Msg[] };
type Lang = "fa" | "ps" | "en";
type SearchResult = { title: string; url: string; snippet: string };

const T = {
  fa: {
    name: "دری",
    new: "گفتگوی نو",
    hello: "امروز چطور کمک‌تان کنم؟",
    ask: "پیام خود را بنویسید",
    send: "ارسال",
    stop: "توقف",
    copy: "کاپی",
    del: "حذف",
    menu: "گفتگوها",
    limit: "سقف پیام امروز پر شد.",
    error: "پاسخ دریافت نشد. دوباره تلاش کنید.",
    note: "AFG AI ممکن است اشتباه کند. معلومات مهم را بررسی کنید.",
    ideas: ["برایم یک CV بساز", "این متن را به انگلیسی ترجمه کن", "یک درخواست رسمی بنویس"],
    chat: "گفتگو",
    image: "تولید و ویرایش تصویر",
    files: "تحلیل فایل",
    search: "جستجوی وب",
    login: "ورود / ثبت‌نام",
    logout: "خروج",
    email: "ایمیل",
    password: "رمز عبور",
    signin: "ورود",
    signup: "ساخت حساب",
    prompt: "توضیحات تصویر را بنویسید",
    generate: "تولید تصویر",
    upload: "انتخاب فایل",
    analyze: "تحلیل فایل",
    query: "موضوع جستجو",
    searchNow: "جستجو",
    use: "ارسال به گفتگو",
    account: "حساب کاربری",
    saved: "گفتگوها ذخیره می‌شوند",
    edit: "ویرایش تصویر",
    editPrompt: "دستور ویرایش عکس را بنویسید",
    editNow: "شروع ویرایش",
    editing: "در حال ویرایش...",
    original: "عکس اصلی",
    edited: "عکس ویرایش‌شده",
    download: "دانلود تصویر",
    chooseImage: "یک عکس از گوشی انتخاب کنید",
  },
  ps: {
    name: "پښتو",
    new: "نوې خبرې",
    hello: "نن څنګه درسره مرسته وکړم؟",
    ask: "خپل پیغام ولیکئ",
    send: "لېږل",
    stop: "ودرول",
    copy: "کاپي",
    del: "ړنګول",
    menu: "خبرې",
    limit: "د نن ورځې حد پوره شو.",
    error: "ځواب ترلاسه نه شو. بیا هڅه وکړئ.",
    note: "AFG AI تېروتنه کولای شي. مهم معلومات وګورئ.",
    ideas: ["زما لپاره CV جوړ کړه", "دا متن انګلیسي ته وژباړه", "رسمي غوښتنلیک ولیکه"],
    chat: "خبرې",
    image: "انځور جوړول او سمول",
    files: "د فایل شننه",
    search: "ویب لټون",
    login: "ننوتل / نوم‌لیکنه",
    logout: "وتل",
    email: "برېښنالیک",
    password: "پټنوم",
    signin: "ننوتل",
    signup: "حساب جوړول",
    prompt: "د انځور تشریح ولیکئ",
    generate: "انځور جوړ کړه",
    upload: "فایل وټاکئ",
    analyze: "فایل تحلیل",
    query: "د لټون موضوع",
    searchNow: "لټون",
    use: "خبرې ته ولېږئ",
    account: "حساب",
    saved: "خبرې خوندي کېږي",
    edit: "انځور سمول",
    editPrompt: "د انځور د سمون لارښوونه ولیکئ",
    editNow: "سمون پیل کړئ",
    editing: "انځور سمېږي...",
    original: "اصلي انځور",
    edited: "سم شوی انځور",
    download: "انځور ښکته کړئ",
    chooseImage: "له موبایل څخه انځور وټاکئ",
  },
  en: {
    name: "English",
    new: "New chat",
    hello: "How can I help you today?",
    ask: "Write your message",
    send: "Send",
    stop: "Stop",
    copy: "Copy",
    del: "Delete",
    menu: "Chats",
    limit: "You've reached today's message limit.",
    error: "No reply received. Try again.",
    note: "AFG AI can make mistakes. Check important information.",
    ideas: ["Build my CV", "Translate this text into Dari", "Write a formal application"],
    chat: "Chat",
    image: "Image studio",
    files: "File analysis",
    search: "Web search",
    login: "Sign in / Sign up",
    logout: "Sign out",
    email: "Email",
    password: "Password",
    signin: "Sign in",
    signup: "Create account",
    prompt: "Describe the image",
    generate: "Generate image",
    upload: "Choose file",
    analyze: "Analyze file",
    query: "Search topic",
    searchNow: "Search",
    use: "Send to chat",
    account: "Account",
    saved: "Chats are saved",
    edit: "Edit image",
    editPrompt: "Describe how to edit the image",
    editNow: "Edit image",
    editing: "Editing image...",
    original: "Original image",
    edited: "Edited image",
    download: "Download image",
    chooseImage: "Choose an image from your device",
  },
} as const;

export default function Page() {
  const [lang, setLang] = useState<Lang>("fa");
  const [chats, setChats] = useState<Chat[]>([]);
  const [activeId, setActiveId] = useState("");
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<"chat" | "image" | "files" | "search">("chat");

  const [prompt, setPrompt] = useState("");
  const [image, setImage] = useState("");
  const [imageBusy, setImageBusy] = useState(false);

  const [imageMode, setImageMode] = useState<"generate" | "edit">("generate");
  const [editPrompt, setEditPrompt] = useState("");
  const [editFile, setEditFile] = useState<File | null>(null);
  const [editPreview, setEditPreview] = useState("");
  const [editImage, setEditImage] = useState("");
  const [editBusy, setEditBusy] = useState(false);

  const [file, setFile] = useState<File | null>(null);
  const [fileText, setFileText] = useState("");
  const [fileBusy, setFileBusy] = useState(false);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searchBusy, setSearchBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState("");
  const [userEmail, setUserEmail] = useState("");

  const abort = useRef<AbortController | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const t = T[lang];
  const messages = chats.find((c) => c.id === activeId)?.messages ?? [];

  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem("afg-ai") || "null");
      if (s) {
        setChats(s.chats || []);
        setLang(s.lang || "fa");
        setToken(s.token || "");
        setUserEmail(s.email || "");
      }
    } catch {}
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) {
      try {
        localStorage.setItem(
          "afg-ai",
          JSON.stringify({ chats, lang, token, email: userEmail })
        );
      } catch {}
    }
  }, [chats, lang, token, userEmail, ready]);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.at(-1)?.content, activeId]);

  useEffect(() => {
    if (!token) return;

    let cancelled = false;

    (async () => {
      try {
        const r = await fetch("/api/sync", {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (r.ok) {
          const d = await r.json();

          if (!cancelled && Array.isArray(d.chats) && d.chats.length) {
            setChats((old) => {
              const map = new Map(old.map((c) => [c.id, c]));
              d.chats.forEach((c: Chat) => map.set(c.id, c));
              return [...map.values()].sort((a, b) =>
                b.id.localeCompare(a.id)
              );
            });
          }
        }
      } catch {}
    })();

    return () => {
      cancelled = true;
    };
  }, [token]);

  async function syncChat(c: Chat) {
    if (!token) return;

    try {
      await fetch("/api/sync", {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(c),
      });
    } catch {}
  }

  async function send(text = input) {
    const content = text.trim();
    if (!content || busy) return;

    const id = activeId || Date.now().toString();
    const history: Msg[] = [...messages, { role: "user", content }];
    const title =
      chats.find((c) => c.id === id)?.title || content.slice(0, 55);

    const update = (reply: string) =>
      setChats((all) => {
        const exists = all.some((c) => c.id === id);

        const next = exists
          ? all.map((c) =>
              c.id === id
                ? {
                    ...c,
                    messages: [
                      ...history,
                      { role: "assistant" as const, content: reply },
                    ],
                  }
                : c
            )
          : [
              {
                id,
                title,
                messages: [
                  ...history,
                  { role: "assistant" as const, content: reply },
                ],
              },
              ...all,
            ];

        return next;
      });

    if (!activeId) {
      setChats((all) => [{ id, title, messages: history }, ...all]);
    }

    setActiveId(id);
    setInput("");
    setBusy(true);
    update("");

    abort.current = new AbortController();
    let reply = "";

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history }),
        signal: abort.current.signal,
      });

      if (!res.ok || !res.body) {
        update(res.status === 429 ? t.limit : t.error);
        return;
      }

      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();

      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        reply += value;
        update(reply);
      }

      if (!reply) update(t.error);
    } catch (e) {
      if ((e as Error).name !== "AbortError") update(reply || t.error);
    } finally {
      setBusy(false);

      if (token) {
        void syncChat({
          id,
          title,
          messages: [
            ...history,
            { role: "assistant", content: reply || t.error },
          ],
        });
      }
    }
  }

  async function auth(action: "signin" | "signup") {
    setNotice("");

    try {
      const r = await fetch(`/api/auth/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const d = await r.json();

      if (!r.ok) throw new Error(d.error || "Authentication failed");

      if (!d.access_token) {
        setNotice("Check your email to confirm your account, then sign in.");
        return;
      }

      setToken(d.access_token);
      setUserEmail(email);
      setNotice("Account connected.");
    } catch (e) {
      setNotice((e as Error).message);
    }
  }

  async function makeImage() {
    setImageBusy(true);
    setNotice("");
    setImage("");

    try {
      const r = await fetch("/api/image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });

      const d = await r.json();

      if (!r.ok) throw new Error(d.error || "Image generation failed");

      setImage(d.image);
    } catch (e) {
      setNotice((e as Error).message);
    } finally {
      setImageBusy(false);
    }
  }

  // Select an image for editing
  function chooseEditImage(selectedFile: File | null) {
    setNotice("");
    setEditImage("");

    if (!selectedFile) {
      setEditFile(null);
      setEditPreview("");
      return;
    }

    if (!selectedFile.type.startsWith("image/")) {
      setNotice("Please select a valid image.");
      setEditFile(null);
      setEditPreview("");
      return;
    }

    if (selectedFile.size > 8 * 1024 * 1024) {
      setNotice("Image must be smaller than 8 MB.");
      setEditFile(null);
      setEditPreview("");
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      if (typeof reader.result === "string") {
        setEditFile(selectedFile);
        setEditPreview(reader.result);
      } else {
        setNotice("Could not read the selected image.");
      }
    };

    reader.onerror = () => {
      setNotice("Could not read the selected image.");
      setEditFile(null);
      setEditPreview("");
    };

    reader.readAsDataURL(selectedFile);
  }

  async function editImageNow() {
    if (!editFile || !editPrompt.trim() || editBusy) return;

    setEditBusy(true);
    setNotice("");
    setEditImage("");

    try {
      const img = new Image();
      img.src = editPreview;

      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () =>
          reject(new Error("مرورگر نتوانست عکس انتخاب‌شده را باز کند."));
      });

      const maxDimension = 480;
      const scale = Math.min(
        maxDimension / img.naturalWidth,
        maxDimension / img.naturalHeight,
        1
      );

      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.floor(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.floor(img.naturalHeight * scale));

      const ctx = canvas.getContext("2d");

      if (!ctx) {
        throw new Error("Image processing failed.");
      }

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (result) => {
            if (result) resolve(result);
            else reject(new Error("Could not convert image to JPEG."));
          },
          "image/jpeg",
          0.95
        );
      });

      const form = new FormData();
      form.append("image", blob, "photo.jpg");
      form.append("prompt", editPrompt.trim());

      const response = await fetch("/api/edit-image", {
        method: "POST",
        body: form,
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          data?.error || `Image editing failed (${response.status}).`
        );
      }

      if (!data?.image) {
        throw new Error("Cloudflare returned no edited image.");
      }

      setEditImage(data.image);
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Image editing failed."
      );
    } finally {
      setEditBusy(false);
    }
  }

  // Analyze uploaded file
  async function analyzeFile() {
    if (!file || fileBusy) return;

    setFileBusy(true);
    setNotice("");
    setFileText("");

    try {
      const form = new FormData();
      form.append("file", file);

      const response = await fetch("/api/analyze", {
        method: "POST",
        body: form,
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(data?.error || "Could not analyze file.");
      }

      if (!data?.text) {
        throw new Error("No text was extracted from the file.");
      }

      setFileText(data.text);
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "File analysis failed."
      );
    } finally {
      setFileBusy(false);
    }
  }

  async function webSearch() {
    setSearchBusy(true);
    setNotice("");

    try {
      const r = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query }),
      });

      const d = await r.json();

      if (!r.ok) throw new Error(d.error || "Search failed");

      setResults(d.results || []);

      if (!d.results?.length) setNotice("No results returned.");
    } catch (e) {
      setNotice((e as Error).message);
    } finally {
      setSearchBusy(false);
    }
  }

  const nav = [
    { id: "chat", label: t.chat, icon: "✦" },
    { id: "image", label: t.image, icon: "▧" },
    { id: "files", label: t.files, icon: "▤" },
    { id: "search", label: t.search, icon: "⌕" },
  ] as const;

  return (
    <div dir={lang === "en" ? "ltr" : "rtl"} lang={lang} className="flex h-dvh">
      {open && (
        <div
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-10 bg-black/50 md:hidden"
        />
      )}

      <aside
        className={`${
          open ? "flex" : "hidden"
        } md:flex fixed md:static inset-y-0 start-0 z-20 w-72 flex-col gap-3 bg-(--panel) p-4 text-white`}
      >
        <div dir="ltr">
          <div className="text-2xl font-bold">
            AFG <span className="text-(--gold)">AI</span>
          </div>
          <div className="text-xs opacity-70">
            Your Intelligence. Your Productivity.
          </div>
        </div>

        <button
          onClick={() => {
            setActiveId("");
            setTab("chat");
            setOpen(false);
          }}
          className="rounded-lg border border-(--gold) p-3 text-start"
        >
          ＋ {t.new}
        </button>

        <nav className="grid grid-cols-2 gap-2">
          {nav.map((n) => (
            <button
              key={n.id}
              onClick={() => {
                setTab(n.id);
                setOpen(false);
              }}
              className={`rounded-lg p-2 text-sm ${
                tab === n.id
                  ? "bg-white/20 text-white"
                  : "bg-white/5 text-white/75"
              }`}
            >
              {n.icon} {n.label}
            </button>
          ))}
        </nav>

        <div className="flex-1 overflow-y-auto">
          <div className="mb-2 text-xs opacity-60">{t.menu}</div>

          {chats.map((c) => (
            <div
              key={c.id}
              className={`flex items-center rounded-lg ${
                c.id === activeId ? "bg-white/15" : ""
              }`}
            >
              <button
                dir="auto"
                onClick={() => {
                  setActiveId(c.id);
                  setTab("chat");
                  setOpen(false);
                }}
                className="flex-1 truncate p-2 text-start text-sm"
              >
                {c.title}
              </button>

              <button
                aria-label={t.del}
                onClick={() => {
                  setChats((old) => old.filter((x) => x.id !== c.id));

                  if (token) {
                    void fetch(`/api/sync?id=${encodeURIComponent(c.id)}`, {
                      method: "DELETE",
                      headers: { Authorization: `Bearer ${token}` },
                    });
                  }

                  if (c.id === activeId) setActiveId("");
                }}
                className="p-2 opacity-60"
              >
                ×
              </button>
            </div>
          ))}
        </div>

        <select
          aria-label="Language"
          value={lang}
          onChange={(e) => setLang(e.target.value as Lang)}
          className="rounded-lg bg-white/10 p-2 [&>option]:text-black"
        >
          {Object.entries(T).map(([k, v]) => (
            <option key={k} value={k}>
              {v.name}
            </option>
          ))}
        </select>

        <div className="rounded-xl bg-white/10 p-3 text-xs">
          <div className="mb-2 font-semibold">{t.account}</div>

          {token ? (
            <>
              <div className="truncate opacity-80">{userEmail}</div>
              <button
                className="mt-2 underline"
                onClick={() => {
                  setToken("");
                  setUserEmail("");
                }}
              >
                {t.logout}
              </button>
            </>
          ) : (
            <>
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.email}
                className="mb-2 w-full rounded bg-white/10 p-2"
              />

              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t.password}
                className="mb-2 w-full rounded bg-white/10 p-2"
              />

              <div className="flex gap-2">
                <button
                  onClick={() => void auth("signin")}
                  className="rounded bg-white/20 px-2 py-1"
                >
                  {t.signin}
                </button>

                <button
                  onClick={() => void auth("signup")}
                  className="rounded bg-white/20 px-2 py-1"
                >
                  {t.signup}
                </button>
              </div>
            </>
          )}
        </div>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col">
        <header className="border-b border-(--line) p-3 md:hidden">
          <button onClick={() => setOpen(true)}>☰ {t.menu}</button>
        </header>

        {tab === "chat" && (
          <>
            <div className="flex-1 overflow-y-auto px-4">
              <div className="mx-auto max-w-3xl py-6">
                {!messages.length && (
                  <div className="pt-[10vh]">
                    <h1 className="mb-8 text-3xl font-bold">{t.hello}</h1>

                    {t.ideas.map((s) => (
                      <button
                        key={s}
                        onClick={() => send(s)}
                        className="block w-full border-b border-(--line) py-4 text-start hover:text-(--lapis)"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                )}

                {messages.map((m, i) =>
                  m.role === "user" ? (
                    <div
                      key={i}
                      dir="auto"
                      className="mb-6 ms-auto w-fit max-w-[85%] whitespace-pre-wrap rounded-2xl bg-(--lapis) px-4 py-2 text-white"
                    >
                      {m.content}
                    </div>
                  ) : (
                    <div key={i} className="mb-8">
                      <div dir="auto" className="md">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {m.content || "…"}
                        </ReactMarkdown>
                      </div>

                      {m.content && (
                        <button
                          onClick={() => navigator.clipboard.writeText(m.content)}
                          className="mt-2 text-sm opacity-60"
                        >
                          {t.copy}
                        </button>
                      )}
                    </div>
                  )
                )}

                <div ref={end} />
              </div>
            </div>

            <div className="mx-auto w-full max-w-3xl px-4 pb-3">
              <div className="flex items-end gap-2 rounded-2xl border border-(--line) bg-(--card) p-2 focus-within:border-(--lapis)">
                <textarea
                  dir="auto"
                  rows={2}
                  value={input}
                  placeholder={t.ask}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (
                      e.key === "Enter" &&
                      !e.shiftKey &&
                      !e.nativeEvent.isComposing
                    ) {
                      e.preventDefault();
                      void send();
                    }
                  }}
                  className="flex-1 resize-none bg-transparent p-2 outline-none"
                />

                <button
                  onClick={() =>
                    busy ? abort.current?.abort() : void send()
                  }
                  className="rounded-xl bg-(--lapis) px-4 py-2 text-white"
                >
                  {busy ? t.stop : t.send}
                </button>
              </div>

              <p className="mt-2 text-center text-xs opacity-60">{t.note}</p>
            </div>
          </>
        )}

        {tab === "image" && (
          <section className="mx-auto w-full max-w-3xl flex-1 overflow-y-auto p-5">
            <h1 className="mb-5 text-2xl font-bold">{t.image}</h1>

            <div className="mb-5 flex gap-2">
              <button
                onClick={() => setImageMode("generate")}
                className={`rounded-xl px-4 py-2 ${
                  imageMode === "generate"
                    ? "bg-(--lapis) text-white"
                    : "border border-(--line)"
                }`}
              >
                {t.generate}
              </button>

              <button
                onClick={() => setImageMode("edit")}
                className={`rounded-xl px-4 py-2 ${
                  imageMode === "edit"
                    ? "bg-(--lapis) text-white"
                    : "border border-(--line)"
                }`}
              >
                {t.edit}
              </button>
            </div>

            {imageMode === "generate" ? (
              <>
                <textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder={t.prompt}
                  rows={4}
                  className="w-full rounded-xl border border-(--line) bg-(--card) p-3"
                />

                <button
                  disabled={imageBusy || !prompt.trim()}
                  onClick={() => void makeImage()}
                  className="mt-3 rounded-xl bg-(--lapis) px-5 py-3 text-white disabled:opacity-50"
                >
                  {imageBusy ? "…" : t.generate}
                </button>

                {image && (
                  <div className="mt-6">
                    <img
                      src={image}
                      alt={prompt}
                      className="max-h-[65vh] w-full rounded-xl object-contain"
                    />

                    <a
                      href={image}
                      download="afg-ai-image.png"
                      className="mt-2 inline-block underline"
                    >
                      {t.download}
                    </a>
                  </div>
                )}
              </>
            ) : (
              <>
                <p className="mb-3 text-sm opacity-70">{t.chooseImage}</p>

                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) =>
                    chooseEditImage(e.target.files?.[0] || null)
                  }
                  className="block w-full rounded-xl border border-(--line) bg-(--card) p-3"
                />

                {editPreview && (
                  <div className="mt-4">
                    <p className="mb-2 text-sm font-semibold">{t.original}</p>
                    <img
                      src={editPreview}
                      alt="Original image"
                      className="max-h-[40vh] w-full rounded-xl object-contain"
                    />
                  </div>
                )}

                <textarea
                  value={editPrompt}
                  onChange={(e) => setEditPrompt(e.target.value)}
                  placeholder={t.editPrompt}
                  rows={4}
                  className="mt-4 w-full rounded-xl border border-(--line) bg-(--card) p-3"
                />

                <button
                  disabled={editBusy || !editFile || !editPrompt.trim()}
                  onClick={() => void editImageNow()}
                  className="mt-3 rounded-xl bg-(--lapis) px-5 py-3 text-white disabled:opacity-50"
                >
                  {editBusy ? t.editing : t.editNow}
                </button>

                {editImage && (
                  <div className="mt-6">
                    <p className="mb-2 text-sm font-semibold">{t.edited}</p>

                    <img
                      src={editImage}
                      alt="Edited image"
                      className="max-h-[65vh] w-full rounded-xl object-contain"
                    />

                    <a
                      href={editImage}
                      download="afg-ai-edited.png"
                      className="mt-2 inline-block underline"
                    >
                      {t.download}
                    </a>
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {tab === "files" && (
          <section className="mx-auto w-full max-w-3xl flex-1 overflow-y-auto p-5">
            <h1 className="mb-5 text-2xl font-bold">{t.files}</h1>

            <input
              type="file"
              accept=".pdf,.txt,.md,.csv,.json,.log"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="block w-full rounded-xl border border-(--line) bg-(--card) p-3"
            />

            <p className="mt-2 text-xs opacity-60">
              PDF, TXT, MD, CSV, JSON, LOG · Max 8 MB
            </p>

            <button
              disabled={!file || fileBusy}
              onClick={() => void analyzeFile()}
              className="mt-3 rounded-xl bg-(--lapis) px-5 py-3 text-white disabled:opacity-50"
            >
              {fileBusy ? "…" : t.analyze}
            </button>

            {fileText && (
              <>
                <pre className="mt-5 max-h-[50vh] overflow-auto whitespace-pre-wrap rounded-xl border border-(--line) bg-(--card) p-4 text-sm">
                  {fileText}
                </pre>

                <button
                  onClick={() => {
                    setTab("chat");
                    void send(
                      "Please analyze this file and summarize its key points:\n\n" +
                        fileText
                    );
                  }}
                  className="mt-3 rounded-xl bg-(--lapis) px-4 py-2 text-white"
                >
                  {t.use}
                </button>
              </>
            )}
          </section>
        )}

        {tab === "search" && (
          <section className="mx-auto w-full max-w-3xl flex-1 overflow-y-auto p-5">
            <h1 className="mb-5 text-2xl font-bold">{t.search}</h1>

            <div className="flex gap-2">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.query}
                className="min-w-0 flex-1 rounded-xl border border-(--line) bg-(--card) p-3"
              />

              <button
                disabled={searchBusy || !query.trim()}
                onClick={() => void webSearch()}
                className="rounded-xl bg-(--lapis) px-4 text-white disabled:opacity-50"
              >
                {searchBusy ? "…" : t.searchNow}
              </button>
            </div>

            <div className="mt-5 space-y-4">
              {results.map((r, i) => (
                <article
                  key={i}
                  className="rounded-xl border border-(--line) bg-(--card) p-4"
                >
                  <a
                    href={r.url}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-(--lapis) underline"
                  >
                    {r.title}
                  </a>

                  <p className="mt-2 text-sm opacity-80">{r.snippet}</p>
                  <p className="mt-1 break-all text-xs opacity-50">{r.url}</p>
                </article>
              ))}
            </div>
          </section>
        )}

        {notice && (
          <div className="fixed bottom-20 left-1/2 z-30 max-w-[90vw] -translate-x-1/2 rounded-lg bg-(--panel) px-4 py-3 text-sm text-white shadow-xl">
            {notice}
            <button className="ms-3" onClick={() => setNotice("")}>
              ×
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
