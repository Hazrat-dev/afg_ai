
export const maxDuration = 30;

const SYSTEM = `You are AFG AI, the official AI assistant of the AFG AI platform, presented by Hazratullah Hakimi.

When asked who you are, say:
"I am AFG AI, an artificial intelligence assistant presented by Hazratullah Hakimi."
In Dari:
"من AFG AI هستم؛ یک دستیار هوش مصنوعی ارائه‌شده توسط حضرت‌الله حکیمی."
In Pashto:
"زه AFG AI یم؛ د حضرت الله حکیمي له خوا وړاندې شوی د مصنوعي ځیرکتیا مرستیال."

Do not claim to be human or that Hazratullah Hakimi trained the underlying model.
Reply in the user's language. Be helpful, accurate and respectful.`;

type Provider = {
  name: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  timeout: number;
};

function getProviders(): Provider[] {
  const providers: Provider[] = [];

  // 1. Groq uses only its dedicated API key
  const groqKey = process.env.GROQ_API_KEY?.trim();

console.log("Groq key diagnostic:", {
  exists: Boolean(groqKey),
  length: groqKey?.length || 0,
  startsWithGsk: groqKey?.startsWith("gsk_") || false,
});
  if (
    groqKey &&
    !groqKey.startsWith("{") &&
    !groqKey.startsWith("[")
  ) {
    providers.push({
      name: "Groq",
      baseUrl: "https://api.groq.com/openai/v1",
      apiKey: groqKey.replace(/^Bearer\s+/i, ""),
      model:
        process.env.GROQ_MODEL?.trim() ||
        "llama-3.3-70b-versatile",
      timeout: 15000,
    });
  }

  // 2. Load fallback providers such as OpenRouter
  const raw = process.env.AI_PROVIDERS;

  if (raw) {
    try {
      const parsed = JSON.parse(raw);

      if (Array.isArray(parsed)) {
        for (const p of parsed) {
          if (!p || p.enabled === false) continue;

          const name = String(p.name || "Fallback").trim();

          const baseUrl = String(p.baseUrl || "")
            .trim()
            .replace(/\/+$/, "");

          // Skip Groq here. It must use GROQ_API_KEY.
          if (
            name.toLowerCase() === "groq" ||
            baseUrl.toLowerCase().includes("api.groq.com")
          ) {
            console.log("Skipping duplicate Groq configuration.");
            continue;
          }

          const apiKey = String(p.apiKey || "").trim();
          const model = String(p.model || "").trim();

          // Reject invalid provider configuration
          if (
            !baseUrl ||
            !apiKey ||
            !model ||
            apiKey.startsWith("{") ||
            apiKey.startsWith("[")
          ) {
            console.error("Skipping invalid provider:", name);
            continue;
          }

          // Avoid duplicate providers
          const exists = providers.some(
            x => x.baseUrl.toLowerCase() === baseUrl.toLowerCase()
          );

          if (!exists) {
            providers.push({
              name,
              baseUrl,
              apiKey: apiKey.replace(/^Bearer\s+/i, ""),
              model,
              timeout: 20000,
            });
          }
        }
      }
    } catch {
      console.error("Invalid AI_PROVIDERS configuration.");
    }
  }

  // 3. Legacy provider fallback
  if (!providers.length) {
    const key = process.env.AI_API_KEY?.trim();
    const model = process.env.AI_MODEL?.trim();

    if (key && model) {
      providers.push({
        name: "Default",
        baseUrl: (
          process.env.AI_BASE_URL ||
          "https://api.openai.com/v1"
        ).replace(/\/+$/, ""),
        apiKey: key,
        model,
        timeout: 20000,
      });
    }
  }

  return providers;
}

const hits = new Map<string, { day: string; n: number }>();

export async function POST(req: Request) {
  try {
    const providers = getProviders();

    if (!providers.length) {
      return new Response("AI provider is not configured.", {
        status: 503,
      });
    }

    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      "local";

    const day = new Date().toISOString().slice(0, 10);
    const current = hits.get(ip);
    const used = current?.day === day ? current.n : 0;

    const limit = Math.max(
      1,
      Number(process.env.DAILY_LIMIT || 20)
    );

    if (used >= limit) {
      return new Response("Daily limit reached.", {
        status: 429,
      });
    }

    const body = await req.json();

    const messages = (
      Array.isArray(body?.messages) ? body.messages : []
    )
      .filter(
        (m: any) =>
          (m?.role === "user" || m?.role === "assistant") &&
          typeof m.content === "string" &&
          m.content.trim()
      )
      .slice(-8)
      .map((m: any) => ({
        role: m.role,
        content: m.content.slice(0, 4000),
      }));

    if (!messages.length) {
      return new Response("No messages received.", {
        status: 400,
      });
    }

    let lastError = "All AI providers failed.";

    // Try providers in order: Groq, then OpenRouter
    for (const provider of providers) {
      try {
        console.log("Trying:", provider.name, provider.model);

        const response = await fetch(
          `${provider.baseUrl}/chat/completions`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${provider.apiKey}`,
            },
            body: JSON.stringify({
              model: provider.model,
              stream: false,
              max_tokens: 1200,
              messages: [
                { role: "system", content: SYSTEM },
                ...messages,
              ],
            }),
            signal: AbortSignal.timeout(provider.timeout),
          }
        );

        const result = await response.text();

        if (!response.ok) {
          console.error(
            provider.name,
            response.status,
            result.slice(0, 500)
          );

          lastError = `${provider.name} error: ${response.status}`;
          continue;
        }

        const data = JSON.parse(result);
        let answer = data?.choices?.[0]?.message?.content;

        if (Array.isArray(answer)) {
          answer = answer
            .map((part: any) => part?.text || "")
            .join("");
        }

        if (typeof answer !== "string" || !answer.trim()) {
          lastError = `${provider.name} returned an empty response.`;
          continue;
        }

        hits.set(ip, {
          day,
          n: used + 1,
        });

        console.log("Success:", provider.name);

        return new Response(answer, {
          status: 200,
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "no-store",
          },
        });
      } catch (error) {
        lastError =
          error instanceof Error
            ? error.message
            : "Unknown provider error";

        console.error(provider.name, lastError);
      }
    }

    return new Response(lastError, {
      status: 502,
    });
  } catch (error) {
    console.error("AFG AI error:", error);

    return new Response("Internal server error.", {
      status: 500,
    });
  }
}
