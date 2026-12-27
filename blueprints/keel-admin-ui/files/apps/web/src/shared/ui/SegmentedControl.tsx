import "./admin-ui.css";
import type { KeyboardEvent } from "react";
import { Icon } from "./Icon.tsx";
import type { IconName } from "./types.ts";

export interface SegmentOption<V extends string = string> {
  value: V;
  label?: string;
  count?: number;
  icon?: IconName;
}

export interface SegmentedControlProps<V extends string = string> {
  options: readonly SegmentOption<V>[];
  value: V;
  onChange: (value: V) => void;
  ariaLabel: string;
  /** `tablist` for quick filters, `radiogroup` for an exclusive choice. */
  role?: "tablist" | "radiogroup";
}

/**
 * Finds the segment a key moves to: arrows wrap around, Home and End go to the ends.
 * @param key pressed key
 * @param index current segment
 * @param count number of segments
 * @returns the new index, or null when the key does not move
 */
export function nextSegment(key: string, index: number, count: number): number | null {
  if (key === "ArrowRight" || key === "ArrowDown") return (index + 1) % count;
  if (key === "ArrowLeft" || key === "ArrowUp") return (index - 1 + count) % count;
  if (key === "Home") return 0;
  return key === "End" ? count - 1 : null;
}

/** Rail with 2–5 options: quick filters with counts, or an exclusive choice. */
export function SegmentedControl<V extends string>({ options, value, onChange, ariaLabel, role = "tablist" }: SegmentedControlProps<V>) {
  const itemRole = role === "tablist" ? "tab" : "radio";
  const stateAttribute = role === "tablist" ? "aria-selected" : "aria-checked";
  const activeIndex = Math.max(0, options.findIndex((option) => option.value === value));
  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    const next = nextSegment(event.key, activeIndex, options.length);
    const option = next === null ? undefined : options[next];
    if (next === null || option === undefined) return;
    event.preventDefault();
    event.currentTarget.querySelectorAll("button")[next]?.focus();
    onChange(option.value);
  };
  return (
    <div className="k-seg" role={role} aria-label={ariaLabel} onKeyDown={move}>
      {options.map((option, index) => (
        <button
          key={option.value}
          type="button"
          role={itemRole}
          tabIndex={index === activeIndex ? 0 : -1}
          {...{ [stateAttribute]: option.value === value }}
          aria-label={option.label === undefined ? option.value : undefined}
          className={option.label === undefined ? "k-seg__opt k-seg__opt--icon" : "k-seg__opt"}
          onClick={() => onChange(option.value)}
        >
          {option.icon && <Icon name={option.icon} size={15} />}
          {option.label}
          {option.count !== undefined && <span className="k-seg__count">{option.count}</span>}
        </button>
      ))}
    </div>
  );
}
