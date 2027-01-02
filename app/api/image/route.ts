export const maxDuration = 60;

export async function POST(req: Request) {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const apiToken = process.env.CLOUDFLARE_API_TOKEN;

  if (!accountId || !apiToken) {
    return Response.json(
      { error: "Cloudflare API credentials are missing." },
      { status: 503 }
    );
  }

  const body = await req.json().catch(() => null);
  const prompt =
    typeof body?.prompt === "string"
      ? body.prompt.trim().slice(0, 2000)
      : "";

  if (!prompt) {
    return Response.json(
      { error: "Please enter an image description." },
      { status: 400 }
    );
  }

  try {
    const url =
      `https://api.cloudflare.com/client/v4/accounts/${accountId}` +
      `/ai/run/@cf/black-forest-labs/flux-1-schnell`;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        prompt,
        steps: 8,
      }),
      signal: AbortSignal.timeout(55000),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok || !data.success) {
      return Response.json(
        {
          error:
            data?.errors?.[0]?.message ||
            "Cloudflare image generation failed.",
        },
        { status: response.status || 502 }
      );
    }

    const base64 = data?.result?.image;

    if (!base64) {
      return Response.json(
        { error: "No image returned by Cloudflare." },
        { status: 502 }
      );
    }

    return Response.json({
      image: `data:image/jpeg;base64,${base64}`,
    });
  } catch {
    return Response.json(
      { error: "Cloudflare image service is unavailable." },
      { status: 502 }
    );
  }
}
