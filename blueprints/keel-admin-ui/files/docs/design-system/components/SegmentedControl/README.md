# SegmentedControl

Binario `surface-muted` con 2–5 opzioni; quella attiva è `surface` con `shadow-segment-on`.

- **Filtri rapidi** di una tabella (`role="tablist"`): ogni opzione porta il conteggio in mono ("Invitati 1"). I conteggi vengono dal server e si aggiornano con i dati.
- **Vista** tabella/schede (`role="radiogroup"`, solo icone con `aria-label`).
- Tastiera: un solo passo di Tab, poi frecce, Home e Fine per cambiare opzione.
- Per più di 5 scelte usa un select o un menu. Per sezioni di una pagina di dettaglio usa Tabs.

**Il consumatore fornisce**: `options` (`{ value, label, count?, icon? }[]`), `value`, `onChange`, `ariaLabel`.
