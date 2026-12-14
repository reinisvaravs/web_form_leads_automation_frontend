import { type ChangeEvent, type FormEvent, useEffect, useState } from "react";

import type { InboxLead } from "./api/inbox";
import type { LeadField, LeadSubmission } from "./api/leads";

type FormValues = Record<LeadField, string>;

const emptyValues: FormValues = {
  name: "",
  phone: "",
  email: "",
  company: "",
  industry: "",
  monthlyRevenue: "",
  goal: "",
};

const valuesFromLead = (lead?: InboxLead): FormValues =>
  lead
    ? {
        name: lead.name,
        phone: lead.phone,
        email: lead.email,
        company: lead.company,
        industry: lead.industry,
        monthlyRevenue: String(lead.monthlyRevenue),
        goal: lead.goal,
      }
    : emptyValues;

const inputClass =
  "mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-600 focus:ring-4 focus:ring-indigo-600/10 disabled:bg-slate-50";
const labelClass = "block text-sm font-medium text-slate-700";

export default function LeadEditorModal({
  lead,
  onClose,
  onSubmit,
}: {
  lead?: InboxLead;
  onClose: () => void;
  onSubmit: (lead: LeadSubmission) => Promise<void>;
}) {
  const [values, setValues] = useState<FormValues>(() => valuesFromLead(lead));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSubmitting) onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSubmitting, onClose]);

  const handleChange = (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const field = event.target.name as LeadField;
    setValues((current) => ({ ...current, [field]: event.target.value }));
    setError(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      await onSubmit({
        ...values,
        monthlyRevenue: Number(values.monthlyRevenue),
      });
    } catch {
      setError("Neizdevās saglabāt līdu. Pārbaudiet ievadīto informāciju un mēģiniet vēlreiz.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4 backdrop-blur-[2px]"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="lead-editor-title"
        className="max-h-[calc(100vh-2rem)] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl sm:p-7"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="lead-editor-title" className="text-xl font-semibold text-slate-950">
              {lead ? "Rediģēt līdu" : "Pievienot līdu"}
            </h2>
            <p className="mt-1 text-sm text-slate-500">Visi lauki ir obligāti.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Aizvērt"
            className="grid size-8 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
          >
            <svg viewBox="0 0 20 20" fill="currentColor" className="size-5" aria-hidden="true">
              <path d="M5.28 4.22a.75.75 0 0 0-1.06 1.06L8.94 10l-4.72 4.72a.75.75 0 1 0 1.06 1.06L10 11.06l4.72 4.72a.75.75 0 1 0 1.06-1.06L11.06 10l4.72-4.72a.75.75 0 0 0-1.06-1.06L10 8.94 5.28 4.22Z" />
            </svg>
          </button>
        </div>

        {error && (
          <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700" role="alert">
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={labelClass}>
              Vārds un uzvārds
              <input
                name="name"
                required
                minLength={2}
                maxLength={100}
                value={values.name}
                onChange={handleChange}
                disabled={isSubmitting}
                className={inputClass}
              />
            </label>
            <label className={labelClass}>
              Tālrunis
              <input
                name="phone"
                type="tel"
                required
                minLength={7}
                maxLength={30}
                value={values.phone}
                onChange={handleChange}
                disabled={isSubmitting}
                className={inputClass}
              />
            </label>
          </div>

          <label className={labelClass}>
            E-pasts
            <input
              name="email"
              type="email"
              required
              maxLength={254}
              value={values.email}
              onChange={handleChange}
              disabled={isSubmitting}
              className={inputClass}
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className={labelClass}>
              Uzņēmums
              <input
                name="company"
                required
                minLength={2}
                maxLength={120}
                value={values.company}
                onChange={handleChange}
                disabled={isSubmitting}
                className={inputClass}
              />
            </label>
            <label className={labelClass}>
              Nozare
              <input
                name="industry"
                required
                minLength={2}
                maxLength={100}
                value={values.industry}
                onChange={handleChange}
                disabled={isSubmitting}
                className={inputClass}
              />
            </label>
          </div>

          <label className={labelClass}>
            Mēneša apgrozījums (€)
            <input
              name="monthlyRevenue"
              type="number"
              inputMode="decimal"
              required
              min="0"
              max="1000000000000"
              step="1"
              value={values.monthlyRevenue}
              onChange={handleChange}
              disabled={isSubmitting}
              className={inputClass}
            />
          </label>

          <label className={labelClass}>
            Ko vēlas sasniegt?
            <textarea
              name="goal"
              rows={4}
              required
              minLength={10}
              maxLength={2000}
              value={values.goal}
              onChange={handleChange}
              disabled={isSubmitting}
              className={`${inputClass} resize-y`}
            />
          </label>

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-xl px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 disabled:opacity-50"
            >
              Atcelt
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-wait disabled:opacity-60"
            >
              {isSubmitting ? "Saglabā..." : lead ? "Saglabāt" : "Pievienot"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
