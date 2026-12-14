/**
 * SIXTH WORLD NEXUS UI - NIVÅ 4A.6: PAPER DOLL SILHOUETTE v2.2
 * Unified anatomical SVG silhouettes (8 non-overlapping biometric HUD zones incl.
 * separate hands, thin circular wireframe badges) per Metatype, Metavariant & Special Form.
 * 100% Offline (file:///), zero external dependencies.
 */
window.SR5PaperDollSilhouette = (function() {
  let isExpanded = true;
  const zoneByUid = {};
  const previewByUid = {}; // uid -> "auto" | "human" | "elf" | "dwarf" | "ork" | "troll" | "drake" | "ai"

  const ZONES = [
    { id: "head",       label: "Head" },
    { id: "torso",      label: "Torso" },
    { id: "right_arm",  label: "Right Arm" },
    { id: "left_arm",   label: "Left Arm" },
    { id: "right_hand", label: "Right Hand" },
    { id: "left_hand",  label: "Left Hand" },
    { id: "right_leg",  label: "Right Leg" },
    { id: "left_leg",   label: "Left Leg" }
  ];

  const PREVIEW_OPTS = [
    { id: "auto",  label: "Auto (Character)" },
    { id: "human", label: "Human" },
    { id: "elf",   label: "Elf" },
    { id: "dwarf", label: "Dwarf" },
    { id: "ork",   label: "Ork" },
    { id: "troll", label: "Troll" },
    { id: "drake", label: "Drake (Dracoform)" },
    { id: "ai",    label: "A.I. Persona" }
  ];

  // Builds a symmetric anatomical silhouette (center x = 120, viewBox 0 0 240 290)
  // Viewer-left = character's Right side; viewer-right = character's Left side.
  function buildAnatomicalBody(p) {
    const cx = 120;
    const m = (x) => (2 * cx - x).toFixed(1);
    const f = (n) => Number(n).toFixed(1);

    const headTop = p.headTop;
    const headW = p.headW;
    const headMidY = p.headTop + p.headH * 0.45;
    const jawY = p.headTop + p.headH * 0.84;
    const chinY = p.headTop + p.headH;
    const neckX = cx - p.neckW;
    const neckBotY = chinY + p.neckH;

    const shX = cx - p.shoulderW;
    const shY = neckBotY + p.shoulderDrop;
    const deltX = shX - p.armThick * 0.65;
    const deltY = shY + 13;

    const elbOutX = shX - p.armSpread - p.armThick * 0.4;
    const elbY = shY + p.armLen * 0.48;
    const wristOutX = shX - p.armSpread * 1.45 - p.armThick * 0.28;
    const wristY = shY + p.armLen * 0.84;
    const handTipX = wristOutX - 3.5;
    const handTipY = shY + p.armLen;
    const handInX = wristOutX + p.armThick * 0.72;
    const wristInX = wristOutX + p.armThick * 0.68;
    const elbInX = elbOutX + p.armThick * 0.92;

    const pitX = cx - p.chestW;
    const pitY = shY + 24;
    const waistX = cx - p.waistW;
    const waistY = p.waistY;
    const hipX = cx - p.hipW;
    const hipY = p.hipY;

    const thighOutX = hipX - 1.5;
    const thighY = hipY + (p.kneeY - hipY) * 0.48;
    const kneeOutX = cx - p.kneeSpread - p.legThick * 0.55;
    const kneeY = p.kneeY;
    const calfOutX = kneeOutX - p.legThick * 0.22;
    const calfY = kneeY + (p.ankleY - kneeY) * 0.44;
    const ankleOutX = cx - p.kneeSpread - p.legThick * 0.25;
    const ankleY = p.ankleY;

    const footOutX = ankleOutX - 7;
    const footY = p.footY;
    const footInX = cx - p.kneeSpread + p.legThick * 0.42;
    const ankleInX = cx - p.kneeSpread + p.legThick * 0.34;
    const calfInX = cx - p.kneeSpread + p.legThick * 0.46;
    const kneeInX = cx - p.kneeSpread + p.legThick * 0.38;
    const thighInX = cx - 6;
    const groinY = hipY + p.groinDrop;

    const bodyPath = [
      `M ${cx} ${f(headTop)}`,
      `C ${f(cx - headW * 0.85)} ${f(headTop)}, ${f(cx - headW)} ${f(headMidY - 5)}, ${f(cx - headW)} ${f(headMidY)}`,
      `C ${f(cx - headW)} ${f(jawY)}, ${f(cx - headW * 0.62)} ${f(chinY - 2)}, ${f(neckX)} ${f(chinY + 1)}`,
      `L ${f(neckX)} ${f(neckBotY)}`,
      `C ${f(neckX - 9)} ${f(neckBotY + 3)}, ${f(shX + 6)} ${f(shY - 2)}, ${f(shX)} ${f(shY)}`,
      `C ${f(deltX)} ${f(shY + 3)}, ${f(deltX)} ${f(deltY + 8)}, ${f(elbOutX)} ${f(elbY)}`,
      `C ${f(elbOutX - 2)} ${f(elbY + 14)}, ${f(wristOutX)} ${f(wristY - 8)}, ${f(wristOutX)} ${f(wristY)}`,
      `L ${f(handTipX)} ${f(handTipY - 4)}`,
      `C ${f(handTipX)} ${f(handTipY + 3)}, ${f(handInX)} ${f(handTipY + 3)}, ${f(handInX)} ${f(handTipY - 5)}`,
      `L ${f(wristInX)} ${f(wristY)}`,
      `C ${f(elbInX)} ${f(elbY + 12)}, ${f(elbInX + 2)} ${f(elbY - 4)}, ${f(pitX)} ${f(pitY)}`,
      `C ${f(pitX + 2)} ${f(pitY + 18)}, ${f(waistX - 1)} ${f(waistY - 8)}, ${f(waistX)} ${f(waistY)}`,
      `C ${f(waistX - 2)} ${f(waistY + 10)}, ${f(hipX)} ${f(hipY - 8)}, ${f(hipX)} ${f(hipY)}`,
      `C ${f(thighOutX)} ${f(thighY)}, ${f(kneeOutX - 2)} ${f(kneeY - 12)}, ${f(kneeOutX)} ${f(kneeY)}`,
      `C ${f(calfOutX)} ${f(calfY - 8)}, ${f(calfOutX)} ${f(calfY + 10)}, ${f(ankleOutX)} ${f(ankleY)}`,
      `L ${f(footOutX)} ${f(footY - 4)}`,
      `C ${f(footOutX - 2)} ${f(footY + 2)}, ${f(footInX + 2)} ${f(footY + 2)}, ${f(footInX)} ${f(footY - 2)}`,
      `L ${f(ankleInX)} ${f(ankleY)}`,
      `C ${f(calfInX)} ${f(calfY + 8)}, ${f(kneeInX)} ${f(kneeY + 8)}, ${f(kneeInX)} ${f(kneeY)}`,
      `C ${f(kneeInX + 2)} ${f(thighY + 6)}, ${f(thighInX)} ${f(groinY + 10)}, ${cx} ${f(groinY)}`,
      // Mirror: Left side (viewer-right)
      `C ${m(thighInX)} ${f(groinY + 10)}, ${m(kneeInX + 2)} ${f(thighY + 6)}, ${m(kneeInX)} ${f(kneeY)}`,
      `C ${m(kneeInX)} ${f(kneeY + 8)}, ${m(calfInX)} ${f(calfY + 8)}, ${m(ankleInX)} ${f(ankleY)}`,
      `L ${m(footInX)} ${f(footY - 2)}`,
      `C ${m(footInX + 2)} ${f(footY + 2)}, ${m(footOutX - 2)} ${f(footY + 2)}, ${m(footOutX)} ${f(footY - 4)}`,
      `L ${m(ankleOutX)} ${f(ankleY)}`,
      `C ${m(calfOutX)} ${f(calfY + 10)}, ${m(calfOutX)} ${f(calfY - 8)}, ${m(kneeOutX)} ${f(kneeY)}`,
      `C ${m(kneeOutX - 2)} ${f(kneeY - 12)}, ${m(thighOutX)} ${f(thighY)}, ${m(hipX)} ${f(hipY)}`,
      `C ${m(hipX)} ${f(hipY - 8)}, ${m(waistX - 2)} ${f(waistY + 10)}, ${m(waistX)} ${f(waistY)}`,
      `C ${m(waistX - 1)} ${f(waistY - 8)}, ${m(pitX + 2)} ${f(pitY + 18)}, ${m(pitX)} ${f(pitY)}`,
      `C ${m(elbInX + 2)} ${f(elbY - 4)}, ${m(elbInX)} ${f(elbY + 12)}, ${m(wristInX)} ${f(wristY)}`,
      `L ${m(handInX)} ${f(handTipY - 5)}`,
      `C ${m(handInX)} ${f(handTipY + 3)}, ${m(handTipX)} ${f(handTipY + 3)}, ${m(handTipX)} ${f(handTipY - 4)}`,
      `L ${m(wristOutX)} ${f(wristY)}`,
      `C ${m(wristOutX)} ${f(wristY - 8)}, ${m(elbOutX - 2)} ${f(elbY + 14)}, ${m(elbOutX)} ${f(elbY)}`,
      `C ${m(deltX)} ${f(deltY + 8)}, ${m(deltX)} ${f(shY + 3)}, ${m(shX)} ${f(shY)}`,
      `C ${m(shX + 6)} ${f(shY - 2)}, ${m(neckX - 9)} ${f(neckBotY + 3)}, ${m(neckX)} ${f(neckBotY)}`,
      `L ${m(neckX)} ${f(chinY + 1)}`,
      `C ${m(cx - headW * 0.62)} ${f(chinY - 2)}, ${m(cx - headW)} ${f(jawY)}, ${m(cx - headW)} ${f(headMidY)}`,
      `C ${m(cx - headW)} ${f(headMidY - 5)}, ${m(cx - headW * 0.85)} ${f(headTop)}, ${cx} ${f(headTop)}`,
      "Z"
    ].join(" ");

    // Strictly non-overlapping anatomical zone clip polygons
    const seamNeckY = neckBotY + 1;
    const armCutX = pitX - 2;
    const hipCutY = hipY - 4;
    // Midpoint in the air gap between inner hand and outer hip/thigh so leg zones NEVER overlap hands
    const legArmSplitX = (Math.max(handInX, wristInX) + hipX) / 2;

    const zones = {
      head:       `M 0 0 L 240 0 L 240 ${f(seamNeckY)} L 0 ${f(seamNeckY)} Z`,
      torso:      `M ${f(armCutX)} ${f(seamNeckY)} L ${m(armCutX)} ${f(seamNeckY)} L ${m(pitX - 2)} ${f(pitY + 3)} L ${m(legArmSplitX)} ${f(hipCutY)} L ${cx} ${f(groinY + 1)} L ${f(legArmSplitX)} ${f(hipCutY)} L ${f(pitX - 2)} ${f(pitY + 3)} Z`,
      right_arm:  `M 0 ${f(seamNeckY)} L ${f(armCutX)} ${f(seamNeckY)} L ${f(pitX - 2)} ${f(pitY + 3)} L ${f(legArmSplitX)} ${f(wristY)} L 0 ${f(wristY)} Z`,
      left_arm:   `M ${m(armCutX)} ${f(seamNeckY)} L 240 ${f(seamNeckY)} L 240 ${f(wristY)} L ${m(legArmSplitX)} ${f(wristY)} L ${m(pitX - 2)} ${f(pitY + 3)} Z`,
      right_hand: `M 0 ${f(wristY)} L ${f(legArmSplitX)} ${f(wristY)} L ${f(legArmSplitX)} ${f(handTipY + 14)} L 0 ${f(handTipY + 14)} Z`,
      left_hand:  `M ${m(legArmSplitX)} ${f(wristY)} L 240 ${f(wristY)} L 240 ${f(handTipY + 14)} L ${m(legArmSplitX)} ${f(handTipY + 14)} Z`,
      right_leg:  `M ${f(legArmSplitX)} ${f(hipCutY)} L ${cx} ${f(groinY + 1)} L ${cx} 290 L ${f(legArmSplitX)} 290 Z`,
      left_leg:   `M ${cx} ${f(groinY + 1)} L ${m(legArmSplitX)} ${f(hipCutY)} L ${m(legArmSplitX)} 290 L ${cx} 290 Z`
    };

    const joints = [
      [shX + 4, shY + 8], [2 * cx - (shX + 4), shY + 8],
      [(elbOutX + elbInX) / 2, elbY], [2 * cx - (elbOutX + elbInX) / 2, elbY],
      [cx - p.hipW * 0.52, hipY + 2], [cx + p.hipW * 0.52, hipY + 2],
      [(kneeOutX + kneeInX) / 2, kneeY], [2 * cx - (kneeOutX + kneeInX) / 2, kneeY]
    ];

    const bioLines = `
      <path d="M ${f(shX + 6)} ${f(shY + 6)} Q ${cx} ${f(shY + 13)} ${m(shX + 6)} ${f(shY + 6)}" fill="none" stroke="currentColor" stroke-width="0.75" opacity="0.34" />
      <line x1="${cx}" y1="${f(seamNeckY + 4)}" x2="${cx}" y2="${f(groinY - 6)}" stroke="currentColor" stroke-width="0.7" stroke-dasharray="3 3" opacity="0.28" />
      <path d="M ${f(pitX + 4)} ${f(pitY + 4)} Q ${cx} ${f(pitY + 14)} ${m(pitX + 4)} ${f(pitY + 4)}" fill="none" stroke="currentColor" stroke-width="0.7" opacity="0.24" />
      <line x1="${f(waistX + 3)}" y1="${f(waistY)}" x2="${m(waistX + 3)}" y2="${f(waistY)}" stroke="currentColor" stroke-width="0.65" stroke-dasharray="2 3" opacity="0.22" />
      <path d="M ${f(hipX + 1)} ${f(hipCutY)} L ${cx} ${f(groinY + 1)} L ${m(hipX + 1)} ${f(hipCutY)}" fill="none" stroke="currentColor" stroke-width="0.75" opacity="0.30" />
      <line x1="${f(armCutX)}" y1="${f(seamNeckY + 2)}" x2="${f(pitX - 2)}" y2="${f(pitY + 2)}" stroke="currentColor" stroke-width="0.75" opacity="0.28" />
      <line x1="${m(armCutX)}" y1="${f(seamNeckY + 2)}" x2="${m(pitX - 2)}" y2="${f(pitY + 2)}" stroke="currentColor" stroke-width="0.75" opacity="0.28" />
      <line x1="${f(wristOutX - 1)}" y1="${f(wristY)}" x2="${f(wristInX + 1)}" y2="${f(wristY)}" stroke="currentColor" stroke-width="0.85" opacity="0.45" />
      <line x1="${m(wristOutX - 1)}" y1="${f(wristY)}" x2="${m(wristInX + 1)}" y2="${f(wristY)}" stroke="currentColor" stroke-width="0.85" opacity="0.45" />
      ${joints.map(([jx, jy]) => `<circle cx="${f(jx)}" cy="${f(jy)}" r="2" fill="none" stroke="currentColor" stroke-width="0.75" opacity="0.36" />`).join("")}
    `;

    const handMidX = (wristOutX + handInX) / 2;
    const handMidY = (wristY + handTipY) / 2;

    const badges = {
      head:       [cx, headMidY],
      torso:      [cx, (pitY + waistY) / 2],
      right_arm:  [(elbOutX + elbInX) / 2, elbY - 12],
      left_arm:   [2 * cx - (elbOutX + elbInX) / 2, elbY - 12],
      right_hand: [handMidX - 10, handMidY + 2],
      left_hand:  [2 * cx - (handMidX - 10), handMidY + 2],
      right_leg:  [(kneeOutX + kneeInX) / 2, (thighY + kneeY) / 2],
      left_leg:   [2 * cx - (kneeOutX + kneeInX) / 2, (thighY + kneeY) / 2]
    };

    return { bodyPath, zones, bioLines, badges, metrics: { headTop, headMidY, headW, chinY, shY, pitY, groinY, footY, wristY, handMidX, handMidY } };
  }

  const PROFILES = {
    human: {
      label: "Human",
      heightTag: "1.75m",
      ...buildAnatomicalBody({
        headTop: 22, headH: 30, headW: 12.5, neckW: 6.5, neckH: 9,
        shoulderW: 34, shoulderDrop: 8, chestW: 25, waistW: 19.5, hipW: 24,
        waistY: 128, hipY: 148, groinDrop: 14,
        armThick: 12.5, armSpread: 12, armLen: 94,
        kneeY: 202, ankleY: 252, footY: 264, kneeSpread: 16, legThick: 14.5
      }),
      extraHead: "",
      extraBack: ""
    },
    elf: {
      label: "Elf",
      heightTag: "1.90m",
      ...buildAnatomicalBody({
        headTop: 17, headH: 29, headW: 11.5, neckW: 5.5, neckH: 11,
        shoulderW: 31, shoulderDrop: 7, chestW: 22.5, waistW: 16.5, hipW: 22,
        waistY: 126, hipY: 146, groinDrop: 13,
        armThick: 10.5, armSpread: 11, armLen: 98,
        kneeY: 204, ankleY: 255, footY: 267, kneeSpread: 14.5, legThick: 12.5
      }),
      extraHead: `<path d="M 108.5 29 L 97 22 L 107.5 36 Z M 131.5 29 L 143 22 L 132.5 36 Z" fill="var(--md-surface-container-high, #242933)" stroke="var(--md-outline-variant, #586274)" stroke-width="1.1" stroke-linejoin="round" />`,
      extraBack: ""
    },
    dwarf: {
      label: "Dwarf",
      heightTag: "1.20m",
      ...buildAnatomicalBody({
        headTop: 52, headH: 30, headW: 14.5, neckW: 8.5, neckH: 7,
        shoulderW: 40, shoulderDrop: 7, chestW: 31, waistW: 27.5, hipW: 30,
        waistY: 145, hipY: 164, groinDrop: 13,
        armThick: 15.5, armSpread: 13, armLen: 78,
        kneeY: 208, ankleY: 248, footY: 262, kneeSpread: 19, legThick: 17.5
      }),
      extraHead: "",
      extraBack: ""
    },
    ork: {
      label: "Ork",
      heightTag: "1.95m",
      ...buildAnatomicalBody({
        headTop: 20, headH: 31, headW: 14, neckW: 8.5, neckH: 8,
        shoulderW: 41, shoulderDrop: 8, chestW: 31, waistW: 24, hipW: 27.5,
        waistY: 130, hipY: 150, groinDrop: 14,
        armThick: 15.5, armSpread: 14, armLen: 96,
        kneeY: 203, ankleY: 252, footY: 265, kneeSpread: 18, legThick: 17
      }),
      extraHead: `<path d="M 111 47 L 108 40 L 114 45 Z M 129 47 L 132 40 L 126 45 Z" fill="#E2E2E9" stroke="#111318" stroke-width="0.6" />`,
      extraBack: ""
    },
    troll: {
      label: "Troll",
      heightTag: "2.50m",
      ...buildAnatomicalBody({
        headTop: 18, headH: 32, headW: 14.5, neckW: 10, neckH: 7,
        shoulderW: 48, shoulderDrop: 10, chestW: 37, waistW: 28, hipW: 32,
        waistY: 134, hipY: 155, groinDrop: 15,
        armThick: 18.5, armSpread: 15, armLen: 103,
        kneeY: 206, ankleY: 254, footY: 267, kneeSpread: 21, legThick: 20
      }),
      extraHead: `
        <path d="M 106 28 C 92 25 84 14 90 6 C 92 14 98 19 108 22 Z" fill="#C4C7D0" stroke="#111318" stroke-width="0.9" />
        <path d="M 134 28 C 148 25 156 14 150 6 C 148 14 142 19 132 22 Z" fill="#C4C7D0" stroke="#111318" stroke-width="0.9" />
      `,
      extraBack: ""
    },
    drake: {
      label: "Drake (Dracoform)",
      heightTag: "Dracoform",
      ...buildAnatomicalBody({
        headTop: 18, headH: 30, headW: 12.5, neckW: 7.5, neckH: 10,
        shoulderW: 37, shoulderDrop: 8, chestW: 28, waistW: 21, hipW: 25,
        waistY: 129, hipY: 149, groinDrop: 14,
        armThick: 13.5, armSpread: 13, armLen: 95,
        kneeY: 203, ankleY: 252, footY: 265, kneeSpread: 17, legThick: 15.5
      }),
      extraHead: `
        <path d="M 108 24 L 93 8 L 113 19 Z M 132 24 L 147 8 L 127 19 Z" fill="#F0C06E" stroke="#111318" stroke-width="0.8" />
      `,
      extraBack: `
        <g opacity="0.88">
          <path d="M 88 78 L 14 28 L 28 76 L 16 116 L 48 106 L 60 124 L 86 114 Z" fill="var(--md-tertiary-container, #4b3a12)" fill-opacity="0.34" stroke="var(--md-tertiary, #F0C06E)" stroke-width="1.1" stroke-linejoin="round" />
          <path d="M 88 78 L 28 76 M 88 78 L 48 106" stroke="var(--md-tertiary, #F0C06E)" stroke-width="0.8" opacity="0.6" />
          <path d="M 152 78 L 226 28 L 212 76 L 224 116 L 192 106 L 180 124 L 154 114 Z" fill="var(--md-tertiary-container, #4b3a12)" fill-opacity="0.34" stroke="var(--md-tertiary, #F0C06E)" stroke-width="1.1" stroke-linejoin="round" />
          <path d="M 152 78 L 212 76 M 152 78 L 192 106" stroke="var(--md-tertiary, #F0C06E)" stroke-width="0.8" opacity="0.6" />
          <path d="M 120 154 C 122 186 156 206 196 238 C 208 248 220 244 226 234 C 210 236 198 226 184 210 C 158 184 134 170 126 154 Z" fill="var(--md-tertiary-container, #4b3a12)" fill-opacity="0.38" stroke="var(--md-tertiary, #F0C06E)" stroke-width="1.1" />
        </g>
      `
    }
  };

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")))(s);
  }

  function getUid(state) {
    return String(state?.uid || window.AppStore?.state?.uid || "default");
  }

  function rerender() {
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(() => {});
    }
  }

  function togglePanel() { isExpanded = !isExpanded; rerender(); }

  function selectZone(zoneId) {
    zoneByUid[getUid()] = ZONES.some(z => z.id === zoneId) ? zoneId : "torso";
    rerender();
  }

  function setPreviewForm(formId) {
    previewByUid[getUid()] = PREVIEW_OPTS.some(o => o.id === formId) ? formId : "auto";
    rerender();
  }

  function resolveCharacterProfile(state, sheet) {
    const uid = getUid(state);
    const override = previewByUid[uid] || "auto";
    const metaRaw = String(sheet?.metatypeName || state?.metatype || "Human");
    const m = metaRaw.toLowerCase();
    const qNames = (state?.qualities || []).map(q => String(q?.name || "")).join(" ").toLowerCase();
    const sf = state?.specialForms || {};

    const isDrakeActive = Boolean(sf.drakeActive);
    const isShifterAnimal = Boolean(state?.shapeshifterForm === "animal" || sheet?.shapeshifterInfo?.activeForm === "animal");
    const isAI = Boolean(sheet?.isAI || (sheet?.attrs?.DEP?.total || 0) > 0 || /\ba\.i\.|artificial intelligence/i.test(m));
    const isInfected = /infected|hmhvv|vampire|ghoul|banshee|nosferatu|wendigo|loup-garou/i.test(qNames + " " + m);
    const isSurge = Boolean((sheet?.budgets?.karma?.metagenic?.budget || 0) > 0 || /changeling|surge/i.test(qNames));
    const isPixie = /pixie/i.test(m);
    const isNartaki = /nartaki/i.test(m);

    if (override !== "auto") {
      if (override === "ai") {
        return { base: "human", displayLabel: "A.I. Holographic Persona", isHoloAI: true, isShifterAnimal: false, isPixie: false, isNartaki: false, tags: ["A.I. Persona"] };
      }
      const prof = PROFILES[override] || PROFILES.human;
      return { base: override, displayLabel: `${prof.label} (Preview)`, isHoloAI: false, isShifterAnimal: false, isPixie: false, isNartaki: false, tags: [prof.label] };
    }

    const tags = [];
    if (isDrakeActive) tags.push("Dracoform");
    if (isShifterAnimal) tags.push("Animal Form");
    if (isAI) tags.push("A.I.");
    if (isInfected) tags.push("HMHVV");
    if (isSurge) tags.push("SURGE");
    if (isPixie) tags.push("Winged");
    if (isNartaki) tags.push("4-Armed");

    if (isDrakeActive) {
      return { base: "drake", displayLabel: `${metaRaw} // Dracoform`, isHoloAI: false, isShifterAnimal, isPixie: false, isNartaki: false, tags };
    }

    let base = "human";
    if (/troll|cyclops|fomori|giant|minotaur/i.test(m)) base = "troll";
    else if (/ork|hobgoblin|ogre|oni|satyr/i.test(m)) base = "ork";
    else if (/dwarf|gnome|hanuman|koborokuru|menehune/i.test(m)) base = "dwarf";
    else if (/elf|dryad|nocturna|wakyambi|xapiri/i.test(m)) base = "elf";

    return { base, displayLabel: metaRaw, isHoloAI: isAI, isShifterAnimal, isPixie, isNartaki, tags };
  }

  function classifyZone(text) {
    const t = String(text || "").toLowerCase();
    if (/head|skull|ear|eye|optic|cranial|cerebral|sinus|jaw|mask|helmet|balaclava|datajack|smartlink|control rig|simrig|skilljack|encephalon|sleep regulator|voice|olfactory|tusk|goggles|glasses|contacts/i.test(t)) return "head";
    // Separate Hands first (before generic arm/cyberlimb)
    if (/left hand|l\. hand|hand \(l\)|left cyberhand|left glove|glove \(l\)/i.test(t)) return "left_hand";
    if (/right hand|r\. hand|hand \(r\)|right cyberhand|right glove|glove \(r\)/i.test(t)) return "right_hand";
    if (/cyberhand|hand razor|hand blade|fingertip|finger|knuckle|shock glove|glove|gauntlet|palm|spur|monowhip/i.test(t)) return "right_hand";
    // Legs
    if (/left leg|l\. leg|leg \(l\)|left foot|foot \(l\)|left cyberleg/i.test(t)) return "left_leg";
    if (/right leg|r\. leg|leg \(r\)|right foot|foot \(r\)|right cyberleg/i.test(t)) return "right_leg";
    if (/leg|shin|knee|ankle|boot|greave|foot|skimmer|hydraulic jack|cyberleg/i.test(t)) return "left_leg";
    // Arms
    if (/left arm|l\. arm|arm \(l\)|left cyberarm|left forearm/i.test(t)) return "left_arm";
    if (/right arm|r\. arm|arm \(r\)|right cyberarm|right forearm/i.test(t)) return "right_arm";
    if (/arm|bracer|cyberlimb|cyberarm|forearm|wrist|grapple|shoulder/i.test(t)) return "right_arm";
    return "torso";
  }

  function collectByZone(state) {
    const map = { head: [], torso: [], left_arm: [], right_arm: [], left_hand: [], right_hand: [], left_leg: [], right_leg: [] };
    const pushEntry = (zone, kind, label, meta = "", isCyber = false) => {
      if (map[zone]) map[zone].push({ kind, label, meta, isCyber });
    };

    const augList = Array.isArray(state?.augmentations) ? state.augmentations : [];
    augList.forEach(a => {
      if (!a) return;
      const name = a.name || a.label || "Augmentation";
      const loc = a.location || a.limbSide || a.category || "";
      const z = classifyZone(`${name} ${loc}`);
      const isBio = a.type === "bioware" || /bioware|cultured|geneware/i.test(String(a.category || ""));
      const metaParts = [];
      if (a.rating && Number(a.rating) > 0) metaParts.push(`R${a.rating}`);
      if (a.grade && a.grade !== "Standard") metaParts.push(a.grade);
      pushEntry(z, isBio ? "Bioware" : "Cyberware", name, metaParts.join(" · "), !isBio);
      if (Array.isArray(a.children)) {
        a.children.forEach(ch => {
          if (!ch) return;
          pushEntry(z, "Plugin", `${ch.name || "Plugin"} (${name})`, ch.rating ? `R${ch.rating}` : "", !isBio);
        });
      }
    });

    const armList = Array.isArray(state?.armors) ? state.armors : (Array.isArray(state?.armor) ? state.armor : []);
    armList.forEach(ar => {
      if (!ar || ar.equipped === false) return;
      const name = ar.name || ar.label || "Armor";
      const rating = ar.armor || ar.rating || "";
      pushEntry(classifyZone(name), "Armor", name, rating ? `Arm ${rating}` : "", false);
    });

    const wpnList = Array.isArray(state?.weapons) ? state.weapons : [];
    wpnList.forEach(w => {
      if (!w || w.equipped === false) return;
      const name = w.name || w.label || "Weapon";
      if (/spur|blade|glove|gauntlet|hand|monowhip|shock|knuckle|implant|cybergun|razor/i.test(name)) {
        pushEntry(classifyZone(name), "Weapon", name, w.dv || "", /cyber|implant|spur|razor/i.test(name));
      }
    });

    return map;
  }

  function renderSvg(byZone, selectedZone, profile, uid) {
    const prof = PROFILES[profile.base] || PROFILES.human;
    const safeId = String(uid || "swn").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 12) || "swn";
    const clipId = `swn-pd-clip-${safeId}`;
    const gridId = `swn-pd-grid-${safeId}`;
    const scanId = `swn-pd-scan-${safeId}`;
    const glowId = `swn-pd-glow-${safeId}`;

    const hasCyber = (z) => (byZone[z] || []).some(it => it.isCyber);
    const countOf = (z) => (byZone[z] || []).length;

    const fillFor = (z) => {
      if (profile.isHoloAI) {
        if (selectedZone === z) return "rgba(122, 212, 230, 0.45)";
        if (countOf(z) > 0) return "rgba(122, 212, 230, 0.22)";
        return "rgba(122, 212, 230, 0.08)";
      }
      if (selectedZone === z) return "var(--md-primary, #7AD4E6)";
      if (hasCyber(z)) return "var(--md-primary-container, #0B5C6E)";
      if (countOf(z) > 0) return "var(--md-tertiary-container, #5C4200)";
      return "#1B212C";
    };

    const fillOpacityFor = (z) => {
      if (profile.isHoloAI) return "1";
      if (selectedZone === z) return "0.82";
      if (hasCyber(z) || countOf(z) > 0) return "0.84";
      return "0.90";
    };

    const zoneOverlays = ZONES.map(z => {
      const cnt = countOf(z.id);
      const isSel = selectedZone === z.id;
      return `
        <path d="${prof.zones[z.id]}"
              fill="${fillFor(z.id)}"
              fill-opacity="${fillOpacityFor(z.id)}"
              stroke="${isSel ? 'rgba(255, 255, 255, 0.72)' : 'rgba(122, 212, 230, 0.14)'}"
              stroke-width="${isSel ? '0.9' : '0.6'}"
              class="cursor-pointer transition-opacity"
              onclick="SR5PaperDollSilhouette.selectZone('${z.id}')">
          <title>${esc(z.label)} (${cnt} item${cnt === 1 ? "" : "s"}${hasCyber(z.id) ? ", Cyberware" : ""})</title>
        </path>
      `;
    }).join("");

    // Thin circular wireframe HUD badges (non-intrusive, crisp)
    const countBadges = ZONES.map(z => {
      const cnt = countOf(z.id);
      if (!cnt) return "";
      const [bx, by] = prof.badges[z.id] || [120, 110];
      const isSel = selectedZone === z.id;
      const ringCol = isSel ? "#FFFFFF" : (hasCyber(z.id) ? "#7AD4E6" : "#F0C06E");
      const textCol = isSel ? "#FFFFFF" : (hasCyber(z.id) ? "#B8EEFA" : "#FFE09E");
      const isHand = z.id === "right_hand" || z.id === "left_hand";
      const leadLine = isHand
        ? `<line x1="${bx.toFixed(1)}" y1="${by.toFixed(1)}" x2="${(z.id === 'right_hand' ? prof.metrics.handMidX : 240 - prof.metrics.handMidX).toFixed(1)}" y2="${prof.metrics.handMidY.toFixed(1)}" stroke="${ringCol}" stroke-width="0.75" opacity="0.65" />`
        : "";
      return `
        <g style="pointer-events:none;">
          ${leadLine}
          ${isSel ? `<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="10.2" fill="none" stroke="${ringCol}" stroke-width="0.7" stroke-dasharray="3 2" opacity="0.75" />` : ""}
          <circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="7.4" fill="rgba(11, 14, 20, 0.76)" stroke="${ringCol}" stroke-width="1" />
          <text x="${bx.toFixed(1)}" y="${(by + 3).toFixed(1)}" text-anchor="middle" fill="${textCol}" font-size="8.5" font-family="monospace" font-weight="bold">${cnt}</text>
        </g>
      `;
    }).join("");

    const pixieWings = profile.isPixie ? `
      <path d="M 94 78 C 50 42 20 68 50 102 C 30 116 48 140 88 116 Z" fill="var(--md-primary-container, #004E5C)" fill-opacity="0.32" stroke="var(--md-primary, #7AD4E6)" stroke-width="1" />
      <path d="M 146 78 C 190 42 220 68 190 102 C 210 116 192 140 152 116 Z" fill="var(--md-primary-container, #004E5C)" fill-opacity="0.32" stroke="var(--md-primary, #7AD4E6)" stroke-width="1" />
    ` : "";

    const nartakiArms = profile.isNartaki ? `
      <path d="M 92 104 L 70 120 L 58 158 L 66 161 L 78 129 L 95 116 Z" fill="${fillFor('right_arm')}" fill-opacity="0.70" stroke="var(--md-primary, #7AD4E6)" stroke-width="1" class="cursor-pointer" onclick="SR5PaperDollSilhouette.selectZone('right_arm')" />
      <path d="M 148 104 L 170 120 L 182 158 L 174 161 L 162 129 L 145 116 Z" fill="${fillFor('left_arm')}" fill-opacity="0.70" stroke="var(--md-primary, #7AD4E6)" stroke-width="1" class="cursor-pointer" onclick="SR5PaperDollSilhouette.selectZone('left_arm')" />
    ` : "";

    const shifterAura = profile.isShifterAnimal ? `
      <ellipse cx="120" cy="144" rx="94" ry="124" fill="none" stroke="var(--md-tertiary, #F0C06E)" stroke-width="1.1" stroke-dasharray="6 4" opacity="0.6" />
    ` : "";

    const outlineStroke = profile.isHoloAI ? "var(--md-primary, #7AD4E6)" : "#8FA7B8";
    const outlineDash = profile.isHoloAI ? 'stroke-dasharray="5 2.5"' : "";

    const ticks = [44, 84, 124, 164, 204, 244].map(ty =>
      `<line x1="224" y1="${ty}" x2="230" y2="${ty}" stroke="#3B4556" stroke-width="0.9" />`
    ).join("");

    return `
      <svg viewBox="0 0 240 290" class="w-52 h-64 mx-auto select-none" role="img" aria-label="${esc(profile.displayLabel)} anatomical body zone silhouette">
        <defs>
          <pattern id="${gridId}" width="16" height="16" patternUnits="userSpaceOnUse">
            <path d="M 16 0 L 0 0 0 16" fill="none" stroke="#1E2530" stroke-width="0.55" />
          </pattern>
          <pattern id="${scanId}" width="4" height="4" patternUnits="userSpaceOnUse">
            <line x1="0" y1="2" x2="4" y2="2" stroke="#7AD4E6" stroke-opacity="0.18" stroke-width="0.7" />
          </pattern>
          <radialGradient id="${glowId}" cx="50%" cy="46%" r="52%">
            <stop offset="0%" stop-color="#7AD4E6" stop-opacity="0.12" />
            <stop offset="100%" stop-color="#0C0E13" stop-opacity="0" />
          </radialGradient>
          <clipPath id="${clipId}">
            <path d="${prof.bodyPath}" />
          </clipPath>
        </defs>

        <!-- Biometric Scanner Frame -->
        <rect x="4" y="4" width="232" height="282" rx="2" fill="#080A0F" stroke="var(--cp-struct, #2B3342)" stroke-width="0.75" stroke-opacity="0.55" />
        <rect x="4" y="4" width="232" height="282" rx="2" fill="url(#${gridId})" opacity="0.55" />
        <rect x="4" y="4" width="232" height="282" rx="2" fill="url(#${glowId})" />

        <!-- Tactical Corner Brackets -->
        <path d="M 10 18 L 10 10 L 18 10 M 222 10 L 230 10 L 230 18 M 10 272 L 10 280 L 18 280 M 222 280 L 230 280 L 230 272" fill="none" stroke="var(--cp-focus, #5ef6ff)" stroke-width="0.9" opacity="0.7" />
        ${ticks}

        <!-- HUD Labels -->
        <text x="18" y="25" fill="#7C8A9E" font-size="9" font-family="monospace" font-weight="bold">R</text>
        <text x="18" y="36" fill="#5D6B80" font-size="7.5" font-family="monospace">${esc(prof.heightTag)}</text>
        <text x="216" y="25" fill="#7C8A9E" font-size="9" font-family="monospace" font-weight="bold">L</text>
        <text x="120" y="279" text-anchor="middle" fill="#9AA8BC" font-size="8.2" font-family="monospace" font-weight="bold">${esc(profile.displayLabel.toUpperCase().slice(0, 26))}</text>

        <!-- Floor Scanner Shadow -->
        <ellipse cx="120" cy="${(prof.metrics.footY + 2).toFixed(1)}" rx="44" ry="4.5" fill="#7AD4E6" fill-opacity="0.11" />

        ${shifterAura}
        ${prof.extraBack || ""}
        ${pixieWings}
        ${nartakiArms}

        <!-- Clipped Clickable Zones Inside Unified Anatomical Body -->
        <g clip-path="url(#${clipId})">
          ${zoneOverlays}
          ${profile.isHoloAI ? `<rect x="0" y="0" width="240" height="290" fill="url(#${scanId})" style="pointer-events:none;" />` : ""}
          <g style="color: #B8EEFA; pointer-events: none;">
            ${prof.bioLines}
          </g>
        </g>

        <!-- Metatype Head Details (Ears / Horns / Tusks) -->
        <g style="pointer-events:none;">
          ${prof.extraHead || ""}
        </g>

        <!-- Unified Crisp Thin-Line Cyberware Schematic Contour -->
        <path d="${prof.bodyPath}" fill="none" stroke="var(--cp-focus, ${outlineStroke})" stroke-width="0.85" ${outlineDash} stroke-linejoin="round" stroke-linecap="round" opacity="0.82" style="pointer-events:none;" />

        <!-- Thin Circular Wireframe Item Count Nodes -->
        ${countBadges}
      </svg>
    `;
  }

  function renderPanel(state, sheet) {
    const uid = getUid(state);
    const selectedZone = zoneByUid[uid] || "torso";
    const previewMode = previewByUid[uid] || "auto";
    const byZone = collectByZone(state || {});
    const totalTagged = Object.values(byZone).reduce((acc, arr) => acc + arr.length, 0);
    const activeZoneMeta = ZONES.find(z => z.id === selectedZone) || ZONES[1];
    const zoneItems = byZone[activeZoneMeta.id] || [];
    const profile = resolveCharacterProfile(state || {}, sheet || {});

    return `
      <div class="pt-3 mt-3 border-t md-divider space-y-2.5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <button type="button" onclick="SR5PaperDollSilhouette.togglePanel()" title="Expand or collapse anatomical body zone silhouette" class="flex items-center gap-2.5 text-left bg-transparent border-0 cursor-pointer py-0.5 px-0 text-inherit min-w-0">
            <span class="md-icon-btn w-6 h-6 mono text-xs font-bold shrink-0 self-center">${isExpanded ? "v" : ">"}</span>
            <div class="min-w-0">
              <span class="md-overline block leading-tight">Body Zone &amp; Augmentation Map</span>
              <div class="text-sm font-bold leading-snug">Anatomical Zones, Armor &amp; Cyberware</div>
            </div>
          </button>
          <div class="flex flex-wrap items-center gap-1.5 mono text-xs shrink-0">
            <span class="md-badge-tertiary px-2 py-0.5 font-semibold" title="Active silhouette profile">${esc(profile.displayLabel)}</span>
            ${profile.tags.map(t => `<span class="md-badge-secondary px-1.5 py-0.5 text-[10px] font-bold">${esc(t)}</span>`).join("")}
            <span class="md-badge-primary px-2.5 py-0.5 font-bold" title="Total zone-mapped gear, armor and cyberware entries">${totalTagged} Mapped</span>
          </div>
        </div>

        ${isExpanded ? `
          <div class="md-card-inner p-3.5 swn-paperdoll-split text-xs mono">
            <!-- LEFT: ATTACHED ITEMS & BODY ZONE SELECTOR -->
            <div class="space-y-3 min-w-0">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="md-overline text-[10px]">Body Zones &amp; Attached Gear</span>
                <select onchange="SR5PaperDollSilhouette.setPreviewForm(this.value)" title="Switch silhouette view or use Auto character metatype" class="md-select py-0.5 px-2 text-[11px]">
                  ${PREVIEW_OPTS.map(o => `<option value="${o.id}" ${previewMode === o.id ? 'selected' : ''}>${esc(o.label)}</option>`).join("")}
                </select>
              </div>

              <div class="flex flex-wrap gap-1.5">
                ${ZONES.map(z => {
                  const cnt = (byZone[z.id] || []).length;
                  return `
                    <button type="button"
                            onclick="SR5PaperDollSilhouette.selectZone('${z.id}')"
                            title="Inspect ${esc(z.label)} (${cnt} items)"
                            class="md-chip py-0.5 px-2 text-[11px] ${selectedZone === z.id ? "selected" : ""}" style="height:26px;">
                      ${esc(z.label)} (${cnt})
                    </button>
                  `;
                }).join("")}
              </div>

              <div class="md-card-high p-3 space-y-1.5">
                <div class="font-bold flex items-center justify-between gap-2 pb-1 border-b md-divider">
                  <span style="color: var(--md-primary);">${esc(activeZoneMeta.label)} Zone</span>
                  <span class="md-body-sm">${zoneItems.length} item${zoneItems.length === 1 ? "" : "s"}</span>
                </div>
                ${zoneItems.length > 0 ? `
                  <div class="space-y-1.5 pt-0.5">
                    ${zoneItems.map(it => `
                      <div class="flex items-center justify-between gap-2">
                        <div class="min-w-0 truncate">
                          <span class="font-semibold">${esc(it.label)}</span>
                          ${it.meta ? `<span class="md-body-sm ml-1.5">(${esc(it.meta)})</span>` : ""}
                        </div>
                        <span class="${it.isCyber ? 'md-badge-primary' : (it.kind === 'Armor' ? 'md-badge-tertiary' : 'md-badge-secondary')} px-1.5 py-0.5 text-[10px] font-bold shrink-0">${esc(it.kind)}</span>
                      </div>
                    `).join("")}
                  </div>
                ` : `
                  <div class="md-body-sm">No armor, weapon, or augmentation mapped to ${esc(activeZoneMeta.label)}.</div>
                `}
              </div>
            </div>

            <!-- RIGHT: COMPACT THIN-LINE SCHEMATIC -->
            <div class="flex flex-col items-center space-y-1.5">
              <div style="width: 100%; max-width: 180px;">
                ${renderSvg(byZone, selectedZone, profile, uid)}
              </div>
              <div class="flex flex-wrap items-center justify-center gap-2 text-[10px] md-body-sm">
                <span class="inline-flex items-center gap-1"><span style="width:8px;height:8px;background:var(--cp-focus,var(--md-primary));display:inline-block;"></span>Active</span>
                <span class="inline-flex items-center gap-1"><span style="width:8px;height:8px;border:1px solid var(--cp-focus,var(--md-primary));display:inline-block;"></span>Ware</span>
                <span class="inline-flex items-center gap-1"><span style="width:8px;height:8px;border:1px solid var(--md-tertiary,#F0C06E);display:inline-block;"></span>Armor</span>
              </div>
            </div>
          </div>
        ` : ""}
      </div>
    `;
  }

  return { renderPanel, togglePanel, selectZone, setPreviewForm };
})();
