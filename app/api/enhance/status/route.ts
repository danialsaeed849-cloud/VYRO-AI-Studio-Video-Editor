
import { NextResponse } from "next/server";
import {
  createHmac,
  timingSafeEqual,
} from "crypto";
import { adminDb } from "@/lib/supabase";

export const runtime = "nodejs";

function getSession(token?: string) {
  try {
    const secret = process.env.ADMIN_SESSION_SECRET;
    if (!secret || !token) return null;

    const [payload, signature] = token.split(".");
    if (!payload || !signature) return null;

    const expected = createHmac("sha256", secret)
      .update(payload)
      .digest("base64url");

    const a = Buffer.from(signature);
    const b = Buffer.from(expected);

    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      return null;
    }

    const data = JSON.parse(
      Buffer.from(payload, "base64url").toString()
    );

    if (
      typeof data.expires !== "number" ||
      data.expires <= Date.now() ||
      typeof data.sessionId !== "string"
    ) return null;

    return data.sessionId as string;
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  try {
    const cookie = req.headers.get("cookie") || "";
    const token = cookie.split(";")
      .map((item) => item.trim())
      .find((item) => item.startsWith("vyro_access="))
      ?.slice("vyro_access=".length);

    const sessionId = getSession(token);

    if (!sessionId) {
      return NextResponse.json(
        { error: "Please activate your access key." },
        { status: 401 }
      );
    }

    const apiToken = process.env.REPLICATE_API_TOKEN;

    if (!apiToken) {
      return NextResponse.json(
        { error: "AI service is not configured." },
        { status: 503 }
      );
    }

    const { id } = await req.json();

    if (
      typeof id !== "string" ||
      !/^[a-zA-Z0-9_-]{1,128}$/.test(id)
    ) {
      return NextResponse.json(
        { error: "Invalid prediction ID." },
        { status: 400 }
      );
    }

    const db = adminDb();

    const { data: job, error: jobError } = await db
      .from("enhancement_jobs")
      .select("id, output_path")
      .eq("prediction_id", id)
      .eq("session_id", sessionId)
      .maybeSingle();

    if (jobError) throw jobError;

    if (!job) {
      return NextResponse.json(
        { error: "Video not found for this session." },
        { status: 403 }
      );
    }

    // If already saved, return a fresh private download link.
    if (job.output_path) {
      const { data: saved, error: savedError } = await db
        .storage
        .from("vyro-videos")
        .createSignedUrl(job.output_path, 3600);

      if (savedError || !saved?.signedUrl) {
        throw new Error("Could not create download link.");
      }

      return NextResponse.json({
        id,
        status: "succeeded",
        output: saved.signedUrl,
        error: null,
      });
    }

    const response = await fetch(
      `https://api.replicate.com/v1/predictions/${encodeURIComponent(id)}`,
      {
        headers: {
          Authorization: `Bearer ${apiToken}`,
        },
        cache: "no-store",
      }
    );

    const result = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        { error: "Could not check AI processing status." },
        { status: response.status }
      );
    }

    const status = result.status || "processing";

    if (status !== "succeeded") {
      const { error: updateError } = await db
        .from("enhancement_jobs")
        .update({
          status,
          updated_at: new Date().toISOString(),
        })
        .eq("id", job.id)
        .eq("session_id", sessionId);

      if (updateError) throw updateError;

      return NextResponse.json({
        id,
        status,
        output: null,
        error: result.error ?? null,
      });
    }

    const outputUrl = Array.isArray(result.output)
      ? result.output[0]
      : result.output;

    if (typeof outputUrl !== "string") {
      throw new Error("AI output link is missing.");
    }

    const parsedUrl = new URL(outputUrl);

    if (
      parsedUrl.protocol !== "https:" ||
      !parsedUrl.hostname.endsWith(".replicate.delivery")
    ) {
      throw new Error("Invalid AI output URL.");
    }

    const videoResponse = await fetch(outputUrl, {
      cache: "no-store",
    });

    if (!videoResponse.ok) {
      throw new Error("Could not download enhanced video.");
    }

    const contentLength = Number(
      videoResponse.headers.get("content-length") || 0
    );

    if (contentLength > 250 * 1024 * 1024) {
      throw new Error("Enhanced video is larger than 250 MB.");
    }

    const videoBuffer = new Uint8Array(
      await videoResponse.arrayBuffer()
    );

    if (videoBuffer.byteLength > 250 * 1024 * 1024) {
      throw new Error("Enhanced video is larger than 250 MB.");
    }

    const outputPath = `${sessionId}/${job.id}.mp4`;

    const { error: uploadError } = await db
      .storage
      .from("vyro-videos")
      .upload(outputPath, videoBuffer, {
        contentType: "video/mp4",
        upsert: true,
      });

    if (uploadError) throw uploadError;

    const { error: saveError } = await db
      .from("enhancement_jobs")
      .update({
        status: "succeeded",
        output_path: outputPath,
        updated_at: new Date().toISOString(),
      })
      .eq("id", job.id)
      .eq("session_id", sessionId);

    if (saveError) throw saveError;

    const { data: download, error: downloadError } = await db
      .storage
      .from("vyro-videos")
      .createSignedUrl(outputPath, 3600);

    if (downloadError || !download?.signedUrl) {
      throw new Error("Could not create video download link.");
    }

    return NextResponse.json({
      id,
      status: "succeeded",
      output: download.signedUrl,
      error: null,
    });
  } catch {
    return NextResponse.json(
      { error: "Could not save or retrieve enhanced video." },
      { status: 500 }
    );
  }
}
