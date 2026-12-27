import "./admin-ui.css";
import { Dialog as DialogPrimitive } from "radix-ui";
import type { ReactNode } from "react";
import { Button } from "./Button.tsx";
import { getMessages } from "./messages.ts";
import { useReturnFocus } from "./return-focus.ts";

export interface DialogProps {
  open: boolean;
  title: string;
  description: ReactNode;
  /** Names the object and the consequence: "Elimina utente", never "OK". */
  confirmLabel: string;
  tone?: "default" | "danger";
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  children?: ReactNode;
}

/** Confirmation of a destructive action or a very short form. Focus is trapped and returned on close. */
export function Dialog({ open, title, description, confirmLabel, tone = "default", loading = false, onConfirm, onCancel, children }: DialogProps) {
  const returnFocus = useReturnFocus(open);
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(isOpen) => { if (!isOpen) onCancel(); }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="k-overlay" style={{ position: "fixed", inset: 0, zIndex: "var(--z-overlay)" }}>
          <DialogPrimitive.Content className="k-dialog" onCloseAutoFocus={returnFocus}>
            <div className="k-dialog__body">
              <DialogPrimitive.Title className="k-dialog__title">{title}</DialogPrimitive.Title>
              <DialogPrimitive.Description className="k-dialog__text">{description}</DialogPrimitive.Description>
              {children}
            </div>
            <div className="k-dialog__foot">
              <Button variant="secondary" size="sm" onClick={onCancel}>
                {getMessages().cancel}
              </Button>
              <Button variant={tone === "danger" ? "danger" : "primary"} size="sm" loading={loading} onClick={onConfirm}>
                {confirmLabel}
              </Button>
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Overlay>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
