import "./admin-ui.css";
import { Dialog as DialogPrimitive } from "radix-ui";
import type { ReactNode } from "react";
import { IconButton } from "./IconButton.tsx";
import { getMessages } from "./messages.ts";
import { useReturnFocus } from "./return-focus.ts";

export interface DrawerProps {
  open: boolean;
  title: string;
  subtitle?: ReactNode;
  /** Unsaved changes: the consumer asks for confirmation in `onClose`. */
  dirty?: boolean;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
}

/**
 * Puts the focus on the first field that takes it, or on the panel when there is none. On the close button it would open its tooltip,
 * and the first Esc would close the tooltip instead of the panel.
 * @param event sent by Radix when the panel opens, on the panel itself
 */
function focusFirstField(event: Event) {
  event.preventDefault();
  const panel = event.currentTarget;
  if (!(panel instanceof HTMLElement)) return;
  // The browser refuses the focus to a hidden field, so each one is tried in order.
  for (const field of panel.querySelectorAll<HTMLElement>(".k-drawer__body :is(input, select, textarea):not(:disabled)")) {
    field.focus();
    if (document.activeElement === field) return;
  }
  panel.focus();
}

/** Side panel to edit or inspect a record. Esc and the overlay call `onClose`. */
export function Drawer({ open, title, subtitle, dirty = false, onClose, footer, children }: DrawerProps) {
  const returnFocus = useReturnFocus(open);
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(isOpen) => { if (!isOpen) onClose(); }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="k-overlay k-overlay--drawer" style={{ position: "fixed", inset: 0, zIndex: "var(--z-overlay)" }}>
          <DialogPrimitive.Content className="k-drawer" onOpenAutoFocus={focusFirstField} onCloseAutoFocus={returnFocus} data-dirty={dirty || undefined} aria-describedby={undefined}>
            <div className="k-drawer__head">
              <div>
                <DialogPrimitive.Title className="k-drawer__title">{title}</DialogPrimitive.Title>
                {subtitle !== undefined && <p className="k-drawer__sub">{subtitle}</p>}
              </div>
              <IconButton icon="x" label={getMessages().close} onClick={onClose} />
            </div>
            <div className="k-drawer__body">{children}</div>
            {footer !== undefined && <div className="k-drawer__foot">{footer}</div>}
          </DialogPrimitive.Content>
        </DialogPrimitive.Overlay>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
