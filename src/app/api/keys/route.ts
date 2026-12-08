import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import crypto from "crypto";
import { formatStoredApiKey, maskStoredApiKey } from "@/lib/api-auth";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const keys = await prisma.apiKey.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        key: true,
        createdAt: true,
      },
    });

    return NextResponse.json(
      keys.map((item) => ({
        id: item.id,
        name: item.name,
        keyPreview: maskStoredApiKey(item.key),
        createdAt: item.createdAt,
      }))
    );
  } catch (error) {
    console.error("API_KEY_GET_ERROR", error);
    return NextResponse.json({ error: "Internal Error" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let body: unknown = {};
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const rawName =
      body && typeof body === "object" && "name" in body
        ? (body as { name?: unknown }).name
        : undefined;

    if (rawName !== undefined && typeof rawName !== "string") {
      return NextResponse.json({ error: "Name must be a string" }, { status: 400 });
    }

    const trimmedName = typeof rawName === "string" ? rawName.trim() : "";
    if (trimmedName.length > 64) {
      return NextResponse.json(
        { error: "Name must be 64 characters or fewer" },
        { status: 400 }
      );
    }

    const rawKey = `ct_live_${crypto.randomBytes(24).toString("hex")}`;
    const { storedKey, keyPreview } = formatStoredApiKey(rawKey);

    const newKey = await prisma.apiKey.create({
      data: {
        name: trimmedName || "Production API Key",
        key: storedKey,
        userId: session.user.id,
      },
      select: {
        id: true,
        name: true,
        createdAt: true,
      },
    });

    return NextResponse.json({
      ...newKey,
      key: rawKey,
      keyPreview,
    });
  } catch (error) {
    console.error("API_KEY_POST_ERROR", error);
    return NextResponse.json({ error: "Internal Error" }, { status: 500 });
  }
}