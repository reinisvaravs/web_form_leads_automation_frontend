import { type ChangeEvent, type FormEvent, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import { LeadSubmissionError, submitLead, type LeadField, type LeadFieldErrors } from "./api/leads";
import InboxPage from "./InboxPage";

type FormValues = Record<LeadField, string>;

const emptyForm: FormValues = {
  name: "",
  phone: "",
  email: "",
  company: "",
  industry: "",
  monthlyRevenue: "",
  goal: "",
};

const inputClass =
  "mt-2 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-base text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-600 focus:ring-4 focus:ring-indigo-600/10 disabled:cursor-not-allowed disabled:bg-slate-50 sm:text-sm";
const labelClass = "block text-sm font-medium text-slate-800";
const errorClass = "mt-1.5 text-sm text-red-600";

function LeadFormPage() {
  const [values, setValues] = useState<FormValues>(emptyForm);
  const [fieldErrors, setFieldErrors] = useState<LeadFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const handleChange = (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const field = event.target.name as LeadField;
    setValues((current) => ({ ...current, [field]: event.target.value }));
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
    setFormError(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    setIsSubmitted(false);
    setFormError(null);
    setFieldErrors({});

    try {
      await submitLead({
        ...values,
        monthlyRevenue: Number(values.monthlyRevenue),
      });
      setValues(emptyForm);
      setIsSubmitted(true);
    } catch (error) {
      if (error instanceof LeadSubmissionError) {
        setFormError(error.message);
        setFieldErrors(error.fieldErrors);
      } else {
        setFormError(
          "Neizdevās savienoties ar serveri. Pārbaudiet savienojumu un mēģiniet vēlreiz.",
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const describedBy = (field: LeadField): string | undefined =>
    fieldErrors[field] ? `${field}-error` : undefined;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-950">
      <header className="mx-auto flex max-w-6xl items-center px-5 py-6 sm:px-8 lg:px-10">
        <div className="flex items-center gap-3" aria-label="Lead Inbox">
          <span className="grid size-9 place-items-center rounded-xl bg-indigo-600 text-sm font-bold text-white shadow-sm">
            LI
          </span>
          <span className="text-sm font-semibold tracking-wide text-slate-900">Lead Inbox</span>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-10 px-5 pb-16 pt-6 sm:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-start lg:gap-16 lg:px-10 lg:pb-24 lg:pt-14">
        <section className="lg:sticky lg:top-10">
          <p className="mb-4 text-sm font-semibold uppercase tracking-[0.18em] text-indigo-600">
            Sāksim sarunu
          </p>
          <h1 className="max-w-xl text-4xl font-semibold tracking-tight text-slate-950 sm:text-5xl">
            Pastāstiet, ko vēlaties sasniegt.
          </h1>
          <p className="mt-5 max-w-lg text-lg leading-8 text-slate-600">
            Īsi aprakstiet savu uzņēmumu un mērķi. Mūsu komanda iepazīsies ar pieteikumu un
            sazināsies ar jums.
          </p>

          <div className="mt-8 flex items-center gap-3 text-sm text-slate-600">
            <span
              className="grid size-8 shrink-0 place-items-center rounded-full bg-emerald-100 text-emerald-700"
              aria-hidden="true"
            >
              <svg viewBox="0 0 20 20" fill="currentColor" className="size-4">
                <path
                  fillRule="evenodd"
                  d="M16.704 5.293a1 1 0 0 1 .003 1.414l-7.5 7.53a1 1 0 0 1-1.416.002l-3.5-3.5a1 1 0 0 1 1.414-1.414l2.792 2.792 6.793-6.821a1 1 0 0 1 1.414-.003Z"
                  clipRule="evenodd"
                />
              </svg>
            </span>
            Jūsu informācija tiks izmantota tikai, lai sazinātos par pieteikumu.
          </div>
        </section>

        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xl shadow-slate-200/50 sm:p-8">
          <div className="mb-7">
            <h2 className="text-xl font-semibold text-slate-950">Pieteikuma informācija</h2>
            <p className="mt-1 text-sm text-slate-500">Visi lauki ir obligāti.</p>
          </div>

          {isSubmitted && (
            <div
              className="mb-6 flex gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900"
              role="status"
            >
              <svg
                viewBox="0 0 20 20"
                fill="currentColor"
                className="mt-0.5 size-5 shrink-0"
                aria-hidden="true"
              >
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.857-9.809a.75.75 0 0 0-1.214-.882l-3.236 4.45L7.53 9.884a.75.75 0 0 0-1.06 1.06l2.5 2.5a.75.75 0 0 0 1.137-.089l3.75-5.164Z"
                  clipRule="evenodd"
                />
              </svg>
              <div>
                <p className="font-medium">Pieteikums saņemts!</p>
                <p className="mt-0.5 text-sm text-emerald-800">
                  Paldies! Mēs ar jums drīzumā sazināsimies.
                </p>
              </div>
            </div>
          )}

          {formError && (
            <div
              className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
              role="alert"
            >
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="name" className={labelClass}>
                  Vārds un uzvārds
                </label>
                <input
                  id="name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={100}
                  value={values.name}
                  onChange={handleChange}
                  disabled={isSubmitting}
                  aria-invalid={Boolean(fieldErrors.name)}
                  aria-describedby={describedBy("name")}
                  placeholder="Anna Bērziņa"
                  className={inputClass}
                />
                {fieldErrors.name && (
                  <p id="name-error" className={errorClass}>
                    {fieldErrors.name}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="phone" className={labelClass}>
                  Tālrunis
                </label>
                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  required
                  minLength={7}
                  maxLength={30}
                  value={values.phone}
                  onChange={handleChange}
                  disabled={isSubmitting}
                  aria-invalid={Boolean(fieldErrors.phone)}
                  aria-describedby={describedBy("phone")}
                  placeholder="+371 20 123 456"
                  className={inputClass}
                />
                {fieldErrors.phone && (
                  <p id="phone-error" className={errorClass}>
                    {fieldErrors.phone}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="email" className={labelClass}>
                E-pasts
              </label>
              <input
                id="email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                required
                maxLength={254}
                value={values.email}
                onChange={handleChange}
                disabled={isSubmitting}
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={describedBy("email")}
                placeholder="anna@uznemums.lv"
                className={inputClass}
              />
              {fieldErrors.email && (
                <p id="email-error" className={errorClass}>
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="company" className={labelClass}>
                  Uzņēmums
                </label>
                <input
                  id="company"
                  name="company"
                  type="text"
                  autoComplete="organization"
                  required
                  minLength={2}
                  maxLength={120}
                  value={values.company}
                  onChange={handleChange}
                  disabled={isSubmitting}
                  aria-invalid={Boolean(fieldErrors.company)}
                  aria-describedby={describedBy("company")}
                  placeholder="Uzņēmums SIA"
                  className={inputClass}
                />
                {fieldErrors.company && (
                  <p id="company-error" className={errorClass}>
                    {fieldErrors.company}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="industry" className={labelClass}>
                  Nozare
                </label>
                <input
                  id="industry"
                  name="industry"
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={values.industry}
                  onChange={handleChange}
                  disabled={isSubmitting}
                  aria-invalid={Boolean(fieldErrors.industry)}
                  aria-describedby={describedBy("industry")}
                  placeholder="E-komercija"
                  className={inputClass}
                />
                {fieldErrors.industry && (
                  <p id="industry-error" className={errorClass}>
                    {fieldErrors.industry}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="monthlyRevenue" className={labelClass}>
                Mēneša apgrozījums
              </label>
              <div className="relative mt-2">
                <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-500">
                  €
                </span>
                <input
                  id="monthlyRevenue"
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
                  aria-invalid={Boolean(fieldErrors.monthlyRevenue)}
                  aria-describedby={describedBy("monthlyRevenue")}
                  placeholder="50 000"
                  className={`${inputClass} mt-0 pl-8`}
                />
              </div>
              {fieldErrors.monthlyRevenue && (
                <p id="monthlyRevenue-error" className={errorClass}>
                  {fieldErrors.monthlyRevenue}
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between gap-4">
                <label htmlFor="goal" className={labelClass}>
                  Ko vēlaties sasniegt?
                </label>
                <span className="text-xs tabular-nums text-slate-400">
                  {values.goal.length}/2000
                </span>
              </div>
              <textarea
                id="goal"
                name="goal"
                rows={5}
                required
                minLength={10}
                maxLength={2000}
                value={values.goal}
                onChange={handleChange}
                disabled={isSubmitting}
                aria-invalid={Boolean(fieldErrors.goal)}
                aria-describedby={describedBy("goal")}
                placeholder="Piemēram, vēlos palielināt kvalificētu klientu pieteikumu skaitu..."
                className={`${inputClass} resize-y`}
              />
              {fieldErrors.goal && (
                <p id="goal-error" className={errorClass}>
                  {fieldErrors.goal}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting && (
                <svg
                  className="size-4 animate-spin"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 0 1 8-8V0C5.373 0 0 5.373 0 12h4Z"
                  />
                </svg>
              )}
              {isSubmitting ? "Nosūta pieteikumu..." : "Nosūtīt pieteikumu"}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<LeadFormPage />} />
      <Route path="/inbox" element={<InboxPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
