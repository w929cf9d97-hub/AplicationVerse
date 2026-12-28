import { randomBytes } from "node:crypto";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { validateFields, parseStoredFields } from "@/lib/application";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  const isCEO = session.user.discordId === process.env.CEO_DISCORD_USER_ID;
  const applications = await prisma.application.findMany({
    where: isCEO ? {} : { ownerId: session.user.id },
    include: { owner: { select: { name: true, notificationEmail: true } }, _count: { select: { submissions: true } } },
    orderBy: { updatedAt: "desc" },
  });
  return NextResponse.json({
    applications: applications.map((application) => ({
      ...application,
      fields: parseStoredFields(application.fields),
    })),
    isCEO,
  });
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  const body: unknown = await request.json();
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid form." }, { status: 400 });
  const { title, description, fields } = body as Record<string, unknown>;
  const validatedFields = validateFields(fields);
  if (
    typeof title !== "string" ||
    !title.trim() ||
    title.length > 120 ||
    typeof description !== "string" ||
    description.length > 1000 ||
    !validatedFields
  ) {
    return NextResponse.json({ error: "Check the title, description, and form questions." }, { status: 400 });
  }
  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { notificationEmail: true } });
  if (!user?.notificationEmail) return NextResponse.json({ error: "Add an email address before creating a form." }, { status: 409 });

  const application = await prisma.application.create({
    data: {
      ownerId: session.user.id,
      title: title.trim(),
      description: description.trim(),
      fields: JSON.stringify(validatedFields),
      slug: randomBytes(24).toString("base64url"),
    },
  });
  return NextResponse.json({ application }, { status: 201 });
}
