import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { parseStoredAnswers } from "@/lib/application";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  const application = await prisma.application.findUnique({ where: { id }, select: { ownerId: true } });
  if (!application) return NextResponse.json({ error: "Application not found." }, { status: 404 });
  if (application.ownerId !== session.user.id && session.user.discordId !== process.env.CEO_DISCORD_USER_ID) {
    return NextResponse.json({ error: "You cannot view these applications." }, { status: 403 });
  }
  const submissions = await prisma.submission.findMany({
    where: { applicationId: id },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({
    submissions: submissions.map((submission) => ({
      ...submission,
      answers: parseStoredAnswers(submission.answers),
    })),
  });
}
