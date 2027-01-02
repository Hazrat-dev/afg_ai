here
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

  try {
    const incoming = await req.formData();

    const prompt = String(incoming.get("prompt") || "").trim();
    const image = incoming.get("image");

    if (!prompt) {
      return Response.json(
        { error: "Please enter an editing instruction." },
        { status: 400 }
      );
    }

    if (!(image instanceof File) || !image.type.startsWith("image/")) {
      return Response.json(
        { error: "Please upload a valid image." },
        { status: 400 }
      );
    }

    if (image.size > 8 * 1024 * 1024) {
      return Response.json(
        { error: "Image must be smaller than 8 MB." },
        { status: 400 }
      );
    }

    // Preserve the original file and its actual format.
    const form = new FormData();

    form.append("prompt", prompt.slice(0, 2000));
    form.append(
      "input_image_0",
      image,
      image.name || "input-image"
    );

    form.append("width", "1024");
    form.append("height", "768");

    const url =
      `https://api.cloudflare.com/client/v4/accounts/${accountId}` +
      `/ai/run/@cf/black-forest-labs/flux-2-klein-9b`;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiToken}`,
      },
      body: form,
      signal: AbortSignal.timeout(55000),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok || !data.success) {
      console.error("Cloudflare edit error:", data);

      return Response.json(
        {
          error:
            data?.errors?.[0]?.message ||
            "Cloudflare image editing failed.",
        },
        { status: response.status || 502 }
      );
    }

    const base64 = data?.result?.image;

    if (!base64) {
      return Response.json(
        { error: "No edited image returned." },
        { status: 502 }
      );
    }

    return Response.json({
      image: `data:image/png;base64,${base64}`,
    });
  } catch (error) {
    console.error("Image editing error:", error);

    return Response.json(
      { error: "Image editing service is unavailable." },
      { status: 502 }
    );
  }
}
