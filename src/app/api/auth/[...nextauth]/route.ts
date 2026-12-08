import { handlers } from "@/auth";
import { NextRequest, NextResponse } from "next/server";
import { checkMultiKeyRateLimit, getClientIp } from "@/lib/rate-limit";

const LOGIN_LIMIT = 10;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;

async function extractEmailFromRequest(req: Request): Promise<string | null> {
  try {
    const contentType = req.headers.get("content-type") ?? "";
    const cloned = req.clone();
    if (contentType.includes("application/json")) {
      const body = (await cloned.json()) as { email?: unknown };
      return typeof body?.email === "string" && body.email.trim()
        ? body.email.trim().toLowerCase()
        : null;
    }
    if (
      contentType.includes("application/x-www-form-urlencoded") ||
      contentType.includes("multipart/form-data")
    ) {
      const form = await cloned.formData();
      const raw = form.get("email");
      return typeof raw === "string" && raw.trim()
        ? raw.trim().toLowerCase()
        : null;
    }
  } catch {
    return null;
  }
  return null;
}

export const { GET } = handlers;

export async function POST(req: NextRequest) {
  const pathname = new URL(req.url).pathname;
  if (pathname.endsWith("/callback/credentials")) {
    const ip = getClientIp(req);
    const email = await extractEmailFromRequest(req);
    const keys = [`login:ip:${ip}`];
    if (email) {
      keys.push(`login:email:${email}`);
    }

    const rateLimit = checkMultiKeyRateLimit(keys, LOGIN_LIMIT, LOGIN_WINDOW_MS);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please try again later." },
        {
          status: 429,
          headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
        }
      );
    }
  }

  return handlers.POST(req);
}
