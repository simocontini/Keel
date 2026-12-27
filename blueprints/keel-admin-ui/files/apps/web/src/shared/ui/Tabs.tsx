import "./admin-ui.css";
export interface TabsProps {
  tabs: readonly { id: string; label: string; count?: number; href: string }[];
  activeId: string;
}

/** Sections of a detail or settings page. Each tab is a route, so it is a link. */
export function Tabs({ tabs, activeId }: TabsProps) {
  return (
    <nav className="k-tabs">
      {tabs.map((tab) => (
        <a key={tab.id} className="k-tab" href={tab.href} aria-current={tab.id === activeId ? "page" : undefined}>
          {tab.label}
          {tab.count !== undefined && <span className="k-tab__count">{tab.count}</span>}
        </a>
      ))}
    </nav>
  );
}
