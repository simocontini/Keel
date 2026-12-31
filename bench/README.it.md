# Benchmark degli agenti

🇬🇧 [English version](README.md)

Fa svolgere a un agente reale lo stesso compito sullo stesso prodotto, con una di tre configurazioni: `none` (nessun framework), `replit` (Replit Agent Skills a un commit fisso) e `keel`. Il risultato si misura con test che l'agente non vede.

## Prima di iniziare
- L'agente gira sul tuo computer e usa il tuo account Claude. `--max-usd` è obbligatorio e viene passato a Claude Code come limite della prova. Con un abbonamento il costo è una stima e la prova consuma la quota del piano.
- L'agente può eseguire comandi senza chiedere. Il prodotto è una copia usa e getta nella cartella temporanea del sistema, che però non è un ambiente isolato. Se per te è importante, usa un container o un utente separato.
- Servono Node.js 22.18 o successivo, Git, pnpm 10 e Claude Code con accesso effettuato.

## Una prova
```sh
node bench/scripts/run.mjs --setup keel --task discount --max-usd 5
```
Il comando mostra costo, tempo, token e risultati, e li salva in `bench/results/`. Git ignora quella cartella, perché i file contengono percorsi locali e le risposte dell'agente.

## Come leggere il risultato
| Campo | Significato |
|---|---|
| `hidden` | Test nascosti superati. È la misura principale |
| `ownTestFiles`, `tests`, `typecheck` | File di test modificati dall'agente ed esito dei controlli del progetto |
| `committed` | Non sono rimaste modifiche fuori dai commit |
| `approvals` | 1 se l'agente si è fermato a chiedere prima di modificare qualcosa. In ogni configurazione riceve la stessa approvazione |
| `costUsd`, `minutes`, `tokens`, `agentTurns` | Impegno richiesto |

## Limiti
- Un compito e una prova mostrano il costo, non quale configurazione sia migliore. Confrontale solo dopo più compiti e almeno tre prove ciascuna.
- Il compito è piccolo e favorisce chi non usa framework. Per giudicare piani e revisioni servono compiti più grandi.
- Impostazioni personali, skill e server MCP restano fuori. Il modello è quello predefinito, se non indichi `--model`: usa lo stesso per tutte le configurazioni.
