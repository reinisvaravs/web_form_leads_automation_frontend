import { type FormEvent, useCallback, useEffect, useState } from "react";

import {
  addNotificationDestination,
  getNotificationDestinations,
  InboxApiError,
  removeNotificationDestination,
  setNotificationDestinationEnabled,
  type NotificationDestination,
} from "./api/inbox";

const destinationErrorMessage = (error: unknown): string => {
  if (error instanceof InboxApiError && error.status === 429) {
    return "Pārāk daudz izmaiņu. Lūdzu, pēc brīža mēģiniet vēlreiz.";
  }

  return "Neizdevās saglabāt paziņojumu saņēmējus.";
};

export default function NotificationDestinationsPanel({
  onSessionExpired,
}: {
  onSessionExpired: () => void;
}) {
  const [destinations, setDestinations] = useState<NotificationDestination[]>([]);
  const [destination, setDestination] = useState("");
  const [label, setLabel] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  const handleRequestError = useCallback(
    (requestError: unknown) => {
      if (requestError instanceof InboxApiError && requestError.status === 401) {
        onSessionExpired();
        return;
      }

      setError(destinationErrorMessage(requestError));
    },
    [onSessionExpired],
  );

  useEffect(() => {
    let active = true;
    void getNotificationDestinations()
      .then((nextDestinations) => {
        if (active) setDestinations(nextDestinations);
      })
      .catch((requestError: unknown) => {
        if (active) handleRequestError(requestError);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [handleRequestError]);

  const handleAdd = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsAdding(true);
    setError(null);

    try {
      const savedDestination = await addNotificationDestination(destination.trim(), label.trim());
      setDestinations((current) => {
        const exists = current.some(({ id }) => id === savedDestination.id);
        return exists
          ? current.map((item) => (item.id === savedDestination.id ? savedDestination : item))
          : [...current, savedDestination];
      });
      setDestination("");
      setLabel("");
    } catch (requestError) {
      handleRequestError(requestError);
    } finally {
      setIsAdding(false);
    }
  };

  const handleToggle = async (item: NotificationDestination) => {
    setBusyIds((current) => new Set(current).add(item.id));
    setError(null);

    try {
      const updatedDestination = await setNotificationDestinationEnabled(item.id, !item.enabled);
      setDestinations((current) =>
        current.map((destinationItem) =>
          destinationItem.id === item.id ? updatedDestination : destinationItem,
        ),
      );
    } catch (requestError) {
      handleRequestError(requestError);
    } finally {
      setBusyIds((current) => {
        const next = new Set(current);
        next.delete(item.id);
        return next;
      });
    }
  };

  const handleRemove = async (item: NotificationDestination) => {
    const displayName = item.label || item.destination;
    if (!window.confirm(`Noņemt saņēmēju “${displayName}”?`)) return;

    setBusyIds((current) => new Set(current).add(item.id));
    setError(null);

    try {
      await removeNotificationDestination(item.id);
      setDestinations((current) => current.filter(({ id }) => id !== item.id));
    } catch (requestError) {
      handleRequestError(requestError);
    } finally {
      setBusyIds((current) => {
        const next = new Set(current);
        next.delete(item.id);
        return next;
      });
    }
  };

  return (
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
        <div>
          <h2 className="text-sm font-semibold text-slate-950">Telegram paziņojumu saņēmēji</h2>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            Serverī konfigurētais izstrādātāja saņēmējs ir paslēpts un vienmēr aktīvs.
          </p>
        </div>
        <span className="mt-2 inline-flex w-fit rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 sm:mt-0">
          {destinations.filter(({ enabled }) => enabled).length} papildu aktīvi
        </span>
      </div>

      <form onSubmit={handleAdd} className="mt-4 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <label className="sr-only" htmlFor="telegram-destination">
          Telegram saņēmējs
        </label>
        <input
          id="telegram-destination"
          value={destination}
          onChange={(event) => setDestination(event.target.value)}
          required
          maxLength={255}
          pattern="(?:-?[0-9]{1,20}|@[A-Za-z0-9_]{1,64})"
          placeholder="Chat ID vai @kanāls"
          className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-600 focus:ring-4 focus:ring-indigo-600/10"
        />
        <label className="sr-only" htmlFor="telegram-label">
          Saņēmēja nosaukums
        </label>
        <input
          id="telegram-label"
          value={label}
          onChange={(event) => setLabel(event.target.value)}
          maxLength={80}
          placeholder="Nosaukums (nav obligāts)"
          className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-600 focus:ring-4 focus:ring-indigo-600/10"
        />
        <button
          type="submit"
          disabled={isAdding || !destination.trim()}
          className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isAdding ? "Pievieno..." : "Pievienot"}
        </button>
      </form>

      {error && (
        <p className="mt-3 text-sm text-red-600" role="alert">
          {error}
        </p>
      )}

      <div className="mt-4 border-t border-slate-100 pt-3">
        {isLoading ? (
          <p className="py-2 text-sm text-slate-500">Ielādē saņēmējus...</p>
        ) : destinations.length === 0 ? (
          <p className="py-2 text-sm text-slate-500">Papildu saņēmēji vēl nav pievienoti.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {destinations.map((item) => {
              const isBusy = busyIds.has(item.id);
              return (
                <li key={item.id} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {item.label || "Telegram saņēmējs"}
                    </p>
                    <p className="truncate text-xs text-slate-500">{item.destination}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleToggle(item)}
                    disabled={isBusy}
                    aria-pressed={item.enabled}
                    className={`rounded-full px-3 py-1.5 text-xs font-medium transition disabled:opacity-50 ${
                      item.enabled
                        ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {item.enabled ? "Aktīvs" : "Izslēgts"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleRemove(item)}
                    disabled={isBusy}
                    className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                  >
                    Noņemt
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
