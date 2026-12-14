/**
 * SIXTH WORLD NEXUS UI - PHASE 5: LEGWORK & CONTACT NETWORK (window.SR5CampaignContactsMap)
 * Interactive inline-SVG node graph for runner & group contacts with Connection/Loyalty,
 * Faction links, Run Faster Chips/Favors (-5..+5), and pre-calculated Legwork pools.
 */
window.SR5CampaignContactsMap = (function() {
  const STORAGE_KEY = "chummernext_campaign_contacts_v1";

  const FACTIONS = {
    Street:    { label: "Street / Independent", color: "#7AD4E6" },
    Megacorp:  { label: "Megacorporate",        color: "#F0C06E" },
    Syndicate: { label: "Crime Syndicate",      color: "#FFB4AB" },
    LawGov:    { label: "Law / Gov / KE",       color: "#B4CBD6" },
    MagicMat:  { label: "Awakened / Matrix",    color: "#B8EEFA" }
  };

  let viewScope = "active"; // active | party
  let selectedIdx = 0;
  let metaStore = {}; // key: contactName -> { faction, chips, notes }
  let sharedContacts = [
    { name: "Mr. Johnson (Fixer Proxy)", role: "Corporate Broker", connection: 6, loyalty: 2, faction: "Megacorp", chips: 0, notes: "Handles Seattle high-sec contracts." }
  ];
  let draft = { name: "", role: "Fixer", faction: "Street", connection: 4, loyalty: 3, chips: 0, notes: "" };

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && typeof p === "object") {
          if (p.metaStore) metaStore = p.metaStore;
          if (Array.isArray(p.sharedContacts)) sharedContacts = p.sharedContacts;
        }
      }
    } catch (_) {}
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ metaStore, sharedContacts }));
    } catch (_) {}
  }

  load();

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  function rerender() {
    save();
    refreshModalIfOpen();
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(() => {});
    }
  }

  function inferFaction(role, name) {
    const blob = `${role || ""} ${name || ""}`.toLowerCase();
    if (/corp|exec|johnson|ares|renraku|aztech|evo|shiawase/i.test(blob)) return "Megacorp";
    if (/yakuza|vory|mafia|triad|syndicate|smuggler|fence/i.test(blob)) return "Syndicate";
    if (/cop|detective|knight errant|lone star|judge|agent/i.test(blob)) return "LawGov";
    if (/talismonger|mage|shaman|decker|techno|broker|matrix/i.test(blob)) return "MagicMat";
    return "Street";
  }

  function getContactMeta(c) {
    const key = String(c.name || "Contact").toLowerCase();
    if (!metaStore[key]) {
      metaStore[key] = {
        faction: c.faction || inferFaction(c.role, c.name),
        chips: Number(c.chips || 0),
        notes: c.notes || ""
      };
    }
    return metaStore[key];
  }

  function collectNetworkContacts() {
    const list = [];
    const seen = new Set();

    const pushContact = (c, ownerLabel, isShared = false, sharedIdx = -1) => {
      if (!c || !c.name) return;
      const key = `${String(c.name).toLowerCase()}__${ownerLabel}`;
      if (seen.has(key)) return;
      seen.add(key);
      const m = getContactMeta(c);
      list.push({
        name: c.name,
        role: c.role || "Contact",
        connection: Math.max(1, Number(c.connection || 1)),
        loyalty: Math.max(1, Number(c.loyalty || 1)),
        owner: ownerLabel,
        faction: FACTIONS[m.faction] ? m.faction : "Street",
        chips: Number(m.chips || 0),
        notes: m.notes || "",
        isShared,
        sharedIdx
      });
    };

    if (viewScope === "party" && window.AppStore?.roster) {
      for (const r of Object.values(window.AppStore.roster)) {
        if (!r || !Array.isArray(r.contacts)) continue;
        r.contacts.forEach(c => pushContact(c, r.name || "Runner"));
      }
    } else if (window.AppStore?.state) {
      const st = window.AppStore.state;
      (st.contacts || []).forEach(c => pushContact(c, st.name || "Active Runner"));
    }

    sharedContacts.forEach((sc, sIdx) => pushContact(sc, "Group Shared", true, sIdx));
    return list;
  }

  function setScope(sc) {
    viewScope = sc === "party" ? "party" : "active";
    selectedIdx = 0;
    rerender();
  }

  function selectNode(idx) {
    selectedIdx = Math.max(0, parseInt(idx, 10) || 0);
    rerender();
  }

  function modChips(contactName, delta) {
    const key = String(contactName || "").toLowerCase();
    if (!metaStore[key]) metaStore[key] = { faction: "Street", chips: 0, notes: "" };
    metaStore[key].chips = Math.max(-5, Math.min(5, Number(metaStore[key].chips || 0) + Number(delta || 0)));
    rerender();
  }

  function setMetaField(contactName, field, val) {
    const key = String(contactName || "").toLowerCase();
    if (!metaStore[key]) metaStore[key] = { faction: "Street", chips: 0, notes: "" };
    metaStore[key][field] = String(val ?? "");
    rerender();
  }

  function setDraft(field, val) {
    if (["connection", "loyalty", "chips"].includes(field)) draft[field] = parseInt(val, 10) || 0;
    else draft[field] = String(val ?? "");
  }

  function addSharedContact() {
    const nm = (draft.name || "").trim();
    if (!nm) return;
    const entry = {
      name: nm,
      role: (draft.role || "").trim() || "Fixer",
      faction: FACTIONS[draft.faction] ? draft.faction : "Street",
      connection: Math.max(1, Math.min(12, draft.connection || 3)),
      loyalty: Math.max(1, Math.min(6, draft.loyalty || 2)),
      chips: Math.max(-5, Math.min(5, draft.chips || 0)),
      notes: (draft.notes || "").trim()
    };
    sharedContacts.unshift(entry);
    metaStore[nm.toLowerCase()] = { faction: entry.faction, chips: entry.chips, notes: entry.notes };
    draft.name = "";
    draft.notes = "";
    rerender();
  }

  function removeSharedContact(sIdx) {
    if (sIdx >= 0 && sIdx < sharedContacts.length) {
      sharedContacts.splice(sIdx, 1);
      selectedIdx = 0;
      rerender();
    }
  }

  // =========================================================================
  // NIVÅ 4A.2: CONTACT NETWORK SVG MINDMAP v2 (90° ORTHOGONAL + FACTION SHAPES + CANVAS)
  // =========================================================================
  function factionShapeSvg(faction, x, y, w, h, fill, stroke, sw) {
    const cy = y + h / 2;
    if (faction === "Megacorp") {
      return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" />`;
    }
    if (faction === "Syndicate") {
      const c = 10;
      const pts = `${x + c},${y} ${x + w - c},${y} ${x + w},${cy} ${x + w - c},${y + h} ${x + c},${y + h} ${x},${cy}`;
      return `<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" />`;
    }
    if (faction === "LawGov") {
      const pts = `${x},${y} ${x + w - 12},${y} ${x + w},${cy} ${x + w - 12},${y + h} ${x},${y + h}`;
      return `<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" />`;
    }
    if (faction === "MagicMat") {
      // Chamfered octagon: vertical side edges at exact x and x+w so orthogonal lines meet with 0px gap
      const c = 8;
      const pts = `${x + c},${y} ${x + w - c},${y} ${x + w},${y + c} ${x + w},${y + h - c} ${x + w - c},${y + h} ${x + c},${y + h} ${x},${y + h - c} ${x},${y + c}`;
      return `<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" />`;
    }
    // Street / Independent: Rounded Rectangle
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" />`;
  }

  function renderFactionLegend() {
    const icons = {
      Street:    `<rect x="1" y="2" width="16" height="10" rx="4" fill="#1F2229" stroke="#7AD4E6" stroke-width="1.5"/>`,
      Megacorp:  `<rect x="1" y="2" width="16" height="10" rx="1" fill="#1F2229" stroke="#F0C06E" stroke-width="1.5"/>`,
      Syndicate: `<polygon points="4,1 14,1 17,7 14,13 4,13 1,7" fill="#1F2229" stroke="#FFB4AB" stroke-width="1.5"/>`,
      LawGov:    `<polygon points="1,2 13,2 17,7 13,12 1,12" fill="#1F2229" stroke="#B4CBD6" stroke-width="1.5"/>`,
      MagicMat:  `<polygon points="4,1 14,1 17,4 17,10 14,13 4,13 1,10 1,4" fill="#1F2229" stroke="#B8EEFA" stroke-width="1.5"/>`
    };
    return `
      <div class="swn-map-legend mono">
        <span class="swn-map-legend-title">Shapes:</span>
        ${Object.entries(FACTIONS).map(([k, f]) => `
          <span class="swn-map-legend-item">
            <svg width="18" height="14" viewBox="0 0 18 14">${icons[k] || icons.Street}</svg>
            <span>${esc(f.label)}</span>
          </span>
        `).join("")}
        <span class="swn-map-legend-note"><span class="swn-map-legend-item"><svg width="16" height="8" viewBox="0 0 16 8"><line x1="0" y1="4" x2="16" y2="4" stroke="#7AD4E6" stroke-width="2"/></svg><span>Loy 3+</span></span><span class="swn-map-legend-item"><svg width="16" height="8" viewBox="0 0 16 8"><line x1="0" y1="4" x2="16" y2="4" stroke="#7AD4E6" stroke-width="2" stroke-dasharray="4 2"/></svg><span>Loy 1&ndash;2</span></span></span>
      </div>
    `;
  }

  function renderNetworkSvg(contacts, safeIdx) {
    const trim = (s, max) => {
      const str = String(s || "");
      return str.length > max ? str.slice(0, max - 1) + "…" : str;
    };

    // Group contacts by Faction (keeping original index) so branches stay clean & never cross
    const facKeys = Object.keys(FACTIONS);
    const ordered = contacts.map((c, idx) => ({ c, idx })).sort((a, b) => {
      return facKeys.indexOf(a.c.faction) - facKeys.indexOf(b.c.faction) || a.c.name.localeCompare(b.c.name);
    });

    const half = Math.ceil(ordered.length / 2);
    const leftList = ordered.slice(0, half);
    const rightList = ordered.slice(half);

    const nodeW = 208, nodeH = 40, rowGap = 54;
    const rows = Math.max(3, leftList.length, rightList.length);
    const totalH = Math.max(320, 68 + rows * rowGap);
    const hubW = 148, hubH = 74;
    const cx = 470, cy = Math.round(totalH / 2);
    const hx = cx - hubW / 2, hy = cy - hubH / 2;

    const leftX = 28;
    const rightX = 940 - 28 - nodeW;
    const leftBusX = 310;
    const rightBusX = 630;

    const renderBranch = (list, isLeft) => {
      if (!list.length) return "";
      const startY = Math.round((totalH - ((list.length - 1) * rowGap + nodeH)) / 2);
      const firstNy = startY + nodeH / 2;
      const lastNy = startY + (list.length - 1) * rowGap + nodeH / 2;
      const busX = isLeft ? leftBusX : rightBusX;
      const hubEdgeX = isLeft ? hx : (hx + hubW);

      // Single clean neutral trunk + vertical spine (zero overlapping multi-colored lines)
      const trunk = `
        <path d="M ${hubEdgeX} ${cy} H ${busX}" fill="none" stroke="#64748B" stroke-width="2" />
        <path d="M ${busX} ${Math.min(cy, firstNy)} V ${Math.max(cy, lastNy)}" fill="none" stroke="#64748B" stroke-width="1.8" />
      `;

      const nodesHtml = list.map((item, pos) => {
        const y = startY + pos * rowGap;
        const ny = y + nodeH / 2;
        const x = isLeft ? leftX : rightX;
        const fCol = FACTIONS[item.c.faction]?.color || "#7AD4E6";
        const isSel = item.idx === safeIdx;
        const sw = Math.max(1.5, Math.min(3.0, item.c.loyalty * 0.55));
        const dash = item.c.loyalty <= 2 ? 'stroke-dasharray="5 3"' : "";
        const chipTxt = item.c.chips !== 0 ? ` [${item.c.chips > 0 ? '+' + item.c.chips : item.c.chips}]` : "";
        const spurX = isLeft ? (x + nodeW) : x;

        return `
          <path d="M ${busX} ${ny} H ${spurX}" fill="none" stroke="${isSel ? '#FFFFFF' : fCol}" stroke-opacity="${isSel ? '1' : '0.85'}" stroke-width="${isSel ? sw + 1 : sw}" ${dash} />
          <circle cx="${busX}" cy="${ny}" r="3" fill="${isSel ? '#FFFFFF' : fCol}" />
          <g data-swn-node="ct_${item.idx}" class="cursor-pointer ${isSel ? 'is-selected' : ''}" onclick="SR5CampaignContactsMap.selectNode(${item.idx})">
            ${factionShapeSvg(item.c.faction, x, y, nodeW, nodeH, isSel ? '#0B5C6E' : '#1F2229', isSel ? '#FFFFFF' : fCol, isSel ? '2.4' : '1.6')}
            <text x="${x + nodeW / 2}" y="${y + 16}" text-anchor="middle" fill="#FFFFFF" font-size="11" font-family="sans-serif" font-weight="bold">${esc(trim(item.c.name, 20))}</text>
            <text x="${x + nodeW / 2}" y="${y + 31}" text-anchor="middle" fill="${fCol}" font-size="9.5" font-family="monospace">C${item.c.connection}/L${item.c.loyalty} &bull; ${esc(trim(item.c.role, 12))}${esc(chipTxt)}</text>
          </g>
        `;
      }).join("");

      return trunk + nodesHtml;
    };

    const hubTitle = viewScope === "party" ? "PARTY NETWORK" : (window.AppStore?.state?.name || "RUNNER");
    const hc = 16;
    const hubPts = [
      `${hx + hc},${hy}`, `${hx + hubW - hc},${hy}`,
      `${hx + hubW},${hy + hc}`, `${hx + hubW},${hy + hubH - hc}`,
      `${hx + hubW - hc},${hy + hubH}`, `${hx + hc},${hy + hubH}`,
      `${hx},${hy + hubH - hc}`, `${hx},${hy + hc}`
    ].join(" ");

    const innerSvg = `
      ${renderBranch(leftList, true)}
      ${renderBranch(rightList, false)}
      <g data-swn-node="hub">
        <polygon points="${hubPts}" fill="#004E5C" stroke="#7AD4E6" stroke-width="2.4" />
        <text x="${cx}" y="${cy - 8}" text-anchor="middle" fill="#E6FAFF" font-size="9.5" font-family="monospace" font-weight="bold">LEGWORK HUB</text>
        <text x="${cx}" y="${cy + 9}" text-anchor="middle" fill="#FFFFFF" font-size="11.5" font-family="sans-serif" font-weight="bold">${esc(trim(hubTitle, 15))}</text>
        <text x="${cx}" y="${cy + 24}" text-anchor="middle" fill="#B8EEFA" font-size="9" font-family="monospace">${contacts.length} Contact${contacts.length === 1 ? "" : "s"}</text>
      </g>
    `;

    const canvasId = "swn-contacts-mindmap";
    if (window.SR5SvgCanvas) {
      setTimeout(() => window.SR5SvgCanvas.mount(canvasId), 0);
      return window.SR5SvgCanvas.renderShell(canvasId, innerSvg, {
        title: `Contact Network Map // 90° Orthogonal (Drag to Pan, Wheel to Zoom)`,
        height: 390,
        contentWidth: 940,
        contentHeight: totalH
      });
    }
    return `<svg viewBox="0 0 940 ${totalH}" class="w-full h-auto rounded-xl select-none" style="background-color: var(--md-surface-container-lowest); border: 1px solid var(--md-outline-variant);" role="img" aria-label="Legwork & Contact Network Map">${innerSvg}</svg>`;
  }

  function renderPanel() {
    const contacts = collectNetworkContacts();
    const safeIdx = contacts.length > 0 ? Math.min(selectedIdx, contacts.length - 1) : 0;
    const sel = contacts[safeIdx] || null;

    // Active runner social stats for Legwork Test calculation
    const st = window.AppStore?.state || {};
    const sh = window.SR5Calculator ? window.SR5Calculator.compute(st) : {};
    const cha = Number(sh.attrs?.CHA?.total || 3);
    const etiq = Number(sh.skillRatings?.["etiquette"] || sh.skillRatings?.["negotiation"] || 0);
    const socialLim = Number(sh.derived?.limits?.Social || 4);

    return `
      <div class="gm-split-main">
        <!-- LEFT: INTERACTIVE SVG CONTACT NETWORK & INSPECTOR -->
        <section class="min-w-0 md-card p-5 space-y-4 text-xs">
          <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b md-divider">
            <div>
              <h2 class="md-headline">Contacts &amp; Factions (${contacts.length})</h2>
            </div>
            <div class="flex flex-wrap items-center gap-1.5">
              <button type="button" onclick="SR5CampaignContactsMap.setScope('active')" class="md-chip ${viewScope === 'active' ? 'selected' : ''}">
                ${viewScope === 'active' ? '&#10003; ' : ''}Active Runner
              </button>
              <button type="button" onclick="SR5CampaignContactsMap.setScope('party')" class="md-chip ${viewScope === 'party' ? 'selected' : ''}">
                ${viewScope === 'party' ? '&#10003; ' : ''}Full Party Roster
              </button>
            </div>
          </div>

          <!-- FACTION SHAPE & COLOR LEGEND -->
          ${renderFactionLegend()}

          <!-- INLINE SVG GRAPH -->
          ${renderNetworkSvg(contacts, safeIdx)}

          <!-- SELECTED CONTACT LEGWORK & CHIPS INSPECTOR -->
          ${sel ? (() => {
            const chipBonus = Math.max(0, Math.min(4, sel.chips));
            const callFavorPool = cha + etiq + sel.loyalty + chipBonus;
            const contactSearchPool = sel.connection * 2;
            const contactLegworkLimit = sel.connection + sel.loyalty;
            const safeKey = esc(String(sel.name).replace(/\\/g, "\\\\").replace(/'/g, "\\'"));
            return `
              <div class="md-card-high p-4 rounded-xl space-y-3" style="outline: 1px solid var(--md-primary);">
                <div class="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span class="md-badge-primary px-2 py-0.5 mono font-bold mr-1.5">C${sel.connection} / L${sel.loyalty}</span>
                    <b class="text-sm">${esc(sel.name)}</b>
                    <span class="md-body-sm ml-1">(${esc(sel.role)} &bull; ${esc(sel.owner)})</span>
                  </div>
                  <div class="flex items-center gap-1.5 mono">
                    <span class="md-body-sm">Chips / Favors:</span>
                    <button type="button" onclick="SR5CampaignContactsMap.modChips('${safeKey}', -1)" class="md-icon-btn w-6 h-6 text-xs">-</button>
                    <span class="${sel.chips > 0 ? 'md-badge-primary' : (sel.chips < 0 ? 'md-badge-error' : 'md-badge-secondary')} px-2.5 py-0.5 font-bold">${sel.chips > 0 ? '+' + sel.chips + ' Owed to You' : (sel.chips < 0 ? sel.chips + ' You Owe' : '0 Even')}</span>
                    <button type="button" onclick="SR5CampaignContactsMap.modChips('${safeKey}', 1)" class="md-icon-btn w-6 h-6 text-xs">+</button>
                    ${sel.isShared ? `<button type="button" onclick="SR5CampaignContactsMap.removeSharedContact(${sel.sharedIdx})" class="md-icon-btn w-6 h-6 text-xs ml-1">X</button>` : ''}
                  </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 text-center mono">
                  <div class="md-card p-2 rounded-lg">
                    <div class="md-overline text-[10px]">Your Call-a-Favor Pool</div>
                    <div class="text-sm font-bold mt-0.5" style="color: var(--md-primary);">${callFavorPool}d6 [Lim ${socialLim}]</div>
                    <div class="md-body-sm">CHA + Etiq + Loy ${sel.loyalty}${chipBonus > 0 ? ` + ${chipBonus} Chip` : ''}</div>
                  </div>
                  <div class="md-card p-2 rounded-lg">
                    <div class="md-overline text-[10px]">Contact Legwork / Search</div>
                    <div class="text-sm font-bold mt-0.5" style="color: var(--md-tertiary);">${contactSearchPool}d6 [Lim ${contactLegworkLimit}]</div>
                    <div class="md-body-sm">Conn ${sel.connection} &times; 2 (Gear/Info lookup)</div>
                  </div>
                  <div class="md-card p-2 rounded-lg">
                    <div class="md-overline text-[10px]">Faction Alignment</div>
                    <select onchange="SR5CampaignContactsMap.setMetaField('${safeKey}', 'faction', this.value)" class="md-select w-full py-0.5 mt-0.5 text-xs">
                      ${Object.entries(FACTIONS).map(([fk, fv]) => `<option value="${fk}" ${sel.faction === fk ? 'selected' : ''}>${esc(fv.label)}</option>`).join("")}
                    </select>
                  </div>
                </div>

                <input type="text" value="${esc(sel.notes || '')}" onchange="SR5CampaignContactsMap.setMetaField('${safeKey}', 'notes', this.value)"
                  placeholder="Contact legwork specialties, hooks, debts or location notes..." class="md-input w-full py-1 text-xs" />
              </div>
            `;
          })() : '<div class="md-body-sm">No contacts in network yet. Add a shared contact on the right or in Builder Tab 5.</div>'}
        </section>

        <!-- RIGHT: ADD SHARED GROUP CONTACT & ROSTER LIST -->
        <aside class="min-w-0 space-y-4 text-xs">
          <section class="md-card p-5 space-y-3">
            <div>
              <span class="md-overline">Shared Campaign Network</span>
              <h3 class="md-title">Add Group Contact</h3>
            </div>
            <input type="text" value="${esc(draft.name)}" oninput="SR5CampaignContactsMap.setDraft('name', this.value)" placeholder="Contact name..." class="md-input w-full py-1.5" />
            <div class="grid grid-cols-2 gap-2">
              <input type="text" value="${esc(draft.role)}" oninput="SR5CampaignContactsMap.setDraft('role', this.value)" placeholder="Role (Fixer, Doc)..." class="md-input w-full py-1.5" />
              <select onchange="SR5CampaignContactsMap.setDraft('faction', this.value)" class="md-select w-full py-1.5 text-xs">
                ${Object.entries(FACTIONS).map(([fk, fv]) => `<option value="${fk}" ${draft.faction === fk ? 'selected' : ''}>${esc(fv.label)}</option>`).join("")}
              </select>
            </div>
            <div class="grid grid-cols-3 gap-2 mono">
              <div><label class="md-overline block text-[10px] mb-1">Conn (1-12)</label><input type="number" min="1" max="12" value="${draft.connection}" oninput="SR5CampaignContactsMap.setDraft('connection', this.value)" class="md-input w-full py-1 text-center font-bold" /></div>
              <div><label class="md-overline block text-[10px] mb-1">Loy (1-6)</label><input type="number" min="1" max="6" value="${draft.loyalty}" oninput="SR5CampaignContactsMap.setDraft('loyalty', this.value)" class="md-input w-full py-1 text-center font-bold" /></div>
              <div><label class="md-overline block text-[10px] mb-1">Chips</label><input type="number" min="-5" max="5" value="${draft.chips}" oninput="SR5CampaignContactsMap.setDraft('chips', this.value)" class="md-input w-full py-1 text-center font-bold" /></div>
            </div>
            <button type="button" onclick="SR5CampaignContactsMap.addSharedContact()" class="md-btn-filled w-full py-2">+ Add to Network</button>
          </section>

          <section class="md-card p-5 space-y-2">
            <span class="md-overline block">All Nodes in View (${contacts.length})</span>
            <div class="space-y-1.5 max-h-60 overflow-y-auto pr-1">
              ${contacts.map((c, idx) => `
                <button type="button" onclick="SR5CampaignContactsMap.selectNode(${idx})"
                  class="${idx === safeIdx ? 'md-card-high' : 'md-card-inner'} w-full p-2.5 text-left border-0 cursor-pointer rounded-lg flex items-center justify-between gap-2">
                  <div class="min-w-0">
                    <div class="font-bold truncate">${esc(c.name)}</div>
                    <div class="md-body-sm truncate">${esc(c.role)} &bull; ${esc(c.owner)}</div>
                  </div>
                  <span class="md-badge-secondary px-2 py-0.5 mono font-bold shrink-0">C${c.connection}/L${c.loyalty}</span>
                </button>
              `).join("")}
            </div>
          </section>
        </aside>
      </div>
    `;
  }

  function ensureModalDOM() {
    if (document.getElementById("sr5-contacts-map-modal")) return;
    const m = document.createElement("div");
    m.id = "sr5-contacts-map-modal";
    m.className = "fixed inset-0 z-50 hidden flex items-center justify-center p-4";
    m.style.backgroundColor = "rgba(12, 14, 19, 0.85)";
    m.innerHTML = `
      <div class="md-dialog max-w-6xl w-full max-h-[90vh] flex flex-col">
        <div class="px-5 py-3.5 flex items-center justify-between border-b md-divider" style="background-color: var(--md-surface-container);">
          <div>
            <span class="md-overline block">CAMPAIGN LEGWORK ENGINE</span>
            <h3 class="md-title">Legwork &amp; Contact Network Map</h3>
          </div>
          <button type="button" onclick="SR5CampaignContactsMap.closeModal()" class="md-btn-outlined py-1 px-3">Close</button>
        </div>
        <div id="sr5-contacts-map-modal-body" class="p-5 overflow-y-auto" style="background-color: var(--md-surface);"></div>
      </div>
    `;
    document.body.appendChild(m);
  }

  function refreshModalIfOpen() {
    const m = document.getElementById("sr5-contacts-map-modal");
    const b = document.getElementById("sr5-contacts-map-modal-body");
    if (m && !m.classList.contains("hidden") && b) b.innerHTML = renderPanel();
  }

  function openModal() {
    ensureModalDOM();
    document.getElementById("sr5-contacts-map-modal").classList.remove("hidden");
    refreshModalIfOpen();
  }

  function closeModal() {
    const m = document.getElementById("sr5-contacts-map-modal");
    if (m) m.classList.add("hidden");
  }

  return {
    setScope,
    selectNode,
    modChips,
    setMetaField,
    setDraft,
    addSharedContact,
    removeSharedContact,
    renderPanel,
    openModal,
    closeModal
  };
})();
