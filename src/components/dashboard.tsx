"use client";

import Link from "next/link";
import { signOut } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";
import type { ApplicationField } from "@/lib/application";

type App = {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  slug: string;
  fields: ApplicationField[];
  published: boolean;
  owner: { name: string | null; notificationEmail: string | null };
  _count: { submissions: number };
};
type Submission = { id: string; answers: Record<string, string>; createdAt: string };
type Settings = {
  siteName: string;
  logoUrl: string;
  tagline: string;
  homeTitle: string;
  homeCopy: string;
  footerText: string;
  dashboardTitle: string;
  dashboardCopy: string;
  applyPrivacyText: string;
  applySuccessTitle: string;
  applySuccessCopy: string;
  poweredByText: string;
};
type Me = { email: string; needsEmail: boolean; isCEO: boolean; settings: Settings };
type FormState = { title: string; description: string; fields: ApplicationField[] };

const freshForm = (): FormState => ({
  title: "",
  description: "",
  fields: [{ id: `q_${Date.now()}`, label: "", type: "text", required: true }],
});

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? "Something went wrong.");
  return result as T;
}

export function Dashboard({ name }: { name: string }) {
  const [me, setMe] = useState<Me | null>(null);
  const [applications, setApplications] = useState<App[]>([]);
  const [isCEO, setIsCEO] = useState(false);
  const [selected, setSelected] = useState<App | null>(null);
  const [modalMode, setModalMode] = useState<"edit" | "responses" | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [form, setForm] = useState<FormState>(freshForm);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [email, setEmail] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [profile, listing] = await Promise.all([
        request<Me>("/api/me"),
        request<{ applications: App[]; isCEO: boolean }>("/api/applications"),
      ]);
      setMe(profile);
      setEmail(profile.email);
      setSettings(profile.settings);
      setApplications(listing.applications);
      setIsCEO(listing.isCEO);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load your dashboard.");
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function saveEmail(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    try {
      await request("/api/me", { method: "PATCH", body: JSON.stringify({ email }) });
      setNotice("Email saved. New application notifications will arrive there.");
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save email."); }
    finally { setBusy(false); }
  }

  async function createApplication(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    try {
      await request("/api/applications", { method: "POST", body: JSON.stringify(form) });
      setForm(freshForm());
      setNotice("Your application form is ready to edit and publish.");
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not create form."); }
    finally { setBusy(false); }
  }

  async function saveApplication() {
    if (!selected) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await request(`/api/applications/${selected.id}`, { method: "PATCH", body: JSON.stringify(form) });
      setNotice("Application form saved.");
      setSelected(null);
      setModalMode(null);
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save form."); }
    finally { setBusy(false); }
  }

  async function setPublished(application: App) {
    setError(""); setNotice("");
    try {
      await request(`/api/applications/${application.id}`, {
        method: "PATCH",
        body: JSON.stringify({ published: !application.published }),
      });
      setNotice(application.published ? "Form unpublished." : "Form published. Its private link is ready to share.");
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not update form."); }
  }

  async function copyApplicationLink(slug: string) {
    setError(""); setNotice("");
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/apply/${slug}`);
      setNotice("Private application link copied.");
    } catch {
      setError("Could not copy the link automatically. You can copy it from the address bar after opening it.");
    }
  }

  async function openResponses(application: App) {
    setError(""); setNotice("");
    try {
      const result = await request<{ submissions: Submission[] }>(`/api/applications/${application.id}/submissions`);
      setSubmissions(result.submissions);
      setSelected(application);
      setModalMode("responses");
    } catch (err) { setError(err instanceof Error ? err.message : "Could not load responses."); }
  }

  function editApplication(application: App) {
    setForm({ title: application.title, description: application.description, fields: application.fields });
    setSelected(application);
    setModalMode("edit");
    setSubmissions([]);
  }

  function updateQuestion(index: number, patch: Partial<ApplicationField>) {
    setForm((current) => ({
      ...current,
      fields: current.fields.map((field, fieldIndex) => fieldIndex === index ? { ...field, ...patch } : field),
    }));
  }

  async function saveSettings(event: React.FormEvent) {
    event.preventDefault();
    if (!settings) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await request("/api/settings", { method: "PATCH", body: JSON.stringify(settings) });
      setNotice("Your site identity and homepage content have been updated.");
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save settings."); }
    finally { setBusy(false); }
  }

  return (
    <main className="dashboard-shell">
      <header className="dashboard-topbar">
        <Link className="brand" href="/">{me?.settings.logoUrl ? <img src={me.settings.logoUrl} alt="" className="brand-logo" /> : <span className="brand-mark">V</span>}<span>{me?.settings.siteName ?? "Application Verse"}</span></Link>
        <div className="account">
          {isCEO && <span className="role-pill">CEO</span>}
          <span className="avatar">{name.slice(0, 1).toUpperCase()}</span><span className="account-name">{name}</span>
          <button className="button button-quiet button-small" onClick={() => signOut({ callbackUrl: "/" })}>Sign out</button>
        </div>
      </header>
      <div className="dashboard-content">
        <div className="dashboard-heading">
          <div><div className="eyebrow">YOUR PRIVATE WORKSPACE</div><h1>{me?.settings.dashboardTitle ?? `Good to see you, ${name.split(" ")[0]}.`}</h1><p>{me?.settings.dashboardCopy ?? "Make a space for the people you’re hoping to meet."}</p></div>
          <span className="workspace-orb">✦</span>
        </div>

        {error && <div className="alert alert-error" role="alert">{error}</div>}
        {notice && <div className="alert alert-success" role="status">{notice}</div>}

        {me?.needsEmail && (
          <section className="panel email-panel">
            <div className="panel-icon">✉</div>
            <div className="panel-copy"><h2>Where should we send your updates?</h2><p>Add an email address so we can let you know whenever someone applies to your forms.</p></div>
            <form onSubmit={saveEmail} className="inline-form"><input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /><button className="button button-primary" disabled={busy}>Save email</button></form>
          </section>
        )}
        {me && !me.needsEmail && (
          <div className="email-confirmation"><span className="status-dot" /> New application alerts go to <strong>{me.email}</strong><button onClick={() => { setEmail(me.email); setMe({ ...me, needsEmail: true }); }}>Change</button></div>
        )}

        <section className="work-grid">
          <div className="panel create-panel">
            <div className="panel-title-row"><div><div className="eyebrow">START SOMETHING</div><h2>Create an application</h2></div><span className="panel-index">01</span></div>
            <form onSubmit={createApplication} className="form-stack">
              <label>Form name<input required maxLength={120} value={form.title} placeholder="e.g. Community team application" onChange={(event) => setForm({ ...form, title: event.target.value })} /></label>
              <label>Short introduction<textarea maxLength={1000} rows={3} value={form.description} placeholder="Tell applicants what this is for." onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
              <QuestionEditor fields={form.fields} updateQuestion={updateQuestion} setForm={setForm} form={form} />
              <button className="button button-primary button-full" disabled={busy || !me || me.needsEmail}>Create your form <span aria-hidden="true">→</span></button>
              {me?.needsEmail && <small className="field-hint">Add your email above to create a form and receive notifications.</small>}
            </form>
          </div>

          <div className="panel list-panel">
            <div className="panel-title-row"><div><div className="eyebrow">{isCEO ? "ALL WORKSPACES" : "YOUR WORKSPACE"}</div><h2>{isCEO ? "Every application" : "Your applications"} <span className="count-pill">{applications.length}</span></h2></div><span className="panel-index">02</span></div>
            {!applications.length ? <div className="empty-state"><div className="empty-icon">✧</div><h3>Your next form starts here.</h3><p>Create a form to see it in your workspace.</p></div> : (
              <div className="application-list">
                {applications.map((application) => (
                  <article className="application-item" key={application.id}>
                    <div className="application-item-main">
                      <span className={`publication-indicator ${application.published ? "is-live" : ""}`} />
                      <div className="application-name"><h3>{application.title}</h3><p>{isCEO && <>{application.owner.name || application.owner.notificationEmail || "Member"} · </>}{application._count.submissions} {application._count.submissions === 1 ? "response" : "responses"} · {application.published ? "Published" : "Draft"}</p></div>
                      <div className="application-actions">
                        <button className="icon-button" title="Edit application" onClick={() => editApplication(application)}>✎</button>
                        <button className="icon-button" title="View responses" onClick={() => void openResponses(application)}>▤</button>
                        <button className="button button-small button-outline" onClick={() => void setPublished(application)}>{application.published ? "Unpublish" : "Publish"}</button>
                      </div>
                    </div>
                    {application.published && <div className="share-link"><span>/apply/{application.slug}</span><button onClick={() => void copyApplicationLink(application.slug)}>Copy link</button></div>}
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        {isCEO && settings && (
          <section className="panel settings-panel">
            <div className="panel-title-row"><div><div className="eyebrow">THE BIG PICTURE</div><h2>Make the site yours</h2></div><span className="panel-index">CEO</span></div>
            <p className="settings-intro">Update the logo, name, and homepage copy shown across Application Verse.</p>
            <form onSubmit={saveSettings} className="settings-grid">
              <label>Site name<input value={settings.siteName} maxLength={100} onChange={(event) => setSettings({ ...settings, siteName: event.target.value })} /></label>
              <label>Logo image URL<input value={settings.logoUrl} maxLength={300} placeholder="https://…" onChange={(event) => setSettings({ ...settings, logoUrl: event.target.value })} /></label>
              <label className="settings-wide">Tagline<input value={settings.tagline} maxLength={300} onChange={(event) => setSettings({ ...settings, tagline: event.target.value })} /></label>
              <label className="settings-wide">Homepage headline<input value={settings.homeTitle} maxLength={300} onChange={(event) => setSettings({ ...settings, homeTitle: event.target.value })} /></label>
              <label className="settings-wide">Homepage description<textarea value={settings.homeCopy} maxLength={2000} rows={3} onChange={(event) => setSettings({ ...settings, homeCopy: event.target.value })} /></label>
              <label className="settings-wide">Footer text<input value={settings.footerText} maxLength={300} onChange={(event) => setSettings({ ...settings, footerText: event.target.value })} /></label>
              <label className="settings-wide">Dashboard headline<input value={settings.dashboardTitle} maxLength={300} onChange={(event) => setSettings({ ...settings, dashboardTitle: event.target.value })} /></label>
              <label className="settings-wide">Dashboard description<textarea value={settings.dashboardCopy} maxLength={2000} rows={2} onChange={(event) => setSettings({ ...settings, dashboardCopy: event.target.value })} /></label>
              <label className="settings-wide">Application privacy notice<textarea value={settings.applyPrivacyText} maxLength={2000} rows={2} onChange={(event) => setSettings({ ...settings, applyPrivacyText: event.target.value })} /></label>
              <label>Application success headline<input value={settings.applySuccessTitle} maxLength={300} onChange={(event) => setSettings({ ...settings, applySuccessTitle: event.target.value })} /></label>
              <label>Application success message<input value={settings.applySuccessCopy} maxLength={2000} onChange={(event) => setSettings({ ...settings, applySuccessCopy: event.target.value })} /></label>
              <label>Application footer label<input value={settings.poweredByText} maxLength={300} onChange={(event) => setSettings({ ...settings, poweredByText: event.target.value })} /></label>
              <div className="settings-wide"><button className="button button-primary" disabled={busy}>Save site content</button></div>
            </form>
          </section>
        )}
        <footer className="dashboard-footer"><span>✦ {me?.settings.footerText ?? "Built for the next opportunity."}</span><Link href="/">Back to the home page</Link></footer>
      </div>

      {selected && (
        <div className="modal-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) { setSelected(null); setModalMode(null); } }}>
          <section className="modal-panel" role="dialog" aria-modal="true" aria-labelledby="modal-title">
            <div className="modal-heading"><div><div className="eyebrow">{modalMode === "responses" ? "RESPONSE INBOX" : "FORM BUILDER"}</div><h2 id="modal-title">{modalMode === "responses" ? selected.title : "Edit application"}</h2></div><button className="icon-button close-button" onClick={() => { setSelected(null); setModalMode(null); }} aria-label="Close">×</button></div>
            {modalMode === "responses" ? (
              submissions.length === 0 ? <div className="empty-state"><div className="empty-icon">✉</div><h3>No responses just yet.</h3><p>When someone applies, their answers will appear here.</p></div> : (
                <div className="response-list">{submissions.map((submission) => <article key={submission.id} className="response-card"><time>{new Date(submission.createdAt).toLocaleString()}</time>{selected.fields.map((field) => <div className="response-answer" key={field.id}><b>{field.label}</b><p>{submission.answers[field.id] || "—"}</p></div>)}</article>)}</div>
              )
            ) : (
              <div className="form-stack modal-form">
                <label>Form name<input required maxLength={120} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label>
                <label>Short introduction<textarea maxLength={1000} rows={3} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
                <QuestionEditor fields={form.fields} updateQuestion={updateQuestion} setForm={setForm} form={form} />
                <button className="button button-primary" onClick={() => void saveApplication()} disabled={busy}>Save changes</button>
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
}

function QuestionEditor({
  fields,
  updateQuestion,
  setForm,
  form,
}: {
  fields: ApplicationField[];
  updateQuestion: (index: number, patch: Partial<ApplicationField>) => void;
  setForm: React.Dispatch<React.SetStateAction<FormState>>;
  form: FormState;
}) {
  return (
    <div className="question-editor">
      <div className="questions-heading"><span>YOUR QUESTIONS</span><span>{fields.length} / 30</span></div>
      {fields.map((field, index) => (
        <div className="question-row" key={field.id}>
          <input aria-label={`Question ${index + 1}`} maxLength={160} placeholder={`Question ${index + 1}`} value={field.label} onChange={(event) => updateQuestion(index, { label: event.target.value })} />
          <select aria-label="Answer type" value={field.type} onChange={(event) => updateQuestion(index, { type: event.target.value as ApplicationField["type"] })}>
            <option value="text">Short text</option><option value="textarea">Long text</option><option value="email">Email</option><option value="number">Number</option>
          </select>
          <label className="required-toggle"><input type="checkbox" checked={field.required} onChange={(event) => updateQuestion(index, { required: event.target.checked })} />Required</label>
          <button className="remove-question" aria-label="Remove question" onClick={() => setForm({ ...form, fields: fields.filter((_, i) => i !== index) })}>×</button>
        </div>
      ))}
      <button type="button" className="add-question" disabled={fields.length >= 30} onClick={() => setForm({ ...form, fields: [...fields, { id: `q_${Date.now()}_${fields.length}`, label: "", type: "text", required: true }] })}>＋ Add a question</button>
    </div>
  );
}
