
  
import { NextResponse } from "next/server";
import { adminDb } from "@/lib/supabase";
import { isAdmin } from "@/lib/auth";

export async function GET(req: Request) {
  const token = req.headers.get("authorization")?.replace(/^Bearer /, "");

  if (!isAdmin(token)) {
    return NextResponse.json(
      { error: "Unauthorized." },
      { status: 401 }
    );
  }

  try {
    const { data, error } = await adminDb()
      .from("app_settings")
      .select("whatsapp_url,popup_enabled,popup_title,popup_message,popup_delay")
      .eq("id", 1)
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { error: "Could not load settings." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      settings: data || {
        whatsapp_url: "",
        popup_enabled: false,
        popup_title: "Need help?",
        popup_message: "Contact our support team on WhatsApp.",
        popup_delay: 4,
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Server error." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const token = req.headers.get("authorization")?.replace(/^Bearer /, "");

  if (!isAdmin(token)) {
    return NextResponse.json(
      { error: "Unauthorized." },
      { status: 401 }
    );
  }

  try {
    const s = await req.json();

    if (
      s.whatsapp_url &&
      !/^https:\/\/(wa\.me|api\.whatsapp\.com)\//.test(s.whatsapp_url)
    ) {
      return NextResponse.json(
        { error: "Use a valid WhatsApp link." },
        { status: 400 }
      );
    }

    const { error } = await adminDb()
      .from("app_settings")
      .upsert({
        id: 1,
        whatsapp_url: s.whatsapp_url || "",
        popup_enabled: !!s.popup_enabled,
        popup_title: String(s.popup_title || "").slice(0, 100),
        popup_message: String(s.popup_message || "").slice(0, 300),
        popup_delay: Math.max(
          0,
          Math.min(120, Number(s.popup_delay) || 0)
        ),
      });

    if (error) {
      return NextResponse.json(
        { error: "Could not save settings." },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Server error." },
      { status: 500 }
    );
  }
}
