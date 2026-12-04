
import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "crypto";
import { adminDb } from "@/lib/supabase";

export const runtime = "nodejs";

function verifyAccess(token?: string) {
  try {
    const secret = process.env.ADMIN_SESSION_SECRET;
    if (!secret || !token) return false;

    const [payload, signature] = token.split(".");
    if (!payload || !signature) return false;

    const expected = createHmac("sha256", secret)
      .update(payload)
      .digest("base64url");

    const a = Buffer.from(signature);
    const b = Buffer.from(expected);

    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      return false;
    }

    const data = JSON.parse(
      Buffer.from(payload, "base64url").toString()
    );

    return typeof data.expires === "number" &&
      data.expires > Date.now();
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  try {
    const cookie = req.headers.get("cookie") || "";
    const token = cookie.split(";")
      .map((item) => item.trim())
      .find((item) => item.startsWith("vyro_access="))
      ?.slice("vyro_access=".length);

    if (!verifyAccess(token)) {
      return NextResponse.json(
        { error: "Please activate your access key." },
        { status: 401 }
      );
    }

    const apiToken = process.env.REPLICATE_API_TOKEN;

    if (!apiToken) {
      return NextResponse.json(
        { error: "AI service is not configured yet." },
        { status: 503 }
      );
    }

    const { path, resolution, fps } = await req.json();

    if (
      typeof path !== "string" ||
      !/^[0-9a-f-]+\.(mp4|mov|webm)$/i.test(path)
    ) {
      return NextResponse.json(
        { error: "Invalid video file." },
        { status: 400 }
      );
    }

    const targetResolution =
      ["720p", "1080p", "4k"].includes(resolution)
        ? resolution
        : "1080p";

    const targetFps =
      [15, 24, 25, 30, 50, 60].includes(Number(fps))
        ? Number(fps)
        : 30;

    const { data: signed, error } = await adminDb()
      .storage
      .from("vyro-videos")
      .createSignedUrl(path, 3600);

    if (error || !signed?.signedUrl) {
      return NextResponse.json(
        { error: "Could not access uploaded video." },
        { status: 400 }
      );
    }

    const response = await fetch(
      "https://api.replicate.com/v1/models/topazlabs/video-upscale/predictions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          input: {
            video: signed.signedUrl,
            target_resolution: targetResolution,
            target_fps: targetFps,
          },
        }),
      }
    );

    const result = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        { error: result.detail || "AI processing failed." },
        { status: response.status }
      );
    }

    return NextResponse.json({
      id: result.id,
      status: result.status,
      statusUrl: result.urls?.get,
    });
  } catch {
    return NextResponse.json(
      { error: "Could not start AI enhancement." },
      { status: 500 }
    );
  }
      }
