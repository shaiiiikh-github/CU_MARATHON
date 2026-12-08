import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

const USER_PROFILE_SELECT = {
  id: true,
  name: true,
  email: true,
  bio: true,
  image: true,
} as const;

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: USER_PROFILE_SELECT,
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return NextResponse.json(user);
  } catch (error) {
    console.error("PROFILE_GET_ERROR", error);
    return NextResponse.json({ error: "Internal Error" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    const { name, email, bio } = body as Record<string, unknown>;
    const updateData: { name?: string; bio?: string | null } = {};

    if (name !== undefined) {
      if (typeof name !== "string") {
        return NextResponse.json({ error: "Name must be a string" }, { status: 400 });
      }
      const trimmedName = name.trim();
      if (!trimmedName || trimmedName.length > 100) {
        return NextResponse.json(
          { error: "Name must be between 1 and 100 characters" },
          { status: 400 }
        );
      }
      updateData.name = trimmedName;
    }

    if (bio !== undefined) {
      if (bio !== null && typeof bio !== "string") {
        return NextResponse.json({ error: "Bio must be a string" }, { status: 400 });
      }
      const trimmedBio = typeof bio === "string" ? bio.trim() : null;
      if (trimmedBio && trimmedBio.length > 500) {
        return NextResponse.json(
          { error: "Bio must be 500 characters or fewer" },
          { status: 400 }
        );
      }
      updateData.bio = trimmedBio;
    }

    if (email !== undefined) {
      if (typeof email !== "string") {
        return NextResponse.json({ error: "Email must be a string" }, { status: 400 });
      }
      const normalizedEmail = email.trim().toLowerCase();
      const currentUser = await prisma.user.findUnique({
        where: { id: session.user.id },
        select: { email: true },
      });
      if (!currentUser) {
        return NextResponse.json({ error: "User not found" }, { status: 404 });
      }
      if (normalizedEmail !== (currentUser.email ?? "").toLowerCase()) {
        return NextResponse.json(
          { error: "Email changes require re-verification and are disabled" },
          { status: 400 }
        );
      }
    }

    if (Object.keys(updateData).length === 0) {
      const existingUser = await prisma.user.findUnique({
        where: { id: session.user.id },
        select: USER_PROFILE_SELECT,
      });
      return existingUser
        ? NextResponse.json(existingUser)
        : NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const updatedUser = await prisma.user.update({
      where: { id: session.user.id },
      data: updateData,
      select: USER_PROFILE_SELECT,
    });

    return NextResponse.json(updatedUser);
  } catch (error) {
    console.error("PROFILE_UPDATE_ERROR", error);
    return NextResponse.json({ error: "Internal Error" }, { status: 500 });
  }
}