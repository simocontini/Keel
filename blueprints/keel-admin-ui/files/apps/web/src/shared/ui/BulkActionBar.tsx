import "./admin-ui.css";
import { useState } from "react";
import { Icon } from "./Icon.tsx";
import { getMessages } from "./messages.ts";
import type { IconName, Noun } from "./types.ts";

export interface BulkActionBarProps {
  count: number;
  noun: Noun;
  actions: readonly { label: string; icon?: IconName; onClick: () => void }[];
  onClear: () => void;
  /** Called only after the confirmation in the bar. */
  onDelete?: () => void;
  /** Name of the item when one row is selected, for "Delete <name>?". */
  singleName?: string;
}

/**
 * Names the object of a deletion: the item name for one row, "2 utenti" otherwise.
 * @param props selection
 * @returns the subject used in the confirmation
 */
export function deletionSubject({ count, noun, singleName }: Pick<BulkActionBarProps, "count" | "noun" | "singleName">): string {
  if (count === 1) return singleName ?? `1 ${noun.one}`;
  return `${count} ${noun.many}`;
}

/** Replaces the table toolbar while rows are selected. Delete asks for confirmation inside the bar. */
export function BulkActionBar({ count, noun, actions, onClear, onDelete, singleName }: BulkActionBarProps) {
  const messages = getMessages();
  const [phase, setPhase] = useState<"idle" | "confirming" | "cancelled">("idle");
  const subject = deletionSubject({ count, noun, singleName });
  if (phase === "confirming" && onDelete) {
    return (
      <div className="k-bulk" role="toolbar" aria-label={messages.deleteQuestion(subject)}>
        <span className="k-bulk__count" aria-live="polite">
          {messages.deleteQuestion(subject)} <span className="k-bulk__muted">{messages.irreversible}</span>
        </span>
        <div className="k-bulk__actions">
          <button type="button" className="k-bulk__btn k-bulk__btn--plain" autoFocus onClick={() => setPhase("cancelled")}>
            {messages.cancel}
          </button>
          <button type="button" className="k-bulk__btn k-bulk__btn--confirm" onClick={() => { setPhase("idle"); onDelete(); }}>
            {messages.deleteConfirm(subject)}
          </button>
        </div>
      </div>
    );
  }
  const label = `${count} ${messages.selected(count, count === 1 ? noun.one : noun.many)}`;
  return (
    <div className="k-bulk" role="toolbar" aria-label={label}>
      <span className="k-bulk__count" aria-live="polite">
        <span className="k-bulk__num">{count}</span>
        {messages.selected(count, count === 1 ? noun.one : noun.many)}
        <button type="button" className="k-bulk__btn k-bulk__btn--plain" onClick={onClear}>
          {messages.clearSelection}
        </button>
      </span>
      <div className="k-bulk__actions">
        {actions.map((action) => (
          <button key={action.label} type="button" className="k-bulk__btn" onClick={action.onClick}>
            {action.icon && <Icon name={action.icon} />}
            {action.label}
          </button>
        ))}
        {onDelete && (
          <>
            <span className="k-bulk__sep" aria-hidden="true" />
            <button type="button" className="k-bulk__btn k-bulk__btn--danger" autoFocus={phase === "cancelled"} onClick={() => setPhase("confirming")}>
              <Icon name="trash-2" />
              {messages.deleteAction}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
