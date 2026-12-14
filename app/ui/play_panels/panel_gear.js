window.SR5PlayPanels = window.SR5PlayPanels || {};
(function(P) {
  let gearSubTab = "loadouts"; // loadouts | stash | body

  P.setGearSubTab = function(tab) {
    gearSubTab = ["loadouts", "stash", "body"].includes(tab) ? tab : "loadouts";
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(() => {});
    }
  };

  function renderGearDashboard(state, sheet) {
    const d = (sheet && sheet.derived) || {};
    const str = Number(sheet?.attrs?.STR?.total ?? 1);
    const freeCarryKg = Math.max(0, str * 10);
    const activeKitLabel = state?.activeLoadoutLabel || "Loadouts";
    const armorTotal = d.armor?.total ?? 0;

    return `
      <section id="swn-gear-dashboard-anchor" class="md-card p-5 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span class="md-overline">Equipment, Loadouts &amp; Cyberware</span>
            <h3 class="md-title">Gear, Stash &amp; Body</h3>
          </div>
          <div class="flex flex-wrap items-center gap-1.5 mono text-xs shrink-0">
            <span tabindex="0" data-tip="Total equipped Armor rating (highest base armor + accessories up to STR + cyberlimb armor)." class="md-badge-primary px-2.5 py-0.5 font-bold">Armor ${armorTotal}</span>
            <span tabindex="0" data-tip="Effortless carry capacity (STR x 10 kg). Carrying more requires a BOD + STR Lifting test (+10 kg/hit)." class="md-badge-secondary px-2 py-0.5 font-semibold">Carry ${freeCarryKg}kg</span>
            <button type="button" onclick="if(window.SR5AugLinks) SR5AugLinks.jumpToBuilderAugs()" data-tip="Jump to Builder Tab 4: Cyberware, Bioware &amp; Geneware" class="md-btn-tonal py-0.5 px-2 text-xs">Augs (${(state?.augmentations || []).length}) &rarr;</button>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-1.5 pb-3 border-b md-divider">
          ${[
            { id: "loadouts", label: `Loadouts & Equip (${activeKitLabel})`, tip: "Switch equipment presets, link Fake SINs and toggle individual equipped weapons." },
            { id: "stash", label: "Stash & Movement", tip: "Carry weight, armor encumbrance, movement speeds and storage places (vehicles/safehouses)." },
            { id: "body", label: "Paper Doll", tip: "Interactive body zone silhouette showing mapped armor, cyberware and weapons." }
          ].map(t => `
            <button type="button"
                    onclick="SR5PlayPanels.setGearSubTab('${t.id}')" data-tip="${t.tip}"
                    class="md-chip ${gearSubTab === t.id ? "selected" : ""}">
              <span>${(window.escHtml || (s => String(s ?? "")))(t.label)}</span>
            </button>
          `).join("")}
        </div>

        ${gearSubTab === "loadouts" ? `
          <div class="space-y-3">
            ${window.SR5PlayLoadouts ? window.SR5PlayLoadouts.renderCard(state, sheet, true) : ""}
            ${window.SR5WeaponLoadoutEquip ? window.SR5WeaponLoadoutEquip.renderPanel(state) : ""}
            ${window.SR5AugLinks ? window.SR5AugLinks.renderDomainStrip("encumbrance", state, sheet) : ""}
          </div>
        ` : ""}

        ${gearSubTab === "stash" ? `
          <div class="space-y-3">
            ${window.SR5EncumbranceMovement ? window.SR5EncumbranceMovement.renderPanel(state, sheet) : ""}
            ${window.SR5InventoryStash ? window.SR5InventoryStash.renderPanel(state) : ""}
          </div>
        ` : ""}

        ${gearSubTab === "body" ? `
          <div class="space-y-3">
            ${window.SR5PaperDollSilhouette ? window.SR5PaperDollSilhouette.renderPanel(state, sheet) : ""}
          </div>
        ` : ""}

        ${window.SR5Calculators?.renderCraftingHub ? window.SR5Calculators.renderCraftingHub(state, true) : ""}
        ${window.SR5Calculators?.renderInlineWidget ? window.SR5Calculators.renderInlineWidget("gear_calcs", "Demolitions, Barriers & Medkit Healing", ["demo", "barrier", "healing"]) : ""}
      </section>
    `;
  }

  P.renderGearDashboard = renderGearDashboard;
})(window.SR5PlayPanels);
