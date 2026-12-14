/**
 * SIXTH WORLD NEXUS UI - PHASE 2 COMPLETE: CHARACTER CARD, REAL OFFLINE QR SYNC & CAMPAIGN SNAPSHOT
 * 100% Offline (file:///), zero external dependencies, pure JS ISO QR Code SVG generator.
 */
window.SR5SyncBackup = (function() {
  const AUTO_BACKUP_KEY = "chummernext_autobackup_v1";
  const GM_ACTIVE_KEY = "chummernext_gm_active_v1";
  const GM_ENCOUNTERS_KEY = "chummernext_gm_encounters_v1";

  // =========================================================================
  // MINIMAL PURE-JS QR CODE GENERATOR (BYTE MODE, EC LEVEL L, VERSIONS 1..15)
  // =========================================================================
  const QRGen = (function() {
    // Total data codewords for EC Level L, Versions 1..15
    const DATA_CAP = [0, 19, 34, 55, 80, 108, 136, 156, 194, 232, 274, 324, 370, 428, 461, 523];
    // EC codewords per block & block counts for EC Level L, Versions 1..15
    const EC_INFO = [
      null,
      [7, 1, 0], [10, 1, 0], [15, 1, 0], [20, 1, 0], [26, 1, 0],
      [18, 2, 0], [20, 2, 0], [24, 2, 0], [30, 2, 0], [18, 2, 2],
      [20, 4, 0], [24, 2, 2], [26, 4, 0], [30, 3, 1], [22, 5, 1]
    ];
    const ALIGN_POS = [
      [], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34],
      [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50], [6, 30, 54],
      [6, 32, 58], [6, 34, 62], [6, 26, 46, 66], [6, 26, 48, 70]
    ];

    const GF_EXP = new Uint8Array(512);
    const GF_LOG = new Uint8Array(256);
    (function initGF() {
      let x = 1;
      for (let i = 0; i < 255; i++) {
        GF_EXP[i] = x;
        GF_LOG[x] = i;
        x <<= 1;
        if (x & 0x100) x ^= 0x11d;
      }
      for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
    })();

    function gfMul(a, b) {
      return (a === 0 || b === 0) ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]];
    }

    function rsGenerator(degree) {
      let poly = [1];
      for (let i = 0; i < degree; i++) {
        const next = new Array(poly.length + 1).fill(0);
        const factor = GF_EXP[i];
        for (let j = 0; j < poly.length; j++) {
          next[j] ^= poly[j];
          next[j + 1] ^= gfMul(poly[j], factor);
        }
        poly = next;
      }
      return poly;
    }

    function rsCompute(data, ecLen) {
      const gen = rsGenerator(ecLen);
      const res = new Uint8Array(ecLen);
      for (let i = 0; i < data.length; i++) {
        const coef = data[i] ^ res[0];
        res.copyWithin(0, 1);
        res[ecLen - 1] = 0;
        if (coef !== 0) {
          for (let j = 0; j < ecLen; j++) {
            res[j] ^= gfMul(gen[j + 1], coef);
          }
        }
      }
      return res;
    }

    function encodeBits(bytes) {
      let ver = 1;
      while (ver <= 15 && DATA_CAP[ver] < bytes.length + (ver >= 10 ? 3 : 2)) ver++;
      if (ver > 15) return null;

      const capBytes = DATA_CAP[ver];
      const bits = [];
      const pushBits = (val, len) => {
        for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
      };

      pushBits(0b0100, 4); // Byte mode
      pushBits(bytes.length, ver >= 10 ? 16 : 8);
      for (let i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);
      pushBits(0, Math.min(4, capBytes * 8 - bits.length));
      while (bits.length % 8 !== 0) bits.push(0);

      const codewords = [];
      for (let i = 0; i < bits.length; i += 8) {
        let b = 0;
        for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
        codewords.push(b);
      }
      const pads = [0xec, 0x11];
      let pIdx = 0;
      while (codewords.length < capBytes) {
        codewords.push(pads[pIdx % 2]);
        pIdx++;
      }

      const [ecPerBlock, g1Blocks, g2Blocks] = EC_INFO[ver];
      const totalBlocks = g1Blocks + g2Blocks;
      const shortLen = Math.floor(capBytes / totalBlocks);
      const longBlocks = capBytes % totalBlocks;
      const firstLong = totalBlocks - longBlocks;

      const dataBlocks = [];
      const ecBlocks = [];
      let offset = 0;
      for (let b = 0; b < totalBlocks; b++) {
        const bLen = shortLen + (b >= firstLong ? 1 : 0);
        const slice = codewords.slice(offset, offset + bLen);
        offset += bLen;
        dataBlocks.push(slice);
        ecBlocks.push(rsCompute(slice, ecPerBlock));
      }

      const finalBytes = [];
      const maxDataLen = shortLen + (longBlocks > 0 ? 1 : 0);
      for (let i = 0; i < maxDataLen; i++) {
        for (let b = 0; b < totalBlocks; b++) {
          if (i < dataBlocks[b].length) finalBytes.push(dataBlocks[b][i]);
        }
      }
      for (let i = 0; i < ecPerBlock; i++) {
        for (let b = 0; b < totalBlocks; b++) finalBytes.push(ecBlocks[b][i]);
      }

      return { ver, finalBytes };
    }

    function buildMatrix(text) {
      const bytes = new TextEncoder().encode(text);
      const enc = encodeBits(bytes);
      if (!enc) return null;

      const { ver, finalBytes } = enc;
      const size = ver * 4 + 17;
      const grid = Array.from({ length: size }, () => new Int8Array(size)); // 0=empty, 1=dark, -1=light
      const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

      const setMod = (r, c, dark, fn = true) => {
        if (r < 0 || c < 0 || r >= size || c >= size) return;
        grid[r][c] = dark ? 1 : -1;
        if (fn) isFunc[r][c] = 1;
      };

      const drawFinder = (r0, c0) => {
        for (let dr = -1; dr <= 7; dr++) {
          for (let dc = -1; dc <= 7; dc++) {
            const dark = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6 &&
              (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
            setMod(r0 + dr, c0 + dc, dark, true);
          }
        }
      };

      drawFinder(0, 0);
      drawFinder(0, size - 7);
      drawFinder(size - 7, 0);

      // Alignment patterns
      const ap = ALIGN_POS[ver];
      for (let i = 0; i < ap.length; i++) {
        for (let j = 0; j < ap.length; j++) {
          const r = ap[i], c = ap[j];
          if (isFunc[r][c]) continue;
          for (let dr = -2; dr <= 2; dr++) {
            for (let dc = -2; dc <= 2; dc++) {
              const dark = Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
              setMod(r + dr, c + dc, dark, true);
            }
          }
        }
      }

      // Timing patterns
      for (let i = 8; i < size - 8; i++) {
        if (!isFunc[6][i]) setMod(6, i, i % 2 === 0, true);
        if (!isFunc[i][6]) setMod(i, 6, i % 2 === 0, true);
      }

      // Dark module & reserve format info
      setMod(size - 8, 8, true, true);
      for (let i = 0; i < 9; i++) {
        if (!isFunc[8][i]) isFunc[8][i] = 1;
        if (!isFunc[i][8]) isFunc[i][8] = 1;
      }
      for (let i = 0; i < 8; i++) {
        if (!isFunc[8][size - 1 - i]) isFunc[8][size - 1 - i] = 1;
        if (!isFunc[size - 1 - i][8]) isFunc[size - 1 - i][8] = 1;
      }
      if (ver >= 7) {
        for (let i = 0; i < 6; i++) {
          for (let j = 0; j < 3; j++) {
            isFunc[size - 11 + j][i] = 1;
            isFunc[i][size - 11 + j] = 1;
          }
        }
      }

      // Place data bits with Mask 0 ((r + c) % 2 === 0)
      let bitIdx = 0;
      const totalBits = finalBytes.length * 8;
      let up = true;
      for (let right = size - 1; right >= 1; right -= 2) {
        if (right === 6) right = 5;
        for (let step = 0; step < size; step++) {
          const r = up ? (size - 1 - step) : step;
          for (let dx = 0; dx < 2; dx++) {
            const c = right - dx;
            if (isFunc[r][c]) continue;
            let bit = 0;
            if (bitIdx < totalBits) {
              bit = (finalBytes[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1;
              bitIdx++;
            }
            if ((r + c) % 2 === 0) bit ^= 1;
            setMod(r, c, bit === 1, false);
          }
        }
        up = !up;
      }

      // Format info for EC Level L (01) + Mask 0 (000) -> 0x77C4
      const fmt = 0x77c4;
      const fmtBits = [];
      for (let i = 14; i >= 0; i--) fmtBits.push((fmt >>> i) & 1);
      const c1 = [0, 1, 2, 3, 4, 5, 7, 8, size - 7, size - 6, size - 5, size - 4, size - 3, size - 2, size - 1];
      const r1 = [8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8];
      const r2 = [size - 1, size - 2, size - 3, size - 4, size - 5, size - 6, size - 7, 8, 7, 5, 4, 3, 2, 1, 0];
      const c2 = [8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8];
      for (let i = 0; i < 15; i++) {
        grid[r1[i]][c1[i]] = fmtBits[i] ? 1 : -1;
        grid[r2[i]][c2[i]] = fmtBits[i] ? 1 : -1;
      }

      // Version info for ver >= 7
      if (ver >= 7) {
        let vBits = ver << 12;
        for (let i = 0; i < 6; i++) {
          if (vBits & (1 << (17 - i))) vBits ^= (0x1f25 << (5 - i));
        }
        const vCode = (ver << 12) | vBits;
        for (let i = 0; i < 18; i++) {
          const dark = ((vCode >>> i) & 1) === 1;
          const a = Math.floor(i / 3), b = i % 3;
          grid[a][size - 11 + b] = dark ? 1 : -1;
          grid[size - 11 + b][a] = dark ? 1 : -1;
        }
      }

      return { size, grid };
    }

    function toSvg(text, pxSize = 148) {
      const m = buildMatrix(text);
      if (!m) return "";
      const quiet = 2;
      const dim = m.size + quiet * 2;
      let rects = "";
      for (let r = 0; r < m.size; r++) {
        for (let c = 0; c < m.size; c++) {
          if (m.grid[r][c] === 1) {
            rects += `<rect x="${c + quiet}" y="${r + quiet}" width="1" height="1"/>`;
          }
        }
      }
      return `<svg id="cn-qr-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" width="${pxSize}" height="${pxSize}" shape-rendering="crispEdges" style="background:#ffffff;border-radius:10px;padding:4px;flex-shrink:0;"><g fill="#0b0f19">${rects}</g></svg>`;
    }

    return { toSvg };
  })();

  // =========================================================================
  // PAYLOAD ENCODING / DECODING & CARD DATA
  // =========================================================================
  function encodePayload(obj, prefix = "CN5:") {
    const json = JSON.stringify(obj);
    const bytes = new TextEncoder().encode(json);
    let bin = "";
    bytes.forEach(b => { bin += String.fromCharCode(b); });
    return prefix + btoa(bin);
  }

  function decodePayload(code) {
    const raw = String(code || "").trim();
    if (!raw) throw new Error("Empty sync code.");
    const isCompact = raw.startsWith("CN5C:");
    const b64 = (raw.startsWith("CN5:") || isCompact) ? raw.slice(raw.indexOf(":") + 1).trim() : raw;
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json);
    parsed._isCompact = isCompact || parsed.kind === "compact_card";
    return parsed;
  }

  function buildCompactCardData(includeFullState = true) {
    const st = AppStore.state || {};
    const sh = (window.SR5Calculator && st.metatype) ? window.SR5Calculator.compute(st) : {};
    const d = sh.derived || {};
    const skills = Array.isArray(sh.computedSkills) ? sh.computedSkills : [];
    const topSkills = [...skills]
      .filter(s => Number(s.rating || 0) > 0)
      .sort((a, b) => Number(b.dicePool || 0) - Number(a.dicePool || 0))
      .slice(0, 4)
      .map(s => ({ n: s.name, p: Number(s.dicePool || 0) }));
    const topPool = topSkills.length ? topSkills[0].p : 12;
    const initStr = d.initiative?.display || "10 + 1d6";
    const armTotal = d.armor?.total ?? 0;
    const pMax = d.monitors?.maxPhysical || 10;
    const sMax = d.monitors?.maxStun || 10;
    const pDmg = Number(st.damage?.physical || 0);
    const sDmg = Number(st.damage?.stun || 0);
    const edgObj = d.edge || { current: sh.attrs?.EDG?.total ?? 2, max: sh.attrs?.EDG?.total ?? 2 };

    if (!includeFullState) {
      return {
        v: 2,
        kind: "compact_card",
        name: st.name || "Unnamed Runner",
        meta: sh.metatypeName || st.metatype || "Human",
        tal: sh.talentName || st.selectedTalent || "Mundane",
        ess: Number((sh.essence ?? 6).toFixed(2)),
        edg: edgObj.current ?? 2,
        init: initStr,
        arm: armTotal,
        pool: topPool,
        tr: [pDmg, pMax, sDmg, sMax],
        sk: topSkills
      };
    }

    return {
      v: 2,
      kind: "runner_card",
      exportedAt: new Date().toISOString(),
      name: st.name || "Unnamed Runner",
      metatype: sh.metatypeName || st.metatype || "Human",
      talent: sh.talentName || st.selectedTalent || "Mundane",
      essence: Number((sh.essence ?? 6).toFixed(2)),
      edge: edgObj,
      init: initStr,
      armor: armTotal,
      topPool,
      topSkills,
      limits: d.limits || { Physical: 3, Mental: 3, Social: 3, Astral: 3 },
      tracks: { physMax: pMax, stunMax: sMax, physDmg: pDmg, stunDmg: sDmg },
      attributes: sh.attrs || {},
      fullState: st
    };
  }

  function normalizeIncomingCard(p) {
    if (Array.isArray(p.tr)) {
      return {
        name: p.name || "Unnamed Runner",
        metatype: p.meta || "Human",
        talent: p.tal || "Mundane",
        essence: p.ess ?? 6,
        init: p.init || "10 + 1d6",
        armor: p.arm || 0,
        topPool: p.pool || 12,
        tracks: { physDmg: p.tr[0] || 0, physMax: p.tr[1] || 10, stunDmg: p.tr[2] || 0, stunMax: p.tr[3] || 10 },
        attributes: p.attributes || null
      };
    }
    return p;
  }

  // =========================================================================
  // FULL CAMPAIGN SNAPSHOT & AUTO-BACKUP (ROSTER + ALL SIXTH WORLD NEXUS STORAGE)
  // =========================================================================
  function isManagedStorageKey(k) {
    return typeof k === "string" && (k.startsWith("chummernext_") || k.startsWith("swn_")) && k !== AUTO_BACKUP_KEY;
  }

  function collectCampaignStorage() {
    const extra = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (isManagedStorageKey(k)) {
          extra[k] = localStorage.getItem(k);
        }
      }
    } catch (_) {}
    return extra;
  }

  function restoreCampaignStorage(extra) {
    if (!extra || typeof extra !== "object") return;
    Object.entries(extra).forEach(([k, v]) => {
      if (isManagedStorageKey(k) && v !== null && v !== undefined) {
        try { localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v)); } catch (_) {}
      }
    });
  }

  const GM_PREP_KEYS = [
    "chummernext_gm_missions_v1",
    "chummernext_gm_map_library_v1",
    "chummernext_gm_locations_v1",
    "chummernext_gm_hosts_v1",
    "chummernext_gm_dossiers_v1",
    "chummernext_gm_npcs_v1",
    "chummernext_gm_encounters_v1",
    "chummernext_campaign_journal_v1",
    "chummernext_campaign_rules_v1"
  ];
  let statblockFormat = "discord"; // discord | markdown | plain

  function exportGmPrepPack() {
    const packData = {};
    let keyCount = 0;
    GM_PREP_KEYS.forEach(k => {
      try {
        const raw = localStorage.getItem(k);
        if (raw) {
          packData[k] = JSON.parse(raw);
          keyCount++;
        }
      } catch (_) {}
    });
    const payload = {
      format: "SixthWorldNexus.GMPrepPack.v1",
      exportedAt: new Date().toISOString(),
      modulesIncluded: keyCount,
      data: packData
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    const stamp = new Date().toISOString().slice(0, 10);
    a.href = URL.createObjectURL(blob);
    a.download = `SixthWorldNexus_GM_Prep_Pack_${stamp}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    window.SR5Toast?.success(`Exported GM Prep Pack (${keyCount} module stores).`);
  }

  function importGmPrepPack(inputEl) {
    const file = inputEl?.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(ev) {
      try {
        const parsed = JSON.parse(String(ev.target.result || "{}"));
        const src = (parsed && typeof parsed.data === "object") ? parsed.data : parsed;
        let restored = 0;
        GM_PREP_KEYS.forEach(k => {
          if (src && src[k] !== undefined && src[k] !== null) {
            localStorage.setItem(k, typeof src[k] === "string" ? src[k] : JSON.stringify(src[k]));
            restored++;
          }
        });
        if (!restored) {
          window.SR5Toast?.error("No GM Prep Pack sections found in file.");
          return;
        }
        window.SR5Toast?.success(`GM Prep Pack imported (${restored} modules) - reloading workspace...`);
        setTimeout(() => { try { window.location.reload(); } catch (_) {} }, 650);
      } catch (err) {
        window.SR5Toast?.error("Could not import GM Prep Pack: " + err.message);
      }
      inputEl.value = "";
    };
    reader.readAsText(file);
  }

  function buildStatblock(format = "discord", stateArg, sheetArg) {
    const st = stateArg || AppStore.state || {};
    const sh = sheetArg || ((window.SR5Calculator && st.metatype) ? window.SR5Calculator.compute(st) : {});
    const attrs = sh.attrs || {};
    const d = sh.derived || {};
    const lim = d.limits || { Physical: 3, Mental: 3, Social: 3 };
    const aVal = (k) => attrs[k]?.total ?? attrs[k]?.base ?? 0;

    const name = st.name || "Unnamed Runner";
    const meta = sh.metatypeName || st.metatype || "Human";
    const tal = sh.talentName || st.selectedTalent || "Mundane";
    const ess = Number(sh.essence ?? 6).toFixed(2);
    const initStr = d.initiative?.display || "10 + 1d6";
    const arm = d.armor?.total ?? 0;
    const def = d.defensePool ?? 0;
    const soak = d.soakPool ?? 0;
    const pMax = d.monitors?.maxPhysical || 10;
    const sMax = d.monitors?.maxStun || 10;
    const pDmg = Number(st.damage?.physical || 0);
    const sDmg = Number(st.damage?.stun || 0);

    const attrLine = `BOD ${aVal("BOD")} | AGI ${aVal("AGI")} | REA ${aVal("REA")} | STR ${aVal("STR")} | WIL ${aVal("WIL")} | LOG ${aVal("LOG")} | INT ${aVal("INT")} | CHA ${aVal("CHA")} | EDG ${aVal("EDG")}${aVal("MAG") > 0 ? ` | MAG ${aVal("MAG")}` : ""}${aVal("RES") > 0 ? ` | RES ${aVal("RES")}` : ""}`;
    const weapons = (sh.computedWeapons || []).slice(0, 5).map(w => `${w.name} (${w.dicePool}d6 [L${w.accuracy}], DV ${w.damage}, AP ${w.ap})`);
    const skills = [...(sh.computedSkills || [])]
      .filter(s => Number(s.rating || 0) > 0)
      .sort((a, b) => Number(b.dicePool || 0) - Number(a.dicePool || 0))
      .slice(0, 8)
      .map(s => `${s.name} ${s.dicePool}d6`);
    const augs = (st.augmentations || []).slice(0, 6).map(a => `${a.name}${a.rating > 1 ? ` R${a.rating}` : ""}`);
    const spells = (sh.magic?.spells || []).slice(0, 6).map(sp => `${sp.name} (${sp.dicePool}d6)`);

    if (format === "plain") {
      return [
        `${name.toUpperCase()} (${meta} | ${tal} | ESS ${ess})`,
        `Init: ${initStr} | Defense: ${def}d6 | Armor: ${arm} | Soak: ${soak}d6`,
        `Monitors: Phys ${pDmg}/${pMax} | Stun ${sDmg}/${sMax} | Limits: P${lim.Physical} M${lim.Mental} S${lim.Social}`,
        `Attributes: ${attrLine}`,
        weapons.length ? `Weapons: ${weapons.join("; ")}` : "",
        skills.length ? `Top Skills: ${skills.join(", ")}` : "",
        augs.length ? `Augmentations: ${augs.join(", ")}` : "",
        spells.length ? `Spells: ${spells.join(", ")}` : ""
      ].filter(Boolean).join("\n");
    }

    if (format === "markdown") {
      return [
        `## ${name}`,
        `**${meta}** · *${tal}* · Essence **${ess}**`,
        ``,
        `- **Initiative:** ${initStr} | **Defense:** ${def}d6 | **Armor / Soak:** ${arm} / ${soak}d6`,
        `- **Condition Monitors:** Phys ${pDmg}/${pMax} · Stun ${sDmg}/${sMax} | **Limits:** P${lim.Physical} / M${lim.Mental} / S${lim.Social}`,
        `- **Attributes:** \`${attrLine}\``,
        weapons.length ? `- **Weapons:** ${weapons.join(" · ")}` : "",
        skills.length ? `- **Top Skills:** ${skills.join(", ")}` : "",
        augs.length ? `- **Augmentations:** ${augs.join(", ")}` : "",
        spells.length ? `- **Spells:** ${spells.join(", ")}` : ""
      ].filter(x => x !== "").join("\n");
    }

    // Discord format (compact bold + monospace block)
    return [
      `**${name}** - *${meta} | ${tal} | ESS ${ess}*`,
      "```",
      `INIT: ${initStr}   DEF: ${def}d6   ARM: ${arm}   SOAK: ${soak}d6`,
      `CM:   Phys ${pDmg}/${pMax}   Stun ${sDmg}/${sMax}   LIM: P${lim.Physical}/M${lim.Mental}/S${lim.Social}`,
      `ATTR: ${attrLine}`,
      weapons.length ? `WPN:  ${weapons.join(" | ")}` : "",
      skills.length ? `SKL:  ${skills.join(", ")}` : "",
      augs.length ? `AUG:  ${augs.join(", ")}` : "",
      spells.length ? `MAG:  ${spells.join(", ")}` : "",
      "```"
    ].filter(Boolean).join("\n");
  }

  function setStatblockFormat(fmt) {
    statblockFormat = ["discord", "markdown", "plain"].includes(fmt) ? fmt : "discord";
    const ta = document.getElementById("cn-statblock-out");
    if (ta) ta.value = buildStatblock(statblockFormat);
    ["discord", "markdown", "plain"].forEach(k => {
      const b = document.getElementById("cn-sb-btn-" + k);
      if (b) b.className = `md-chip py-0.5 px-2.5 text-xs ${statblockFormat === k ? "selected" : ""}`;
    });
  }

  function copyStatblock() {
    const ta = document.getElementById("cn-statblock-out");
    if (!ta) return;
    ta.select();
    navigator.clipboard?.writeText(ta.value).catch(() => {});
    window.SR5Toast?.success(`Copied ${statblockFormat.toUpperCase()} statblock to clipboard!`);
  }

  function downloadStatblock() {
    const txt = buildStatblock(statblockFormat);
    const ext = statblockFormat === "markdown" ? "md" : "txt";
    const blob = new Blob([txt], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    const safeName = String(AppStore.state?.name || "Runner").replace(/[^a-z0-9_-]+/gi, "_");
    a.href = URL.createObjectURL(blob);
    a.download = `${safeName}_Statblock_${statblockFormat}.${ext}`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function saveAutoSnapshot() {
    try {
      const roster = AppStore.roster || {};
      // Store lightweight metadata + active runner only (avoid duplicating full roster & storage in localStorage)
      const snap = {
        savedAt: new Date().toISOString(),
        charCount: Object.keys(roster).length,
        activeUid: AppStore.state?.uid || null,
        activeSnapshot: AppStore.state ? JSON.parse(JSON.stringify(AppStore.state)) : null
      };
      localStorage.setItem(AUTO_BACKUP_KEY, JSON.stringify(snap));
    } catch (_) {}
  }

  function exportFullCampaignBackup() {
    saveAutoSnapshot();
    const roster = AppStore.roster || {};
    const backup = {
      app: "Sixth World Nexus",
      version: "2.1",
      exportedAt: new Date().toISOString(),
      characterCount: Object.keys(roster).length,
      roster,
      activeUid: AppStore.state?.uid || null,
      storage: collectCampaignStorage(),
      gmActive: JSON.parse(localStorage.getItem(GM_ACTIVE_KEY) || "null"),
      gmEncounters: JSON.parse(localStorage.getItem(GM_ENCOUNTERS_KEY) || "{}")
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    const stamp = new Date().toISOString().slice(0, 10);
    a.href = URL.createObjectURL(blob);
    a.download = `SixthWorldNexus_Campaign_Backup_${stamp}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function importFullCampaignBackup(inputEl) {
    const file = inputEl?.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(ev) {
      try {
        const data = JSON.parse(String(ev.target.result || "{}"));
        if (!data || typeof data.roster !== "object") {
          window.SR5Toast?.error("Invalid Sixth World Nexus Campaign Backup file.");
          return;
        }
        if (window.SR5Schema?.migrateCampaignBackup) data = window.SR5Schema.migrateCampaignBackup(data); AppStore.roster = data.roster;
        if (data.storage) restoreCampaignStorage(data.storage);
        if (data.gmActive) localStorage.setItem(GM_ACTIVE_KEY, JSON.stringify(data.gmActive));
        if (data.gmEncounters) localStorage.setItem(GM_ENCOUNTERS_KEY, JSON.stringify(data.gmEncounters));
        const keys = Object.keys(AppStore.roster);
        const targetUid = (data.activeUid && AppStore.roster[data.activeUid]) ? data.activeUid : keys[0];
        if (targetUid) AppStore.loadFromRoster(targetUid);
        else AppStore.update(() => {});
        close();
        window.SR5Toast?.success(`Campaign snapshot restored (${keys.length} runners loaded).`);
      } catch (err) {
        window.SR5Toast?.error("Could not parse backup file: " + err.message);
      }
    };
    reader.readAsText(file);
  }

  function restoreAutoBackup() {
    try {
      const raw = localStorage.getItem(AUTO_BACKUP_KEY);
      if (!raw) {
        window.SR5Toast?.warn("No auto-backup snapshot found yet.");
        return;
      }
      const data = JSON.parse(raw);
      if (data.roster && typeof data.roster === "object") {
        Object.assign(AppStore.roster, data.roster);
        if (data.storage) restoreCampaignStorage(data.storage);
        const keys = Object.keys(AppStore.roster);
        const targetUid = (data.activeUid && AppStore.roster[data.activeUid]) ? data.activeUid : keys[0];
        if (targetUid) AppStore.loadFromRoster(targetUid);
        close();
        window.SR5Toast?.success(`Auto-backup restored (${keys.length} runners).`);
      } else if (data.activeSnapshot && data.activeSnapshot.uid) {
        AppStore.roster[data.activeSnapshot.uid] = data.activeSnapshot;
        AppStore.loadFromRoster(data.activeSnapshot.uid);
        close();
        window.SR5Toast?.success(`Restored active runner snapshot (${data.activeSnapshot.name || "Runner"}).`);
      }
    } catch (err) {
      window.SR5Toast?.error("Restore failed: " + err.message);
    }
  }

  // =========================================================================
  // QR SVG DOWNLOAD, QR IMAGE SCANNER & STANDALONE HTML CARD
  // =========================================================================
  function downloadQrSvg() {
    const svg = document.getElementById("cn-qr-svg");
    if (!svg) return;
    const blob = new Blob([svg.outerHTML], { type: "image/svg+xml;charset=utf-8" });
    const a = document.createElement("a");
    const safeName = String(AppStore.state?.name || "Runner").replace(/[^a-z0-9_-]+/gi, "_");
    a.href = URL.createObjectURL(blob);
    a.download = `${safeName}_QR_Sync.svg`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function scanQrImageFile(inputEl) {
    const file = inputEl?.files?.[0];
    const status = document.getElementById("cn-sync-status");
    const ta = document.getElementById("cn-sync-import-code");
    if (!file) return;
    if (!("BarcodeDetector" in window)) {
      if (status) status.textContent = "QR image scanning is not supported in this browser; paste the CN5C:/CN5: code manually.";
      return;
    }
    try {
      const bmp = await createImageBitmap(file);
      const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
      const codes = await detector.detect(bmp);
      if (!codes.length) {
        if (status) status.textContent = "No QR code detected in image.";
        return;
      }
      if (ta) ta.value = codes[0].rawValue;
      if (status) status.textContent = "QR code decoded! Click '+ Send to GM Tracker' or 'Load Runner'.";
    } catch (err) {
      if (status) status.textContent = "QR scan error: " + err.message;
    }
  }

  function exportStandaloneCardHtml() {
    const c = buildCompactCardData(true);
    const compactCode = encodePayload(buildCompactCardData(false), "CN5C:");
    const qrSvg = QRGen.toSvg(compactCode, 132);
    const attrs = c.attributes || {};
    const attrHtml = Object.entries(attrs).map(([k, v]) => {
      const val = typeof v === "object" ? (v.total ?? v.base ?? 0) : v;
      return `<div style="border:1px solid #334155;border-radius:8px;padding:8px;text-align:center;"><div style="font-size:11px;color:#94a3b8;">${k}</div><div style="font-size:18px;font-weight:700;">${val}</div></div>`;
    }).join("");
    const skillHtml = (c.topSkills || []).map(s => `<span class="pill">${s.n}: <b>${s.p}d6</b></span>`).join("");
    const docHtml = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${c.name} - SR5 Character Card</title>
<style>body{font-family:system-ui,-apple-system,sans-serif;background:#0f172a;color:#f8fafc;padding:20px;max-width:680px;margin:auto}.card{background:#1e293b;border:1px solid #334155;border-radius:16px;padding:20px}.top{display:flex;justify-content:space-between;align-items:center;gap:14px}.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:14px}.pill{display:inline-block;background:#0f172a;border:1px solid #475569;border-radius:999px;padding:4px 10px;font-size:12px;margin:4px 4px 0 0}@media print{body{background:#fff;color:#111}.card{background:#fff;border-color:#cbd5e1}.pill{background:#f8fafc;color:#111}}</style></head>
<body><div class="card"><div class="top"><div><div style="font-size:11px;letter-spacing:.08em;color:#38bdf8;font-weight:700;">SHADOWRUN 5E // RUNNER CARD</div><h1 style="margin:4px 0;">${c.name}</h1><div style="color:#cbd5e1;font-size:14px;">${c.metatype} | ${c.talent} | Essence ${c.essence.toFixed(2)}</div>
<div style="margin-top:10px;"><span class="pill">Init: ${c.init}</span><span class="pill">Armor: ${c.armor}</span><span class="pill">Phys: ${c.tracks.physDmg}/${c.tracks.physMax}</span><span class="pill">Stun: ${c.tracks.stunDmg}/${c.tracks.stunMax}</span></div></div>${qrSvg}</div>
<div class="grid">${attrHtml}</div><div style="margin-top:12px;">${skillHtml}</div></div></body></html>`;
    const blob = new Blob([docHtml], { type: "text/html;charset=utf-8" });
    const a = document.createElement("a");
    const safeName = String(c.name || "Runner").replace(/[^a-z0-9_-]+/gi, "_");
    a.href = URL.createObjectURL(blob);
    a.download = `${safeName}_Character_Card.html`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function importSyncCodeFromInput(sendDirectlyToGM = false) {
    const ta = document.getElementById("cn-sync-import-code");
    const status = document.getElementById("cn-sync-status");
    try {
      const payload = decodePayload(ta?.value || "");
      const norm = normalizeIncomingCard(payload);
      if (sendDirectlyToGM && window.SR5GMOverwatch?.addSyncedCombatant) {
        window.SR5GMOverwatch.addSyncedCombatant(norm);
        if (status) status.textContent = `Added ${norm.name} to GM Overwatch!`;
        return;
      }
      if (payload.fullState && typeof payload.fullState === "object") {
        const imported = { ...payload.fullState };
        if (!imported.uid) imported.uid = "runner_" + Date.now();
        AppStore.roster[imported.uid] = imported;
        AppStore.loadFromRoster(imported.uid);
        if (status) status.textContent = `Loaded full runner: ${imported.name || "Unnamed Runner"}`;
      } else if (norm.name && window.SR5GMOverwatch?.addSyncedCombatant) {
        window.SR5GMOverwatch.addSyncedCombatant(norm);
        if (status) status.textContent = `Compact card added to GM Overwatch: ${norm.name}`;
      } else {
        throw new Error("Unsupported sync payload.");
      }
    } catch (err) {
      if (status) status.textContent = "Import error: " + err.message;
    }
  }

  function copySyncCode(elId, label) {
    const ta = document.getElementById(elId);
    const status = document.getElementById("cn-sync-status");
    if (!ta) return;
    ta.select();
    navigator.clipboard?.writeText(ta.value).catch(() => {});
    if (status) status.textContent = `${label} copied to clipboard!`;
  }

  function ensureModalDOM() {
    if (document.getElementById("sr5-sync-modal")) return;
    const modal = document.createElement("div");
    modal.id = "sr5-sync-modal";
    modal.className = "fixed inset-0 z-50 hidden flex items-center justify-center p-4";
    modal.style.backgroundColor = "rgba(12, 14, 19, 0.84)";
    modal.innerHTML = `
      <div class="md-dialog max-w-2xl w-full max-h-[88vh] flex flex-col">
        <div class="px-5 py-4 flex items-center justify-between border-b md-divider" style="background-color: var(--md-surface-container);">
          <div>
            <span class="md-overline block">OFFLINE TABLETOP SYNC</span>
            <h3 class="md-headline">Character Card, QR Sync &amp; Backup</h3>
          </div>
          <button onclick="SR5SyncBackup.close()" class="md-btn-outlined">Close</button>
        </div>
        <div id="cn-sync-body" class="p-5 overflow-y-auto space-y-4" style="background-color: var(--md-surface);"></div>
      </div>
    `;
    document.body.appendChild(modal);
  }

  function open() {
    ensureModalDOM();
    saveAutoSnapshot();
    const fullCard = buildCompactCardData(true);
    const compactCard = buildCompactCardData(false);
    const fullCode = encodePayload(fullCard, "CN5:");
    const compactCode = encodePayload(compactCard, "CN5C:");
    const qrSvg = QRGen.toSvg(compactCode, 144);

    const autoRaw = localStorage.getItem(AUTO_BACKUP_KEY);
    let autoStamp = "Not created yet";
    let autoCount = Object.keys(AppStore.roster || {}).length;
    try {
      if (autoRaw) {
        const parsedAuto = JSON.parse(autoRaw);
        autoStamp = new Date(parsedAuto.savedAt).toLocaleString();
        if (typeof parsedAuto.charCount === "number") autoCount = parsedAuto.charCount;
      }
    } catch (_) {}

    const body = document.getElementById("cn-sync-body");
    if (body) {
      body.innerHTML = `
        <!-- CHARACTER SUMMARY CARD + REAL SCANNABLE QR CODE -->
        <div class="md-card p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div class="space-y-1.5 min-w-0 flex-1">
            <div class="text-base font-bold truncate">${fullCard.name}</div>
            <div class="md-body-sm mono">${fullCard.metatype} | ${fullCard.talent} | ESS ${fullCard.essence.toFixed(2)}</div>
            <div class="flex flex-wrap gap-1.5 mono text-xs pt-1">
              <span class="md-badge-primary px-2.5 py-0.5 font-semibold">Init ${fullCard.init}</span>
              <span class="md-badge-secondary px-2.5 py-0.5 font-semibold">Armor ${fullCard.armor}</span>
              <span class="md-badge-tertiary px-2.5 py-0.5 font-semibold">Phys ${fullCard.tracks.physDmg}/${fullCard.tracks.physMax}</span>
              <span class="md-badge-secondary px-2.5 py-0.5 font-semibold">Stun ${fullCard.tracks.stunDmg}/${fullCard.tracks.stunMax}</span>
            </div>
            <div class="flex flex-wrap gap-1.5 pt-2">
              <button onclick="SR5SyncBackup.exportStandaloneCardHtml()" data-tip="Download a standalone offline HTML character card" class="md-btn-outlined py-1 px-2.5 text-xs">Download Card (.html)</button>
              <button onclick="SR5SyncBackup.downloadQrSvg()" data-tip="Save the scannable QR code as an SVG image" class="md-btn-tonal py-1 px-2.5 text-xs">Download QR (.svg)</button>
            </div>
          </div>
          ${qrSvg}
        </div>
        <div class="md-card p-3.5 text-xs leading-relaxed" style="color: var(--md-on-surface-variant);">
          <b style="color: var(--md-on-surface);">Character Card &amp; QR:</b> Live snapshot of the active runner with an offline-generated scannable QR code encoding their combat stats (<code>CN5C:</code>) for instant tabletop transfer.
        </div>

        <!-- SHAREABLE OFFLINE SYNC CODES -->
        <div class="md-card p-4 space-y-3">
          <div class="space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <div>
                <span class="md-overline block">1A. Compact GM Combat Card Code (Short)</span>
                <span class="md-body-sm">Short <code>CN5C:</code> code containing combat stats (Init, Armor, Tracks) for fast import into GM Overwatch.</span>
              </div>
              <button onclick="SR5SyncBackup.copySyncCode('cn-sync-compact-code', 'Compact GM code')" data-tip="Copy short CN5C: combat code for GM Overwatch" class="md-btn-tonal py-1 px-3 shrink-0">Copy Short Code</button>
            </div>
            <textarea id="cn-sync-compact-code" readonly rows="2" class="md-input w-full mono text-xs">${compactCode}</textarea>
          </div>

          <div class="space-y-1.5 pt-2 border-t md-divider">
            <div class="flex items-center justify-between gap-2">
              <div>
                <span class="md-overline block">1B. Full Runner Sheet Sync Code</span>
                <span class="md-body-sm">Full <code>CN5:</code> code with complete character data so another device can load the runner into its roster.</span>
              </div>
              <button onclick="SR5SyncBackup.copySyncCode('cn-sync-export-code', 'Full runner code')" data-tip="Copy full CN5: character sheet sync code" class="md-btn-filled py-1 px-3 shrink-0">Copy Full Code</button>
            </div>
            <textarea id="cn-sync-export-code" readonly rows="2" class="md-input w-full mono text-xs">${fullCode}</textarea>
          </div>

          <div class="pt-2 border-t md-divider space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="md-overline block">2. Import Sync Code or Scan QR Image</span>
              <label data-tip="Decode a QR code image from camera or screenshot" class="md-btn-outlined py-1 px-2.5 text-xs cursor-pointer">
                <span>Scan QR Image</span>
                <input type="file" accept="image/*" capture="environment" onchange="SR5SyncBackup.scanQrImageFile(this)" class="hidden" />
              </label>
            </div>
            <textarea id="cn-sync-import-code" rows="2" placeholder="Paste CN5:... or CN5C:... code here, or scan a QR image above..." class="md-input w-full mono text-xs"></textarea>
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span id="cn-sync-status" class="md-body-sm mono"></span>
              <div class="flex gap-2">
                <button onclick="SR5SyncBackup.importSyncCodeFromInput(true)" data-tip="Add or update combatant directly in GM Overwatch" class="md-btn-outlined py-1.5 px-3">+ Send to GM Tracker</button>
                <button onclick="SR5SyncBackup.importSyncCodeFromInput(false)" data-tip="Save runner to roster and open as active character" class="md-btn-tonal py-1.5 px-3">Load Runner</button>
              </div>
            </div>
          </div>
        </div>

        <!-- FULL CAMPAIGN SNAPSHOT & AUTO-BACKUP -->
        <div class="md-card p-4 space-y-3">
          <div>
            <span class="md-overline block">3. Full Campaign Snapshot &amp; Auto-Backup</span>
            <div class="md-body-sm mt-1">Save or restore the entire campaign (${autoCount} roster runners + GM encounters &amp; campaign logs). Last local auto-snapshot: <b class="mono">${autoStamp}</b></div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button onclick="SR5SyncBackup.exportFullCampaignBackup()" data-tip="Download full campaign backup (.json) to disk" class="md-btn-filled w-full">Export Campaign (.json)</button>
            <label data-tip="Restore campaign from a saved .json backup file" class="md-btn-tonal w-full cursor-pointer">
              <span>Restore Campaign File</span>
              <input type="file" accept=".json" onchange="SR5SyncBackup.importFullCampaignBackup(this)" class="hidden" />
            </label>
            <button onclick="SR5SyncBackup.restoreAutoBackup()" data-tip="Restore latest automatic snapshot from browser storage" class="md-btn-outlined w-full">Restore Auto-Backup</button>
          </div>
          <div class="pt-2 border-t md-divider grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button onclick="SR5SyncBackup.exportGmPrepPack()" data-tip="Export Missions, Map Library, Locations, Hosts, Dossiers, NPCs &amp; Journal (.json)" class="md-btn-tonal w-full">Export GM Prep Pack (.json)</button>
            <label data-tip="Import a shared GM Prep Pack (.json)" class="md-btn-outlined w-full cursor-pointer">
              <span>Import GM Prep Pack (.json)</span>
              <input type="file" accept=".json" onchange="SR5SyncBackup.importGmPrepPack(this)" class="hidden" />
            </label>
          </div>
        </div>

        <!-- 4. PLAIN-TEXT / MARKDOWN / DISCORD STATBLOCK EXPORT -->
        <div class="md-card p-4 space-y-2.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span class="md-overline block">4. Plain-Text / Markdown / Discord Statblock</span>
              <span class="md-body-sm">Instant chat &amp; forum-ready statblock for the active runner.</span>
            </div>
            <div class="flex flex-wrap gap-1.5">
              <button type="button" id="cn-sb-btn-discord" onclick="SR5SyncBackup.setStatblockFormat('discord')" class="md-chip py-0.5 px-2.5 text-xs ${statblockFormat === 'discord' ? 'selected' : ''}">Discord</button>
              <button type="button" id="cn-sb-btn-markdown" onclick="SR5SyncBackup.setStatblockFormat('markdown')" class="md-chip py-0.5 px-2.5 text-xs ${statblockFormat === 'markdown' ? 'selected' : ''}">Markdown</button>
              <button type="button" id="cn-sb-btn-plain" onclick="SR5SyncBackup.setStatblockFormat('plain')" class="md-chip py-0.5 px-2.5 text-xs ${statblockFormat === 'plain' ? 'selected' : ''}">Plain Text</button>
            </div>
          </div>
          <textarea id="cn-statblock-out" readonly rows="6" class="md-input w-full mono text-xs">${(window.escHtml || (s => String(s ?? "")))(buildStatblock(statblockFormat))}</textarea>
          <div class="flex flex-wrap justify-end gap-2">
            <button type="button" onclick="SR5SyncBackup.downloadStatblock()" class="md-btn-outlined py-1.5 px-3 text-xs">Download (.txt / .md)</button>
            <button type="button" onclick="SR5SyncBackup.copyStatblock()" class="md-btn-filled py-1.5 px-3 text-xs">Copy Statblock</button>
          </div>
        </div>
      `;
    }
    document.getElementById("sr5-sync-modal")?.classList.remove("hidden");
  }

  function close() {
    document.getElementById("sr5-sync-modal")?.classList.add("hidden");
  }

  return {
    open,
    close,
    exportStandaloneCardHtml,
    downloadQrSvg,
    scanQrImageFile,
    copySyncCode,
    importSyncCodeFromInput,
    exportFullCampaignBackup,
    importFullCampaignBackup,
    collectCampaignStorage,
    restoreCampaignStorage,
    restoreAutoBackup,
    saveAutoSnapshot,
    exportGmPrepPack,
    importGmPrepPack,
    buildStatblock,
    setStatblockFormat,
    copyStatblock,
    downloadStatblock
  };
})();
