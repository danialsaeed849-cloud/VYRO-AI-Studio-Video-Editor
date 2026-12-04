import { NextResponse } from "next/server";
import { adminDb } from "@/lib/supabase";
import { isAdmin } from "@/lib/auth";

export async function GET() {
  const { data } = await adminDb()
    .from("app_settings")
    .select("whatsapp_url,popup_enabled,popup_title,popup_message,popup_delay")
    .eq("id", 1)
    .maybeSingle();

  return NextResponse.json({
    settings: data || {
      whatsapp_url: "",
      popup_enabled: false,
      popup_title: "Need help?",
      popup_message: "Chat with us on WhatsApp.",
      popup_delay: 4,
    },
  });
}

export async function POST(req: Request) {
  if (!isAdmin(req.headers.get("authorization")?.replace(/^Bearer /, ""))) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const s = await req.json();

  if (s.whatsapp_url && !/^https:\/\/(wa\.me|api\.whatsapp\.com)\//.test(s.whatsapp_url)) {
    return NextResponse.json(
      { error: "Use a valid WhatsApp link." },
      { status: 400 }
    );
  }

  const { error } = await adminDb().from("app_settings").upsert({
    id: 1,
    whatsapp_url: s.whatsapp_url,
    popup_enabled: !!s.popup_enabled,
    popup_title: String(s.popup_title || "").slice(0, 100),
    popup_message: String(s.popup_message || "").slice(0, 300),
    popup_delay: Math.max(0, Math.min(120, Number(s.popup_delay) || 0)),
  });

  return error
    ? NextResponse.json({ error: "Could not save settings." }, { status: 500 })
    : NextResponse.json({ success: true });
}
