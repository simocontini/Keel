import "./admin-ui.css";
import { Popover } from "radix-ui";
import { useState } from "react";
import { Avatar } from "./Avatar.tsx";
import { filterContexts, recentContexts, type ContextItem } from "./context-filter.ts";
import { Icon } from "./Icon.tsx";
import { IconButton } from "./IconButton.tsx";
import { getMessages } from "./messages.ts";
import { SearchField } from "./SearchField.tsx";

export type { ContextItem };

export interface ContextSwitcherProps {
  /** Type of context, shown as eyebrow: "Organizzazione". */
  kind: string;
  current: ContextItem;
  items: readonly ContextItem[];
  recentIds?: readonly string[];
  position?: number;
  total?: number;
  onSelect: (id: string) => void;
  onPrev?: () => void;
  onNext?: () => void;
  listHref?: string;
  listLabel?: string;
}

/** One selectable context row. */
function ContextOption({ item, isActive, onSelect }: { item: ContextItem; isActive: boolean; onSelect: (id: string) => void }) {
  return (
    <button type="button" aria-current={isActive || undefined} className={isActive ? "k-menu__item is-active" : "k-menu__item"} onClick={() => onSelect(item.id)}>
      <Avatar initials={item.initials} shape="square" />
      {item.name}
      {item.meta !== undefined && <span className="k-menu__hint k-mono">{item.meta}</span>}
      {isActive && <Icon name="check" />}
    </button>
  );
}

/** Working context (organisation, workspace, client) at the top of the pages that use it. Never in the sidebar. */
export function ContextSwitcher(props: ContextSwitcherProps) {
  const { kind, current, items, recentIds = [], position, total, onSelect, onPrev, onNext, listHref, listLabel } = props;
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const messages = getMessages();
  const matches = filterContexts(items, query);
  const recent = query === "" ? recentContexts(items, recentIds) : [];
  const select = (id: string) => {
    setIsOpen(false);
    setQuery("");
    onSelect(id);
  };
  return (
    <div className="k-context">
      <Popover.Root open={isOpen} onOpenChange={setIsOpen}>
        <Popover.Trigger asChild>
          <button type="button" className="k-context__btn">
            <Avatar initials={current.initials} shape="square" tone="accent" />
            <span className="k-context__text">
              <span className="k-context__eyebrow">{kind}</span>
              <span className="k-context__name">{current.name}</span>
            </span>
            <Icon name="chevrons-up-down" />
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content className="k-menu k-menu--wide" align="start" sideOffset={6} style={{ zIndex: "var(--z-menu)" }}>
            <div className="k-context__search">
              <SearchField label={messages.search} placeholder={messages.search} value={query} onChange={setQuery} />
            </div>
            <div className="k-context__list" role="group" aria-label={kind}>
              {recent.length > 0 && <div className="k-menu__label">{messages.recent}</div>}
              {recent.map((item) => (
                <ContextOption key={`recent-${item.id}`} item={item} isActive={item.id === current.id} onSelect={select} />
              ))}
              <div className="k-menu__label">{`${messages.allOf(kind)} (${matches.length})`}</div>
              {matches.map((item) => (
                <ContextOption key={item.id} item={item} isActive={item.id === current.id} onSelect={select} />
              ))}
            </div>
            {listHref !== undefined && (
              <div className="k-menu__foot">
                <a className="k-link" href={listHref}>{listLabel ?? messages.allOf(kind)}</a>
              </div>
            )}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {position !== undefined && total !== undefined && (
        <span className="k-context__pager">
          <IconButton icon="chevron-left" label={messages.previous} size="sm" disabled={onPrev === undefined} onClick={onPrev} />
          {messages.rangeOf(position, total, "").trim()}
          <IconButton icon="chevron-right" label={messages.next} size="sm" disabled={onNext === undefined} onClick={onNext} />
        </span>
      )}
    </div>
  );
}
