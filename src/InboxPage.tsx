import { type FormEvent, useCallback, useEffect, useMemo, useState } from "react";

import {
  changeLeadStatus,
  createInboxLead,
  deleteInboxLead,
  getInboxLeads,
  getInboxSession,
  InboxApiError,
  leadStatuses,
  loginToInbox,
  logoutFromInbox,
  updateInboxLead,
  type InboxLead,
  type AiTemperature,
  type LeadStatus,
} from "./api/inbox";
import type { LeadSubmission } from "./api/leads";
import LeadEditorModal from "./LeadEditorModal";
import NotificationDestinationsPanel from "./NotificationDestinationsPanel";

type AuthState = "checking" | "locked" | "unlocked";

const statusLabels: Record<LeadStatus, string> = {
  new: "Jauns",
  called: "Piezvanīts",
  meeting_scheduled: "Tikšanās norunāta",
  not_relevant: "Nav aktuāls",
};

const statusStyles: Record<LeadStatus, string> = {
  new: "bg-rose-200 text-rose-800 ring-rose-600/30",
  called: "bg-amber-200 text-amber-800 ring-amber-600/30",
  meeting_scheduled: "bg-emerald-200 text-emerald-800 ring-emerald-600/30",
  not_relevant: "bg-slate-300 text-slate-700 ring-slate-500/30",
};

const cardStatusStyles: Record<LeadStatus, string> = {
  new: "border-rose-300 bg-rose-100 shadow-rose-200/70",
  called: "border-amber-300 bg-amber-100 shadow-amber-200/70",
  meeting_scheduled: "border-emerald-300 bg-emerald-100 shadow-emerald-200/70",
  not_relevant: "border-slate-300 bg-slate-200 shadow-slate-300/60",
};

const aiTemperatureLabels: Record<AiTemperature, string> = {
  cold: "Auksts",
  warm: "Silts",
  hot: "Karsts",
};

const aiTemperatureStyles: Record<AiTemperature, string> = {
  cold: "bg-sky-100 text-sky-800 ring-sky-600/20",
  warm: "bg-orange-100 text-orange-800 ring-orange-600/20",
  hot: "bg-rose-600 text-white ring-rose-700/20",
};

const currencyFormatter = new Intl.NumberFormat("lv-LV", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});

const formatElapsed = (createdAt: string, now: number): string => {
  const elapsedMinutes = Math.max(0, Math.floor((now - new Date(createdAt).getTime()) / 60_000));
  if (elapsedMinutes < 1) return "Tikko";
  if (elapsedMinutes < 60) return `Pirms ${elapsedMinutes} min`;
  const hours = Math.floor(elapsedMinutes / 60);
  if (hours < 24) return `Pirms ${hours} st`;
  const days = Math.floor(hours / 24);
  return `Pirms ${days} d`;
};

const contactKey = (lead: InboxLead): string => {
  const email = lead.email.trim().toLowerCase();
  const phone = lead.phone.replace(/\D/gu, "");
  return email || phone || lead.id;
};

const safePhoneHref = (phone: string): string | undefined => {
  const trimmedPhone = phone.trim();
  const digitCount = trimmedPhone.replace(/\D/gu, "").length;
  if (!/^\+?[\d(). -]+$/u.test(trimmedPhone) || digitCount < 7 || digitCount > 15) {
    return undefined;
  }

  return `tel:${trimmedPhone.replace(/[(). -]/gu, "")}`;
};

const safeEmailHref = (email: string): string | undefined => {
  const trimmedEmail = email.trim();
  const containsControlCharacter = [...trimmedEmail].some((character) => {
    const codePoint = character.codePointAt(0) ?? 0;
    return codePoint <= 31 || (codePoint >= 127 && codePoint <= 159);
  });
  if (
    trimmedEmail.length < 3 ||
    trimmedEmail.length > 254 ||
    containsControlCharacter ||
    !/^[^\s@]+@[^\s@]+$/u.test(trimmedEmail)
  ) {
    return undefined;
  }

  return `mailto:${encodeURIComponent(trimmedEmail).replace(/%40/giu, "@")}`;
};

const errorMessage = (error: unknown): string => {
  if (error instanceof InboxApiError) {
    if (error.status === 401) return "Nepareizs PIN kods.";
    if (error.status === 429) return "Pārāk daudz mēģinājumu. Lūdzu, uzgaidiet 15 minūtes.";
  }
  return "Neizdevās izpildīt pieprasījumu. Lūdzu, mēģiniet vēlreiz.";
};

function PinScreen({ onUnlock }: { onUnlock: () => void }) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      await loginToInbox(pin);
      onUnlock();
    } catch (requestError) {
      setError(errorMessage(requestError));
      setPin("");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-screen place-items-center bg-slate-50 px-5 py-12">
      <main className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-indigo-600 text-base font-bold text-white shadow-lg shadow-indigo-600/20">
            LI
          </span>
          <h1 className="mt-6 text-2xl font-semibold tracking-tight text-slate-950">
            Pārdevēju inbox
          </h1>
          <p className="mt-2 text-sm text-slate-500">Ievadiet sešciparu PIN kodu, lai turpinātu.</p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-200/50"
        >
          <label htmlFor="pin" className="block text-sm font-medium text-slate-800">
            PIN kods
          </label>
          <input
            id="pin"
            type="password"
            inputMode="numeric"
            autoComplete="current-password"
            pattern="[0-9]{6}"
            minLength={6}
            maxLength={6}
            required
            autoFocus
            value={pin}
            onChange={(event) => {
              setPin(event.target.value.replace(/\D/gu, "").slice(0, 6));
              setError(null);
            }}
            disabled={isSubmitting}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "pin-error" : undefined}
            placeholder="••••••"
            className="mt-2 block w-full rounded-xl border border-slate-300 px-4 py-3 text-center text-xl tracking-[0.5em] text-slate-950 shadow-sm outline-none transition placeholder:tracking-[0.35em] placeholder:text-slate-300 focus:border-indigo-600 focus:ring-4 focus:ring-indigo-600/10 disabled:bg-slate-50"
          />
          {error && (
            <p id="pin-error" className="mt-3 text-sm text-red-600" role="alert">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={isSubmitting || pin.length !== 6}
            className="mt-5 flex w-full items-center justify-center rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSubmitting ? "Pārbauda..." : "Atvērt inbox"}
          </button>
        </form>
      </main>
    </div>
  );
}

function LeadCard({
  lead,
  duplicateCount,
  isUpdating,
  isDeleting,
  now,
  onDelete,
  onEdit,
  onStatusChange,
}: {
  lead: InboxLead;
  duplicateCount: number;
  isUpdating: boolean;
  isDeleting: boolean;
  now: number;
  onDelete: (lead: InboxLead) => void;
  onEdit: (lead: InboxLead) => void;
  onStatusChange: (leadId: string, status: LeadStatus) => void;
}) {
  return (
    <article
      className={`rounded-2xl border p-4 shadow-sm transition-colors sm:p-5 ${cardStatusStyles[lead.status]}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-base font-semibold text-slate-950">{lead.name}</h3>
            <span
              className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${statusStyles[lead.status]}`}
            >
              {statusLabels[lead.status]}
            </span>
            {duplicateCount > 1 && (
              <span className="inline-flex rounded-full bg-violet-50 px-2.5 py-1 text-xs font-medium text-violet-700 ring-1 ring-inset ring-violet-600/20">
                {duplicateCount} pieteikumi
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {lead.company} · {lead.industry}
          </p>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-slate-500">
          <p className="mr-1 font-medium text-slate-700">{formatElapsed(lead.createdAt, now)}</p>
          <button
            type="button"
            onClick={() => onEdit(lead)}
            disabled={isDeleting}
            aria-label={`Rediģēt ${lead.name}`}
            title="Rediģēt"
            className="grid size-8 place-items-center rounded-lg text-slate-400 transition hover:bg-white/70 hover:text-slate-700 disabled:opacity-40"
          >
            <svg viewBox="0 0 20 20" fill="currentColor" className="size-4" aria-hidden="true">
              <path d="M13.586 3.586a2 2 0 0 1 2.828 2.828l-8.5 8.5a1 1 0 0 1-.464.263l-3.25.812a1 1 0 0 1-1.213-1.213l.812-3.25a1 1 0 0 1 .263-.464l8.5-8.5.024.024Zm-8.03 8.738-.434 1.736 1.736-.434 7.435-7.435-1.302-1.302-7.435 7.435Z" />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => onDelete(lead)}
            disabled={isDeleting}
            aria-label={`Dzēst ${lead.name}`}
            title="Dzēst"
            className="grid size-8 place-items-center rounded-lg text-slate-400 transition hover:bg-red-50/80 hover:text-red-600 disabled:cursor-wait disabled:opacity-40"
          >
            <svg viewBox="0 0 20 20" fill="currentColor" className="size-4" aria-hidden="true">
              <path
                fillRule="evenodd"
                d="M7.75 2.5a1.75 1.75 0 0 0-1.693 1.313L5.88 4.5H3.75a.75.75 0 0 0 0 1.5h.444l.672 9.405A2.25 2.25 0 0 0 7.11 17.5h5.78a2.25 2.25 0 0 0 2.244-2.095L15.806 6h.444a.75.75 0 0 0 0-1.5h-2.13l-.177-.687A1.75 1.75 0 0 0 12.25 2.5h-4.5Zm4.82 2-.08-.313A.25.25 0 0 0 12.25 4h-4.5a.25.25 0 0 0-.242.187l-.08.313h5.142ZM6.31 6l.663 9.298a.75.75 0 0 0 .748.702h4.558a.75.75 0 0 0 .748-.702L13.69 6H6.31Z"
                clipRule="evenodd"
              />
            </svg>
          </button>
        </div>
      </div>

      <div className="mt-3">
        <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-slate-600">
          <a href={safePhoneHref(lead.phone)} className="font-medium hover:text-indigo-600">
            {lead.phone}
          </a>
          <a href={safeEmailHref(lead.email)} className="max-w-full truncate hover:text-indigo-600">
            {lead.email}
          </a>
          <span>{currencyFormatter.format(lead.monthlyRevenue)}</span>
        </div>
        <p className="mt-3 line-clamp-2 text-sm leading-5 text-slate-600">{lead.goal}</p>

        {lead.aiReviewStatus === "completed" &&
        lead.aiTemperature &&
        lead.aiReason &&
        lead.aiCallOpener ? (
          <div className="mt-3 rounded-xl border border-white/60 bg-white/55 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                AI vērtējums
              </span>
              <span
                className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${aiTemperatureStyles[lead.aiTemperature]}`}
              >
                {aiTemperatureLabels[lead.aiTemperature]}
              </span>
            </div>
            <p className="mt-2 text-sm leading-5 text-slate-700">{lead.aiReason}</p>
            <p className="mt-2 text-sm leading-5 text-slate-700">
              <span className="font-semibold text-slate-900">Sarunas sākums:</span>{" "}
              {lead.aiCallOpener}
            </p>
          </div>
        ) : (
          <p className="mt-3 text-xs font-medium text-slate-500">
            {lead.aiReviewStatus === "failed"
              ? "AI vērtējums pašlaik nav pieejams"
              : "AI vērtējums tiek sagatavots..."}
          </p>
        )}
      </div>

      <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="w-full sm:max-w-56">
          <label htmlFor={`status-${lead.id}`} className="sr-only">
            Statuss
          </label>
          <select
            id={`status-${lead.id}`}
            value={lead.status}
            disabled={isUpdating}
            onChange={(event) => onStatusChange(lead.id, event.target.value as LeadStatus)}
            className="block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-600 focus:ring-4 focus:ring-indigo-600/10 disabled:cursor-wait disabled:bg-slate-50"
          >
            {leadStatuses.map((status) => (
              <option key={status} value={status}>
                {statusLabels[status]}
              </option>
            ))}
          </select>
        </div>
        <a
          href={safePhoneHref(lead.phone)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-950"
        >
          <svg viewBox="0 0 20 20" fill="currentColor" className="size-4" aria-hidden="true">
            <path d="m3.654 1.328.95-.328a1.5 1.5 0 0 1 1.82.72l1.112 2.225a1.5 1.5 0 0 1-.353 1.77L5.93 6.81a11.05 11.05 0 0 0 7.26 7.26l1.095-1.253a1.5 1.5 0 0 1 1.77-.353l2.225 1.112a1.5 1.5 0 0 1 .72 1.82l-.328.95A3.5 3.5 0 0 1 15.363 18.7C7.6 18.7 1.3 12.4 1.3 4.637a3.5 3.5 0 0 1 2.354-3.309Z" />
          </svg>
          Zvanīt
        </a>
      </div>
    </article>
  );
}

function InboxContent({ onSessionExpired }: { onSessionExpired: () => void }) {
  const [leads, setLeads] = useState<InboxLead[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<LeadStatus | "all">("all");
  const [isLoading, setIsLoading] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [updatingLeadIds, setUpdatingLeadIds] = useState<Set<string>>(new Set());
  const [deletingLeadIds, setDeletingLeadIds] = useState<Set<string>>(new Set());
  const [editingLead, setEditingLead] = useState<InboxLead | "new" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const loadLeads = useCallback(
    async (silent = false) => {
      if (!silent) setIsLoading(true);
      try {
        const nextLeads = await getInboxLeads();
        setLeads(nextLeads);
        setError(null);
      } catch (requestError) {
        if (requestError instanceof InboxApiError && requestError.status === 401) {
          onSessionExpired();
          return;
        }
        if (!silent) setError(errorMessage(requestError));
      } finally {
        if (!silent) setIsLoading(false);
      }
    },
    [onSessionExpired],
  );

  useEffect(() => {
    const initialLoad = window.setTimeout(() => void loadLeads(), 0);
    const refreshInterval = window.setInterval(() => void loadLeads(true), 10_000);
    const clockInterval = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => {
      window.clearTimeout(initialLoad);
      window.clearInterval(refreshInterval);
      window.clearInterval(clockInterval);
    };
  }, [loadLeads]);

  const duplicateCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const lead of leads) {
      const key = contactKey(lead);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  }, [leads]);

  const groupedLeads = useMemo(() => {
    const query = search.trim().toLowerCase();
    const filtered = leads.filter((lead) => {
      const matchesStatus = statusFilter === "all" || lead.status === statusFilter;
      const matchesSearch =
        !query ||
        [
          lead.name,
          lead.phone,
          lead.email,
          lead.company,
          lead.industry,
          lead.goal,
          lead.aiReason ?? "",
          lead.aiCallOpener ?? "",
        ].some((value) => value.toLowerCase().includes(query));
      return matchesStatus && matchesSearch;
    });

    const groups = new Map<string, InboxLead[]>();
    for (const lead of filtered) {
      const key = contactKey(lead);
      groups.set(key, [...(groups.get(key) ?? []), lead]);
    }
    return [...groups.entries()];
  }, [leads, search, statusFilter]);

  const handleStatusChange = async (leadId: string, status: LeadStatus) => {
    setUpdatingLeadIds((current) => new Set(current).add(leadId));
    setError(null);
    try {
      const updatedLead = await changeLeadStatus(leadId, status);
      setLeads((current) => current.map((lead) => (lead.id === leadId ? updatedLead : lead)));
    } catch (requestError) {
      if (requestError instanceof InboxApiError && requestError.status === 401) {
        onSessionExpired();
        return;
      }
      setError(errorMessage(requestError));
    } finally {
      setUpdatingLeadIds((current) => {
        const next = new Set(current);
        next.delete(leadId);
        return next;
      });
    }
  };

  const handleSaveLead = async (submission: LeadSubmission) => {
    try {
      if (editingLead === "new") {
        const createdLead = await createInboxLead(submission);
        setLeads((current) => [createdLead, ...current]);
      } else if (editingLead) {
        const updatedLead = await updateInboxLead(editingLead.id, submission);
        setLeads((current) =>
          current.map((lead) => (lead.id === updatedLead.id ? updatedLead : lead)),
        );
      }

      setEditingLead(null);
    } catch (requestError) {
      if (requestError instanceof InboxApiError && requestError.status === 401) {
        onSessionExpired();
      }
      throw requestError;
    }
  };

  const handleDeleteLead = async (lead: InboxLead) => {
    if (
      !window.confirm(`Vai tiešām vēlaties dzēst līdu “${lead.name}”? Šo darbību nevar atsaukt.`)
    ) {
      return;
    }

    setDeletingLeadIds((current) => new Set(current).add(lead.id));
    setError(null);
    try {
      await deleteInboxLead(lead.id);
      setLeads((current) => current.filter(({ id }) => id !== lead.id));
    } catch (requestError) {
      if (requestError instanceof InboxApiError && requestError.status === 401) {
        onSessionExpired();
        return;
      }
      setError(errorMessage(requestError));
    } finally {
      setDeletingLeadIds((current) => {
        const next = new Set(current);
        next.delete(lead.id);
        return next;
      });
    }
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logoutFromInbox();
      onSessionExpired();
    } catch (requestError) {
      setError(errorMessage(requestError));
      setIsLoggingOut(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-950">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-xl bg-indigo-600 text-sm font-bold text-white">
              LI
            </span>
            <div>
              <p className="text-sm font-semibold">Lead Inbox</p>
              <p className="flex items-center gap-1.5 text-xs text-slate-500">
                <span className="size-1.5 rounded-full bg-emerald-500" /> Atjaunojas automātiski
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            disabled={isLoggingOut}
            className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            {isLoggingOut ? "Iziet..." : "Iziet"}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-10">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-indigo-600">
              Pārdošana
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Līdu iesūtne</h1>
            <p className="mt-2 text-sm text-slate-500">{leads.length} pieteikumi kopā</p>
          </div>
          <div className="flex flex-col gap-2 sm:items-end">
            <button
              type="button"
              onClick={() => setEditingLead("new")}
              className="inline-flex w-fit items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-700"
            >
              <svg viewBox="0 0 20 20" fill="currentColor" className="size-3.5" aria-hidden="true">
                <path d="M10.75 4a.75.75 0 0 0-1.5 0v5.25H4a.75.75 0 0 0 0 1.5h5.25V16a.75.75 0 0 0 1.5 0v-5.25H16a.75.75 0 0 0 0-1.5h-5.25V4Z" />
              </svg>
              Pievienot līdu
            </button>
            <div className="grid gap-3 sm:grid-cols-[minmax(240px,1fr)_200px]">
              <label className="sr-only" htmlFor="lead-search">
                Meklēt līdus
              </label>
              <input
                id="lead-search"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Meklēt vārdu, uzņēmumu..."
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-indigo-600 focus:ring-4 focus:ring-indigo-600/10"
              />
              <label className="sr-only" htmlFor="status-filter">
                Filtrēt pēc statusa
              </label>
              <select
                id="status-filter"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value as LeadStatus | "all")}
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-indigo-600 focus:ring-4 focus:ring-indigo-600/10"
              >
                <option value="all">Visi statusi</option>
                {leadStatuses.map((status) => (
                  <option key={status} value={status}>
                    {statusLabels[status]}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <NotificationDestinationsPanel onSessionExpired={onSessionExpired} />

        {error && (
          <div
            className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
            role="alert"
          >
            {error}
          </div>
        )}

        {isLoading ? (
          <div className="grid min-h-80 place-items-center">
            <p className="text-sm text-slate-500">Ielādē līdus...</p>
          </div>
        ) : groupedLeads.length === 0 ? (
          <div className="mt-8 rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <p className="font-medium text-slate-800">Nav atrasts neviens līds</p>
            <p className="mt-1 text-sm text-slate-500">Mainiet meklēšanu vai izvēlēto statusu.</p>
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            {groupedLeads.map(([key, group]) => (
              <section
                key={key}
                className={
                  group.length > 1
                    ? "rounded-3xl border border-violet-200 bg-violet-50/50 p-3 sm:p-4"
                    : ""
                }
              >
                {group.length > 1 && (
                  <p className="mb-3 px-2 text-xs font-semibold uppercase tracking-wide text-violet-700">
                    Atkārtots kontakts · {duplicateCounts.get(key)} pieteikumi
                  </p>
                )}
                <div className="space-y-2">
                  {group.map((lead) => (
                    <LeadCard
                      key={lead.id}
                      lead={lead}
                      duplicateCount={duplicateCounts.get(key) ?? 1}
                      isUpdating={updatingLeadIds.has(lead.id)}
                      isDeleting={deletingLeadIds.has(lead.id)}
                      now={now}
                      onDelete={(leadToDelete) => void handleDeleteLead(leadToDelete)}
                      onEdit={setEditingLead}
                      onStatusChange={(leadId, status) => void handleStatusChange(leadId, status)}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>

      {editingLead === "new" && (
        <LeadEditorModal onClose={() => setEditingLead(null)} onSubmit={handleSaveLead} />
      )}
      {editingLead && editingLead !== "new" && (
        <LeadEditorModal
          key={editingLead.id}
          lead={editingLead}
          onClose={() => setEditingLead(null)}
          onSubmit={handleSaveLead}
        />
      )}
    </div>
  );
}

export default function InboxPage() {
  const [authState, setAuthState] = useState<AuthState>("checking");

  useEffect(() => {
    let active = true;
    void getInboxSession()
      .then((authenticated) => {
        if (active) setAuthState(authenticated ? "unlocked" : "locked");
      })
      .catch(() => {
        if (active) setAuthState("locked");
      });
    return () => {
      active = false;
    };
  }, []);

  if (authState === "checking") {
    return (
      <div className="grid min-h-screen place-items-center bg-slate-50">
        <p className="text-sm text-slate-500">Pārbauda sesiju...</p>
      </div>
    );
  }

  if (authState === "locked") {
    return <PinScreen onUnlock={() => setAuthState("unlocked")} />;
  }

  return <InboxContent onSessionExpired={() => setAuthState("locked")} />;
}
