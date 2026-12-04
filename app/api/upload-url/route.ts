
import { NextResponse } from "next/server";
import {
  createHmac,
  timingSafeEqual,
  randomUUID,
} from "crypto";
import { adminDb } from "@/lib/supabase";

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
        { error: "Please activate your access key first." },
        { status: 401 }
      );
    }

    const { contentType, size } = await req.json();

    const allowedTypes = [
      "video/mp4",
      "video/quicktime",
      "video/webm",
    ];

    if (!allowedTypes.includes(contentType)) {
      return NextResponse.json(
        { error: "Unsupported video format." },
        { status: 400 }
      );
    }

    if (
      typeof size !== "number" ||
      size <= 0 ||
      size > 50 * 1024 * 1024
    ) {
      return NextResponse.json(
        { error: "Maximum video size is 50 MB." },
        { status: 400 }
      );
    }

    const extension =
      contentType === "video/quicktime" ? "mov" :
      contentType === "video/webm" ? "webm" : "mp4";

    const path = `${randomUUID()}.${extension}`;

    const { data, error } = await adminDb()
      .storage
      .from("vyro-videos")
      .createSignedUploadUrl(path);

    if (error || !data) {
      throw error || new Error("Upload URL creation failed.");
    }

    const { error: jobError } = await adminDb()
      .from("enhancement_jobs")
      .insert({
        session_id: sessionId,
        upload_path: path,
        status: "uploaded",
      });

    if (jobError) {
      await adminDb()
        .storage
        .from("vyro-videos")
        .remove([path]);

      throw jobError;
    }

    return NextResponse.json({
      path,
      token: data.token,
    });

  } catch (error) {
    console.error("VYRO UPLOAD PREP ERROR:", error);

    const details =
      error instanceof Error
        ? error.message
        : String(error);

    return NextResponse.json(
      {
        error: "Could not prepare video upload.",
        details,
      },
      { status: 500 }
    );
  }
}