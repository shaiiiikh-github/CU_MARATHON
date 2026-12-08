import { prisma } from "@/lib/prisma";
import crypto from "crypto";
import { NextResponse } from "next/server";
import { sendPasswordResetEmail } from "@/lib/mail";
import { checkMultiKeyRateLimit, getClientIp } from "@/lib/rate-limit";

const UNIFORM_RESPONSE_MESSAGE =
  "If an account with that email exists, a reset link has been sent.";
const FORGOT_LIMIT = 5;
const FORGOT_WINDOW_MS = 15 * 60 * 1000;

export async function POST(req: Request) {
  try {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ message: "Invalid JSON body" }, { status: 400 });
    }

    const rawEmail =
      body && typeof body === "object" && "email" in body
        ? (body as { email?: unknown }).email
        : undefined;

    if (typeof rawEmail !== "string" || !rawEmail.trim()) {
      return NextResponse.json({ message: "Email is required" }, { status: 400 });
    }

    const normalizedEmail = rawEmail.trim().toLowerCase();
    const clientIp = getClientIp(req);
    const rateLimit = checkMultiKeyRateLimit(
      [`forgot:ip:${clientIp}`, `forgot:email:${normalizedEmail}`],
      FORGOT_LIMIT,
      FORGOT_WINDOW_MS
    );

    if (!rateLimit.allowed) {
      return NextResponse.json(
        { message: "Too many reset requests. Please try again later." },
        {
          status: 429,
          headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
        }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true },
    });

    if (!user) {
      return NextResponse.json({ message: UNIFORM_RESPONSE_MESSAGE });
    }

    const token = crypto.randomBytes(32).toString("hex");
    const expires = new Date(Date.now() + 3600000);

    await prisma.$transaction([
      prisma.verificationToken.deleteMany({
        where: { identifier: normalizedEmail },
      }),
      prisma.verificationToken.create({
        data: {
          identifier: normalizedEmail,
          token,
          expires,
        },
      }),
    ]);

    try {
      await sendPasswordResetEmail(normalizedEmail, token);
    } catch (mailError) {
      console.error("Forgot password email delivery failed:", mailError);
    }

    return NextResponse.json({ message: UNIFORM_RESPONSE_MESSAGE });
  } catch (error) {
    console.error("Forgot password error:", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}
