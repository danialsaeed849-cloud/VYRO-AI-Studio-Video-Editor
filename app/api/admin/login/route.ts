import { NextResponse } from "next/server";
import { createHmac } from "crypto";

export async function POST(req: Request) {
  const { email, password } = await req.json();

  const adminEmail = process.env.ADMIN_EMAIL?.toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;
  const secret = process.env.ADMIN_SESSION_SECRET;

  if (!adminEmail || !adminPassword || !secret) {
    return NextResponse.json(
      { error: "Admin environment is not configured." },
      { status: 500 }
    );
  }

  if (
    typeof email !== "string" ||
    typeof password !== "string" ||
    email.toLowerCase() !== adminEmail ||
    password !== adminPassword
  ) {
    return NextResponse.json(
      { error: "Invalid email or password." },
      { status: 401 }
    );
  }

  const payload = Buffer.from(
    JSON.stringify({
      email: adminEmail,
      expires: Date.now() + 8 * 60 * 60 * 1000,
    })
  ).toString("base64url");

  const signature = createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");

  return NextResponse.json({ token: `${payload}.${signature}` });
}