import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const editable = [
  "siteName",
  "logoUrl",
  "tagline",
  "homeTitle",
  "homeCopy",
  "footerText",
  "dashboardTitle",
  "dashboardCopy",
  "applyPrivacyText",
  "applySuccessTitle",
  "applySuccessCopy",
  "poweredByText",
] as const;

export async function PATCH(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.user.discordId !== process.env.CEO_DISCORD_USER_ID) {
    return NextResponse.json({ error: "CEO access is required." }, { status: 403 });
  }

  const body: unknown = await request.json();
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid settings." }, { status: 400 });
  }
  const input = body as Record<string, unknown>;
  const data: Record<string, string> = {};
  for (const key of editable) {
    if (key in input) {
      const value = input[key];
      const maximumLength = ["homeCopy", "dashboardCopy", "applyPrivacyText", "applySuccessCopy"].includes(key) ? 2000 : 300;
      if (typeof value !== "string" || value.length > maximumLength) {
        return NextResponse.json({ error: `Invalid value for ${key}.` }, { status: 400 });
      }
      if (key === "siteName" && !value.trim()) {
        return NextResponse.json({ error: "Site name cannot be empty." }, { status: 400 });
      }
      if (key === "logoUrl" && value) {
        let url: URL;
        try {
          url = new URL(value);
        } catch {
          return NextResponse.json({ error: "Logo URL must be a valid HTTP or HTTPS URL." }, { status: 400 });
        }
        if (url.protocol !== "https:" && url.protocol !== "http:") {
          return NextResponse.json({ error: "Logo URL must be a valid HTTP or HTTPS URL." }, { status: 400 });
        }
      }
      data[key] = value.trim();
    }
  }
  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "No editable settings were provided." }, { status: 400 });
  }
  const settings = await prisma.siteSettings.upsert({
    where: { id: "global" },
    create: { id: "global", ...data },
    update: data,
  });
  return NextResponse.json({ settings });
}
