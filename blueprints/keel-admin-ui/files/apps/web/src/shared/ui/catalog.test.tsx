import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Tooltip as TooltipPrimitive } from "radix-ui";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AssistantInsight } from "./AssistantInsight.tsx";
import { Avatar } from "./Avatar.tsx";
import { Banner } from "./Banner.tsx";
import { Button } from "./Button.tsx";
import { Checkbox } from "./Checkbox.tsx";
import { ContextSwitcher } from "./ContextSwitcher.tsx";
import { DescriptionList } from "./DescriptionList.tsx";
import { Drawer } from "./Drawer.tsx";
import { FormField } from "./FormField.tsx";
import { IconButton } from "./IconButton.tsx";
import { Kbd } from "./Kbd.tsx";
import { KpiStrip } from "./KpiStrip.tsx";
import { Menu } from "./Menu.tsx";
import { PageHeader } from "./PageHeader.tsx";
import { Pagination } from "./Pagination.tsx";
import { ProfileMenu } from "./ProfileMenu.tsx";
import { RadioGroup } from "./RadioGroup.tsx";
import { SearchField } from "./SearchField.tsx";
import { SegmentedControl } from "./SegmentedControl.tsx";
import { Skeleton } from "./Skeleton.tsx";
import { SortMenu } from "./SortMenu.tsx";
import { Spinner } from "./Spinner.tsx";
import { Switch } from "./Switch.tsx";
import { Tabs } from "./Tabs.tsx";
import { Topbar, Wordmark } from "./Topbar.tsx";

afterEach(() => {
  cleanup();
});

/** Wraps a component with the router and the tooltip provider it may need. */
function renderInApp(ui: ReactNode) {
  return render(
    <MemoryRouter>
      <TooltipPrimitive.Provider>{ui}</TooltipPrimitive.Provider>
    </MemoryRouter>,
  );
}

describe("actions", () => {
  it("Button and IconButton expose an accessible name and call onClick", () => {
    const onClick = vi.fn();
    renderInApp(
      <>
        <Button variant="primary" icon="plus" onClick={onClick}>Invita utente</Button>
        <IconButton icon="download" label="Esporta" shortcut="E" onClick={onClick} />
        <Button loading>Salva</Button>
        <Kbd>⌘K</Kbd>
        <Spinner />
      </>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Invita utente" }));
    fireEvent.click(screen.getByRole("button", { name: "Esporta" }));
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it("Menu and SortMenu render their triggers", () => {
    renderInApp(
      <>
        <Menu trigger={<button type="button">Azioni</button>} ariaLabel="Azioni" items={[{ label: "Modifica", onSelect: () => undefined }, { kind: "separator" }]} />
        <SortMenu column={{ label: "Nome", kind: "text" }} direction="asc" onChange={() => undefined} />
      </>,
    );
    expect(screen.getByRole("button", { name: "Azioni" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Nome/ })).toBeTruthy();
  });
});

describe("forms", () => {
  it("FormField links label, help and error", () => {
    const onChange = vi.fn();
    renderInApp(<FormField label="Email" name="email" type="email" value="" onChange={onChange} error="Inserisci un'email nel formato nome@esempio.it" />);
    const input = screen.getByLabelText("Email");
    fireEvent.change(input, { target: { value: "anna@esempio.it" } });
    expect(onChange).toHaveBeenCalledWith("anna@esempio.it");
    expect(input.getAttribute("aria-invalid")).toBe("true");
  });

  it("choices report their new value", () => {
    const onChange = vi.fn();
    renderInApp(
      <>
        <Checkbox label="Invia una copia" checked={false} onChange={onChange} />
        <Switch label="Notifiche email" checked onChange={onChange} />
        <RadioGroup legend="Ruolo" name="role" value="editor" options={[{ value: "editor", label: "Editor" }, { value: "admin", label: "Admin" }]} onChange={onChange} />
        <SegmentedControl ariaLabel="Stato" value="all" onChange={onChange} options={[{ value: "all", label: "Tutti", count: 3 }, { value: "active", label: "Attivi" }]} />
        <SearchField label="Cerca utenti" placeholder="Nome o email" value="" onChange={onChange} />
      </>,
    );
    fireEvent.click(screen.getByLabelText("Invia una copia"));
    fireEvent.click(screen.getByLabelText("Admin"));
    expect(onChange).toHaveBeenCalledWith(true);
    expect(onChange).toHaveBeenCalledWith("admin");
  });
});

describe("content", () => {
  it("page blocks render their copy", () => {
    renderInApp(
      <>
        <PageHeader title="Utenti" description="Persone con accesso" breadcrumbs={[{ label: "Sistema", href: "/" }]} actions={<Button>Esporta</Button>} />
        <KpiStrip items={[{ label: "Utenti attivi", value: "1.284", delta: { value: "+3%", direction: "up" }, progress: 0.4 }]} />
        <Banner tone="warning" title="Sincronizzazione in ritardo">Riprova tra qualche minuto.</Banner>
        <AssistantInsight title="Ho trovato 3 utenti senza ruolo" action={{ label: "Assegna Editor", onClick: () => undefined }} onDismiss={() => undefined}>Propongo Editor.</AssistantInsight>
        <DescriptionList title="Dettagli" items={[{ label: "Email", value: "anna@esempio.it" }]} />
        <Tabs tabs={[{ id: "a", label: "Profilo", href: "/a" }, { id: "b", label: "Accessi", href: "/b", count: 2 }]} activeId="a" />
        <Avatar initials="AN" />
        <Skeleton shape="circle" />
        <Pagination page={1} pageSize={25} total={60} hasNext noun={{ one: "utente", many: "utenti" }} onPageChange={() => undefined} />
      </>,
    );
    expect(screen.getByRole("heading", { level: 1, name: "Utenti" })).toBeTruthy();
    expect(screen.getByText("1.284")).toBeTruthy();
    expect(screen.getByText("Sincronizzazione in ritardo")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Assegna Editor" })).toBeTruthy();
  });
});

describe("shell and overlays", () => {
  it("Topbar, ProfileMenu and ContextSwitcher render their triggers", () => {
    const onOpenSearch = vi.fn();
    const item = { id: "org-1", name: "Acme", initials: "AC" };
    renderInApp(
      <>
        <Topbar
          brand={<Wordmark name="Console" />}
          onToggleSidebar={() => undefined}
          onOpenSearch={onOpenSearch}
          unreadCount={3}
          onOpenNotifications={() => undefined}
          profile={<ProfileMenu user={{ name: "Anna Neri", email: "anna@esempio.it", initials: "AN" }} items={[]} theme="system" onThemeChange={() => undefined} onSignOut={() => undefined} />}
        />
        <ContextSwitcher kind="Organizzazione" current={item} items={[item]} position={1} total={14} onSelect={() => undefined} onNext={() => undefined} />
      </>,
    );
    fireEvent.click(screen.getByRole("button", { name: /Cerca/ }));
    expect(onOpenSearch).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "Notifiche, 3" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Anna Neri/ })).toBeTruthy();
    expect(screen.getByText("Acme")).toBeTruthy();
  });

  it("Drawer shows its title and closes from the close button", () => {
    const onClose = vi.fn();
    renderInApp(<Drawer open title="Modifica utente" onClose={onClose}>Contenuto</Drawer>);
    expect(screen.getByRole("dialog", { name: "Modifica utente" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Chiudi" }));
    expect(onClose).toHaveBeenCalled();
  });
});
