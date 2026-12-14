import { type FormEvent, useCallback, useEffect, useMemo, useState } from "react";

import {
  changeLeadStatus,
  getInboxLeads,
  getInboxSession,
  InboxApiError,
  leadStatuses,
  loginToInbox,
  logoutFromInbox,
  type InboxLead,
  type LeadStatus,
} from "./api/inbox";

type AuthState = "checking" | "locked" | "unlocked";

const statusLabels: Record<LeadStatus, string> = {
  new: "Jauns",
  called: "Piezvanīts",
  meeting_scheduled: "Tikšanās norunāta",
  not_relevant: "Nav aktuāls",
};

const statusStyles: Record<LeadStatus, string> = {
  new: "bg-indigo-50 text-indigo-700 ring-indigo-600/20",
  called: "bg-amber-50 text-amber-700 ring-amber-600/20",
  meeting_scheduled: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  not_relevant: "bg-slate-100 text-slate-600 ring-slate-500/20",
};

const currencyFormatter = new Intl.NumberFormat("lv-LV", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});

const dateFormatter = new Intl.DateTimeFormat("lv-LV", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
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
  now,
  onStatusChange,
}: {
  lead: InboxLead;
  duplicateCount: number;
  isUpdating: boolean;
  now: number;
  onStatusChange: (leadId: string, status: LeadStatus) => void;
}) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-lg font-semibold text-slate-950">{lead.name}</h3>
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
        <div className="text-right text-xs text-slate-500">
          <p className="font-medium text-slate-700">{formatElapsed(lead.createdAt, now)}</p>
          <p className="mt-1">{dateFormatter.format(new Date(lead.createdAt))}</p>
        </div>
      </div>

      <div className="mt-5 grid gap-3 text-sm sm:grid-cols-3">
        <a
          href={`tel:${lead.phone}`}
          className="rounded-xl bg-slate-50 px-3.5 py-3 text-slate-700 transition hover:bg-slate-100"
        >
          <span className="block text-xs text-slate-400">Tālrunis</span>
          <span className="mt-1 block font-medium">{lead.phone}</span>
        </a>
        <a
          href={`mailto:${lead.email}`}
          className="min-w-0 rounded-xl bg-slate-50 px-3.5 py-3 text-slate-700 transition hover:bg-slate-100"
        >
          <span className="block text-xs text-slate-400">E-pasts</span>
          <span className="mt-1 block truncate font-medium">{lead.email}</span>
        </a>
        <div className="rounded-xl bg-slate-50 px-3.5 py-3 text-slate-700">
          <span className="block text-xs text-slate-400">Mēneša apgrozījums</span>
          <span className="mt-1 block font-medium">
            {currencyFormatter.format(lead.monthlyRevenue)}
          </span>
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-slate-200 p-4">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Vēlas sasniegt</p>
        <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{lead.goal}</p>
      </div>

      <div className="mt-5 flex flex-col gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="w-full sm:max-w-56">
          <label htmlFor={`status-${lead.id}`} className="block text-xs font-medium text-slate-500">
            Statuss
          </label>
          <select
            id={`status-${lead.id}`}
            value={lead.status}
            disabled={isUpdating}
            onChange={(event) => onStatusChange(lead.id, event.target.value as LeadStatus)}
            className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-600 focus:ring-4 focus:ring-indigo-600/10 disabled:cursor-wait disabled:bg-slate-50"
          >
            {leadStatuses.map((status) => (
              <option key={status} value={status}>
                {statusLabels[status]}
              </option>
            ))}
          </select>
        </div>
        <a
          href={`tel:${lead.phone}`}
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
        [lead.name, lead.phone, lead.email, lead.company, lead.industry, lead.goal].some((value) =>
          value.toLowerCase().includes(query),
        );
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
          <div className="mt-8 space-y-6">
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
                <div className="space-y-3">
                  {group.map((lead) => (
                    <LeadCard
                      key={lead.id}
                      lead={lead}
                      duplicateCount={duplicateCounts.get(key) ?? 1}
                      isUpdating={updatingLeadIds.has(lead.id)}
                      now={now}
                      onStatusChange={(leadId, status) => void handleStatusChange(leadId, status)}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>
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
