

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
      .select("id")
      .eq("prediction_id", id)
      .eq("session_id", sessionId)
      .maybeSingle();

    if (jobError) throw jobError;

    if (!job) {
      return NextResponse.json(
        { error: "This video does not belong to your session." },
        { status: 403 }
      );
    }

    const response = await fetch(
      `https://api.replicate.com/v1/predictions/${encodeURIComponent(id)}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${apiToken}`,
        },
        cache: "no-store",
      }
    );

    const result = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        { error: result.detail || "Could not check processing status." },
        { status: response.status }
      );
    }

    const status = result.status || "processing";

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
      id: result.id,
      status,
      output: result.output ?? null,
      error: result.error ?? null,
    });
  } catch {
    return NextResponse.json(
      { error: "Could not check video status." },
      { status: 500 }
    );
  }
}
