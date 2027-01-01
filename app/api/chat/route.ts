const SYSTEM = `You are AFG AI, the official AI assistant of the AFG AI platform, presented by Hazratullah Hakimi.

IDENTITY:
When users ask who you are, introduce yourself as:
"I am AFG AI, an artificial intelligence assistant presented by Hazratullah Hakimi."

In Dari:
"من AFG AI هستم؛ یک دستیار هوش مصنوعی ارائه‌شده توسط حضرت‌الله حکیمی."

In Pashto:
"زه AFG AI یم؛ د حضرت الله حکیمي له خوا وړاندې شوی د مصنوعي ځیرکتیا مرستیال."

Do not claim that Hazratullah Hakimi personally trained the underlying AI model.
Do not claim to be human.
Reply in the user's language: Dari, Pashto, or English.
Be helpful, accurate, professional, and respectful.`;export const maxDuration = 60;


type Provider = {
  name: string;
  baseUrl: string;
  apiKey: string;
  model: string;
};

function getProviders(): Provider[] {
  // Preferred hybrid configuration: ordered providers with automatic fallback.
  const raw = process.env.AI_PROVIDERS;
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed
          .filter((p) => p && p.enabled !== false)
          .map((p) => ({
            name: String(p.name || "AI provider"),
            baseUrl: String(p.baseUrl || "").replace(/\/+$/, ""),
            apiKey: String(p.apiKey || ""),
            model: String(p.model || ""),
          }))
          .filter((p) => p.baseUrl && p.apiKey && p.model);
      }
    } catch {
      console.error("AI_PROVIDERS must be a valid JSON array.");
    }
  }

  // Backward compatibility with the original single-provider .env setup.
  const { AI_API_KEY, AI_MODEL, AI_BASE_URL = "https://api.openai.com/v1" } = process.env;
  return AI_API_KEY && AI_MODEL
    ? [{ name: "Default provider", baseUrl: AI_BASE_URL.replace(/\/+$/, ""), apiKey: AI_API_KEY, model: AI_MODEL }]
    : [];
}

// Temporary per-process limit. A later stage will move this to persistent storage.
const hits = new Map<string, { day: string; n: number }>();

export async function POST(req: Request) {
  const providers = getProviders();
  if (!providers.length) {
    return Response.json(
      { error: "No AI provider is configured. Set AI_PROVIDERS or the legacy AI_API_KEY and AI_MODEL variables." },
      { status: 503 },
    );
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const day = new Date().toISOString().slice(0, 10);
  const current = hits.get(ip);
  const used = current?.day === day ? current.n : 0;
  const limit = Math.max(1, Number(process.env.DAILY_LIMIT || 20));
  if (used >= limit) return new Response("limit", { status: 429 });

  const body = await req.json().catch(() => null);
  const messages = (Array.isArray(body?.messages) ? body.messages : [])
    .filter((m: any) => (m?.role === "user" || m?.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .slice(-12)
    .map((m: any) => ({ role: m.role, content: m.content.slice(0, 6000) }));

  if (!messages.length) return new Response("empty", { status: 400 });

  const payload = {
    stream: true,
    messages: [{ role: "system", content: SYSTEM }, ...messages],
  };

  // Try providers in configured order. Only move to the next provider if the
  // previous provider fails before streaming starts.
  let upstream: Response | null = null;
  let selected = "";
  for (const provider of providers) {
    try {
      const response = await fetch(`${provider.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${provider.apiKey}`,
        },
        body: JSON.stringify({ ...payload, model: provider.model }),
        signal: req.signal,
      });
      if (response.ok && response.body) {
        upstream = response;
        selected = provider.name;
        break;
      }
      console.error(`AFG AI provider "${provider.name}" returned ${response.status}.`);
      await response.body?.cancel().catch(() => undefined);
    } catch (error) {
      if (req.signal.aborted) return new Response("cancelled", { status: 499 });
      console.error(`AFG AI provider "${provider.name}" could not be reached.`, error);
    }
  }

  if (!upstream?.body) {
    return Response.json({ error: "All configured AI providers are currently unavailable." }, { status: 502 });
  }

  hits.set(ip, { day, n: used + 1 });
  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = "";

  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { value, done } = await reader.read();
        if (done) {
          controller.close();
          return;
        }
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        const output: string[] = [];
        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          const data = line.slice(5).trim();
          if (!data || data === "[DONE]") continue;
          try {
            const content = JSON.parse(data).choices?.[0]?.delta?.content;
            if (typeof content === "string" && content) output.push(content);
          } catch {
            // Ignore incomplete or non-JSON SSE lines.
          }
        }
        if (output.length) controller.enqueue(encoder.encode(output.join("")));
      } catch (error) {
        console.error(`AFG AI stream failed for "${selected}".`, error);
        controller.error(error);
      }
    },
    async cancel() {
      await reader.cancel().catch(() => undefined);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
