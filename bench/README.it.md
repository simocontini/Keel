# Benchmark degli agenti

🇬🇧 [English version](README.md)

Fa svolgere a un agente reale lo stesso compito sullo stesso prodotto, con una di tre configurazioni: `none` (nessun framework), `replit` (Replit Agent Skills a un commit fisso) e `keel`. Il risultato si misura con test che l'agente non vede.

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
node bench/scripts/series.mjs --max-usd 30
```
Esegue tre compiti con `none` e `keel`, tre volte ciascuno: 18 prove, una dopo l'altra, al massimo 5 dollari l'una. Il limite vale per tutta la serie. Puoi fermarla con Ctrl+C quando vuoi e ripetere il comando: le prove finite non si rifanno. Dopo due prove fallite di seguito, per esempio perché la quota del piano è esaurita, si ferma da sola. `--report` mostra i risultati raccolti finora. Entrambi misurano prima di nuovo, senza l'agente, le prove salvate a cui mancano i risultati nascosti.

| Compito | Che cosa chiede | Che cosa può mostrare |
|---|---|---|
| `discount` | Un nuovo calcolo con regole di arrotondamento | Attenzione ai casi limite |
| `cart-bug` | Il ticket di un cliente su un totale sbagliato | Se l'agente corregge la causa, che riguarda anche spedizione e taglie |
| `refund` | Una decisione con ruoli e limiti | Se l'agente rispetta le regole sui permessi, e nell'ordine giusto |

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
| `costUsd`, `minutes`, `tokens`, `agentTurns` | Impegno richiesto |

I risultati della prima serie sono in [docs/benchmarks](../docs/benchmarks/v0.8.0.it.md).

## Limiti
- Tre prove per compito mostrano solo differenze grandi. Pubblica i risultati qualunque cosa dicano, con la versione di Keel e il modello.
- I compiti sono piccoli e favoriscono chi non usa framework. Dicono poco su lavori lunghi, piani e revisioni.
- Se entrambe le configurazioni risolvono tutto, i compiti sono troppo facili per confrontare i risultati: resta il costo.
- Impostazioni personali, skill e server MCP restano fuori. Il modello è quello predefinito, se non indichi `--model`: usa lo stesso per tutte le configurazioni.
