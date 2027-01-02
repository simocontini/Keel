# Che cosa resta stabile

🇬🇧 [English version](stability.en.md)

Puoi fare affidamento sui nomi di questa pagina: script, workflow della CI, ADR e commenti possono usarli.

| Interfaccia | Nomi |
|---|---|
| Comandi | `keel new`, `keel init`, `keel bootstrap`, `keel add`, `keel sync`, `keel status`, `keel protect`, `keel workflow`, `keel blueprints`, `keel codegen`, `keel mutation`, `keel check` |
| Controlli di `keel-check` | `adapters`, `api`, `ci-policy`, `dependencies`, `docs`, `eslint-disables`, `evidence`, `exceptions`, `gate-changes`, `project`, `rule-ids`, `secrets`, `specs`, `tests`, `all`, `guard` |
| Impostazioni in `.framework/config.json` | `workflow`, `baseRef`, `docs`, `dependencies`, `ci`, `lint`, `project`, `specs`, `shortPath`, `adapters`, `tests`, `mutation`, `secrets` |
| ID delle regole | ogni ID in `.framework/standards/`, come `TST-2` o `SEC-5` |
| Regole ESLint | ogni regola il cui nome inizia con `keel/` |
| File | `.framework/project.json`, `.framework/approved-dependencies.json`, `.framework/exceptions.json`, `.framework/action-pins.json` e i loro campi |
| Codici di uscita | `0` superato, `1` un controllo è fallito o il progetto non è allineato, `2` uso errato |

## Che cosa può cambiare un rilascio

- **Dalla 1.0**, un nome di questa pagina viene tolto o cambia significato solo in un rilascio maggiore, dopo almeno un rilascio minore che avvisa.
- **Prima della 1.0** può farlo anche un rilascio minore. La voce del changelog dice che cosa fare e `keel sync` la mostra quando aggiorni.
- L'ID di una regola non viene mai riusato per un'altra regola.
- Un controllo nuovo esce come avviso e blocca dal rilascio successivo, a meno che non chiuda una falla che permette di saltare i controlli.

## Che cosa può cambiare in ogni momento

Il testo di messaggi e skill, i file gestiti da `keel sync`, il formato di `.framework/lock.json` e i moduli dentro il pacchetto. Usa i comandi.
