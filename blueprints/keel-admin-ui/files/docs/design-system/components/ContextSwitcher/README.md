# ContextSwitcher

Il contesto di lavoro: quale organizzazione, workspace, cliente o progetto sto gestendo. Sta **in testa al contenuto** delle pagine che lavorano dentro quel contesto, mai nella sidebar (che è solo navigazione) e mai nelle pagine globali.

- **Pulsante** (48px, `radius-lg`): iniziali su quadrato `accent`, eyebrow col tipo di contesto ("Organizzazione"), nome. Accanto: frecce "Precedente/Successiva" con la posizione in mono ("4 di 14") per scorrere senza riaprire la lista.
- **Popover** (`k-menu--wide`, `shadow-popover`, `z-menu`): ricerca per nome o ID, sezione *Recenti* (nascosta mentre si cerca), *Tutte* con conteggio, righe con iniziali, nome, metadato in mono e spunta su quella attiva. Piede: link all'elenco completo e scorciatoia.
- Regge 100+ voci: la lista scorre (max 300px), la ricerca filtra.
- Nel popover le righe sono pulsanti, raggiungibili con Tab; quella attiva ha `aria-current`.
- Se il prodotto ha un solo contesto per utente, non usarlo.

**Il consumatore fornisce**: `kind` (etichetta del tipo), `current`, `items` (`{ id, name, meta?, initials }[]`), `recentIds`, `position`/`total`, `onSelect`, `onPrev`, `onNext`, `listHref`.
