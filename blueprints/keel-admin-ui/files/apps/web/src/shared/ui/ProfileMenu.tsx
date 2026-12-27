import "./admin-ui.css";
import { DropdownMenu } from "radix-ui";
import { Avatar } from "./Avatar.tsx";
import { Icon } from "./Icon.tsx";
import { renderMenuEntry } from "./Menu.tsx";
import { getMessages } from "./messages.ts";
import type { MenuEntry, ThemePreference } from "./types.ts";

export interface ProfileMenuProps {
  user: { name: string; email: string; initials: string };
  /** Profile, security, preferences, help. */
  items: readonly MenuEntry[];
  theme: ThemePreference;
  onThemeChange: (theme: ThemePreference) => void;
  onSignOut: () => void;
}

const THEMES: readonly ThemePreference[] = ["light", "dark", "system"];

/** Profile button of the topbar and its menu: user, items, appearance, sign out. */
export function ProfileMenu({ user, items, theme, onThemeChange, onSignOut }: ProfileMenuProps) {
  const messages = getMessages();
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button type="button" className="k-profile-btn" aria-label={`${messages.account}: ${user.name}`}>
          <Avatar initials={user.initials} />
          <span className="k-profile-btn__name">{user.name}</span>
          <Icon name="chevron-down" size={14} />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className="k-menu" align="end" sideOffset={6} style={{ width: 260, zIndex: "var(--z-profile)" }}>
          <div className="k-menu__label" style={{ display: "flex", gap: "var(--space-2)", alignItems: "center" }}>
            <Avatar initials={user.initials} tone="accent" />
            <span>
              <strong>{user.name}</strong>
              <br />
              <span className="k-muted">{user.email}</span>
            </span>
          </div>
          <DropdownMenu.Separator className="k-menu__sep" />
          {items.map(renderMenuEntry)}
          <DropdownMenu.Separator className="k-menu__sep" />
          <div className="k-menu__label">{messages.themeLabel}</div>
          <div style={{ padding: "0 var(--space-2) var(--space-2)" }}>
            <DropdownMenu.RadioGroup className="k-seg" aria-label={messages.themeLabel} value={theme}>
              {THEMES.map((value) => (
                <DropdownMenu.RadioItem key={value} className="k-seg__opt" value={value} onSelect={(event) => { event.preventDefault(); onThemeChange(value); }}>
                  {messages.theme[value]}
                </DropdownMenu.RadioItem>
              ))}
            </DropdownMenu.RadioGroup>
          </div>
          <DropdownMenu.Separator className="k-menu__sep" />
          <DropdownMenu.Item className="k-menu__item k-menu__item--danger" onSelect={onSignOut}>
            <Icon name="log-out" />
            {messages.signOut}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
