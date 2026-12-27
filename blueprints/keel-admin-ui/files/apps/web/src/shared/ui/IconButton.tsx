import "./admin-ui.css";
import type { ComponentPropsWithRef } from "react";
import { Icon } from "./Icon.tsx";
import { Tooltip } from "./Tooltip.tsx";
import type { IconName } from "./types.ts";

/** Other button attributes and the ref reach the element, so that it can open a Menu. */
export interface IconButtonProps extends Omit<ComponentPropsWithRef<"button">, "aria-label" | "children" | "className" | "type"> {
  icon: IconName;
  /** Becomes the accessible name and the tooltip. */
  label: string;
  shortcut?: string;
  size?: "md" | "sm";
  variant?: "ghost" | "outline";
}

/** Icon-only button. The label is required: it is the accessible name and the tooltip. */
export function IconButton({ icon, label, shortcut, size = "md", variant = "ghost", ...rest }: IconButtonProps) {
  const className = ["k-icon-btn", variant === "outline" ? "k-icon-btn--outline" : "", size === "sm" ? "k-icon-btn--sm" : ""].filter(Boolean).join(" ");
  return (
    <Tooltip content={label} shortcut={shortcut}>
      <button type="button" {...rest} className={className} aria-label={label}>
        <Icon name={icon} size={size === "sm" ? 15 : 16} />
      </button>
    </Tooltip>
  );
}
