/**
 * Keel Admin UI — contratti delle props dei componenti.
 * Documentazione per chi implementa i componenti in apps/web/src/shared/ui (React, solo props: ARC-5).
 * Le classi di riferimento sono in components/bundle.css (prefisso k-).
 */
import type { ComponentPropsWithRef, ReactNode, MouseEventHandler } from "react";

export type Tone = "success" | "warning" | "info" | "danger" | "neutral";
export type IconName = string; // nome di un'icona Lucide, es. "users", "trash-2"

/** Pulsante con etichetta che inizia con un verbo. Un solo `primary` per vista. */
/** Accetta anche gli altri attributi di `button` e il `ref`: può aprire un Menu. */
export interface ButtonProps extends Omit<ComponentPropsWithRef<"button">, "className"> {
  variant?: "primary" | "secondary" | "ghost" | "accent" | "assist" | "danger";
  /** `md` = control-lg (intestazione di pagina), `sm` = control-md (toolbar, form, dialog). */
  size?: "md" | "sm";
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  /** Se presente il pulsante è un link. */
  href?: string;
  type?: "button" | "submit";
  onClick?: MouseEventHandler<HTMLButtonElement>;
  children: ReactNode;
}

/** Pulsante solo icona: `label` è obbligatoria e diventa aria-label e tooltip. */
/** Accetta anche gli altri attributi di `button` e il `ref`: può aprire un Menu. */
export interface IconButtonProps extends Omit<ComponentPropsWithRef<"button">, "aria-label" | "children" | "className" | "type"> {
  icon: IconName;
  label: string;
  shortcut?: string;
  size?: "md" | "sm";
  variant?: "ghost" | "outline";
  disabled?: boolean;
  onClick?: MouseEventHandler<HTMLButtonElement>;
}

/** Stato di una riga: pallino + parola. `missing` per un dato che blocca un'operazione. */
export interface StatusBadgeProps {
  tone: Tone | "missing";
  children: ReactNode;
}

/** Ricerca nella toolbar di una tabella. */
export interface SearchFieldProps {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}

export interface SegmentOption<V extends string = string> {
  value: V;
  label?: string;
  count?: number;
  icon?: IconName;
}
/** Binario con 2–5 opzioni: filtri rapidi (tablist) o scelta esclusiva (radiogroup). */
export interface SegmentedControlProps<V extends string = string> {
  options: readonly SegmentOption<V>[];
  value: V;
  onChange: (value: V) => void;
  ariaLabel: string;
  role?: "tablist" | "radiogroup";
}

/** Sezioni di una pagina di dettaglio o impostazioni; ogni tab è un percorso. */
export interface TabsProps {
  tabs: readonly { id: string; label: string; count?: number; href: string }[];
  activeId: string;
}

export interface ContextItem {
  id: string;
  name: string;
  initials: string;
  meta?: string;
}
/** Contesto di lavoro (organizzazione, workspace, cliente) in testa alle pagine che lo usano. */
export interface ContextSwitcherProps {
  kind: string;
  current: ContextItem;
  items: readonly ContextItem[];
  recentIds?: readonly string[];
  position?: number;
  total?: number;
  onSelect: (id: string) => void;
  onPrev?: () => void;
  onNext?: () => void;
  listHref?: string;
}

/** Etichetta visibile + controllo + aiuto o errore. */
export interface FormFieldProps {
  label: string;
  name: string;
  type?: "text" | "email" | "number" | "password" | "url" | "tel" | "date" | "textarea";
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

export interface CheckboxProps {
  label: ReactNode;
  checked: boolean;
  indeterminate?: boolean;
  onChange: (checked: boolean) => void;
  help?: string;
  disabled?: boolean;
}

export interface RadioGroupProps<V extends string = string> {
  legend: string;
  name: string;
  value: V;
  options: readonly { value: V; label: string; help?: string }[];
  onChange: (value: V) => void;
}

/** Impostazione con effetto immediato. */
export interface SwitchProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

export type SortDirection = "asc" | "desc";
export interface SortState {
  columnId: string;
  direction: SortDirection;
}
export interface DataTableColumn<Row> {
  id: string;
  header: string;
  kind?: "text" | "number" | "date";
  sortable?: boolean;
  align?: "left" | "right";
  render: (row: Row) => ReactNode;
}
/** Vista predefinita di ogni elenco. Lo stato vive nell'hook della feature e nell'URL. */
export interface DataTableProps<Row> {
  ariaLabel: string;
  columns: readonly DataTableColumn<Row>[];
  rows: readonly Row[];
  rowId: (row: Row) => string;
  sort?: SortState | null;
  onSortChange?: (sort: SortState | null) => void;
  selection?: ReadonlySet<string>;
  onSelectionChange?: (ids: ReadonlySet<string>) => void;
  /** Slot a sinistra della toolbar (di solito SegmentedControl) e a destra (SearchField, filtri). */
  filters?: ReactNode;
  tools?: ReactNode;
  /** Barra azioni mostrata al posto della toolbar quando la selezione non è vuota. */
  bulkActions?: ReactNode;
  rowActions?: (row: Row) => ReactNode;
  density?: "comfortable" | "compact";
  loading?: boolean;
  empty?: ReactNode;
  pagination?: PaginationProps;
}

export interface SortMenuProps {
  column: { label: string; kind: "text" | "number" | "date" };
  direction: SortDirection | null;
  onChange: (direction: SortDirection | null) => void;
}

export interface BulkActionBarProps {
  count: number;
  noun: { one: string; many: string };
  actions: readonly { label: string; icon?: IconName; onClick: () => void }[];
  onClear: () => void;
  /** Chiamata solo dopo la conferma nella barra. */
  onDelete?: () => void;
  /** Nome dell'elemento quando la selezione è di uno solo, per "Eliminare <nome>?". */
  singleName?: string;
}

export interface PaginationProps {
  page: number;
  pageSize: 25 | 50 | 100;
  total?: number;
  hasNext: boolean;
  noun: { one: string; many: string };
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: 25 | 50 | 100) => void;
}

export interface EmptyStateProps {
  icon: IconName;
  title: string;
  description: string;
  actions?: ReactNode;
}

export interface KpiItem {
  label: string;
  value: string;
  of?: string;
  note?: string;
  delta?: { value: string; direction: "up" | "down" };
  tone?: "default" | "warning";
  /** Quote 0–1 per la mini-barra. */
  progress?: number;
}
export interface KpiStripProps {
  items: readonly KpiItem[];
}

export interface DescriptionListProps {
  title: string;
  items: readonly { label: string; value: ReactNode }[];
  actions?: ReactNode;
}

export interface SkeletonProps {
  shape?: "line" | "circle" | "block";
  width?: number | string;
  height?: number | string;
}

export interface BannerProps {
  tone: Tone;
  title?: string;
  children: ReactNode;
  actions?: ReactNode;
  onDismiss?: () => void;
}

export interface ToastOptions {
  tone?: "success" | "danger" | "neutral";
  message: string;
  action?: { label: string; onClick: () => void };
  /** Millisecondi; predefinito 5000, 8000 con un'azione. */
  duration?: number;
}

export interface TooltipProps {
  content: string;
  shortcut?: string;
  side?: "top" | "right" | "bottom" | "left";
  children: ReactNode;
}

export type MenuEntry =
  | { kind?: "item"; label: string; icon?: IconName; shortcut?: string; tone?: "danger"; disabled?: boolean; onSelect: () => void }
  | { kind: "separator" }
  | { kind: "label"; label: string };
export interface MenuProps {
  trigger: ReactNode;
  ariaLabel: string;
  items: readonly MenuEntry[];
  align?: "start" | "end";
}

/** Conferma di un'azione distruttiva o form brevissimo. */
export interface DialogProps {
  open: boolean;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  tone?: "default" | "danger";
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  children?: ReactNode;
}

/** Pannello laterale per modificare o ispezionare un record. */
export interface DrawerProps {
  open: boolean;
  title: string;
  subtitle?: ReactNode;
  dirty?: boolean;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
}

/** Suggerimento dell'assistente IA: solo da dati verificabili, mai azioni automatiche. */
export interface AssistantInsightProps {
  title: string;
  children: ReactNode;
  action: { label: string; onClick: () => void };
  onDismiss: () => void;
}

export interface TopbarProps {
  brand: ReactNode;
  onToggleSidebar: () => void;
  onOpenSearch: () => void;
  actions?: ReactNode;
  user: { name: string; initials: string };
  unreadCount?: number;
}

export interface NavItem {
  icon: IconName;
  label: string;
  href: string;
  count?: number;
  active?: boolean;
}
export interface SidebarProps {
  groups: readonly { label?: string; items: readonly NavItem[] }[];
  collapsed?: boolean;
  footer?: ReactNode;
}

export type ThemePreference = "light" | "dark" | "system";
export interface ProfileMenuProps {
  user: { name: string; email: string; initials: string };
  items: readonly MenuEntry[];
  theme: ThemePreference;
  onThemeChange: (theme: ThemePreference) => void;
  onSignOut: () => void;
}

export interface PageHeaderProps {
  title: string;
  description?: string;
  breadcrumbs?: readonly { label: string; href: string }[];
  status?: ReactNode;
  actions?: ReactNode;
}

export interface AppShellProps {
  topbar: ReactNode;
  sidebar: ReactNode;
  children: ReactNode;
}
