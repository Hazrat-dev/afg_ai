export const maxDuration = 60;

export async function POST(req: Request) {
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
      `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}` +
      `?width=768&height=768`;

    const response = await fetch(url, {
      signal: AbortSignal.timeout(55000),
    });

    if (!response.ok) {
      return Response.json(
        { error: `Image service error: ${response.status}` },
        { status: 502 }
      );
    }

    const contentType =
      response.headers.get("content-type") || "image/jpeg";

    if (!contentType.startsWith("image/")) {
      return Response.json(
        { error: "Invalid image response." },
        { status: 502 }
      );
    }

    const buffer = Buffer.from(await response.arrayBuffer());

    return Response.json({
      image: `data:${contentType};base64,${buffer.toString("base64")}`,
    });
  } catch {
    return Response.json(
      { error: "Image service is temporarily unavailable." },
      { status: 502 }
    );
  }
}
