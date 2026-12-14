import { type FormEvent, useCallback, useEffect, useState } from "react";

import {
  addNotificationDestination,
  getNotificationDestinations,
  getTelegramBotProfile,
  InboxApiError,
  removeNotificationDestination,
  setNotificationDestinationEnabled,
  type NotificationDestination,
  type TelegramBotProfile,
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
  const [bot, setBot] = useState<TelegramBotProfile | null>(null);
  const [destination, setDestination] = useState("");
  const [label, setLabel] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isBotLoading, setIsBotLoading] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [botError, setBotError] = useState(false);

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
    if (!isOpen) return;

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

    void getTelegramBotProfile()
      .then((profile) => {
        if (active) setBot(profile);
      })
      .catch((requestError: unknown) => {
        if (!active) return;
        if (requestError instanceof InboxApiError && requestError.status === 401) {
          onSessionExpired();
          return;
        }
        setBotError(true);
      })
      .finally(() => {
        if (active) setIsBotLoading(false);
      });

    return () => {
      active = false;
    };
  }, [handleRequestError, isOpen, onSessionExpired]);

  const handlePanelToggle = () => {
    if (!isOpen) {
      setIsLoading(true);
      setIsBotLoading(true);
      setBotError(false);
    }
    setIsOpen((current) => !current);
  };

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
      <button
        type="button"
        onClick={handlePanelToggle}
        aria-expanded={isOpen}
        aria-controls="telegram-destination-settings"
        className="flex w-full items-center justify-between gap-4 text-left"
      >
        <div>
          <h2 className="text-sm font-semibold text-slate-950">Konfigurēt Telegram saņēmēju</h2>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            Pievienojiet adresātus, kuri saņems paziņojumus par jauniem līdiem.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {!isLoading && destinations.length > 0 && (
            <span className="hidden rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 sm:inline-flex">
              {destinations.filter(({ enabled }) => enabled).length} aktīvi
            </span>
          )}
          <svg
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden="true"
            className={`size-5 text-slate-400 transition-transform ${isOpen ? "rotate-180" : ""}`}
          >
            <path d="m5 7.5 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      </button>

      {isOpen && (
        <div id="telegram-destination-settings" className="mt-5 border-t border-slate-100 pt-5">
          <div className="rounded-xl bg-slate-50 p-4">
            <h3 className="text-sm font-semibold text-slate-900">Savienošana trīs soļos</h3>
            <ol className="mt-3 space-y-3 text-sm leading-6 text-slate-600">
              <li className="flex gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700">
                  1
                </span>
                <span>
                  Atveriet{" "}
                  {bot ? (
                    <a
                      href={`https://t.me/${bot.username}`}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-indigo-700 hover:text-indigo-600"
                    >
                      @{bot.username}
                    </a>
                  ) : isBotLoading ? (
                    <span className="font-medium text-slate-500">botu...</span>
                  ) : (
                    <span className="font-medium text-slate-700">paziņojumu botu</span>
                  )}{" "}
                  un nospiediet <strong className="font-semibold text-slate-800">Start</strong> vai
                  nosūtiet <code className="rounded bg-white px-1.5 py-0.5 text-xs">/start</code>.
                  Bots nedrīkst pirmais uzsākt privātu sarunu.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700">
                  2
                </span>
                <span>
                  Lai atrastu savu skaitlisko Telegram ID, uzrakstiet{" "}
                  <a
                    href="https://t.me/userinfobot"
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-indigo-700 hover:text-indigo-600"
                  >
                    @userinfobot
                  </a>{" "}
                  un nokopējiet lauku <strong className="font-semibold text-slate-800">Id</strong>.
                  Tālruņa numurs un personīgais @lietotājvārds šeit netiek atbalstīts.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700">
                  3
                </span>
                <span>
                  Ievadiet ID zemāk. Publiskam kanālam var izmantot{" "}
                  <code className="rounded bg-white px-1.5 py-0.5 text-xs">@kanāls</code>, ja bots
                  ir pievienots kanālam ar publicēšanas tiesībām.
                </span>
              </li>
            </ol>
            {botError && (
              <p className="mt-3 text-xs text-amber-700">
                Bota nosaukumu pašlaik nevar ielādēt, bet saņēmēju joprojām var konfigurēt.
              </p>
            )}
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
              placeholder="Telegram ID vai @kanāls"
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
        </div>
      )}
    </section>
  );
}
