
import { NextResponse } from "next/server";
import {
  createHash,
  createHmac,
  timingSafeEqual,
  randomUUID,
} from "crypto";
import { adminDb } from "@/lib/supabase";

function sign(payload: string) {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret) throw new Error("Session secret is missing.");

  return createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");
}

function verify(token: string) {
  try {
    const [payload, signature] = token.split(".");
    if (!payload || !signature) return false;

    const expected = sign(payload);
    const a = Buffer.from(signature);
    const b = Buffer.from(expected);

    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      return false;
    }

    const data = JSON.parse(
      Buffer.from(payload, "base64url").toString()
    );

    return (
      typeof data.expires === "number" &&
      data.expires > Date.now() &&
      typeof data.sessionId === "string" &&
      /^[0-9a-f-]{36}$/i.test(data.sessionId) &&
      [5, 7, 10, 15].includes(data.dailyLimit)
    );
  } catch {
    return false;
  }
}

export async function GET(req: Request) {
  const token = req.headers
    .get("cookie")
    ?.split(";")
    .map((item) => item.trim())
    .find((item) => item.startsWith("vyro_access="))
    ?.slice("vyro_access=".length);

  return NextResponse.json({
    active: token ? verify(token) : false,
  });
}

export async function POST(req: Request) {
  try {
    if (!process.env.ADMIN_SESSION_SECRET) {
      throw new Error("Session secret is missing.");
    }

    const { key } = await req.json();

    if (typeof key !== "string" || !key.trim()) {
      return NextResponse.json(
        { error: "Please enter an access key." },
        { status: 400 }
      );
    }

    const db = adminDb();

    const keyHash = createHash("sha256")
      .update(key.trim())
      .digest("hex");

    const { data, error } = await db
      .from("license_keys")
      .select("id, expires_at, used_at, duration_days")
      .eq("key_hash", keyHash)
      .maybeSingle();

    if (error) throw error;

    if (
      !data ||
      data.used_at ||
      new Date(data.expires_at) <= new Date()
    ) {
      return NextResponse.json(
        { error: "Invalid, expired, or already used key." },
        { status: 401 }
      );
    }

    const limits: Record<number, number> = {
      7: 5,
      15: 7,
      25: 10,
      30: 15,
    };

    const dailyLimit = limits[data.duration_days];

    if (!dailyLimit) {
      return NextResponse.json(
        { error: "This access plan is not supported." },
        { status: 400 }
      );
    }

    const expires = new Date(data.expires_at).getTime();
    const sessionId = randomUUID();

    const payload = Buffer.from(
      JSON.stringify({ expires, sessionId, dailyLimit })
    ).toString("base64url");

    const token = `${payload}.${sign(payload)}`;

    const { data: updated, error: updateError } = await db
      .from("license_keys")
      .update({ used_at: new Date().toISOString() })
      .eq("id", data.id)
      .is("used_at", null)
      .select("id")
      .maybeSingle();

    if (updateError) throw updateError;

    if (!updated) {
      return NextResponse.json(
        { error: "This key has already been used." },
        { status: 409 }
      );
    }

    const response = NextResponse.json({
      success: true,
      dailyLimit,
    });

    response.cookies.set("vyro_access", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      expires: new Date(expires),
    });

    return response;
  } catch {
    return NextResponse.json(
      { error: "Activation failed. Please try again." },
      { status: 500 }
    );
  }
}
