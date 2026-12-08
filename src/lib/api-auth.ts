import crypto from "crypto";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export function hashApiKey(rawKey: string): string {
  return crypto.createHash("sha256").update(rawKey).digest("hex");
}

export function formatStoredApiKey(rawKey: string): {
  storedKey: string;
  keyPreview: string;
} {
  const prefix = rawKey.slice(0, 12);
  return {
    storedKey: `${prefix}:${hashApiKey(rawKey)}`,
    keyPreview: `${prefix}************************`,
  };
}

export function maskStoredApiKey(storedKey: string): string {
  const prefix = storedKey.includes(":")
    ? storedKey.split(":", 1)[0]
    : storedKey.slice(0, 12);
  return `${prefix}************************`;
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.get("authorization");
  if (authHeader?.toLowerCase().startsWith("bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  const apiKeyHeader = req.headers.get("x-api-key")?.trim();
  return apiKeyHeader || null;
}

export async function resolveAuthenticatedUserId(
  req: Request
): Promise<string | null> {
  const session = await auth();
  if (session?.user?.id) {
    return session.user.id;
  }

  const token = extractBearerToken(req);
  if (!token || !token.startsWith("ct_live_")) {
    return null;
  }

  const digest = hashApiKey(token);
  const prefix = token.slice(0, 12);

  const apiKey = await prisma.apiKey.findFirst({
    where: {
      OR: [{ key: `${prefix}:${digest}` }, { key: digest }],
    },
    select: { userId: true },
  });

  return apiKey?.userId ?? null;
}
