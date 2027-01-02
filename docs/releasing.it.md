# Pubblicare una versione di Keel

🇬🇧 [English version](releasing.en.md)

Per chi mantiene Keel. Una release è uno script in quattro passi, eseguito con il tuo accesso `git` e `gh`. `prepare`, `publish` e `starter` mostrano soltanto che cosa farebbero finché non aggiungi `--yes`. Perché uno script e non un workflow: [ADR-0018](adr/0018-release-from-a-maintainer-script.md).

1. **Prepara.** Su un branch creato da `main` aggiornato:

   ```sh
   node .github/scripts/release.mjs prepare 0.7.0 --yes
   ```

   Scrive la versione nei manifest, nei plugin, nei comandi di installazione e nel changelog, e crea la traccia delle note di rilascio. Registra anche quali modelli sono cambiati dall'ultimo rilascio. Ogni voce del changelog che chiede qualcosa a chi usa Keel finisce con `Migration: …` oppure `Migration (optional): …`: `keel sync` mostra quel testo. Sostituisci ogni `TODO`, aggiungi la versione alla roadmap dei due README, poi apri la pull request.

2. **Pubblica.** Unisci la pull request, aspetta la CI di `main`, poi:

   ```sh
   git switch main && git pull
   node .github/scripts/release.mjs publish          # mostra che cosa manca
   node .github/scripts/release.mjs publish --yes
   ```

   Crea il tag e la release su GitHub solo se la tua copia coincide con `origin/main`, la sua CI è passata e tutte le versioni concordano.

3. **Aggiorna lo starter.** Installa il nuovo tag in una copia temporanea di Keel-starter, ne esegue i controlli e apre una pull request in bozza:

   ```sh
   node .github/scripts/release.mjs starter --yes
   ```

4. **Verifica.** Dopo il merge di quella pull request, installa la versione come farebbe un utente:

   ```sh
   node .github/scripts/release.mjs verify
   ```

Se `publish` o `starter` si interrompe a metà, eseguilo di nuovo: riprende da ciò che esiste già.

## Il tempo tra il merge e il tag
Dopo il merge del passo 2, i comandi di installazione su `main` indicano un tag che non esiste ancora. Per ridurre questo tempo alla durata di una CI:

- unisci per ultima la pull request della release, quando puoi pubblicare subito;
- non unire altro prima di `publish`, che accetta solo l'ultimo commit di `main`;
- se la CI di `main` fallisce, correggila subito oppure annulla la pull request della release.

Nel frattempo i nuovi prodotti non hanno problemi: `keel new` copia lo starter, che resta sulla versione precedente fino al passo 3.
