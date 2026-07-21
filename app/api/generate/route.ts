import { NextRequest, NextResponse } from "next/server";
import {
  MAX_FILE_SIZE_BYTES,
  validateImageFile,
} from "@/lib/upload";
import { createClient } from "@/lib/supabase/server";

// Webhook URL comes only from the environment — never hardcode it. This keeps
// the endpoint out of the client bundle and out of source control.
const WEBHOOK_URL = process.env.N8N_WEBHOOK_URL;

// Reject oversized request bodies early (two images + multipart overhead).
const MAX_REQUEST_BYTES = 2 * MAX_FILE_SIZE_BYTES + 1 * 1024 * 1024;

const UPSTREAM_TIMEOUT_MS = 120_000;

// AI generation can be slow — allow the route up to 120s on platforms that honor this.
export const maxDuration = 120;

export async function POST(request: NextRequest) {
  // Require an authenticated user. Middleware already gates this route, but we
  // check here too so the API can never be used without a valid session.
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  if (!WEBHOOK_URL) {
    // Misconfiguration — log server-side, return a generic message to the client.
    console.error("N8N_WEBHOOK_URL is not set.");
    return NextResponse.json(
      { error: "The image service is not configured." },
      { status: 500 }
    );
  }

  // Cheap up-front guard against huge uploads before we buffer anything.
  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (declaredLength > MAX_REQUEST_BYTES) {
    return NextResponse.json(
      { error: "Upload is too large." },
      { status: 413 }
    );
  }

  let incoming: FormData;
  try {
    incoming = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid form data." }, { status: 400 });
  }

  const image1 = incoming.get("image1");
  const image2 = incoming.get("image2");

  if (!(image1 instanceof File) || !(image2 instanceof File)) {
    return NextResponse.json(
      { error: "Both a person image and a garment image are required." },
      { status: 400 }
    );
  }

  // Authoritative server-side validation (client checks are bypassable).
  for (const file of [image1, image2]) {
    const problem = validateImageFile(file);
    if (problem) {
      return NextResponse.json({ error: problem }, { status: 400 });
    }
  }

  // Rebuild the multipart payload for the upstream webhook.
  const forward = new FormData();
  forward.append("image1", image1, image1.name || "image1");
  forward.append("image2", image2, image2.name || "image2");

  // Abort the upstream request after the timeout so the client never hangs.
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  try {
    const upstream = await fetch(WEBHOOK_URL, {
      method: "POST",
      body: forward,
      signal: controller.signal,
      redirect: "error", // don't follow redirects to arbitrary hosts
    });

    if (!upstream.ok) {
      // Log the real upstream status server-side; don't leak it to the client.
      console.error(`Upstream webhook returned ${upstream.status}.`);
      return NextResponse.json(
        { error: "The image service failed to process the request." },
        { status: 502 }
      );
    }

    const contentType =
      upstream.headers.get("content-type") ?? "application/octet-stream";

    // Guard against the webhook returning an error page / JSON instead of an image.
    if (!contentType.startsWith("image/")) {
      return NextResponse.json(
        { error: "The image service did not return an image. Please try again." },
        { status: 502 }
      );
    }

    const arrayBuffer = await upstream.arrayBuffer();

    // Cap the response size we buffer and return.
    if (arrayBuffer.byteLength > MAX_REQUEST_BYTES) {
      return NextResponse.json(
        { error: "The generated image was unexpectedly large." },
        { status: 502 }
      );
    }

    return new NextResponse(arrayBuffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(arrayBuffer.byteLength),
        "Cache-Control": "no-store",
        "Content-Disposition": "inline",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      return NextResponse.json(
        { error: "The request timed out. AI generation took too long." },
        { status: 504 }
      );
    }
    console.error("Upstream request failed:", err);
    return NextResponse.json(
      { error: "Could not reach the image service. Please try again." },
      { status: 502 }
    );
  } finally {
    clearTimeout(timeout);
  }
}

// Reject non-POST methods explicitly.
export function GET() {
  return NextResponse.json({ error: "Method not allowed." }, { status: 405 });
}
