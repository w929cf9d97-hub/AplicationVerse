import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { validEmail } from "@/lib/application";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });

  const [user, settings] = await Promise.all([
    prisma.user.findUnique({ where: { id: session.user.id }, select: { notificationEmail: true } }),
    prisma.siteSettings.upsert({
      where: { id: "global" },
      create: { id: "global" },
      update: {},
    }),
  ]);
  return NextResponse.json({
    email: user?.notificationEmail ?? "",
    needsEmail: !user?.notificationEmail,
    isCEO: session.user.discordId === process.env.CEO_DISCORD_USER_ID,
    settings,
  });
}

export async function PATCH(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  const body: unknown = await request.json();
  if (!body || typeof body !== "object" || !("email" in body) || !validEmail(body.email)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }

  try {
    const updated = await prisma.user.update({
      where: { id: session.user.id },
      data: { notificationEmail: body.email.trim().toLowerCase() },
      select: { notificationEmail: true },
    });
    return NextResponse.json({ email: updated.notificationEmail });
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return NextResponse.json({ error: "That email address is already in use." }, { status: 409 });
    }
    throw error;
  }
}
