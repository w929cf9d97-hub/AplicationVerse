import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SignInButton } from "@/components/sign-in-button";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [settings, session] = await Promise.all([
    prisma.siteSettings.upsert({ where: { id: "global" }, create: { id: "global" }, update: {} }),
    getServerSession(authOptions),
  ]);

  return (
    <main className="landing">
      <header className="topbar">
        <Link className="brand" href="/">
          {settings.logoUrl ? <img src={settings.logoUrl} alt="" className="brand-logo" /> : <span className="brand-mark">V</span>}
          <span>{settings.siteName}</span>
        </Link>
        {session?.user ? <Link className="button button-quiet" href="/dashboard">Open dashboard <span aria-hidden="true">↗</span></Link> : <SignInButton />}
      </header>

      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow"><span className="status-dot" /> {settings.tagline}</div>
          <h1>{settings.homeTitle}</h1>
          <p>{settings.homeCopy}</p>
          <div className="hero-actions">
            {session?.user ? <Link className="button button-primary" href="/dashboard">Go to your dashboard <span aria-hidden="true">→</span></Link> : <SignInButton primary />}
            <a className="text-link" href="#how-it-works">See how it works <span aria-hidden="true">↓</span></a>
          </div>
          <div className="hero-footnote"><span>✦</span> Private by default. Shared only by your link.</div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="orbit orbit-three" />
          <div className="planet"><span>V</span></div>
          <div className="floating-card card-form"><span className="card-icon lavender">✳</span><span><b>A form that feels like you</b><small>Thoughtful questions. Your rules.</small></span></div>
          <div className="floating-card card-inbox"><span className="card-icon mint">↗</span><span><b>A new response</b><small>Your next great fit just landed</small></span><i className="tiny-dot" /></div>
          <div className="sparkle sparkle-a">✦</div><div className="sparkle sparkle-b">✧</div><div className="sparkle sparkle-c">·</div>
        </div>
      </section>
      <section className="how-section" id="how-it-works">
        <div className="section-heading"><span className="eyebrow">SMALL STEPS, BIG POSSIBILITIES</span><h2>From idea to inbox.</h2></div>
        <div className="steps">
          <article className="step-card"><span className="step-number">01</span><div className="step-icon">⌘</div><h3>Make it yours</h3><p>Create a form and shape the questions around the opportunity you’re offering.</p></article>
          <article className="step-card"><span className="step-number">02</span><div className="step-icon">↗</div><h3>Share one private link</h3><p>Publish your form and send its unique URL to the people you want to hear from.</p></article>
          <article className="step-card"><span className="step-number">03</span><div className="step-icon">✉</div><h3>Meet the next yes</h3><p>Keep every response in your dashboard and get an email when someone applies.</p></article>
        </div>
      </section>
      <footer className="footer"><span>✦ {settings.siteName}</span><span>{settings.footerText}</span></footer>
    </main>
  );
}
