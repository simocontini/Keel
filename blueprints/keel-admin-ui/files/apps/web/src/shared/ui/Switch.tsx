import "./admin-ui.css";
import { useId } from "react";

export interface SwitchProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

/** Setting with immediate effect, shown as a settings row. */
export function Switch({ label, description, checked, onChange, disabled = false }: SwitchProps) {
  const id = useId();
  return (
    <div className="k-setting">
      <span className="k-choice__text">
        <label htmlFor={id} className="k-field__label">
          {label}
        </label>
        {description !== undefined && <span id={`${id}-help`} className="k-choice__help">{description}</span>}
      </span>
      <input id={id} className="k-switch" type="checkbox" role="switch" aria-describedby={description === undefined ? undefined : `${id}-help`} checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
    </div>
  );
}
