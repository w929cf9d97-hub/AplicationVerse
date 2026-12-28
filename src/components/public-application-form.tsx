"use client";

import { useState } from "react";
import type { ApplicationField } from "@/lib/application";

export function PublicApplicationForm({
  slug,
  fields,
  successTitle,
  successCopy,
}: {
  slug: string;
  fields: ApplicationField[];
  successTitle: string;
  successCopy: string;
}) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [warning, setWarning] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(""); setWarning(""); setBusy(true);
    try {
      const response = await fetch(`/api/apply/${slug}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Your application could not be sent.");
      if (result.warning) setWarning(result.warning);
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Your application could not be sent.");
    } finally { setBusy(false); }
  }

  if (submitted) return <div className="submission-success"><div className="success-mark">✓</div><h2>{successTitle}</h2><p>{successCopy}</p>{warning && <div className="alert alert-error">{warning}</div>}</div>;

  return (
    <form onSubmit={submit} className="public-form">
      {fields.map((field, index) => (
        <label className="public-field" key={field.id}>
          <span><span className="field-number">{String(index + 1).padStart(2, "0")}</span>{field.label}{field.required && <i aria-label="required">*</i>}</span>
          {field.type === "textarea" ? <textarea required={field.required} rows={4} maxLength={5000} value={answers[field.id] ?? ""} onChange={(event) => setAnswers({ ...answers, [field.id]: event.target.value })} /> : <input type={field.type === "number" ? "number" : field.type} required={field.required} maxLength={field.type === "number" ? undefined : 5000} value={answers[field.id] ?? ""} onChange={(event) => setAnswers({ ...answers, [field.id]: event.target.value })} />}
        </label>
      ))}
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <button className="button button-primary button-full submit-button" disabled={busy}>{busy ? "Sending your application…" : "Send your application"} <span aria-hidden="true">→</span></button>
      <p className="form-note">Your information is sent securely to the form owner.</p>
    </form>
  );
}
