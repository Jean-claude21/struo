# 096 — Install Struo, offered to everyone

**Why.** Meeting of 2026-12-09: « tout le monde doit pouvoir avoir son truc en version mobile ; la
proposition d'installation doit être demandée à tout le monde » — owner, engineer, site lead,
accountant, and the client in the portal.

## Before

| Space | Installable | Offered |
|---|---|---|
| Office `/app` (owner, engineer, accountant…) | yes (spec 084 manifest) | only as an item hidden in the account menu |
| Field app `/field` (site lead) | yes | never |
| Client portal | yes (own manifest) | only from the 2nd visit, only on iPhone or together with notifications |

## After

One component, `InstallPrompt`, shown at the top of the office, the field app and the portal:

| Device | What the person sees |
|---|---|
| Chrome, Edge, Samsung Internet (Android or computer) | « Installer » button → the browser's own install dialog |
| iPhone / iPad (any browser) | « touchez Partager, puis « Sur l'écran d'accueil » » |
| Other browsers that install from their menu | where to find « Installer » in the menu |
| Firefox on a computer (cannot install a site) | nothing |
| Already opened from its icon | nothing |

- « Plus tard » (×) hides it for 14 days, per space (office, field, each portal).
- The account-menu item stays.
- Chrome may fire `beforeinstallprompt` before the field app's code has loaded: a one-line script
  in `<head>` (`INSTALL_BOOT`) keeps the event until the component takes it.
- Portal: installing moved to `InstallPrompt`; the existing card keeps only notifications.

## Proof

`Page.getInstallabilityErrors` (Chromium, real profile) on each space and role, and the offer as
displayed — captures in `captures/`:

| Role | Space | Android | Computer | iPhone |
|---|---|---|---|---|
| Owner | /app | installable, button | installable, button | Share instructions |
| Engineer | /app | installable, button | installable, button | Share instructions |
| Accountant | /app | installable, button | installable, button | Share instructions |
| Site lead | /field | installable, button | installable, button | Share instructions |
| Client | /portal | installable, button | installable, button | Share instructions (portal wording) |
