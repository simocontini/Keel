import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState, type FormEvent } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BulkActionBar } from "./BulkActionBar.tsx";
import { Button } from "./Button.tsx";
import { Checkbox } from "./Checkbox.tsx";
import { ContextSwitcher } from "./ContextSwitcher.tsx";
import { DataTable } from "./DataTable.tsx";
import { Dialog } from "./Dialog.tsx";
import { Drawer } from "./Drawer.tsx";
import { FormField } from "./FormField.tsx";
import { IconButton } from "./IconButton.tsx";
import { Menu } from "./Menu.tsx";
import { ProfileMenu } from "./ProfileMenu.tsx";
import { SegmentedControl } from "./SegmentedControl.tsx";
import { Switch } from "./Switch.tsx";
import { Tabs } from "./Tabs.tsx";
import { ToastProvider, useToast } from "./Toast.tsx";
import { Topbar } from "./Topbar.tsx";

const noop = () => undefined;

beforeEach(() => {
  // Radix positions its popups with observers that jsdom does not have.
  vi.stubGlobal("ResizeObserver", class { observe = noop; unobserve = noop; disconnect = noop; });
  Element.prototype.scrollIntoView = noop;
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Focuses an element, then presses a key on it, as a keyboard user does. */
function press(element: HTMLElement, key: string) {
  act(() => element.focus());
  fireEvent.keyDown(element, { key });
}

describe("menus", () => {
  it.each([["IconButton", <IconButton key="icon" icon="ellipsis" label="Altre azioni" />], ["Button", <Button key="text">Altre azioni</Button>]])("opens from a %s", async (_name, trigger) => {
    render(<Menu ariaLabel="Azioni" trigger={trigger} items={[{ label: "Modifica", onSelect: noop }]} />);
    press(screen.getByRole("button", { name: "Altre azioni" }), "Enter");
    expect(await screen.findByRole("menuitem", { name: "Modifica" })).toBeTruthy();
  });

  it("lets the arrows reach the theme in the profile menu", async () => {
    const onThemeChange = vi.fn();
    render(<ProfileMenu user={{ name: "Anna Neri", email: "anna@esempio.it", initials: "AN" }} items={[]} theme="light" onThemeChange={onThemeChange} onSignOut={noop} />);
    press(screen.getByRole("button", { name: /Anna Neri/ }), "Enter");
    const dark = await screen.findByRole("menuitemradio", { name: "Scuro" });
    expect(screen.getByRole("menuitemradio", { name: "Chiaro" }).getAttribute("aria-checked")).toBe("true");
    press(dark, "Enter");
    expect(onThemeChange).toHaveBeenCalledWith("dark");
    expect(screen.getByRole("menuitemradio", { name: "Scuro" })).toBeTruthy();
  });
});

describe("focus", () => {
  function Overlay({ kind }: { kind: "dialog" | "drawer" }) {
    const [isOpen, setIsOpen] = useState(false);
    const close = () => setIsOpen(false);
    return (
      <>
        <button type="button" onClick={() => setIsOpen(true)}>Apri</button>
        <Menu ariaLabel="Azioni" trigger={<IconButton icon="ellipsis" label="Altre azioni" />} items={[{ label: "Elimina", onSelect: () => setIsOpen(true) }]} />
        {kind === "dialog"
          ? <Dialog open={isOpen} title="Eliminare?" description="Non si può annullare." confirmLabel="Elimina utente" onConfirm={noop} onCancel={close} />
          : <Drawer open={isOpen} title="Modifica utente" onClose={close}>Contenuto</Drawer>}
      </>
    );
  }

  it.each(["dialog", "drawer"] as const)("returns to the button that opened the %s", async (kind) => {
    render(<Overlay kind={kind} />);
    const opener = screen.getByRole("button", { name: "Apri" });
    act(() => opener.focus());
    fireEvent.click(opener);
    fireEvent.keyDown(await screen.findByRole("dialog"), { key: "Escape" });
    await waitFor(() => expect(document.activeElement).toBe(opener));
  });

  it.each(["dialog", "drawer"] as const)("returns to the menu button when a menu item opened the %s", async (kind) => {
    render(<Overlay kind={kind} />);
    const trigger = screen.getByRole("button", { name: "Altre azioni" });
    press(trigger, "Enter");
    press(await screen.findByRole("menuitem", { name: "Elimina" }), "Enter");
    fireEvent.keyDown(await screen.findByRole("dialog"), { key: "Escape" });
    await waitFor(() => expect(document.activeElement).toBe(trigger));
  });

  it("starts from the first field of a drawer", () => {
    render(<Drawer open title="Modifica utente" onClose={noop}><FormField label="Nome" name="name" value="" onChange={noop} /></Drawer>);
    expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Nome" }));
  });

  it("skips the fields of a drawer that cannot take the focus", () => {
    render(
      <Drawer open title="Modifica utente" onClose={noop}>
        <input type="hidden" name="id" />
        <fieldset disabled><input aria-label="Codice" /></fieldset>
        <FormField label="Nome" name="name" value="" onChange={noop} />
      </Drawer>,
    );
    expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Nome" }));
  });

  it("starts from the panel when no field of a drawer can take the focus", () => {
    render(<Drawer open title="Dettaglio" onClose={noop}><input type="hidden" name="id" /></Drawer>);
    expect(document.activeElement).toBe(screen.getByRole("dialog"));
  });

  it("moves to Annulla when a bulk deletion asks for confirmation, and back", () => {
    render(<BulkActionBar count={2} noun={{ one: "utente", many: "utenti" }} actions={[]} onClear={noop} onDelete={noop} />);
    fireEvent.click(screen.getByRole("button", { name: "Elimina" }));
    const cancel = screen.getByRole("button", { name: "Annulla" });
    expect(document.activeElement).toBe(cancel);
    fireEvent.click(cancel);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Elimina" }));
  });

  it("leaves the focus alone when the bulk bar appears", () => {
    render(<BulkActionBar count={2} noun={{ one: "utente", many: "utenti" }} actions={[]} onClear={noop} onDelete={noop} />);
    expect(document.activeElement).toBe(document.body);
  });
});

describe("controls", () => {
  it("does not submit a form twice while the button is loading", () => {
    const onSubmit = vi.fn((event: FormEvent) => event.preventDefault());
    render(<form onSubmit={onSubmit}><Button type="submit" loading>Salva</Button></form>);
    fireEvent.click(screen.getByRole("button", { name: /Salva/ }));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("passes the other attributes to a button that is a link", () => {
    const onKeyDown = vi.fn();
    render(<Button href="/aiuto" id="help" title="Guida" onKeyDown={onKeyDown}>Apri guida</Button>);
    const link = screen.getByRole("link", { name: "Apri guida" });
    expect([link.id, link.title, link.getAttribute("href")]).toEqual(["help", "Guida", "/aiuto"]);
    fireEvent.keyDown(link, { key: "a" });
    expect(onKeyDown).toHaveBeenCalledOnce();
  });

  it("does not follow a link while it is loading", () => {
    render(<Button href="/utenti" loading>Apri utenti</Button>);
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("keeps the mixed state when the parent does", () => {
    render(<Checkbox label="Tutte" checked={false} indeterminate onChange={noop} />);
    const box = screen.getByRole<HTMLInputElement>("checkbox");
    fireEvent.click(box);
    expect(box.indeterminate).toBe(true);
  });

  it("tells assistive technology which fields are required", () => {
    render(<><FormField label="Nome" name="name" value="" onChange={noop} /><FormField label="Nota" name="note" value="" onChange={noop} optional /></>);
    expect(screen.getByRole("textbox", { name: "Nome" }).getAttribute("aria-required")).toBe("true");
    expect(screen.getByRole("textbox", { name: /Nota/ }).getAttribute("aria-required")).toBeNull();
  });

  it("describes a switch with its description", () => {
    render(<Switch label="Avvisi" description="Un messaggio al giorno" checked={false} onChange={noop} />);
    const id = screen.getByRole("switch").getAttribute("aria-describedby") ?? "";
    expect(document.getElementById(id)?.textContent).toBe("Un messaggio al giorno");
  });

  it.each([["ArrowRight", "b"], ["ArrowLeft", "c"], ["End", "c"]])("moves between segments with %s", (key, expected) => {
    const onChange = vi.fn();
    render(<SegmentedControl ariaLabel="Stato" value="a" onChange={onChange} options={["a", "b", "c"].map((value) => ({ value, label: value }))} />);
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((tab) => tab.tabIndex)).toEqual([0, -1, -1]);
    press(screen.getByRole("tab", { name: "a" }), key);
    expect(onChange).toHaveBeenCalledWith(expected);
    expect(document.activeElement).toBe(screen.getByRole("tab", { name: expected }));
  });
});

describe("navigation", () => {
  it("marks the current tab as a page, not as a selected option", () => {
    render(<Tabs activeId="a" tabs={[{ id: "a", label: "Profilo", href: "/a" }, { id: "b", label: "Accessi", href: "/b" }]} />);
    const active = screen.getByRole("link", { name: "Profilo" });
    expect(active.getAttribute("aria-current")).toBe("page");
    expect(active.hasAttribute("aria-selected")).toBe(false);
  });

  it("shows notifications only when they can be opened", () => {
    const { rerender } = render(<Topbar brand="Mimir" onToggleSidebar={noop} onOpenSearch={noop} profile={null} unreadCount={3} />);
    expect(screen.queryByRole("button", { name: /Notifiche/ })).toBeNull();
    rerender(<Topbar brand="Mimir" onToggleSidebar={noop} onOpenSearch={noop} profile={null} unreadCount={3} onOpenNotifications={noop} />);
    expect(screen.getByRole("button", { name: "Notifiche, 3" })).toBeTruthy();
  });

  it("marks the current context as buttons, not as options of a listbox", () => {
    const item = { id: "a", name: "Acme", initials: "AC" };
    render(<ContextSwitcher kind="Organizzazione" current={item} items={[item, { id: "b", name: "Beta", initials: "BE" }]} recentIds={["a"]} onSelect={noop} />);
    fireEvent.click(screen.getByRole("button", { name: /Acme/ }));
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(screen.getAllByRole("button", { current: true })).toHaveLength(2);
    expect(screen.getByRole("button", { name: /Beta/ })).toBeTruthy();
  });

  it("keeps the pagination on an empty later page", () => {
    const table = (page: number) => <DataTable ariaLabel="Utenti" columns={[]} rows={[]} rowId={String} empty="Nessun utente" pagination={{ page, pageSize: 25, total: 25, onPageChange: noop, hasNext: false, noun: { one: "utente", many: "utenti" } }} />;
    const { rerender } = render(table(2));
    expect(screen.getByRole("button", { name: /precedente/i })).toBeTruthy();
    rerender(table(1));
    expect(screen.queryByRole("button", { name: /precedente/i })).toBeNull();
  });
});

describe("toasts", () => {
  it("stay while either the pointer or the focus is on them", () => {
    vi.useFakeTimers();
    function Show() {
      const show = useToast();
      return <button type="button" onClick={() => show({ message: "Utente eliminato", action: { label: "Ripristina", onClick: noop } })}>Mostra</button>;
    }
    render(<ToastProvider><Show /></ToastProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Mostra" }));
    const action = screen.getByRole("button", { name: "Ripristina" });
    fireEvent.mouseEnter(screen.getByText("Utente eliminato"));
    act(() => action.focus());
    fireEvent.mouseLeave(action.parentElement ?? action);
    act(() => { vi.advanceTimersByTime(60_000); });
    expect(screen.getByText("Utente eliminato")).toBeTruthy();
    act(() => action.blur());
    act(() => { vi.advanceTimersByTime(60_000); });
    expect(screen.queryByText("Utente eliminato")).toBeNull();
  });
});
