

import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "crypto";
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
      typeof data.sessionId !== "string" ||
      ![5, 7, 10, 15].includes(data.dailyLimit)
    ) {
      return null;
    }

    return {
      sessionId: data.sessionId as string,
      dailyLimit: data.dailyLimit as number,
    };
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  try {
    const cookie = req.headers.get("cookie") || "";
    const token = cookie
      .split(";")
      .map((item) => item.trim())
      .find((item) => item.startsWith("vyro_access="))
      ?.slice("vyro_access=".length);

    const session = getSession(token);

    if (!session) {
      return NextResponse.json(
        { error: "Please activate your access key again." },
        { status: 401 }
      );
    }

    const { sessionId, dailyLimit } = session;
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
      !/^[0-9a-f-]{36}\.(mp4|mov|webm)$/i.test(path)
    ) {
      return NextResponse.json(
        { error: "Invalid video file." },
        { status: 400 }
      );
    }

    const db = adminDb();

    const { data: job, error: jobError } = await db
      .from("enhancement_jobs")
      .select("id, prediction_id, status")
      .eq("upload_path", path)
      .eq("session_id", sessionId)
      .maybeSingle();

    if (jobError) throw jobError;

    if (!job) {
      return NextResponse.json(
        { error: "This video does not belong to your session." },
        { status: 403 }
      );
    }

    if (job.prediction_id) {
      return NextResponse.json(
        { error: "Enhancement has already been started for this video." },
        { status: 409 }
      );
    }

    // Daily quota uses Pakistan local calendar day.
    const now = new Date();
    const pakistanTime = new Date(
      now.toLocaleString("en-US", { timeZone: "Asia/Karachi" })
    );
    pakistanTime.setHours(0, 0, 0, 0);

    const dayStart = new Date(
      pakistanTime.getTime() -
      (5 * 60 * 60 * 1000)
    ).toISOString();

    const { count, error: countError } = await db
      .from("enhancement_jobs")
      .select("id", { count: "exact", head: true })
      .eq("session_id", sessionId)
      .not("prediction_id", "is", null)
      .gte("created_at", dayStart);

    if (countError) throw countError;

    if ((count || 0) >= dailyLimit) {
      return NextResponse.json(
        {
          error: `Daily limit reached. Your limit is ${dailyLimit} videos per day.`
        },
        { status: 429 }
      );
    }

    // Only one active video per session.
    const { data: activeJobs, error: activeError } = await db
      .from("enhancement_jobs")
      .select("id")
      .eq("session_id", sessionId)
      .in("status", ["starting", "processing", "queued", "in_progress"])
      .not("prediction_id", "is", null)
      .limit(1);

    if (activeError) throw activeError;

    if (activeJobs && activeJobs.length > 0) {
      return NextResponse.json(
        { error: "Please wait until your current video is finished." },
        { status: 409 }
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

    const { data: signed, error: signedError } = await db
      .storage
      .from("vyro-videos")
      .createSignedUrl(path, 3600);

    if (signedError || !signed?.signedUrl) {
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

    if (!result.id) {
      throw new Error("AI service did not return a prediction ID.");
    }

    const { data: updated, error: updateError } = await db
      .from("enhancement_jobs")
      .update({
        prediction_id: result.id,
        status: result.status || "starting",
        updated_at: new Date().toISOString(),
      })
      .eq("id", job.id)
      .eq("session_id", sessionId)
      .is("prediction_id", null)
      .select("id")
      .maybeSingle();

    if (updateError) throw updateError;

    if (!updated) {
      return NextResponse.json(
        { error: "This enhancement was already started." },
        { status: 409 }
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
