# ProfileMenu

Si apre dal pulsante profilo nella topbar, allineato a destra (`z-profile`), largo 260px.

- Intestazione: avatar con iniziali, nome, email o ruolo in `text-muted`.
- Voci: Profilo, Sicurezza e accessi, Preferenze, Guida e supporto, con eventuale scorciatoia.
- **Aspetto**: scelta Chiaro / Scuro / Sistema con l'aspetto di SegmentedControl, voci del menu `menuitemradio` raggiungibili con le frecce; cambio immediato su tutta l'interfaccia (attributo `data-theme` su `<html>`), ricordato per utente.
- In fondo, separata e in `danger`: "Esci".

**Il consumatore fornisce**: `user` (`{ name, email, initials }`), `items`, `theme` + `onThemeChange`, `onSignOut`.
