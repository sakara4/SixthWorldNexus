# Sixth World Nexus

An offline character builder, live play sheet, and GM toolkit for **Shadowrun 5th Edition (SR5)**.

## Use the App

- **Open in Browser:** https://sakara4.github.io/SixthWorldNexus/
- **Download Offline Single-File App:** [Latest Release (`SixthWorldNexus.html`)](https://github.com/sakara4/SixthWorldNexus/releases/latest)
- **Engineering Log:** [How We Built It](docs/HOW_WE_BUILT_IT.md)

To run completely offline, download `SixthWorldNexus.html` from the latest release and open it in any modern browser. All fonts, styles, rules, and catalog data are bundled inside that single file. No install, no account, and no internet connection required.

## What's Included

- **Character Builder:** Priority, Sum-to-Ten, Karma, and Life Modules creation with live Essence, Nuyen, Karma, Availability, and rule validation.
- **Play Sheet:** Condition monitors (Physical, Stun, Overflow), dice pools for physical dice at the table, loadouts, ammo/recoil tracking, Magic/Astral, Matrix/PAN, and Rigger/Vehicle panels.
- **GM & Campaign Suite:** Combat and tri-plane initiative tracker, security & HTR alerts, chase tracker, Run Planner with interactive maps and host mindmaps, Group Overview, Downtime/Journal, and World Overview with configurable table/house rules.
- **Chummer5a Import & Print:** Import `.chum5` characters, export JSON backups, and print clean A4 PDF character sheets.
- **Themes & Responsive Layout:** 7 built-in themes (`Graphite`, `Neo-Militarism`, `Entropism`, `Neo-Kitsch`, `Kitsch`, `Executive Light`, `High Contrast`) for desktop, tablet, and mobile.

## Build from Source

Requires **Node.js >= 20** (zero runtime or build dependencies):

```sh
npm run build:engine
npm run build:app
```

This rebuilds `engine/v2_calculator_bundle.js` and `dist/SixthWorldNexus.html` (which is published as `index.html`).

## Saving Your Data

Characters, campaigns, and settings are stored locally in your browser (`localStorage`). Use **Tools -> Backup & Sync** inside the app to export a `.json` backup whenever you want to move data between devices or browsers.

## License, Attribution & Legal

- **License:** Licensed under the **GNU General Public License v3.0 (GPL-3.0)**. See [LICENSE](LICENSE) for the full license text.
- **Chummer5a Attribution:** The pre-compiled item catalog (`app/database/sr5_database.js`) is derived from [Chummer5a](https://github.com/chummer5a/chummer5a) (v5.226.0) XML data files, which are licensed under GPL-3.0. All credit for the original Chummer5a XML catalog structure and community data curation belongs to the Chummer5a contributors.
- **Trademark & Unofficial Fan Project Notice:** Sixth World Nexus is an unofficial, non-commercial fan project and is not affiliated with or endorsed by The Topps Company, Inc. or Catalyst Game Labs. Shadowrun is a registered trademark of The Topps Company, Inc. The GPL-3.0 license covers the application code and Chummer5a-derived catalog data only and grants no rights to Shadowrun trademarks or copyrighted rulebook text. No copyrighted rulebooks or book prose are distributed in this repository.
