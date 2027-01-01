export const maxDuration = 60;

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
};

function getProviders(): Provider[] {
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
      console.error("Invalid AI_PROVIDERS configuration");
    }
  }

  const {
    AI_API_KEY,
    AI_MODEL,
    AI_BASE_URL = "https://api.openai.com/v1",
  } = process.env;

  return AI_API_KEY && AI_MODEL
    ? [{
        name: "Default provider",
        baseUrl: AI_BASE_URL.replace(/\/+$/, ""),
        apiKey: AI_API_KEY,
        model: AI_MODEL,
      }]
    : [];
}

const hits = new Map<string, { day: string; n: number }>();

export async function POST(req: Request) {
  try {
    const providers = getProviders();

    if (!providers.length) {
      return new Response("AI provider is not configured.", { status: 503 });
    }

    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    const day = new Date().toISOString().slice(0, 10);
    const current = hits.get(ip);
    const used = current?.day === day ? current.n : 0;
    const limit = Math.max(1, Number(process.env.DAILY_LIMIT || 20));

    if (used >= limit) {
      return new Response("Daily limit reached.", { status: 429 });
    }

    const body = await req.json();
    const messages = (Array.isArray(body?.messages) ? body.messages : [])
      .filter((m: any) =>
        (m?.role === "user" || m?.role === "assistant") &&
        typeof m.content === "string" &&
        m.content.trim()
      )
      .slice(-12)
      .map((m: any) => ({
        role: m.role,
        content: m.content.slice(0, 6000),
      }));

    if (!messages.length) {
      return new Response("No messages received.", { status: 400 });
    }

    let lastError = "All AI providers failed.";

    for (const provider of providers) {
      try {
        console.log("Trying AI provider:", provider.name, provider.model);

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
              messages: [
                { role: "system", content: SYSTEM },
                ...messages,
              ],
            }),
            signal: AbortSignal.timeout(50000),
          }
        );

        const rawResponse = await response.text();

        if (!response.ok) {
          console.error("Provider HTTP error:", response.status, rawResponse.slice(0, 1500));
          lastError = `Provider error ${response.status}: ${rawResponse.slice(0, 500)}`;
          continue;
        }

        let data: any;

        try {
          data = JSON.parse(rawResponse);
        } catch {
          console.error("Provider returned invalid JSON:", rawResponse.slice(0, 1000));
          lastError = "Provider returned invalid JSON.";
          continue;
        }

        let answer = data?.choices?.[0]?.message?.content;

        if (Array.isArray(answer)) {
          answer = answer
            .map((part: any) => part?.text || "")
            .join("");
        }

        if (typeof answer !== "string" || !answer.trim()) {
          console.error("Empty model response:", JSON.stringify(data).slice(0, 1500));
          lastError = "The AI model returned an empty response.";
          continue;
        }

        hits.set(ip, { day, n: used + 1 });
        console.log("AI response received successfully:", provider.name);

        return new Response(answer, {
          status: 200,
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "no-store",
          },
        });

      } catch (error) {
        lastError = error instanceof Error ? error.message : "Unknown provider error";
        console.error("Provider request failed:", provider.name, lastError);
      }
    }

    console.error("All AI providers failed:", lastError);
    return new Response(lastError, { status: 502 });

  } catch (error) {
    console.error("AFG AI route error:", error);
    return new Response("Internal server error.", { status: 500 });
  }
}
