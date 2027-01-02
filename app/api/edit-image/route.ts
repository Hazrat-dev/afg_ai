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

    const prompt = incoming.get("prompt");
    const image = incoming.get("image");

    if (typeof prompt !== "string" || !prompt.trim()) {
      return Response.json(
        { error: "Please enter an editing instruction." },
        { status: 400 }
      );
    }

    if (!(image instanceof File) || image.size === 0) {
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

    // Read the actual uploaded image bytes.
    const imageBytes = await image.arrayBuffer();

    if (!imageBytes.byteLength) {
      return Response.json(
        { error: "The uploaded image is empty." },
        { status: 400 }
      );
    }

    // Build the exact multipart format required by Cloudflare.
    const cloudflareForm = new FormData();

    cloudflareForm.append("prompt", prompt.trim().slice(0, 2000));

    cloudflareForm.append(
      "input_image_0",
      new Blob([imageBytes], { type: "image/jpeg" }),
      "photo.jpg"
    );

    cloudflareForm.append("width", "1024");
    cloudflareForm.append("height", "1024");

    const url =
      `https://api.cloudflare.com/client/v4/accounts/${accountId}` +
      `/ai/run/@cf/black-forest-labs/flux-2-klein-9b`;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiToken}`,
      },
      body: cloudflareForm,
      signal: AbortSignal.timeout(55000),
    });

    const responseText = await response.text();

    let data: any;

    try {
      data = JSON.parse(responseText);
    } catch {
      console.error("Cloudflare returned non-JSON response:", responseText);

      return Response.json(
        { error: "Cloudflare returned an invalid response." },
        { status: 502 }
      );
    }

    if (!response.ok || data?.success !== true) {
      console.error("Cloudflare image editing error:", data);

      const errorMessage =
        data?.errors?.map((e: any) => e.message).filter(Boolean).join("; ") ||
        "Cloudflare image editing failed.";

      return Response.json(
        { error: errorMessage },
        { status: response.status || 502 }
      );
    }

    const base64 = data?.result?.image;

    if (typeof base64 !== "string" || !base64.length) {
      console.error("Cloudflare returned no image:", data);

      return Response.json(
        { error: "No edited image was returned by Cloudflare." },
        { status: 502 }
      );
    }

    return Response.json({
      image: `data:image/png;base64,${base64}`,
    });
  } catch (error) {
    console.error("Image editing error:", error);

    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Image editing service is unavailable.",
      },
      { status: 502 }
    );
  }
}
