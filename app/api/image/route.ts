export const maxDuration = 60;
export async function POST(req: Request) {
  const key = process.env.IMAGE_API_KEY || process.env.AI_API_KEY;
  const base = (process.env.IMAGE_BASE_URL || process.env.AI_BASE_URL || "https://api.openai.com/v1").replace(/\/+$/, "");
  const model = process.env.IMAGE_MODEL || "dall-e-3";
  if (!key) return Response.json({ error: "Image generation is not configured. Add IMAGE_API_KEY." }, { status: 503 });
  const body = await req.json().catch(() => null);
  const prompt = typeof body?.prompt === "string" ? body.prompt.trim().slice(0, 2000) : "";
  if (!prompt) return Response.json({ error: "Please enter an image description." }, { status: 400 });
  try {
    const upstream = await fetch(`${base}/images/generations`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` }, body: JSON.stringify({ model, prompt, n: 1, size: "1024x1024" }), signal: AbortSignal.timeout(55000) });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) return Response.json({ error: data?.error?.message || "Image provider request failed." }, { status: upstream.status });
    const image = data?.data?.[0]?.url || (data?.data?.[0]?.b64_json ? `data:image/png;base64,${data.data[0].b64_json}` : "");
    return image ? Response.json({ image }) : Response.json({ error: "Provider returned no image." }, { status: 502 });
  } catch { return Response.json({ error: "Image provider is unreachable." }, { status: 502 }); }
}
