import { useState } from "react";

/**
 * Finds the element to go back to. A menu disappears when one of its items opens a dialog, so its button is used instead.
 * @returns the focused element, or null when nothing is focused
 */
function findOpener(): HTMLElement | null {
  const active = document.activeElement;
  const menuButtonId = active?.closest('[role="menu"]')?.getAttribute("aria-labelledby");
  const opener = menuButtonId ? document.getElementById(menuButtonId) : active;
  return opener instanceof HTMLElement && opener !== document.body ? opener : null;
}

/**
 * Remembers what was focused when a dialog opened. Radix restores the focus only for dialogs with their own trigger.
 * @param isOpen state of the dialog
 * @returns the handler for `onCloseAutoFocus`
 */
export function useReturnFocus(isOpen: boolean): (event: Event) => void {
  const [wasOpen, setWasOpen] = useState(false);
  const [opener, setOpener] = useState<HTMLElement | null>(null);
  if (isOpen !== wasOpen) {
    // During render the focus has not moved into the dialog yet.
    setWasOpen(isOpen);
    if (isOpen) setOpener(findOpener());
  }
  return (event) => {
    event.preventDefault();
    if (opener?.isConnected) opener.focus();
  };
}
