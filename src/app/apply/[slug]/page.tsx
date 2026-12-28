import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { parseStoredFields } from "@/lib/application";
import { PublicApplicationForm } from "@/components/public-application-form";

export const dynamic = "force-dynamic";

export default async function ApplyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [application, settings] = await Promise.all([
    prisma.application.findUnique({ where: { slug } }),
    prisma.siteSettings.upsert({ where: { id: "global" }, create: { id: "global" }, update: {} }),
  ]);
  if (!application?.published) notFound();
  const fields = parseStoredFields(application.fields);
  return (
    <main className="apply-shell">
      <header className="apply-topbar"><Link className="brand" href="/">{settings.logoUrl ? <img src={settings.logoUrl} alt="" className="brand-logo" /> : <span className="brand-mark">V</span>}<span>{settings.siteName}</span></Link><span className="private-tag"><span className="status-dot" /> PRIVATE APPLICATION</span></header>
      <div className="apply-content">
        <div className="eyebrow">A NEW POSSIBILITY</div>
        <h1>{application.title}</h1>
        {application.description && <p className="apply-description">{application.description}</p>}
        <div className="apply-privacy"><span>✦</span><p>{settings.applyPrivacyText}</p></div>
        <PublicApplicationForm slug={slug} fields={fields} successTitle={settings.applySuccessTitle} successCopy={settings.applySuccessCopy} />
      </div>
      <footer className="apply-footer">{settings.poweredByText} <Link href="/">{settings.siteName}</Link></footer>
    </main>
  );
}
