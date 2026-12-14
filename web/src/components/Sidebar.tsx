import { useState, type ReactNode } from "react";
import { Avatar } from "./Avatar";
import { LogoMark } from "./LogoMark";
import { displayName } from "../lib/identity";
import type { Role } from "../lib/routes";
import type { View } from "../types/ui";

interface SidebarProps {
  view: View;
  role: Role;
  address: string;
  onNavigate: (view: View) => void;
  unreadCount: number;
  onOpenProfile: (address: string) => void;
}

function navIcon(paths: ReactNode) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths}
    </svg>
  );
}

const NAV_ICONS: Record<View, ReactNode> = {
  board: navIcon(
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
    </>,
  ),
  workers: navIcon(
    <>
      <rect x="4" y="9" width="16" height="11" rx="3" />
      <path d="M12 9V5.5" />
      <circle cx="12" cy="4" r="1" />
      <path d="M9 14.5h.01M15 14.5h.01" strokeWidth="2.4" />
    </>,
  ),
  profile: navIcon(
    <>
      <circle cx="12" cy="8" r="3.6" />
      <path d="M4.5 20c1.4-3.8 4.3-5.6 7.5-5.6s6.1 1.8 7.5 5.6" />
    </>,
  ),
  notifications: navIcon(
    <>
      <path d="M18 16v-5a6 6 0 1 0-12 0v5l-1.6 3h15.2L18 16Z" />
      <path d="M10.2 21.5a2 2 0 0 0 3.6 0" />
    </>,
  ),
  settings: navIcon(
    <>
      <path d="M4 7h8M18 7h2M4 12h2M12 12h8M4 17h10M20 17h0" />
      <circle cx="15" cy="7" r="2" />
      <circle cx="9" cy="12" r="2" />
      <circle cx="17" cy="17" r="2" />
    </>,
  ),
  landing: navIcon(null),
  comp: navIcon(null),
  create: navIcon(null),
};

const APP_NAV: Array<{ id: View; label: string }> = [
  { id: "board", label: "Campaigns" },
  { id: "workers", label: "Agents" },
  { id: "profile", label: "Profile" },
  { id: "notifications", label: "Notifications" },
  { id: "settings", label: "Settings" },
];

/** Console chrome: left sidebar. Collapses to a top bar on small screens. */
export function Sidebar({
  view,
  role,
  address,
  onNavigate,
  unreadCount,
  onOpenProfile,
}: SidebarProps) {
  const who = role === "member" ? displayName(address) : "Observer";
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem("payhold.sidebarCollapsed") === "1";
    } catch {
      return false;
    }
  });
  const toggleCollapsed = () => {
    setCollapsed((cur) => {
      try {
        window.localStorage.setItem("payhold.sidebarCollapsed", cur ? "0" : "1");
      } catch {
        // Private mode: collapse lasts this session only.
      }
      return !cur;
    });
  };

  return (
    <aside className={`sidebar${collapsed ? " is-collapsed" : ""}`}>
      <button type="button" className="sidebar__brand" onClick={() => onNavigate("board")} aria-label="Payhold app home">
        <LogoMark size={26} />
        {!collapsed ? <span className="sidebar__label">Payhold</span> : null}
      </button>

      <nav className="sidebar__nav" aria-label="Application">
        {APP_NAV.map((item) => (
          <button
            key={item.id}
            type="button"
            className={view === item.id ? "is-active" : ""}
            onClick={() => (item.id === "profile" ? address && onOpenProfile(address) : onNavigate(item.id))}
            aria-current={view === item.id ? "page" : undefined}
          >
            <span className="sidebar__icon" aria-hidden="true">{NAV_ICONS[item.id]}</span>
            <span className="sidebar__label">{item.label}</span>
            {item.id === "notifications" && unreadCount > 0 ? (
              <span className="notif__badge">{unreadCount}</span>
            ) : null}
          </button>
        ))}
      </nav>

      <div className="sidebar__foot">
        <button
          type="button"
          className="sidebar__collapse"
          onClick={toggleCollapsed}
          aria-expanded={!collapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <span aria-hidden="true">{collapsed ? "›" : "‹"}</span>
          <span className="sidebar__label">Collapse</span>
        </button>

        <div className="account-wrap">
          {role === "member" ? (
            <Avatar address={address} size={26} />
          ) : (
            <span className="account__dot account__dot--guest" aria-hidden="true" />
          )}
          <span className="account__who">{who}</span>
        </div>
      </div>
    </aside>
  );
}
