
import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual, randomUUID } from "crypto";
import { adminDb } from "@/lib/supabase";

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
    const token = cookie
      .split(";")
      .map((item) => item.trim())
      .find((item) => item.startsWith("vyro_access="))
      ?.slice("vyro_access=".length);

    if (!verifyAccess(token)) {
      return NextResponse.json(
        { error: "Please activate your access key first." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const { contentType, size } = body;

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

    return NextResponse.json({
      path,
      token: data.token,
    });
  } catch {
    return NextResponse.json(
      { error: "Could not prepare video upload." },
      { status: 500 }
    );
  }
      }
