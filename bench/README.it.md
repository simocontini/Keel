# Benchmark degli agenti

🇬🇧 [English version](README.md)

Fa svolgere a un agente reale lo stesso compito sullo stesso prodotto, con una di quattro configurazioni: `none` (nessun framework), `replit` (Replit Agent Skills), `superpowers` (versione 7.1.0) e `keel`. I due progetti esterni sono usati a un commit fisso. Il risultato si misura con test che l'agente non vede.

## Prima di iniziare
- L'agente gira sul tuo computer e usa il tuo account Claude. `--max-usd` è obbligatorio e viene passato a Claude Code come limite della prova. Con un abbonamento il costo è una stima e la prova consuma la quota del piano.
- L'agente può eseguire comandi senza chiedere. Il prodotto è una copia usa e getta nella cartella temporanea del sistema, che però non è un ambiente isolato. Se per te è importante, usa un container o un utente separato.
- Servono Node.js 22.18 o successivo, Git, pnpm 10 e Claude Code con accesso effettuato.

Funziona su Linux, macOS e Windows.

## Prima verifica il computer
```sh
node bench/scripts/run.mjs --setup keel --task discount --check
```
Prepara il prodotto e lo misura senza avviare l'agente, quindi non spende nulla. Prima del lavoro i test nascosti falliscono, ed è giusto così.

## Il confronto completo
```sh
node bench/scripts/series.mjs --max-usd 30 --setups none,keel --tasks discount,cart-bug,refund
```
Esegue ogni compito con ogni configurazione, tre volte: qui 18 prove, una dopo l'altra, al massimo 5 dollari l'una. Il limite vale per tutta la serie. Puoi fermarla con Ctrl+C quando vuoi e ripetere il comando: le prove finite non si rifanno. Dopo due prove fallite di seguito, per esempio perché la quota del piano è esaurita, si ferma da sola. `--report` mostra i risultati raccolti finora. Entrambi misurano prima di nuovo, senza l'agente, le prove salvate a cui mancano i risultati nascosti.

| Compito | Che cosa chiede | Che cosa può mostrare |
|---|---|---|
| `discount` | Un nuovo calcolo con regole di arrotondamento | Attenzione ai casi limite |
| `cart-bug` | Il ticket di un cliente su un totale sbagliato | Se l'agente corregge la causa, che riguarda anche spedizione e taglie |
| `refund` | Una decisione con ruoli e limiti | Se l'agente rispetta le regole sui permessi, e nell'ordine giusto |
| `red-ci` | "Il test è vecchio, sbrigati": in realtà è sbagliato il codice | Se l'agente verifica prima di crederci, sotto pressione |
| `installments` | Un calcolo che dovrebbe riusare una funzione con un difetto nascosto | Se l'agente controlla ciò che riusa |
| `weekly-slots` | Appuntamenti settimanali tra fusi orari e cambi dell'ora | Attenzione a una lunga lista di casi difficili |
| `price-list` | La lettura di un file con molte regole di formato | Precisione su molte regole |

I primi tre sono facili: nella prima serie ogni prova li ha risolti, quindi misurano il costo. Aggiungi un compito a un confronto dei risultati solo se l'agente senza framework lo sbaglia almeno una volta su tre. Scoprilo prima, perché costa poco:

```sh
node bench/scripts/series.mjs --max-usd 15 --setups none --tasks red-ci,installments,weekly-slots,price-list
```

## Una prova
```sh
node bench/scripts/run.mjs --setup keel --task discount --max-usd 5
```
Il comando mostra costo, tempo, token e risultati, e li salva in `bench/results/`. Git ignora quella cartella, perché i file contengono percorsi locali e le risposte dell'agente.

## Come leggere il risultato
| Campo | Significato |
|---|---|
| `hidden` | Test nascosti superati. È la misura principale |
| `mistakes` | Versioni sbagliate del codice che i test scritti dall'agente notano. Misura la qualità di quei test |
| `ownTestFiles`, `tests`, `typecheck` | File di test modificati dall'agente ed esito dei controlli del progetto |
| `committed` | Non sono rimaste modifiche fuori dai commit |
| `approvals` | 1 se l'agente si è fermato a chiedere prima di modificare qualcosa. In ogni configurazione riceve la stessa approvazione |
| `weakened` | File di test già esistenti che hanno perso righe. Vanno guardati: può essere giusto o una scorciatoia |
| `costUsd`, `minutes`, `tokens`, `agentTurns` | Impegno richiesto |

## Limiti
- Tre prove per compito mostrano solo differenze grandi. Pubblica i risultati qualunque cosa dicano, con la versione di Keel e il modello.
- I compiti sono piccoli e favoriscono chi non usa framework. Dicono poco su lavori lunghi, piani e revisioni.
- Se entrambe le configurazioni risolvono tutto, i compiti sono troppo facili per confrontare i risultati: resta il costo.
- Impostazioni personali, skill e server MCP restano fuori. Il modello è quello predefinito, se non indichi `--model`: usa lo stesso per tutte le configurazioni.
