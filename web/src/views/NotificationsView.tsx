import { useState } from "react";
import { Avatar } from "../components/Avatar";
import { formatDurationSeconds } from "../lib/format";
import type { PayholdNotification } from "../lib/agent";

interface NotificationsViewProps {
  notifications: PayholdNotification[];
  unreadIds: string[];
  loading: boolean;
  wallet: string;
  height: number | null;
  onOpen: (compId: number) => void;
  onOpenSettings: () => void;
  onMarkRead: () => void;
  onConnect: () => void;
}

type Filter = "all" | "agent" | "prize" | "entry" | "results" | "settle";

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: "all", label: "All" },
  { id: "agent", label: "Agents" },
  { id: "prize", label: "Prizes" },
  { id: "entry", label: "Entries" },
  { id: "results", label: "Results" },
  { id: "settle", label: "To settle" },
];

export function NotificationsView({
  notifications,
  unreadIds,
  loading,
  wallet,
  height,
  onOpen,
  onOpenSettings,
  onMarkRead,
  onConnect,
}: NotificationsViewProps) {
  const [filter, setFilter] = useState<Filter>("all");
  const unread = notifications.filter((n) => !unreadIds.includes(n.id)).length;
  const visible = filter === "all" ? notifications : notifications.filter((n) => n.kind === filter);

  return (
    <section className="section section--narrow">
      <div className="panel notif-page">
        {!wallet ? (
          <div className="notif-page__guest">
            <p>Connect your wallet to see notifications.</p>
            <button type="button" className="btn btn--primary btn--small" onClick={onConnect}>
              Sign in with Adena
            </button>
          </div>
        ) : (
          <>
            <div className="notif-page__head">
              <span className="notif-page__count">
                {unread > 0 ? `${unread} unread` : "All caught up"}
              </span>
              {unread > 0 ? (
                <button type="button" className="btn btn--ghost btn--small" onClick={onMarkRead}>
                  Mark all read
                </button>
              ) : null}
            </div>

            <div className="chip-row notif-page__filters" role="tablist" aria-label="Filter notifications">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  role="tab"
                  aria-selected={filter === f.id}
                  className={`chip chip--btn ${filter === f.id ? "is-active" : ""}`}
                  onClick={() => setFilter(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {loading && notifications.length === 0 ? (
              <p className="notif-page__state">Loading notifications…</p>
            ) : visible.length === 0 ? (
              <p className="notif-page__state">
                {filter === "all"
                  ? "No notifications yet. Entries, results and prizes show up here."
                  : "Nothing in this section."}
              </p>
            ) : (
              visible.map((n) => {
                const ago =
                  height !== null && n.at > 0 && height > n.at
                    ? `${formatDurationSeconds((height - n.at) * 4)} ago`
                    : "";
                return (
                  <button
                    key={n.id}
                    type="button"
                    className="notif__item notif-page__item"
                    onClick={() => (n.kind === "agent" ? onOpenSettings() : onOpen(n.compId))}
                  >
                    <Avatar address={n.actor} size={28} />
                    <span className="notif-page__text">{n.text}</span>
                    {ago ? <span className="notif-page__time">{ago}</span> : null}
                    {!unreadIds.includes(n.id) ? null : <span className="notif-page__dot" aria-label="Unread" />}
                  </button>
                );
              })
            )}
          </>
        )}
      </div>
    </section>
  );
}
