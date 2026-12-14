/**
 * SIXTH WORLD NEXUS UI - PHASE 4: PRINT-FRIENDLY A4 CHARACTER SHEET (window.SR5PrintSheet)
 * High-contrast, ink-saving A4 tabletop paper/PDF sheet generator (100% offline).
 */
window.SR5PrintSheet = (function() {

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  function renderCheckBoxes(count, showWoundStep = false) {
    const n = Math.max(0, Math.min(24, Number(count || 0)));
    let html = "";
    for (let i = 1; i <= n; i++) {
      const lbl = (showWoundStep && i % 3 === 0) ? `-${i / 3}` : "";
      html += `<span class="a4-box">${lbl}</span>`;
    }
    return html;
  }

  function buildA4Html(state, sheet) {
    const st = state || {};
    const sh = sheet || {};
    const d = sh.derived || {};
    const attrs = sh.attrs || {};
    const rep = sh.reputation || { streetCred: 0, notoriety: 0, publicAwareness: 0 };
    const attrKeys = ["BOD", "AGI", "REA", "STR", "WIL", "LOG", "INT", "CHA", "EDG", ...(sh.isAI ? ["DEP"] : ["MAG", "RES"])];

    const weapons = sh.computedWeapons || [];
    const skills = (sh.computedSkills || []).slice().sort((a, b) => b.dicePool - a.dicePool);
    const augs = st.augmentations || [];
    const armors = st.armors || [];
    const spells = sh.magic?.spells || [];
    const powers = sh.magic?.adeptPowers?.list || [];
    const vehicles = sh.computedVehicles || [];
    const contacts = st.contacts || [];
    const gear = st.gear || [];
    const quals = st.qualities || [];
    const know = st.knowledgeSkills || [];
    const hasMatrix = Boolean(st.cyberdeck?.active || sh.matrix?.isTechnomancer || sh.isAI);

    return `
      <div class="a4-sheet">
        <!-- TOP IDENTITY HEADER -->
        <header class="a4-header">
          <div>
            <div class="a4-kicker">SHADOWRUN 5E // SIXTH WORLD NEXUS A4 CHARACTER SHEET</div>
            <h1 class="a4-name">${esc(st.name || "Unnamed Runner")}</h1>
            <div class="a4-sub">${esc(sh.metatypeName || "Human")} &bull; ${esc(sh.talentName || "Mundane")}${sh.magic?.tradition && (attrs.MAG?.total || 0) > 0 ? ` &bull; ${esc(sh.magic.tradition)}` : ""}</div>
          </div>
          <div class="a4-meta-grid">
            <div><span>Essence</span><b>${Number(sh.essence ?? 6).toFixed(2)}</b></div>
            <div><span>Nuyen</span><b>${Number(sh.budgets?.nuyen?.remaining || 0).toLocaleString()}&yen;</b></div>
            <div><span>Karma</span><b>${Number(sh.budgets?.karma?.remainingKarma || 0)} K</b></div>
            <div><span>Cred / Not / PA</span><b>${rep.streetCred} / ${rep.notoriety} / ${rep.publicAwareness}</b></div>
          </div>
        </header>

        <!-- ATTRIBUTES & DERIVED STATS -->
        <section class="a4-section">
          <div class="a4-attrs">
            ${attrKeys.map(k => {
              const a = attrs[k] || { nat: 0, aug: 0, total: 0 };
              return `<div class="a4-attr-cell"><span>${k}</span><b>${a.total}</b><small>${a.aug > 0 ? `${a.nat}+${a.aug}` : `Nat`}</small></div>`;
            }).join("")}
          </div>
          <div class="a4-derived-strip">
            <div><span>Initiative</span><b>${esc(d.initiative?.display || "--")}</b></div>
            <div><span>Armor / Soak</span><b>${d.armor?.total ?? 0} / ${d.soakPool ?? 0}d6</b></div>
            <div><span>Dodge / Full Def</span><b>${d.defensePool ?? 0} / ${d.fullDefensePool ?? 0}d6</b></div>
            <div><span>Limits (P/M/S/A)</span><b>${d.limits?.Physical ?? 0}/${d.limits?.Mental ?? 0}/${d.limits?.Social ?? 0}/${d.limits?.Astral ?? 0}</b></div>
            <div><span>Movement</span><b>${esc(d.movement?.display || "--")}</b></div>
            <div><span>Comp / Judge / Mem</span><b>${d.composure ?? 0} / ${d.judgeIntentions ?? 0} / ${d.memory ?? 0}</b></div>
          </div>
        </section>

        <!-- PRINTABLE CONDITION MONITORS & EDGE (PENCIL CHECKBOXES) -->
        <section class="a4-monitors">
          <div class="a4-mon-box">
            <div class="a4-mon-title">Physical Monitor (${d.monitors?.maxPhysical || 10}) &bull; Overflow (${d.monitors?.overflow || 0})</div>
            <div class="a4-boxes">${renderCheckBoxes(d.monitors?.maxPhysical || 10, true)}</div>
            <div class="a4-mon-sub">Overflow: ${renderCheckBoxes(d.monitors?.overflow || 0, false)}</div>
          </div>
          <div class="a4-mon-box">
            <div class="a4-mon-title">Stun Monitor (${d.monitors?.maxStun || 10}) &bull; Edge (${attrs.EDG?.total || 1})</div>
            <div class="a4-boxes">${renderCheckBoxes(d.monitors?.maxStun || 10, true)}</div>
            <div class="a4-mon-sub">Edge Pool: ${renderCheckBoxes(attrs.EDG?.total || 1, false)}</div>
          </div>
        </section>

        <!-- WEAPONS TABLE -->
        ${weapons.length > 0 ? `
          <section class="a4-section">
            <h2 class="a4-h2">Weapons &amp; Combat Pools</h2>
            <table class="a4-table">
              <thead>
                <tr><th>Weapon</th><th>Pool</th><th>Lim</th><th>DV</th><th>AP</th><th>Mode</th><th>RC</th><th>Ammo / Reach</th></tr>
              </thead>
              <tbody>
                ${weapons.map(w => `
                  <tr>
                    <td><b>${esc(w.name)}</b> <small>(${esc(w.ammoType || "Std")})</small></td>
                    <td><b>${w.dicePool}d6</b></td>
                    <td>${w.accuracy}</td>
                    <td><b>${esc(w.damage)}</b></td>
                    <td>${w.ap}</td>
                    <td>${esc(w.mode || "—")}</td>
                    <td>${w.rc ?? 0}</td>
                    <td>${w.type === "Melee" ? `Reach ${w.reach ?? 0}` : `${esc(w.ammoCapacity)}`}</td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </section>
        ` : ""}

        <!-- 2-COLUMN BODY: SKILLS + ARMOR / AUGS / QUALITIES -->
        <div class="a4-cols">
          <section class="a4-section">
            <h2 class="a4-h2">Active Skills (${skills.length})</h2>
            <table class="a4-table">
              <thead><tr><th>Skill (Attr)</th><th>Rtg</th><th>Pool</th><th>Lim</th></tr></thead>
              <tbody>
                ${skills.map(s => `
                  <tr>
                    <td>${esc(s.name)} <small>(${esc(s.attribute)})${s.spec ? ` [${esc(s.spec)} +2]` : ""}</small></td>
                    <td>${s.rating}</td>
                    <td><b>${s.dicePool}d6</b></td>
                    <td>${s.limit}</td>
                  </tr>
                `).join("") || '<tr><td colspan="4">No active skills</td></tr>'}
              </tbody>
            </table>

            ${know.length > 0 ? `
              <h2 class="a4-h2" style="margin-top:10px;">Knowledge &amp; Languages</h2>
              <div class="a4-inline-list">
                ${know.map(k => `<span><b>${esc(k.name)}</b> (${k.isNative ? "Native" : `R${k.rating}`})</span>`).join(" &bull; ")}
              </div>
            ` : ""}
          </section>

          <section class="a4-section">
            <h2 class="a4-h2">Armor &amp; Augmentations</h2>
            <div class="a4-list">
              ${armors.map(a => `<div><b>[Armor]</b> ${esc(a.name)}${a.mods?.length ? ` <small>(${esc(a.mods.map(m => `${m.name} R${m.rating}`).join(", "))})</small>` : ""}</div>`).join("") || "<div>No armor listed.</div>"}
              ${augs.map(a => `<div><b>[${esc(a.type === "bioware" ? "Bio" : "Cyber")}]</b> ${esc(a.name)}${a.rating > 1 ? ` R${a.rating}` : ""} <small>(${esc(a.grade || "Standard")})</small></div>`).join("")}
            </div>

            ${quals.length > 0 ? `
              <h2 class="a4-h2" style="margin-top:10px;">Qualities</h2>
              <div class="a4-inline-list">
                ${quals.map(q => `<span><b>${esc(q.name)}</b>${q.rating > 1 ? ` R${q.rating}` : ""}${q.selectedTarget ? ` (${esc(q.selectedTarget)})` : ""}</span>`).join(" &bull; ")}
              </div>
            ` : ""}

            ${contacts.length > 0 ? `
              <h2 class="a4-h2" style="margin-top:10px;">Contacts</h2>
              <div class="a4-list">
                ${contacts.map(c => `<div><b>${esc(c.name)}</b> (${esc(c.role || "Contact")}) - C${c.connection} / L${c.loyalty}</div>`).join("")}
              </div>
            ` : ""}
          </section>
        </div>

        <!-- MAGIC / ADEPT / MATRIX / VEHICLES (ONLY WHEN PRESENT) -->
        ${(spells.length > 0 || powers.length > 0) ? `
          <section class="a4-section">
            <h2 class="a4-h2">Magic &amp; Adept Powers (Drain Resist: ${sh.magic?.drainResistancePool || 0}d6 | Summoning: ${sh.magic?.summoningPool || 0}d6)</h2>
            ${spells.length > 0 ? `
              <table class="a4-table">
                <thead><tr><th>Spell</th><th>Cat / Type</th><th>Range / Dur</th><th>Drain</th><th>Pool</th></tr></thead>
                <tbody>
                  ${spells.map(sp => `<tr><td><b>${esc(sp.name)}</b></td><td>${esc(sp.category)} (${esc(sp.type)})</td><td>${esc(sp.range)} / ${esc(sp.duration)}</td><td>${esc(sp.dvFormula)}</td><td><b>${sp.dicePool}d6</b></td></tr>`).join("")}
                </tbody>
              </table>
            ` : ""}
            ${powers.length > 0 ? `
              <div class="a4-inline-list" style="margin-top:6px;">
                <b>Adept Powers (${sh.magic?.adeptPowers?.spent || 0}/${sh.magic?.adeptPowers?.available || 0} PP):</b>
                ${powers.map(p => `<span>${esc(p.name)}${p.hasLevels ? ` R${p.rating}` : ""} (${p.pointsCost} PP)</span>`).join(" &bull; ")}
              </div>
            ` : ""}
          </section>
        ` : ""}

        ${hasMatrix ? `
          <section class="a4-section">
            <h2 class="a4-h2">Matrix Persona - ${esc(sh.matrix?.deckModel || "Deck / Living Persona")} (DR ${sh.matrix?.deviceRating || 3})</h2>
            <div class="a4-derived-strip">
              <div><span>ATK / SLZ / DP / FW</span><b>${sh.matrix?.asdf?.attack || 0} / ${sh.matrix?.asdf?.sleaze || 0} / ${sh.matrix?.asdf?.dataProc || 0} / ${sh.matrix?.asdf?.firewall || 0}</b></div>
              <div><span>Hack on Fly</span><b>${sh.matrix?.matrixActions?.hackOnTheFly?.pool || 0}d6</b></div>
              <div><span>Brute Force</span><b>${sh.matrix?.matrixActions?.bruteForce?.pool || 0}d6</b></div>
              <div><span>Matrix Perc</span><b>${sh.matrix?.matrixActions?.matrixPerception?.pool || 0}d6</b></div>
              <div><span>Matrix Def / Soak</span><b>${sh.matrix?.matrixActions?.matrixDefense?.pool || 0} / ${sh.matrix?.matrixActions?.matrixDamageSoak?.pool || 0}d6</b></div>
              <div><span>Init (Cold / Hot)</span><b>${esc(d.initiatives?.matrixCold || "--")} / ${esc(d.initiatives?.matrixHot || "--")}</b></div>
            </div>
          </section>
        ` : ""}

        ${vehicles.length > 0 ? `
          <section class="a4-section">
            <h2 class="a4-h2">Vehicles &amp; Drones</h2>
            <div class="a4-list">
              ${vehicles.map(v => `<div><b>${esc(v.name)}</b> - Hnd ${esc(v.stats.handling)} | Spd ${v.stats.speed} | Bod ${v.stats.body} | Arm ${v.stats.armor} | Pil ${v.stats.pilot} | Sen ${v.stats.sensor} | Pilot Pool <b>${v.activePools?.pilotPool || 0}d6</b></div>`).join("")}
            </div>
          </section>
        ` : ""}

        <!-- GEAR, FAKE SINS, LIFESTYLE & NOTES -->
        <section class="a4-section">
          <h2 class="a4-h2">Gear, Fake SINs &amp; Lifestyles</h2>
          <div class="a4-inline-list">
            ${(sh.lifestylesDetails || []).map(l => `<span><b>[Lifestyle]</b> ${esc(l.name)} (${l.monthlyCost.toLocaleString()}&yen;/mo)</span>`).join(" &bull; ")}
            ${gear.length > 0 ? " &bull; " : ""}
            ${gear.map(g => `<span><b>${esc(g.name)}</b>${g.rating > 1 ? ` R${g.rating}` : ""}${g.qty > 1 ? ` x${g.qty}` : ""}${g.identityName ? ` [${esc(g.identityName)}]` : ""}${g.licenses?.length ? ` (${esc(g.licenses.map(l => l.name).join(", "))})` : ""}</span>`).join(" &bull; ")}
          </div>
          ${st.bio?.notes ? `${buildExtendedPrintBlocks(state, sheet)}
        <div class="a4-notes"><b>Notes:</b> ${esc(st.bio.notes)}</div>` : ""}
        </section>
      </div>
    `;
  }

  function ensurePrintDOM() {
    if (!document.getElementById("sr5-a4-print-root")) {
      const root = document.createElement("div");
      root.id = "sr5-a4-print-root";
      document.body.appendChild(root);
    }
    if (!document.getElementById("sr5-print-preview-modal")) {
      const m = document.createElement("div");
      m.id = "sr5-print-preview-modal";
      m.className = "fixed inset-0 z-50 hidden flex items-center justify-center p-4";
      m.style.backgroundColor = "rgba(12, 14, 19, 0.86)";
      m.innerHTML = `
        <div class="md-dialog max-w-5xl w-full max-h-[90vh] flex flex-col">
          <div class="px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 border-b md-divider" style="background-color: var(--md-surface-container);">
            <div>
              <span class="md-overline block">INK-SAVING TABLETOP BACKUP</span>
              <h3 class="md-title">Print-Friendly A4 Character Sheet</h3>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" onclick="SR5PrintSheet.printA4()" class="md-btn-filled py-1.5 px-4">Print / Save A4 PDF</button>
              <button type="button" onclick="SR5PrintSheet.printCurrentScreen()" class="md-btn-tonal py-1.5 px-3">Print Active Screen</button>
              <button type="button" onclick="SR5PrintSheet.closePreview()" class="md-btn-outlined py-1.5 px-3">Close</button>
            </div>
          </div>
          <div id="sr5-print-preview-body" class="p-5 overflow-y-auto" style="background-color: #cbd5e1;"></div>
        </div>
      `;
      document.body.appendChild(m);
    }
  }

  function openPreview() {
    ensurePrintDOM();
    const state = window.AppStore?.state;
    if (!state || !window.SR5Calculator) return window.print();
    const sheet = window.SR5Calculator.compute(state);
    const html = buildA4Html(state, sheet);
    document.getElementById("sr5-print-preview-body").innerHTML = html;
    document.getElementById("sr5-a4-print-root").innerHTML = html;
    document.getElementById("sr5-print-preview-modal").classList.remove("hidden");
  }

  function closePreview() {
    const m = document.getElementById("sr5-print-preview-modal");
    if (m) m.classList.add("hidden");
  }

  function printA4() {
    ensurePrintDOM();
    const state = window.AppStore?.state;
    if (state && window.SR5Calculator) {
      const sheet = window.SR5Calculator.compute(state);
      document.getElementById("sr5-a4-print-root").innerHTML = buildA4Html(state, sheet);
    }
    closePreview();
    document.body.classList.add("printing-a4-sheet");
    const cleanup = () => {
      document.body.classList.remove("printing-a4-sheet");
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    window.print();
  }

  function printCurrentScreen() {
    closePreview();
    document.body.classList.remove("printing-a4-sheet");
    setTimeout(() => window.print(), 80);
  }


  function buildExtendedPrintBlocks(state, sheet) {
    const esc = window.escHtml || (s => String(s ?? ""));
    const blocks = [];

    // 1. Cyberlimbs
    const limbs = (state.augmentations || []).filter(a => /limb|arm|leg|torso|skull|hand|foot/i.test(String(a.category || a.name || "")));
    if (limbs.length) {
      blocks.push(`
        <div class="a4-section">
          <h2 class="a4-h2">Cyberlimbs &amp; Customizations (${limbs.length})</h2>
          <div class="a4-inline-list">${limbs.map(l => `<b>${esc(l.name)}</b> (${esc(l.grade || "Standard")}${l.custAgi ? `, AGI ${l.custAgi}` : ""}${l.custStr ? `, STR ${l.custStr}` : ""}${l.armor ? `, +${l.armor} Arm` : ""})`).join(" &bull; ")}</div>
        </div>
      `);
    }

    // 2. Martial Arts
    const ma = state.martialArts || [];
    if (ma.length) {
      blocks.push(`
        <div class="a4-section">
          <h2 class="a4-h2">Martial Arts &amp; Techniques</h2>
          <div class="a4-inline-list">${ma.map(m => `<b>${esc(m.name)}</b>${(m.techniques && m.techniques.length) ? `: ${m.techniques.map(t => esc(typeof t === "string" ? t : t.name)).join(", ")}` : ""}`).join(" &bull; ")}</div>
        </div>
      `);
    }

    // 3. Initiate / Submersion Grade, Metamagics & Echoes
    const initG = Number(state.initiateGrade || 0);
    const subG = Number(state.submersionGrade || 0);
    const metas = state.metamagics || [];
    const echoes = state.echoes || [];
    if (initG > 0 || subG > 0 || metas.length || echoes.length) {
      blocks.push(`
        <div class="a4-section">
          <h2 class="a4-h2">Advancement: Initiation / Submersion, Metamagics &amp; Echoes</h2>
          <div class="a4-inline-list">
            ${initG > 0 ? `<b>Initiate Grade ${initG}</b> ` : ""}
            ${subG > 0 ? `<b>Submersion Grade ${subG}</b> ` : ""}
            ${metas.length ? `| <b>Metamagics:</b> ${metas.map(x => esc(typeof x === "string" ? x : x.name)).join(", ")} ` : ""}
            ${echoes.length ? `| <b>Echoes:</b> ${echoes.map(x => esc(typeof x === "string" ? x : x.name)).join(", ")}` : ""}
          </div>
        </div>
      `);
    }

    // 4. Complex Forms, Spirits/Sprites & Foci
    const cfs = state.complexForms || [];
    const spirits = state.spirits || [];
    const sprites = state.sprites || [];
    const foci = state.foci || [];
    if (cfs.length || spirits.length || sprites.length || foci.length) {
      blocks.push(`
        <div class="a4-section">
          <h2 class="a4-h2">Complex Forms, Bound Spirits/Sprites &amp; Foci</h2>
          <div class="a4-list">
            ${cfs.length ? `<div><b>Complex Forms:</b> ${cfs.map(c => esc(c.name || c)).join(", ")}</div>` : ""}
            ${spirits.length ? `<div><b>Spirits:</b> ${spirits.map(sp => `${esc(sp.name || sp.type || "Spirit")} (F${sp.force || 1}, ${sp.services || 0} Svc)`).join(", ")}</div>` : ""}
            ${sprites.length ? `<div><b>Sprites:</b> ${sprites.map(sp => `${esc(sp.name || sp.type || "Sprite")} (L${sp.level || sp.rating || 1}, ${sp.tasks || 0} Tasks)`).join(", ")}</div>` : ""}
            ${foci.length ? `<div><b>Foci:</b> ${foci.map(f => `${esc(f.name)} (F${f.force || f.rating || 1}${f.bonded ? ", Bonded" : ""})`).join(", ")}</div>` : ""}
          </div>
        </div>
      `);
    }

    return blocks.join("");
  }

  function printDocument(doc) {
    const d = doc || {};
    const esc = window.escHtml || (s => String(s ?? ""));
    const html = `
      <div class="a4-sheet">
        <div class="a4-header">
          <div>
            <div class="a4-kicker">${esc(d.kicker || "SIXTH WORLD NEXUS // CAMPAIGN DOCUMENT")}</div>
            <h1 class="a4-name">${esc(d.title || "Untitled Document")}</h1>
            ${d.subtitle ? `<div class="a4-sub">${esc(d.subtitle)}</div>` : ""}
          </div>
          <div class="a4-meta-grid">
            <div><span>Printed</span><b>${new Date().toISOString().slice(0, 10)}</b></div>
          </div>
        </div>
        ${(d.sections || []).map(sec => `
          <div class="a4-section">
            <h2 class="a4-h2">${esc(sec.heading || "Details")}</h2>
            <div class="a4-inline-list">${sec.html ? sec.html : esc(sec.text || "")}</div>
          </div>
        `).join("")}
      </div>
    `;
    let root = document.getElementById("sr5-a4-print-root");
    if (!root) {
      root = document.createElement("div");
      root.id = "sr5-a4-print-root";
      document.body.appendChild(root);
    }
    root.innerHTML = html;
    document.body.classList.add("printing-a4-sheet");
    window.print();
    setTimeout(() => document.body.classList.remove("printing-a4-sheet"), 400);
  }

  return { printDocument,  buildA4Html, openPreview, closePreview, printA4, printCurrentScreen };
})();
