/**
 * SIXTH WORLD NEXUS UI - PHASE 2: OFFLINE RUN HOOK, STREET GANG & CONTACT GENERATOR
 * 100% Offline, table-driven, zero external calls.
 */
window.SR5RunGenerator = (function() {
  const JOBS = ["Datasteal", "Willing Extraction", "Unwilling Extraction", "Sabotage", "Asset Protection", "Smuggling Run", "Wetwork", "Counter-Espionage", "Site Investigation", "Matrix Heist"];
  const EMPLOYERS = ["Ares Macrotechnology", "Aztechnology", "Evo Corp", "Horizon Group", "Mitsuhama (MCT)", "NeoNET", "Renraku", "Saeder-Krupp", "Shiawase", "Wuxing", "Yakuza Oyabun", "Vory Pakhan", "Seattle Mafia", "Triad Red Pole", "Private Johnson"];
  const TARGETS = ["R&D Prototype Lab", "Armored Convoy", "Corporate Executive Penthouse", "Black-Site Clinic", "Offline Air-Gapped Server", "Dockside Warehouse", "Magic Lodge / Talismonger", "High-Security Nightclub"];
  const COMPLICATIONS = ["Rival runner team hits same target", "Target is already compromised / missing", "Mr. Johnson withholds critical intel", "Surprise HTR patrol in the sector", "Active Spirit Ward or high Noise zone", "Target is a decoy / double-cross", "Extraction target refuses to leave without pet/family"];

  const GANG_PREFIXES = ["Neon", "Chrome", "Red", "Iron", "Razor", "Rust", "Ghost", "Acid", "Night", "Viper", "Black", "Sprawl"];
  const GANG_NOUNS = ["Skulls", "Fangs", "Rippers", "Hounds", "Jacks", "Kings", "Wraiths", "Tigers", "Pistons", "Crows", "Saints", "Trolls"];
  const GANG_TURFS = ["Redmond Barrens", "Puyallup Industrial", "Tacoma Docks", "Downtown Underpass", "Auburn Strip", "Everett Warehouses", "Touristville"];
  const GANG_STYLES = ["Go-Gang (Combat Bikers)", "Wiz-Gang (Street Adepts/Mages)", "Matrix/Decking Crew", "Chromed Thrill-Gang", "Metahuman Turf Defenders", "BTL Pushers & Smugglers"];
  const GANG_GEAR = ["Sawed-off shotguns & armored vests", "Monofilament knives & Kamikaze", "Submachine guns & racing bikes", "Cheap cyberarms & flash-bangs", "Tasers, drones & stolen commlinks"];

  const CONTACT_FIRST = ["Vex", "Mina", "Dante", "Kira", "Sal", "Toshi", "Nadia", "Bram", "Lola", "Gideon", "Sable", "Rico"];
  const CONTACT_LAST = ["Kowalski", "Tanaka", "Vega", "O'Malley", "Chen", "Volkov", "Mercer", "Sato", "Reyes", "Blackwood"];
  const CONTACT_ROLES = ["Street Fixer", "Street Doc", "Talismonger", "Info Broker", "Arms Dealer", "KE Beat Cop", "Chop-Shop Mechanic", "Club Bartender", "Corp Mid-Manager", "Decking Fence", "Smuggler Pilot"];
  const CONTACT_METAS = ["Human", "Ork", "Elf", "Dwarf", "Troll"];
  const CONTACT_QUIRKS = ["Only deals in certified credsticks", "Paranoid about Matrix surveillance", "Owes a debt to the Yakuza", "Collects pre-Crash antiques", "Always has a fresh rumor about Redmond", "Demands favors instead of cash"];

  let mode = "run"; // run | gang | contact
  let lastRun = null;
  let lastGang = null;
  let lastContact = null;

  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const esc = (s) => (window.escHtml || (v => String(v ?? "")))(s);

  function setMode(m) {
    mode = ["run", "gang", "contact"].includes(m) ? m : "run";
    window.AppStore.update(() => {});
  }

  function generate() {
    if (mode === "gang") {
      const pr = Math.floor(Math.random() * 3) + 1; // PR 1-3
      lastGang = {
        name: `${pick(GANG_PREFIXES)} ${pick(GANG_NOUNS)}`,
        style: pick(GANG_STYLES),
        turf: pick(GANG_TURFS),
        size: (Math.floor(Math.random() * 6) + 2) * 5,
        pr,
        gear: pick(GANG_GEAR)
      };
    } else if (mode === "contact") {
      lastContact = {
        name: `${pick(CONTACT_FIRST)} ${pick(CONTACT_LAST)}`,
        metatype: pick(CONTACT_METAS),
        role: pick(CONTACT_ROLES),
        connection: Math.floor(Math.random() * 5) + 1,
        loyalty: Math.floor(Math.random() * 3) + 1,
        quirk: pick(CONTACT_QUIRKS)
      };
    } else {
      lastRun = {
        employer: pick(EMPLOYERS),
        job: pick(JOBS),
        target: pick(TARGETS),
        complication: pick(COMPLICATIONS),
        pay: (Math.floor(Math.random() * 10) + 3) * 2000
      };
    }
    window.AppStore.update(() => {});
  }

  function addGeneratedContactToRunner() {
    if (!lastContact || !window.AppStore) return;
    window.AppStore.update(c => {
      c.contacts = c.contacts || [];
      c.contacts.push({
        name: `${lastContact.name} (${lastContact.metatype})`,
        role: lastContact.role,
        connection: lastContact.connection,
        loyalty: lastContact.loyalty
      });
    });
  }

  function renderPanel() {
    return `
      <div class="md-card p-5 space-y-3">
        <div>
          <span class="md-overline">Offline Tabletop Generator</span>
          <h3 class="md-title">Run Hook, Gang &amp; Contact</h3>
        </div>

        <div class="flex flex-wrap gap-1.5">
          ${[
            { id: "run", label: "Run Hook" },
            { id: "gang", label: "Street Gang" },
            { id: "contact", label: "Contact" }
          ].map(t => `
            <button type="button" onclick="SR5RunGenerator.setMode('${t.id}')" class="md-chip ${mode === t.id ? 'selected' : ''}" style="height:28px; padding:0 10px;">
              ${mode === t.id ? '&#10003; ' : ''}${t.label}
            </button>
          `).join("")}
        </div>

        <button type="button" onclick="SR5RunGenerator.generate()" class="md-btn-tonal w-full py-2">
          + Generate ${mode === 'gang' ? 'Street Gang' : (mode === 'contact' ? 'Improvised Contact' : 'Shadowrun Hook')}
        </button>

        ${mode === "run" && lastRun ? `
          <div class="md-card-inner p-3.5 space-y-2 text-xs mono">
            <div><span class="md-overline block text-[10px] opacity-80">Mr. Johnson / Faction</span> <b class="text-sm" style="color: var(--md-primary);">${esc(lastRun.employer)}</b></div>
            <div><span class="md-overline block text-[10px] opacity-80">Job &amp; Target</span> <b>${esc(lastRun.job)}</b> @ ${esc(lastRun.target)}</div>
            <div><span class="md-overline block text-[10px] opacity-80">Complication</span> <b style="color: var(--md-error);">${esc(lastRun.complication)}</b></div>
            <div class="pt-1.5 border-t md-divider"><span class="md-overline block text-[10px] opacity-80">Suggested Base Pay</span> <b style="color: var(--md-tertiary);">${lastRun.pay.toLocaleString()}&yen; / runner</b></div>
          </div>
        ` : ''}

        ${mode === "gang" && lastGang ? `
          <div class="md-card-inner p-3.5 space-y-1.5 text-xs mono">
            <div class="flex items-center justify-between gap-2">
              <b class="text-sm" style="color: var(--md-primary);">${esc(lastGang.name)}</b>
              <span class="md-badge-error px-2 py-0.5 font-bold">PR ${lastGang.pr}</span>
            </div>
            <div><b>Type:</b> ${esc(lastGang.style)}</div>
            <div><b>Turf:</b> ${esc(lastGang.turf)} (~${lastGang.size} members)</div>
            <div class="md-body-sm"><b>Gear:</b> ${esc(lastGang.gear)}</div>
          </div>
        ` : ''}

        ${mode === "contact" && lastContact ? `
          <div class="md-card-inner p-3.5 space-y-2 text-xs mono">
            <div class="flex items-center justify-between gap-2">
              <b class="text-sm" style="color: var(--md-primary);">${esc(lastContact.name)}</b>
              <span class="md-badge-tertiary px-2 py-0.5 font-bold">C${lastContact.connection} / L${lastContact.loyalty}</span>
            </div>
            <div><b>Role:</b> ${esc(lastContact.role)} (${esc(lastContact.metatype)})</div>
            <div class="md-body-sm"><b>Quirk:</b> ${esc(lastContact.quirk)}</div>
            <button type="button" onclick="SR5RunGenerator.addGeneratedContactToRunner()" class="md-btn-outlined w-full py-1 text-xs">+ Add to Active Runner Contacts</button>
          </div>
        ` : ''}
      </div>
    `;
  }

  return { setMode, generate, addGeneratedContactToRunner, renderPanel };
})();
