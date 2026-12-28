import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { Resend } from "resend";
import { authOptions } from "@/lib/auth";
import { parseStoredFields } from "@/lib/application";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ slug: string }> };

export async function POST(request: Request, { params }: RouteContext) {
  const { slug } = await params;
  const session = await getServerSession(authOptions);
  const application = await prisma.application.findUnique({
    where: { slug },
    include: { owner: { select: { notificationEmail: true, name: true } } },
  });
  if (!application || !application.published) {
    return NextResponse.json({ error: "This application is not available." }, { status: 404 });
  }
  if (session?.user?.id && session.user.id === application.ownerId) {
    return NextResponse.json({ error: "Form owners cannot submit their own application." }, { status: 403 });
  }
  if (!application.owner.notificationEmail) {
    return NextResponse.json({ error: "The form owner has not set a notification email." }, { status: 409 });
  }

  const fields = parseStoredFields(application.fields);
  const body: unknown = await request.json();
  if (!body || typeof body !== "object" || !("answers" in body) || !body.answers || typeof body.answers !== "object") {
    return NextResponse.json({ error: "Enter your answers before submitting." }, { status: 400 });
  }
  const answers = body.answers as Record<string, unknown>;
  const cleanAnswers: Record<string, string> = {};
  for (const field of fields) {
    const answer = answers[field.id] ?? "";
    if (typeof answer !== "string" || (field.required && !answer.trim())) {
      return NextResponse.json({ error: `Please answer “${field.label}”.` }, { status: 400 });
    }
    if (answer.length > 5000 || (field.type === "email" && answer && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(answer))) {
      return NextResponse.json({ error: `Please check your answer for “${field.label}”.` }, { status: 400 });
    }
    cleanAnswers[field.id] = answer.trim();
  }
  if (Object.keys(answers).some((key) => !fields.some((field) => field.id === key))) {
    return NextResponse.json({ error: "The form has changed. Reload the page and try again." }, { status: 400 });
  }

  const submission = await prisma.submission.create({
    data: { applicationId: application.id, answers: JSON.stringify(cleanAnswers) },
  });

  if (!process.env.RESEND_API_KEY || !process.env.NOTIFICATION_FROM_EMAIL) {
    return NextResponse.json({
      submissionId: submission.id,
      warning: "Your application was saved, but email notifications are not configured yet.",
    }, { status: 201 });
  }
  const resend = new Resend(process.env.RESEND_API_KEY);
  let emailResult;
  try {
    emailResult = await resend.emails.send({
      from: process.env.NOTIFICATION_FROM_EMAIL,
      to: application.owner.notificationEmail,
      subject: "New application response received",
      text: [
        `A new response was submitted to "${application.title}".`,
        "",
        ...fields.flatMap((field) => [`${field.label}:`, cleanAnswers[field.id] || "(no answer)", ""]),
        `View responses: ${process.env.NEXTAUTH_URL}/dashboard`,
      ].join("\n"),
    });
  } catch (error) {
    console.error("Resend failed while sending an application notification.", error);
    return NextResponse.json({
      submissionId: submission.id,
      warning: "Your application was saved, but the notification email could not be sent.",
    }, { status: 201 });
  }
  if (emailResult.error) {
    return NextResponse.json({
      submissionId: submission.id,
      warning: "Your application was saved, but the notification email could not be sent.",
    }, { status: 201 });
  }
  return NextResponse.json({ submissionId: submission.id, notified: true }, { status: 201 });
}
