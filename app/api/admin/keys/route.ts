import { NextResponse } from "next/server";
import { randomBytes, createHash } from "crypto";
import { adminDb } from "@/lib/supabase";
import { isAdmin } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    if (!isAdmin(req.headers.get("authorization")?.replace(/^Bearer /, ""))) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const { days } = await req.json();

    if (![7, 15, 25, 30].includes(Number(days))) {
      return NextResponse.json({ error: "Invalid key duration." }, { status: 400 });
    }

    const key = `VYRO-${randomBytes(16).toString("hex").toUpperCase()}`;
    const key_hash = createHash("sha256").update(key).digest("hex");
    const expires_at = new Date(Date.now() + Number(days) * 86400000).toISOString();

    const { error } = await adminDb()
      .from("license_keys")
      .insert({ key_hash, duration_days: Number(days), expires_at });

    if (error) {
      console.error("VYRO KEY DATABASE ERROR:", error.message, error.code, error.details);
      return NextResponse.json({ error: "Could not generate key.", details: error.message }, { status: 500 });
    }

    return NextResponse.json({ key, expires_at });
  } catch (error) {
    console.error("VYRO KEY SERVER ERROR:", error);
    return NextResponse.json({ error: "Server error." }, { status: 500 });
  }
}