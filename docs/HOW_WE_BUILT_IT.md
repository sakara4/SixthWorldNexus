# How We Built Sixth World Nexus

An engineering log covering the architecture, verification pipeline, failure modes, and UI overhaul behind **Sixth World Nexus** (`v1.0.1`), an offline character manager, deterministic rules engine, and GM toolkit for Shadowrun 5th Edition (SR5).

* **Live Web App:** https://sakara4.github.io/SixthWorldNexus/
* **Public Release Repository (GPL-3.0):** https://github.com/sakara4/SixthWorldNexus
* **Offline Single-File Release (`v1.0.1`):** https://github.com/sakara4/SixthWorldNexus/releases/tag/v1.0.1

---

## 1. Problem Statement and Constraints

Shadowrun 5th Edition is a finished tabletop system with 20+ sourcebooks, four official errata documents, and hundreds of cross-book interactions (such as Essence rounding between cyberware grades, Biocompatibility, and Adapsin, or Attribute caps interacting with Metatypes, Qualities, and Augmentations). Because no new official SR5 books are forthcoming, the ruleset is a closed target. That makes it possible to aim for permanent, verifiable rule completeness rather than a rolling prototype.

Before writing the V2 engine, we locked five non-negotiable constraints:

1. **100% Local and Offline Execution:** The shipped application must run directly from a single self-contained HTML file (`dist/SixthWorldNexus.html`) over `file:///` or static hosting, with zero backend servers, zero cloud accounts, zero telemetry, and zero external CDN requests (all fonts, styles, brand assets, rules, and catalog data are inlined at build time).
2. **Zero Runtime Dependencies:** Node.js (`>= 20`, ES modules) is used for engine development, guards, tests, and bundling. `typescript` is installed strictly as a dev-only JSDoc checker (`tsc --noEmit`). The shipped browser runtime has zero third-party packages.
3. **Physical Dice at the Table:** The app calculates dice pools, limits, modifiers, wound penalties, and thresholds for players rolling physical dice at the table.
4. **Dual-Viewport Ergonomics:** The interface must scale cleanly between a dense `1920x1080` desktop workbench (character creation and GM campaign prep) and a `375-430 px` mobile play sheet for live sessions.
5. **Fail-Closed Deterministic Math:** The engine must never guess missing facts, silently swallow rule contradictions, or accumulate IEEE-754 floating-point drift.

---

## 2. The V1 Prototype and Why We Pulled the Brake

Work began with a standalone V1 prototype containing a working browser UI, character builder, play sheet, GM tools, and a pre-compiled catalog (`sr5_database.js`). V1 proved that the multi-view workflow, offline single-file delivery, and tabletop ergonomics worked in practice.

However, auditing V1 revealed a structural problem: rule logic was written imperatively across scattered JavaScript handlers without formal source traceability. When two sourcebooks interacted or contradicted each other, the last handler to run silently won. Missing character facts defaulted to `0`, and unimplemented paragraphs from sourcebooks vanished without any automated signal.

Rather than patching imperative JavaScript indefinitely, we froze V1 as an internal read-only UI reference and created a clean development repository (initial commit `1004fa1` on `2026-11-26`). The rule for V2 was strict: extract, encode, and verify 100% of the mechanical rules from all 24 local SR5 sources in a standalone, tested engine before porting the V1 interface on top of it.

---

## 3. Architecture: No-Regret v1.1

The V2 engine follows our internal **No-Regret Architecture (v1.1)** contract and is organized around **game mechanics (anchors)** rather than books. Sourcebooks only supply evidence, predicates, effects, and conflict entries targeting shared anchors.

### Core Design Pillars

* **Topological Phase Execution (`engine/core/anchor_order.js`):** Anchors are grouped into ordered phases (1 through 7) and sorted topologically by dependency graph. Cyclic dependencies throw an explicit `AnchorDependencyCycleError`.
* **7-Step Resolution Pipeline (`engine/core/anchor_resolver.js`):** Every numeric anchor resolves through a fixed deterministic sequence:
  `base -> substitute_component -> multiply -> add_modifier -> clamp_bounds -> round -> hard_override`.
* **Exact BigInt Rational Arithmetic (`engine/core/fixed_point.js`):** All Essence calculations, multipliers, and fractional averages run as exact `BigInt` rationals (for example, Essence scaled to `10,000` units per point) and round only at the designated pipeline step.
* **Declarative JSON-AST Evaluation (`engine/core/ast_evaluator.js`):** Every rule predicate and value expression is stored as a static JSON AST. `eval()` and `new Function()` are banned across the codebase.
* **Fail-Closed `AnchorResult` Envelopes:** Every computed anchor returns a structured envelope containing `status` (`ok`, `unknown`, or `unresolved`), `value`, `provisionalRange`, `trace[]`, and `blockers[]`. If a required fact is missing, the result is `unknown` with a `missing_fact` blocker. If two active rules contradict each other and no table policy is selected, the result is `unresolved` with a `provisionalRange` and `conflict` blockers. Missing facts take precedence over conflicts.
* **Isolated RAW Contradictions (`rule_graph/source_conflicts.json` & `rule_profiles/`):** Official errata belong in `rawResolution`. Genuine cross-book ambiguities (such as Biocompatibility/Adapsin Essence rounding, CF p. 54, or Blind Fire modifier stacking) are isolated as selectable campaign policies in `rule_profiles/` and exposed to the GM in the Table Rules UI.
* **GM-vs-Player Fog-of-War (`engine/gm_overwatch/security_projection.js`):** Player-facing projections strip GM-only notes, hidden map pins, and secret NPC stats before rendering or exporting handouts.

### System Pipeline Diagram

```mermaid
flowchart TD
    subgraph VER["Build & Verification Pipeline (Local & CI Only)"]
        S["Local SR5 Sources (24 files, gitignored)"] --> G1["Guard 1: Sources & SHA-256 Quotes"]
        RG["Rule Graph (2,219 Anchors, 4,254 Rules, 28 Conflicts)"] --> G2["Guard 2: Graph, AST & Conflicts"]
        RG --> G3["Guard 3: Wiring & Data Contracts"]
        RG --> G4["Guard 4: On/Off Runtime Mutation Tests (547 Cases)"]
        RG --> G5["Guard 5: Revalidation & verifiedCommit"]
    end

    subgraph RUN["Offline Browser Runtime (dist/SixthWorldNexus.html)"]
        PR["Campaign Profile (rule_profiles/)"] --> ENG["7-Step Engine (anchor_resolver.js)"]
        RG_CLEAN["Quote-Stripped Rule Graph Bundle"] --> ENG
        ENG --> P1["1. base -> 2. substitute_component -> 3. multiply"]
        P1 --> P2["4. add_modifier -> 5. clamp_bounds -> 6. round -> 7. hard_override"]
        P2 --> ENV["AnchorResult Envelope (status, value, trace, blockers)"]
        ENV --> UI["Offline UI & GM Overwatch (0 Runtime Dependencies)"]
    end

    G5 --> RG_CLEAN
```

### Real `AnchorResult` Trace Sample

Below is an unmodified `AnchorResult` envelope captured from `engine.compute()` for a Troll character (`ANC.ATTR.AGI.NATURAL_MAX`), showing how every step of a derived value traces back to its originating rule ID:

```json
{
  "anchorId": "ANC.ATTR.AGI.NATURAL_MAX",
  "status": "ok",
  "value": 5,
  "precisionScale": 1,
  "provisionalRange": null,
  "overrideTag": null,
  "trace": [
    {
      "step": "base",
      "ruleId": null,
      "source": "formula",
      "value": 6
    },
    {
      "step": "add_modifier",
      "ruleId": "RUL-ATTR-CORE-TROLL-AGI-MAX",
      "stackingGroup": "metatype_agi_max",
      "delta": -1
    }
  ],
  "blockers": []
}
```

When required input facts are absent (for example, `character.attributes.body.spent` on `ANC.VITALITY.PHYSICAL.MAX`), the same engine returns `"status": "unknown"`, `"value": null`, and explicit `missing_fact` blockers naming the exact missing keys and rule ID (`RUL-VIT-CORE-PHYSICAL-MONITOR`) instead of defaulting to `0`.

---

## 4. Workflow and Verification Guards

Sixth World Nexus was built by a two-person team: a Shadowrun 5E domain owner / product architect working with AI coding assistants (Gemini and Claude) for boilerplate generation, data structuring, initial rule extraction drafts, and test scaffolding, paired with a senior fullstack developer (`dezolorfien`) performing PR code reviews and architectural audits.

Because LLMs routinely hallucinate edge-case rules, silently default missing values, or introduce subtle math drift, no agent-drafted rule was ever merged on trust. The shipped application itself contains zero AI, zero LLM calls, and zero external runtime dependencies. Every change had to pass a 5-guard verification harness (`scripts/guards/run_guards.js`) plus catalog validation:

* **Guard 1 (`guard_1_sources`):** Verifies that every rule cites a registered source in `rule_graph/source_registry.json` and, in local `guard:full` runs, validates verbatim evidence quotes against SHA-256 hash-locked local source texts in `_sources_sr5/`.
* **Guard 2 (`guard_2_graph_conflicts`):** Validates JSON schemas, AST node allowlists, anchor references, stacking policies, and executable conflict definitions in `rule_graph/source_conflicts.json`.
* **Guard 3 (`guard_3_wiring_contracts`):** Verifies that every fact path read by a rule matches `rule_graph/data_contracts.json` and that UI/bridge bindings match declared anchors.
* **Guard 4 (`guard_4_runtime_mutation`):** Runs On/Off runtime mutation tests across all 101 reference suites (`547` hand-calculated or book-published test cases in `tests/reference_cases/`). A rule only passes if toggling it off measurably changes the engine output on a real test case.
* **Guard 5 (`guard_5_revalidation`):** Tracks `verifiedCommit` hashes in git history. Any modification to `engine/core/*.js` automatically marks affected rules stale (`STALE_VERIFICATION`) until `guard:full` passes locally and rules are re-stamped.
* **Catalog Guard (`guard:catalog`):** Validates all `5,475` records across the 12 modular JSON shards in `database/` for canonical `bookId` links, exact fixed-point scaling, and duplicate IDs.
* **Ledger Coverage Gate (`ledger:scan === 0`):** Scans the local paragraph ledger (`rule_graph/text_ledger/`, gitignored) to verify zero unlinked mechanical rule paragraphs across all 24 sources.

GitHub Actions (`.github/workflows/guards.yml`) runs `npm run typecheck`, `npm test`, `npm run guard:ci` (on a full-history checkout for Guard 5), and `npm run guard:catalog` on every pull request and push to `main`.

---

## 5. Real Failures and Course Corrections

Several concrete defects surfaced during development and review. Each changed how the harness or build pipeline works:

1. **Silent Unlinked Rules and Guard 4 Tightening (`e4c9d82`, `2026-12-06`):**
   Early during bulk rule extraction, some reference test suites did not assert `expected.anchors` strictly enough, allowing rules to appear covered without proving runtime impact. Tightening Guard 4 to require explicit `expected.anchors` and normalizing 18 reference suites immediately exposed 4 real rule defects that had been passing unnoticed. Combined with `ledger:scan === 0`, this closed the loophole against bulk-stamping.
2. **Sharded Rule File Breaking Node's `maxBuffer` Limit (`ce4d767`, `2026-12-02`):**
   As extracted rule shards grew past 1 MB, Guard 5's git-history lookup hit Node.js's default `1 MB` `execFileSync` `maxBuffer` ceiling and failed on otherwise valid commits. Raising the buffer limit in the Guard 5 git provider resolved the crash permanently.
3. **Fail-Open `||` Defaults Swallowing Valid Zero Values (`06137c0`, `edf6065`, `76c233b`, `b6da02f`, `2026-12-07`, PRs #18-#21):**
   A systematic bug hunt across `anchor_resolver.js`, `ast_evaluator.js`, `budget_validator.js`, `interval_propagator.js`, `event_reducer.js`, `profile_loader.js`, and `database_loader.js` caught JavaScript `||` fallbacks silently swallowing legitimate `0` values (such as `maxPhysical === 0` for A.I. characters) and legacy float defaults masking missing facts. Replacing `||` with explicit nullish checks (`??`) and enforcing strict `unknown` propagation restored true fail-closed behavior. During performance profiling, runtime `Proxy` tracking was also restricted to test/audit mode so production `engine.compute()` runs without proxy overhead.
4. **Cross-Wiring Gaps Between UI State and V2 Bridge (`5585bc2`, `2026-12-13`):**
   A full database-to-UI-to-engine link audit caught three silent mismatches: the UI saved Mentor Spirits under `c.mentorSpirit` while the V2 bridge read `c.mentor`; active drugs stored temporary quality grants under `dDef.bonus` rather than `dDef.effects`; and `getCollection("licenses", "licenses")` returned plain string arrays rather than objects. Adding regression tests in `tests/ui/domain_bonuses.test.js` locked all cross-links permanently.
5. **Mobile `375 px` Inner-Container Clipping (`74fb418`, `2026-12-14`, PR #29):**
   Automated mobile checks initially verified `document.documentElement.scrollWidth <= window.innerWidth` (`0 px` page overflow). Opening the live build on a physical phone revealed that inner containers (`.md-main-col`, `.md-rail`, and `#mobile-file-bar`) were still clipping controls at `375 px` width inside `overflow: hidden` wrappers, and `.md-rail > div` was unhiding desktop-only buttons in the bottom bar. Locking mobile `.md-main-col` to `100vw`, hiding the desktop-only rail block and redundant logo icon on phones, and converting Builder tabs into a single horizontal scrollable strip resolved all five clipping issues across `375x812`, `768x1024`, `1024x768`, and `1440x900`.
6. **Pre-Launch Licensing Audit and GPL-3.0 Compliance (`2026-12-14`):**
   Right after publishing the initial single-file web build (`sakara4/SixthWorldNexus`), a source inspection flagged that `app/database/sr5_database.js` (`SR5_MASTER_DB`, `9,295` records) was compiled from Chummer 5.226.0 XML data files (licensed under **GNU GPL v3.0**) without a `LICENSE` file, Chummer5a attribution, or corresponding buildable source in the public repository. (For clarity on the two catalog counts: the modular `database/` shards (`5,475` records) back the V2 engine and `guard:catalog`, while the ported UI still reads `app/database/sr5_database.js` (`9,295` records) until the Phase 1 clean-room database swap completes.) We immediately switched the public repository to private, stripped all verbatim verification quotes (`quote`, `quoteHash`, `verifiedCommit`) from the public `rule_graph/` copy, added the official UTF-8 GNU GPL v3.0 `LICENSE` and Chummer5a attribution, verified that `npm run build:engine` and `npm run build:app` build cleanly from the public source with zero dependencies, and re-published. Replacing `sr5_database.js` with a 100% clean-room catalog extracted directly from local books is scheduled in Phase 1 of our post-1.0 roadmap.
7. **Enforcing Feature Freeze:**
   To ship `v1.0` instead of drifting into endless expansion, post-1.0 ideas (local LAN/WebRTC multi-device sync, Second-Screen Table Mode, layered anatomical Cyberware Scanner, Shadow File Wiki, and an optional Seattle Metroplex Atlas) were formally parked on our post-1.0 roadmap until after `v1.0` shipped.

---

## 6. UI Overhaul: From 100+ Screenshots to Material 3 + Tactical Terminal

Porting the V1 interface onto the V2 engine was followed by a full visual and ergonomic audit across more than 100 screenshots covering every Builder tab, Play Sheet domain, GM view, modal, and theme.

The design system (`app/ui/m3_theme.css`) combines **Google Material Design 3** structural ergonomics with sharp Cyberpunk / Shadowrun terminal geometry:

* **Surface Ladder & Readability:** Default theme is **Graphite** (`#111318` base canvas, softened off-white foregrounds to reduce eye strain, muted cyan structural borders, and `tabular-nums` on every numeric value).
* **7 M3-Aligned Themes:** `Graphite` (default), `Neo-Militarism`, `Entropism`, `Neo-Kitsch`, `Kitsch`, `Executive Light`, and `High Contrast`, with semantic status roles (`error`, `warning`, `primary`, `tertiary`) decoupled from legacy hardcoded overrides.
* **Embedded Offline Typography:** Local `woff2` subsets of `Rajdhani`, `Inter`, and `JetBrains Mono` are base64-inlined into `dist/SixthWorldNexus.html` so typography never falls back to system fonts offline.
* **Clean Iconography and Copy:** Zero emojis, zero AI-generated artwork or portraits (all UI icons are monochrome inline SVGs, paired with our custom transparent `Banner.svg` wordmark and `logo_icon.png`), and plain tabletop English throughout the UI.
* **Single-File Optimization (`58f2c54`):** Stripping verbatim verification quotes from `engine/v2_calculator_bundle.js` (`6.64 MB -> 5.81 MB`) and adding CSS minification in `scripts/build_app_dist.js` reduced the shipped `dist/SixthWorldNexus.html` by `~620 KB` while guaranteeing zero copyrighted rulebook prose in public builds.

### Desktop Workbench (`1920x1080`)

![Sixth World Nexus Desktop Builder Workbench at 1920x1080](assets/how_we_built_it_desktop_1920x1080.png)

### Mobile Play Sheet (`390x844`)

![Sixth World Nexus Mobile Play Sheet at 390x844](assets/how_we_built_it_mobile_390x844.png)

---

## 7. Results, Metrics, and Next Steps

All figures below were extracted directly from `git log`, repository manifests, `npm test`, `npm run guard:ci`, and `npm run bench:fast` on `2026-12-14`:

| Metric | Verified Value |
| --- | --- |
| Development window (V2 repo) | `2026-11-26` to `2026-12-14` (`344` commits, `29` PRs) |
| Covered SR5 sources | `24` (`20` rulebooks + `4` official errata) |
| Anchors | `2,219` across `11` domain shards |
| Verified rules (`status.verified`) | `4,254 / 4,254` (`100%`) |
| Registered conflicts | `28` entries (`26` executable table-policy conflicts) |
| Reference test cases (Guard 4) | `547` cases across `101` suites |
| Automated test suite (`npm test`) | `284 / 284` passing (`0` skipped) |
| Modular V2 catalog (`database/`) | `5,475` records across `12` shards (`guard:catalog` passing) |
| Runtime dependencies | `0` (dev-only `typescript` for `tsc --noEmit`) |
| Engine benchmark (`bench:fast`, 800 calls) | `p50 = 0.943 ms`, `p95 = 2.004 ms`, `p99 = 2.400 ms` (7/8 archetypes `< 1.83 ms` p99; formal `120k`-call warmed V8 JIT baseline `p50 ~0.59 ms` / `p99 ~1.22 ms`) |
| Shipped single-file bundle | `12.65 MB` public build (`12.90 MB` local dev build), `0` external URLs |

### Lessons Learned (What We Would Do Differently From Day One)

1. **Require strict `expected.anchors` in Guard 4 from commit one:** Writing mutation assertions upfront prevents weak reference cases from accumulating during large rule-extraction batches.
2. **Audit license lineage before the first public push:** Separating the private development repo (`_sources_sr5/`, local verification quotes, AI workflow docs) from the public GPL-3.0 release repo (`SixthWorldNexus`) solved both copyright hygiene and license compliance cleanly, and should be established at project start.
3. **Test mobile inside real emulated viewports (`375x812`), not just `scrollWidth`:** Page-level `0 px` overflow does not detect clipping inside `overflow: hidden` child containers. Visual mobile screenshots per view are essential.
4. **Extract the item catalog clean-room alongside the rules:** Building the catalog independently from the start avoids inheriting external XML schemas and third-party license constraints.

### Next Milestones

Our prioritized post-1.0 roadmap is divided into four execution phases:

* **Phase 1 (Foundation & Data Independence):** 1-command clean release script (`scripts/publish_release.js`), PWA offline install for GitHub Pages, single-runner `.swn.json` and campaign `.swn-pack.json` sharing, Session Zero wizard, local PDF `#page=N` deep-linking, and the **Clean-Room Database Rebuild** to replace `sr5_database.js` with a 100% independent catalog extracted directly from verified SR5 books.
* **Phase 2 (Live Tabletop Sync & Combat):** 3-tier local offline sync (`BroadcastChannel`, WebRTC QR, and LAN WebSocket relay), Second-Screen Player HUD (Table Mode), Leadership Command engine, live Elemental/Armor degradation tracker, Grunt Squad PR manager, and Teamwork/Ritual assistant.
* **Phase 3 & 4 (Specialists & Campaign Intel):** 10-silhouette layered SVG Cyberware Scanner, Alchemical Decay & Astral Mana Ebb tools, Rigger 5.0 RCC Swarm dashboard, PI-TAC network graph, Shadow File Wiki, Checkpoint & B&E breaching tools, and Career Sheet Diff.
* **Long-Term Ambitions (Outside Core Roadmap):** Optional lazy-loaded Interactive Seattle Metroplex Atlas (2075-2080) and Discord integration.

---

## Appendix: Sammanfattning på svenska (Portfolio / CV)

**Sixth World Nexus (`v1.0.1`)** är en helt lokal och serverfri webbapplikation samt deterministisk regelmotor för rollspelet *Shadowrun 5th Edition*, byggd mellan `2026-11-26` och `2026-12-14` (`344` commits, `29` pull requests) av ett tvåpersonsteam med fokus på verifierbar arkitektur och noll externa körtidsberoenden.

* **Arkitektur:** Regelmotorn (`No-Regret v1.1`) utvärderar `2 219` mekaniska ankarpunkter och `4 254` verifierade regler ur `24` källor via topologisk fasordning, en 7-stegs pipeline, exakt `BigInt`-rationell aritmetik och en deklarativ JSON-AST-utvärderare utan `eval()`. Resultat levereras som spårbara `AnchorResult`-kuvert med fail-closed-semantik (`ok`, `unknown`, `unresolved`) och valbara kampanjprofiler för källkonflikter.
* **Kvalitetssäkring och AI-styrning:** AI-kodassistenter användes för kodgenerering och inledande regelextraktion, men all kod granskades av senior utvecklare och spärrades av fem automatiserade vaktkontroller (`Guard 1-5`), `guard:catalog`, `284/284` automatiserade tester och `547` oberoende referensfall med runtime-mutationstestning. Själva applikationen innehåller ingen AI, inga molnanrop och inga externa beroenden.
* **Leverans och licenshygien:** Applikationen paketeras till en enda offline-HTML-fil (`12,65 MB`) med inbäddade typsnitt, 7 Material 3-baserade teman och responsiv layout för både `1920x1080` desktop och `375-430 px` mobil. Den publika utgåvan (`sakara4/SixthWorldNexus`) distribueras under **GNU GPL v3.0** med full källkod, noll kopierad boktext och korrekt attribuering till Chummer5a för katalogdata i `v1.0.x`, medan en helt egen katalogextraktion är planerad i nästa fas.
