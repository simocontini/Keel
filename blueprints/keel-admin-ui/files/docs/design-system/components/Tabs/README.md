# Tabs

Divide una pagina di dettaglio o di impostazioni in sezioni allo stesso livello ("Profilo", "Accessi", "Attività"). Linea `border` sotto, tab attiva in `ink` con sottolineatura 2px `ink`; le altre in `text-muted`.

- 2–7 tab, etichette di una o due parole, conteggio opzionale in mono.
- Ogni tab è un percorso (`/utenti/:id/accessi`): ricaricare la pagina riapre la stessa tab.
- Ogni tab è un link dentro `nav`; quella attiva ha `aria-current="page"`.
- Per filtrare un elenco usa SegmentedControl, non Tabs.

**Il consumatore fornisce**: `tabs` (`{ id, label, count?, href }[]`), `activeId`.
