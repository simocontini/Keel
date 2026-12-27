import "./admin-ui.css";
import type { ComponentPropsWithRef, MouseEvent, ReactNode } from "react";
import { Icon } from "./Icon.tsx";
import { Spinner } from "./Spinner.tsx";
import type { IconName } from "./types.ts";

/** Other button attributes and the ref reach the element, so that it can open a Menu. */
export interface ButtonProps extends Omit<ComponentPropsWithRef<"button">, "className"> {
  variant?: "primary" | "secondary" | "ghost" | "accent" | "assist" | "danger";
  /** `md` = control-lg (page header), `sm` = control-md (toolbars, forms, dialogs). */
  size?: "md" | "sm";
  icon?: IconName;
  loading?: boolean;
  /** Renders a link styled as a button. */
  href?: string;
  type?: "button" | "submit";
  children: ReactNode;
}

/**
 * Stops a second submission. The button stays focusable, so the focus is not lost while it loads.
 * @param event click, also the one the browser sends for Enter in a field
 */
function ignoreClick(event: MouseEvent) {
  event.preventDefault();
}

/** Button whose label starts with a verb, in sentence case. One `primary` per view. */
export function Button({ variant = "secondary", size = "md", icon, loading = false, disabled = false, href, type = "button", onClick, children, ...rest }: ButtonProps) {
  const className = `k-btn k-btn--${variant}${size === "sm" ? " k-btn--sm" : ""}`;
  const content = (
    <>
      {loading ? <Spinner /> : icon && <Icon name={icon} />}
      {children}
    </>
  );
  if (href !== undefined && !disabled && !loading) {
    // The attributes shared by the two elements; their handlers differ only in the type of the element.
    const shared = { ...rest, onClick } as unknown as ComponentPropsWithRef<"a">;
    return (
      <a {...shared} className={className} href={href}>
        {content}
      </a>
    );
  }
  return (
    <button {...rest} className={className} type={type} disabled={disabled} aria-busy={loading || undefined} aria-disabled={loading || undefined} onClick={loading ? ignoreClick : onClick}>
      {content}
    </button>
  );
}
