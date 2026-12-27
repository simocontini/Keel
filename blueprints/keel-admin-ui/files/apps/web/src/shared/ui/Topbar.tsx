import "./admin-ui.css";
import type { ReactNode } from "react";
import { Icon } from "./Icon.tsx";
import { Kbd } from "./Kbd.tsx";
import { getMessages } from "./messages.ts";
import { Tooltip } from "./Tooltip.tsx";

export interface TopbarProps {
  /** Product logo, or mark and name. */
  brand: ReactNode;
  onToggleSidebar: () => void;
  onOpenSearch: () => void;
  /** Right slot before notifications: assistant, help. */
  actions?: ReactNode;
  /** Profile trigger, usually a ProfileMenu. */
  profile: ReactNode;
  unreadCount?: number;
  /** Without it the notifications button is not shown. */
  onOpenNotifications?: () => void;
}

/** Shell button with an accessible name and a tooltip. */
function ShellButton({ icon, label, hasDot = false, onClick }: { icon: "panel-left" | "bell"; label: string; hasDot?: boolean; onClick?: () => void }) {
  return (
    <Tooltip content={label}>
      <button type="button" className="k-shell-btn" aria-label={label} onClick={onClick}>
        <Icon name={icon} size={18} />
        {hasDot && <span className="k-shell-btn__dot" />}
      </button>
    </Tooltip>
  );
}

/** Top band of the shell: collapse, brand, global search, assistant and help, notifications, profile. No page actions. */
export function Topbar({ brand, onToggleSidebar, onOpenSearch, actions, profile, unreadCount = 0, onOpenNotifications }: TopbarProps) {
  const messages = getMessages();
  const notificationsLabel = unreadCount > 0 ? `${messages.notifications}, ${unreadCount}` : messages.notifications;
  return (
    <header className="k-topbar">
      <ShellButton icon="panel-left" label={messages.toggleSidebar} onClick={onToggleSidebar} />
      {brand}
      <span className="k-topbar__spacer" />
      <button type="button" className="k-gsearch" onClick={onOpenSearch}>
        <Icon name="search" />
        <span className="k-gsearch__text">{messages.search}</span>
        <Kbd>⌘K</Kbd>
      </button>
      <span className="k-topbar__spacer" />
      {actions}
      {onOpenNotifications && <ShellButton icon="bell" label={notificationsLabel} hasDot={unreadCount > 0} onClick={onOpenNotifications} />}
      <span className="k-vsep" />
      {profile}
    </header>
  );
}

/**
 * Brand for the topbar: the logo when present, otherwise mark and product name.
 * @param props product name and optional logo URL
 * @returns the wordmark element
 */
export function Wordmark({ name, logoSrc, href = "/" }: { name: string; logoSrc?: string; href?: string }) {
  return (
    <a className="k-wordmark" href={href}>
      {logoSrc === undefined ? <span className="k-wordmark__mark" /> : <img src={logoSrc} alt="" height={24} />}
      {name}
    </a>
  );
}
