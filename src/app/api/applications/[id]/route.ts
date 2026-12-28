import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { validateFields } from "@/lib/application";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: RouteContext) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  const application = await prisma.application.findUnique({ where: { id } });
  if (!application) return NextResponse.json({ error: "Application not found." }, { status: 404 });
  const isCEO = session.user.discordId === process.env.CEO_DISCORD_USER_ID;
  if (application.ownerId !== session.user.id && !isCEO) {
    return NextResponse.json({ error: "You cannot edit this application." }, { status: 403 });
  }

  const body: unknown = await request.json();
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid form." }, { status: 400 });
  const input = body as Record<string, unknown>;
  const data: Record<string, string | boolean | object> = {};
  if ("title" in input) {
    if (typeof input.title !== "string" || !input.title.trim() || input.title.length > 120) {
      return NextResponse.json({ error: "Enter a title of 1 to 120 characters." }, { status: 400 });
    }
    data.title = input.title.trim();
  }
  if ("description" in input) {
    if (typeof input.description !== "string" || input.description.length > 1000) {
      return NextResponse.json({ error: "Description must be 1,000 characters or fewer." }, { status: 400 });
    }
    data.description = input.description.trim();
  }
  if ("fields" in input) {
    const fields = validateFields(input.fields);
    if (!fields) return NextResponse.json({ error: "One or more form questions are invalid." }, { status: 400 });
    data.fields = JSON.stringify(fields);
  }
  if ("published" in input) {
    if (typeof input.published !== "boolean") return NextResponse.json({ error: "Invalid publish status." }, { status: 400 });
    data.published = input.published;
  }
  if (Object.keys(data).length === 0) return NextResponse.json({ error: "No changes were provided." }, { status: 400 });

  const updated = await prisma.application.update({ where: { id }, data });
  return NextResponse.json({ application: updated });
}
