import { NextRequest, NextResponse } from "next/server";

const WEBHOOK_URL =
  process.env.N8N_WEBHOOK_URL ??
  "https://jonte89.app.n8n.cloud/webhook/49f219ea-5b67-4175-a27d-699677f9876c";

// AI generation can be slow — allow the route up to 120s on platforms that honor this.
export const maxDuration = 120;

export async function POST(request: NextRequest) {
  let incoming: FormData;
  try {
    incoming = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Invalid form data." },
      { status: 400 }
    );
  }

  const image1 = incoming.get("image1");
  const image2 = incoming.get("image2");

  if (!(image1 instanceof File) || !(image2 instanceof File)) {
    return NextResponse.json(
      { error: "Both a person image and a garment image are required." },
      { status: 400 }
    );
  }

  // Rebuild the multipart payload for the upstream webhook.
  const forward = new FormData();
  forward.append("image1", image1, image1.name || "image1");
  forward.append("image2", image2, image2.name || "image2");

  // Abort the upstream request after 120s so the client never hangs indefinitely.
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 120_000);

  try {
    const upstream = await fetch(WEBHOOK_URL, {
      method: "POST",
      body: forward,
      signal: controller.signal,
    });

    if (!upstream.ok) {
      return NextResponse.json(
        {
          error: `The image service responded with status ${upstream.status}.`,
        },
        { status: 502 }
      );
    }

    const contentType =
      upstream.headers.get("content-type") ?? "application/octet-stream";

    // Guard against the webhook returning an error page / JSON instead of an image.
    if (!contentType.startsWith("image/")) {
      return NextResponse.json(
        {
          error:
            "The image service did not return an image. Please try again.",
        },
        { status: 502 }
      );
    }

    const arrayBuffer = await upstream.arrayBuffer();

    return new NextResponse(arrayBuffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      return NextResponse.json(
        { error: "The request timed out. AI generation took too long." },
        { status: 504 }
      );
    }
    return NextResponse.json(
      { error: "Could not reach the image service. Please try again." },
      { status: 502 }
    );
  } finally {
    clearTimeout(timeout);
  }
}
