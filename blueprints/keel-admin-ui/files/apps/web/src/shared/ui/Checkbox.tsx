import "./admin-ui.css";
import { useEffect, useId, useRef, type ReactNode } from "react";

export interface CheckboxProps {
  label: ReactNode;
  checked: boolean;
  indeterminate?: boolean;
  onChange: (checked: boolean) => void;
  help?: string;
  disabled?: boolean;
}

/** Native checkbox with a visible label and optional help. */
export function Checkbox({ label, checked, indeterminate = false, onChange, help, disabled = false }: CheckboxProps) {
  const ref = useRef<HTMLInputElement>(null);
  const helpId = useId();
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);
  return (
    <label className="k-choice">
      <input
        ref={ref}
        className="k-check"
        type="checkbox"
        checked={checked}
        disabled={disabled}
        aria-describedby={help === undefined ? undefined : helpId}
        onChange={(event) => {
          // The browser clears the mixed state on click: only the parent decides it.
          event.target.indeterminate = indeterminate;
          onChange(event.target.checked);
        }}
      />
      <span className="k-choice__text">
        {label}
        {help !== undefined && (
          <span id={helpId} className="k-choice__help">
            {help}
          </span>
        )}
      </span>
    </label>
  );
}
