Sistema neutro per interfacce d'amministrazione: back-office, console, pannelli di gestione. È il punto di partenza di ogni agente che costruisce un'admin con il framework Keel. Le interfacce che ne escono sono precise e sobrie, dense quando serve, e leggibili in tema chiaro e scuro. Il marchio del prodotto entra da un solo punto: il token `accent`.

## Prima di costruire, chiedi

Il sistema è neutro di proposito. Prima della prima schermata di un nuovo prodotto chiedi alla persona, in un'unica domanda:

1. **Colore del brand**: un esadecimale da usare come `accent` (predefinito `#2557D6`). Il colore deve stare ad almeno 4.5:1 con `on-accent` e ad almeno 3:1 su `surface` in entrambi i temi. Se non passa, scurisci la variante chiara e schiarisci quella scura.
2. **Logo**: un file SVG. Se non c'è, il marchio è un quadrato `shell-text-strong` con il nome in `wordmark`.
3. **Assistente IA**: il prodotto ne ha uno? Se la risposta è no, togli il pulsante "Chiedi all'assistente" e `AssistantInsight`.
4. **Lingua e forma di cortesia** dell'interfaccia: italiano con il "tu" (predefinito), italiano con il "lei", oppure inglese.

## Principi

1. **Il lavoro al centro.** La shell (topbar + sidebar) è un unico piano `shell-bg`. Il contenuto sta in un pannello `surface` con bordo `panel-border` e `radius-xl`. Niente decorazioni: bordi sottili e nessuna ombra sulle card.
2. **Inchiostro per le azioni, una tinta per il resto.** Il pulsante primario è `action-primary` (inchiostro, che si inverte nel tema scuro). La tinta `accent` segna solo ciò che è *stato* o *suggerimento*: voce di navigazione attiva, colonna ordinata, selezione, focus, link e blocco dell'assistente. Non colorare mai i pulsanti di pagina con `accent`.
3. **Contesto esplicito.** Se una pagina lavora dentro un'organizzazione, un workspace o un cliente, lo mostra in testa con `ContextSwitcher`. La sidebar serve solo alla navigazione.
4. **Dati leggibili.** ID, codici, importi, date in tabella e valori KPI sono in `font-mono`, così le colonne si allineano. Un dato mancante che blocca un'operazione si mostra come badge `missing` ("Da assegnare"). Negli altri casi si scrive "—".
5. **Scala.** Ogni elenco regge più di 100 righe. La vista predefinita è la tabella, con ricerca, filtri segmentati con conteggi, ordinamento per colonna, selezione multipla con barra azioni e paginazione. Filtri, ordinamento e pagina stanno nell'URL.
6. **Uno schema per pagina.** Prima di costruire una schermata scegli uno schema di `AppShell`: elenco, dettaglio, form, impostazioni o panoramica. Poi segui la sua composizione.

## Voce e testi

- Sentence case ovunque: titoli, pulsanti, etichette, voci di menu, intestazioni di colonna. Niente MAIUSCOLO, nemmeno nelle etichette di gruppo.
- **Pulsanti e voci di menu iniziano con un verbo** e nominano l'oggetto: "Invita utente", "Esporta", "Reinvia invito", "Azzera filtri". Mai "OK", "Invia", "Procedi", "Sì". In inglese valgono le stesse regole: "Invite user", "Delete 2 users".
- **Le azioni distruttive nominano l'oggetto e la conseguenza.** "Eliminare Anna Neri?" → "Elimina utente". "Eliminare 2 utenti?" → "Elimina 2 utenti". Aggiungi sempre "L'operazione non si può annullare." quando è vero.
- **Gli errori non incolpano e dicono come rimediare.** "Inserisci un'email nel formato nome@esempio.it", non "Email non valida". "Non riesco a caricare gli utenti" + "Riprova", non "Errore 500". Un codice tecnico va in mono, in coda, per il supporto.
- **Gli stati vuoti** dicono cosa è successo e cosa fare: "Nessun utente corrisponde ai filtri" + "Azzera filtri".
- **L'assistente** parla in prima persona, dice cosa ha trovato con nomi e numeri e propone un'azione: "Ho trovato 3 utenti senza ruolo… Propongo 'Editor' per tutti e tre."
- Numeri e date nel formato della lingua dell'interfaccia (`1.284`, `2.181,60 €`, `12/11/2026, 14:32`). Niente emoji e niente punti esclamativi.

## Colori

Ci sono due temi completi: **Chiaro** (predefinito) e **Scuro**. Cambiano shell e contenuti insieme, tramite l'attributo `data-theme` su `<html>`. L'utente sceglie Chiaro, Scuro o Sistema dal `ProfileMenu`.

| Ruolo | Token | Regola |
|---|---|---|
| Shell | `shell-bg`, `shell-text`, `shell-text-strong`, `shell-label`, `shell-hover`, `shell-active-bg`, `shell-divider`, `shell-field-*`, `shell-accent` | Topbar e sidebar hanno lo **stesso** fondo. La voce attiva usa `shell-active-bg`, con l'icona in `shell-accent`. |
| Superfici | `surface`, `surface-subtle`, `surface-muted`, `surface-sunken`, `row-selected`, `overlay` | Card, tabelle, menu, dialog e drawer stanno su `surface`. Intestazioni e piè di tabella e KPI su `surface-subtle`. I binari dei controlli segmentati su `surface-muted`. |
| Bordi | `border`, `border-subtle`, `border-control`, `border-input` | `border-input` (almeno 3:1) è riservato al bordo dei campi, perché è il loro unico confine. I pulsanti secondari usano il più leggero `border-control`. |
| Testo | `ink`, `text-secondary`, `text-muted`, `text-placeholder`, `text-disabled`, `link` | `text-muted` passa 4.5:1 su tutte le superfici. `text-placeholder` si usa solo per i segnaposto e passa 4.5:1 sui fondi dei campi. |
| Azione | `action-primary`, `action-primary-hover`, `on-primary` | Un solo primario per vista. |
| Accento | `accent`, `accent-hover`, `on-accent`, `accent-text`, `accent-soft`, `accent-border`, `accent-bright`, `focus-ring` | È il colore del brand. `accent-text` si usa per il testo in tinta. `accent-bright` va solo su `bulk-bg`. |
| Stati | `success-*`, `warning-*`, `info-*`, `neutral-*`, `danger`, `danger-solid`, `on-danger`, `danger-bg`, `danger-border` | Il colore non è mai l'unico segnale: badge con pallino e parola, banner con icona e titolo. |
| Superficie scura | `bulk-bg`, `bulk-text`, `bulk-text-muted`, `bulk-border`, `bulk-hover`, `danger-on-dark` | Barra azioni della selezione multipla, toast e tooltip. |

Non scrivere mai un colore letterale nel codice dei componenti: si usa sempre `var(--token)`. Per cambiare brand si cambiano i valori di `accent*`, `focus-ring` e `row-selected`, senza toccare i nomi.

## Tipografia

- **Geist** per tutta l'interfaccia (`font-sans`) e **Geist Mono** per dati e codici (`font-mono`). Si caricano da Google Fonts con `family=Geist:wght@400;500;600;700&family=Geist+Mono:wght@400;500`, oppure dal pacchetto npm `geist`.
- Scala corta. `page-title` 28/32, semibold, tracking −0.025em: uno per vista. `heading` 17/24 per dialog, drawer e card di dettaglio. `section-title` 14/20 semibold. `body` 14/20. `ui` 13.5/20 per menu, celle, input e pulsanti. `small` 12.5/18 per metadati, aiuti e intestazioni di colonna. `label` 11.5/16 per i gruppi di menu.
- Pesi: 400 per il testo, 500 per etichette e nomi, 600 per i titoli. Il 700 non si usa.
- Dati: `kpi` 26px mono, `code` 12.5px mono, `count` 11.5px mono.

## Spaziatura e layout

- Griglia di 4px, da `space-1` a `space-12`.
- **Shell**: topbar alta `topbar-height` (56px) e sidebar larga `sidebar-width` (232px; 60px da compressa). Il pannello sta a `space-3` da destra e dal basso. Il contenuto è largo al massimo `content-max` (1220px), con padding `space-8` (`space-10` in basso).
- **Ritmo verticale**: `space-5` tra intestazione, KPI, suggerimento o banner e tabella. Nei form `space-4` tra i campi e `space-6` tra le sezioni.
- **Controlli**: `control-lg` 40px nell'intestazione di pagina, `control-md` 36px in toolbar, form, dialog e drawer, `control-sm` 32px nelle righe e nella paginazione.
- **Righe di tabella**: padding verticale di 14px nella densità comoda, 8px in quella compatta.
- **Responsive**: sotto i 1280px le tabelle scorrono in orizzontale nel loro box e la sidebar si può comprimere. Sotto i 600px la sidebar va sopra il contenuto, le toolbar vanno a capo, i form passano a una colonna e i drawer occupano tutta la larghezza.

## Forme, elevazione e movimento

- Raggi: `radius-xs` 6, `radius-sm` 8, `radius-md` 10, `radius-lg` 12, `radius-xl` 16, `radius-pill`.
- **Elevazione con i bordi.** Le card non hanno ombra. `shadow-popover` è per ciò che galleggia (menu, tooltip, selettore di contesto, toast). `shadow-overlay` è per dialog e drawer sopra il velo `overlay`. `shadow-segment-on` marca l'opzione attiva di un controllo segmentato.
- Livelli: `z-sticky` < `z-menu` < `z-profile` < `z-overlay` < `z-toast`.
- Movimento: `duration-fast` per hover e cambi di stato, `duration-base` per menu e toast, `duration-slow` per dialog e drawer. Le entrate usano `ease-standard`, le uscite `ease-exit`. Si animano solo `opacity` e `transform`. Con `prefers-reduced-motion` resta solo l'opacità.

## Stati di interazione

- **Focus**: contorno di 2px `focus-ring` con offset di 2px su ogni elemento interattivo, solo con `:focus-visible`. Su tutte le superfici e su `shell-bg` sta ad almeno 3:1.
- **Hover**: `surface-muted` sui pulsanti secondari e ghost, `surface-subtle` sulle righe, `surface-sunken` sulle voci di menu, `shell-hover` nella shell.
- **Disabilitato**: opacità al 50% sui pulsanti, `text-disabled` su voci e icone. Disabilita solo ciò che è impossibile. Se manca un dato, spiegalo al clic.
- **Caricamento**: sotto i 300ms nessun indicatore. Fino a 1s uno spinner dentro il pulsante (`aria-busy`). Oltre, `Skeleton` con la forma del contenuto.

## Iconografia

- **Lucide** (`lucide-react`), tratto 1.75. Dimensioni: 16px in menu e pulsanti, 15px in toolbar, 13px nelle intestazioni di colonna, 17px nella topbar. Il colore è sempre `currentColor`.
- Icone ricorrenti: `users` (utenti), `building-2` (organizzazioni), `shield-check` (ruoli e permessi), `layout-dashboard` (panoramica), `activity` (registro attività), `key-round` (chiavi API), `settings`, `sparkles` (solo assistente), `arrow-up-down` (ordinamento), `ellipsis` (altre azioni), `trash-2` (elimina), `pencil` (modifica), `download` (esporta), `upload` (importa).
- I pulsanti solo icona hanno sempre `aria-label` e tooltip, con un'area di almeno 32px (36px nella topbar).
- Niente emoji, illustrazioni o mascotte. Gli stati vuoti usano un'icona Lucide in un quadrato `surface-muted`.

## Marchio

Il sistema non ha un logo. Il marchio nella topbar è un quadrato `shell-text-strong` di 24px con `radius-xs`, seguito dal nome del prodotto in `wordmark`. Quando arriva un logo SVG, prende il posto del quadrato. Il logo va inserito come file, mai ridisegnato.

## Accessibilità

- Il testo sta ad almeno 4.5:1 in entrambi i temi su tutte le superfici indicate nelle note dei token. Bordi dei campi, focus e icone con significato stanno ad almeno 3:1.
- Si usano controlli nativi: `<button>`, `<a href>`, `<input>` con `<label>` visibile. Menu con `role="menu"`, selettore di contesto con `aria-haspopup="listbox"`, filtri con `role="tablist"` o `radiogroup`, intestazioni ordinabili con `aria-sort`, dialog con `aria-modal` e focus intrappolato e poi restituito.
- Tutto si usa da tastiera: Tab segue l'ordine visivo, Esc chiude gli overlay, le frecce muovono menu e tab, ⌘K apre la ricerca globale.
- Il colore non è mai l'unico segnale: pallino + parola, freccia + segno, icona + titolo.

## Implementazione nel codice (profilo Keel `ts-fullstack`)

1. **Token.** Copia `tokens.css` nel web app, per esempio `apps/web/src/shared/ui/tokens.css`, e importalo una sola volta nell'entry. I nomi delle variabili CSS sono quelli di `tokens.json`. Se usi Tailwind, mappa i colori su `var(--token)` nel tema, senza duplicare i valori.
2. **Componenti.** Ogni componente di questo sistema diventa un componente React in `apps/web/src/shared/ui/<Componente>.tsx`. Riceve tutto via props (ARC-5): nessuna chiamata API e nessuna logica di dominio. Le props sono descritte in `components/index.d.ts` e nel README di ogni componente. Lo stile di riferimento sono le classi `k-` di `components/bundle.css`: puoi usarle così come sono oppure tradurle, ma solo con i token.
3. **Pagine.** Una pagina chiama il suo hook e compone i componenti (ARC-6). Ordinamento, filtri, selezione e pagina della `DataTable` vivono nell'hook della feature e nell'URL. I conteggi dei filtri e i KPI vengono dal server.
4. **Permessi.** La UI nasconde le azioni che l'utente non può fare, ma l'autorizzazione resta sul server (ARC-9).
5. **Test.** Ogni componente in `shared/ui` ha test di rendering dalle props, sugli stati (vuoto, caricamento, errore, selezione) e su ruoli e etichette ARIA (TST-4).

Le anteprime di questo sistema sono statiche (HTML + `bundle.css`). Per ora non c'è un bundle React.
