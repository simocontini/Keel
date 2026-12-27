import "./admin-ui.css";
import { useId } from "react";
import { Icon } from "./Icon.tsx";
import { getMessages } from "./messages.ts";

export interface FormFieldProps {
  label: string;
  name: string;
  type?: "text" | "email" | "number" | "password" | "url" | "tel" | "date" | "textarea";
  /** Renders a select with these options. */
  options?: readonly { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  help?: string;
  error?: string;
  optional?: boolean;
  disabled?: boolean;
  mono?: boolean;
}

/**
 * Builds the shared attributes of the field control.
 * @param props field props
 * @param ids element ids
 * @returns attributes for input, select and textarea
 */
function controlAttributes(props: FormFieldProps, ids: { control: string; describedBy: string | undefined }) {
  return {
    id: ids.control,
    name: props.name,
    value: props.value,
    disabled: props.disabled,
    placeholder: props.placeholder,
    "aria-required": props.optional === true ? undefined : true,
    "aria-invalid": props.error === undefined ? undefined : true,
    "aria-describedby": ids.describedBy,
    onBlur: props.onBlur,
  };
}

/** Visible label + control + help or error. Validation runs on blur; the error says how to fix the value. */
export function FormField(props: FormFieldProps) {
  const { label, type = "text", options, help, error, optional = false, mono = false, onChange } = props;
  const id = useId();
  const noteId = `${id}-note`;
  const attributes = controlAttributes(props, { control: id, describedBy: help !== undefined || error !== undefined ? noteId : undefined });
  const inputClass = mono ? "k-input k-input--mono" : "k-input";
  return (
    <div className={error === undefined ? "k-field" : "k-field is-invalid"}>
      <label className="k-field__label" htmlFor={id}>
        {label} {optional && <span className="k-field__opt">{getMessages().optional}</span>}
      </label>
      {options !== undefined ? (
        <select className="k-select" {...attributes} onChange={(event) => onChange(event.target.value)}>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : type === "textarea" ? (
        <textarea className="k-textarea" {...attributes} onChange={(event) => onChange(event.target.value)} />
      ) : (
        <input className={inputClass} type={type} {...attributes} onChange={(event) => onChange(event.target.value)} />
      )}
      {error !== undefined ? (
        <span id={noteId} className="k-field__error">
          <Icon name="circle-alert" size={14} />
          {error}
        </span>
      ) : (
        help !== undefined && (
          <span id={noteId} className="k-field__help">
            {help}
          </span>
        )
      )}
    </div>
  );
}
