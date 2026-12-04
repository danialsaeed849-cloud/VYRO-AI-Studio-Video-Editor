import { NextResponse } from "next/server";
import { createHash } from "crypto";
import { adminDb } from "@/lib/supabase";

export async function POST(req: Request) {
  try {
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
      .select("id, expires_at, used_at")
      .eq("key_hash", keyHash)
      .maybeSingle();

    if (error) throw error;

    if (!data || data.used_at || new Date(data.expires_at) <= new Date()) {
      return NextResponse.json(
        { error: "Invalid, expired, or already used key." },
        { status: 401 }
      );
    }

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

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Activation failed. Please try again." },
      { status: 500 }
    );
  }
}