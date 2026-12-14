/**
 * SIXTH WORLD NEXUS UI - MATRIX HOST ORTHOGONAL MINDMAP RENDERER
 * Pure stateless SVG mindmap layout, topological sorting, orthogonal cables & 5px arc bridges.
 * Exposed globally on window.SR5HostMindmap (loaded before ui/gm_host_builder.js).
 */
window.SR5HostMindmap = (function() {
  const esc = (s) => (window.escHtml
    ? window.escHtml(s)
    : String(s ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;"));

  function renderNodeLegend() {
    return `
      <div class="swn-map-legend mono">
        <span class="swn-map-legend-title">Legend:</span>
        <span class="swn-map-legend-item"><svg width="15" height="15" viewBox="0 0 16 16"><polygon points="5,1 11,1 15,5 15,11 11,15 5,15 1,11 1,5" fill="#0B5C6E" stroke="#7AD4E6" stroke-width="1.4"/></svg><span>Host Core</span></span>
        <span class="swn-map-legend-item"><svg width="17" height="14" viewBox="0 0 18 14"><polygon points="4,1 14,1 17,7 14,13 4,13 1,7" fill="#292D36" stroke="#7AD4E6" stroke-width="1.4"/></svg><span>Subsystem</span></span>
        <span class="swn-map-legend-item"><svg width="17" height="14" viewBox="0 0 18 14"><rect x="1" y="2" width="16" height="10" rx="3" fill="#1F2229" stroke="#B4CBD6" stroke-width="1.4"/></svg><span>Slaved Device</span></span>
        <span class="swn-map-legend-item"><svg width="15" height="15" viewBox="0 0 16 16"><polygon points="2,1 11,1 14,4 14,15 2,15" fill="#1F2229" stroke="#F0C06E" stroke-width="1.4"/></svg><span>Paydata File</span></span>
        <span class="swn-map-legend-item"><svg width="17" height="14" viewBox="0 0 18 14"><polygon points="9,1 17,7 9,13 1,7" fill="#292D36" stroke="#FFB4AB" stroke-width="1.4"/></svg><span>IC Queue</span></span>
        <span class="swn-map-legend-item"><svg width="17" height="14" viewBox="0 0 18 14"><polygon points="4,2 17,2 14,12 1,12" fill="#004E5C" stroke="#7AD4E6" stroke-width="1.4"/></svg><span>Sub-Host</span></span>
      </div>
    `;
  }

  function renderNodeSvg(h, opts) {
    const o = opts || {};
    const hosts = Array.isArray(o.hosts) ? o.hosts : [];
    const selectedNode = o.selectedNode || null;

    const subs   = h.subsystems || [];
    const devs   = h.slavedDevices || [];
    const files  = h.paydataFiles || [];
    const ics    = h.icQueue || [];
    const linked = (h.linkedHostIds || []).map(id => hosts.find(x => x.id === id)).filter(Boolean);
    const hasMarkedSlave = devs.some(d => d.status === "Marked");

    const trim = (s, n) => {
      const str = String(s || "");
      return str.length > n ? str.slice(0, n - 1) + "\u2026" : str;
    };
    const statusColor = (st) => st === "Online" ? "#7AD4E6" : (st === "Marked" ? "#F0C06E" : "#FFB4AB");

    const subOrderMap = new Map(subs.map((s, idx) => [s.id, idx]));
    const midSubIdx = Math.ceil(subs.length / 2);

    const orderedDevs = devs.map((d, origIdx) => ({ d, origIdx })).sort((a, b) => {
      const ia = subOrderMap.has(a.d.subsystemId) ? subOrderMap.get(a.d.subsystemId) : -1;
      const ib = subOrderMap.has(b.d.subsystemId) ? subOrderMap.get(b.d.subsystemId) : -1;
      return ia - ib || a.origIdx - b.origIdx;
    });

    const fileTier = (f) => {
      if (!subOrderMap.has(f.subsystemId)) return 1;
      return subOrderMap.get(f.subsystemId) < midSubIdx ? 0 : 2;
    };
    const orderedFiles = files.map((f, origIdx) => ({ f, origIdx })).sort((a, b) => {
      const ta = fileTier(a.f), tb = fileTier(b.f);
      if (ta !== tb) return ta - tb;
      const ia = subOrderMap.has(a.f.subsystemId) ? subOrderMap.get(a.f.subsystemId) : 0;
      const ib = subOrderMap.has(b.f.subsystemId) ? subOrderMap.get(b.f.subsystemId) : 0;
      return ia - ib || a.origIdx - b.origIdx;
    });

    const coreDirectDevCount = orderedDevs.filter(x => !subOrderMap.has(x.d.subsystemId)).length;
    const upperSubFileCount  = orderedFiles.filter(x => fileTier(x.f) === 0).length;
    const lowerSubFileCount  = orderedFiles.filter(x => fileTier(x.f) === 2).length;
    const coreFileCount      = orderedFiles.filter(x => fileTier(x.f) === 1).length;

    const devX = 16, devW = 176;
    const leftGapW = Math.max(46, 20 + orderedDevs.length * 8);
    const subX = devX + devW + leftGapW, subW = 154;
    const midLeftGapW = Math.max(58, 26 + (subs.length + upperSubFileCount + lowerSubFileCount) * 8);
    const coreX = subX + subW + midLeftGapW, coreW = 168, coreH = 104;
    const midRightGapW = Math.max(66, 26 + orderedFiles.length * 9);
    const fileX = coreX + coreW + midRightGapW, fileW = 246;

    const topLanesCount = coreDirectDevCount + upperSubFileCount;
    const topCorridorH = Math.max(38, 22 + topLanesCount * 11);
    const lowerCorridorH = lowerSubFileCount > 0 ? (18 + lowerSubFileCount * 11) : 0;

    const rowCount = Math.max(3, subs.length, orderedDevs.length, orderedFiles.length);
    const contentTopY = topCorridorH + 26;
    const bandH = Math.max(185, rowCount * 46);
    const coreY = Math.round(contentTopY + bandH / 2 - coreH / 2);
    const coreCx = coreX + coreW / 2;
    const coreCy = coreY + coreH / 2;

    const lowerCorridorTop = contentTopY + bandH + 12;
    const hasBottomRow = ics.length > 0 || linked.length > 0;
    const bottomY = lowerCorridorTop + lowerCorridorH + 46;
    const totalH = hasBottomRow ? (bottomY + 56) : (lowerCorridorTop + lowerCorridorH + 20);

    const icAreaEnd = ics.length > 0 ? (20 + ics.length * 116) : 0;
    const linkStartX = Math.max(coreX + coreW + 16, icAreaEnd + 28);
    const linkAreaEnd = linked.length > 0 ? (linkStartX + linked.length * 162 + 16) : 0;
    const totalW = Math.max(fileX + fileW + 20, linkAreaEnd, icAreaEnd + 24);

    const cables = [];
    let cableSeq = 0;
    function addCable(pts, style) {
      const segs = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
        if (x1 === x2 && y1 === y2) continue;
        segs.push({ x1, y1, x2, y2, orient: y1 === y2 ? "H" : "V" });
      }
      cables.push({ id: ++cableSeq, pts, segs, style });
    }

    const subAnchors = {};
    const subSpacing = Math.max(48, Math.floor(bandH / Math.max(1, subs.length)));
    subs.forEach((s, i) => {
      const y = contentTopY + i * subSpacing;
      subAnchors[s.id] = { y, cy: y + 17, s, idx: i };
    });

    const subNodesSvg = subs.map((s, i) => {
      const a = subAnchors[s.id];
      const isSel = selectedNode?.type === "sub" && selectedNode.idx === i;
      const hasMarkedChild = devs.some(d => d.subsystemId === s.id && d.status === "Marked");
      const col = hasMarkedChild ? "#F0C06E" : statusColor(s.status);
      const secTag = s.linkedSec ? ` [${s.linkedSec.slice(0, 4).toUpperCase()}]` : "";
      const dmgTag = s.matrixDmg > 0 ? ` !${s.matrixDmg}` : "";
      const hBox = 34;
      const pts = `${subX + 12},${a.y} ${subX + subW - 12},${a.y} ${subX + subW},${a.cy} ${subX + subW - 12},${a.y + hBox} ${subX + 12},${a.y + hBox} ${subX},${a.cy}`;
      const targetY = coreCy + (i - (subs.length - 1) / 2) * Math.min(16, Math.floor(64 / Math.max(1, subs.length)));
      const laneX = coreX - 14 - (subs.length - 1 - i) * 8;
      addCable(
        [[subX + subW, a.cy], [laneX, a.cy], [laneX, targetY], [coreX, targetY]],
        { stroke: col, opacity: (isSel || hasMarkedChild) ? "1" : "0.78", width: (isSel || hasMarkedChild) ? "2.4" : "1.6", dash: "" }
      );
      return `
        <g data-swn-node="sub_${i}" class="cursor-pointer ${isSel ? 'is-selected' : ''}" onclick="SR5GMHostBuilder.selectNode('sub', ${i})">
          <polygon points="${pts}" fill="${isSel ? '#0B5C6E' : '#292D36'}" stroke="${isSel ? '#FFFFFF' : col}" stroke-width="${isSel ? '2.2' : '1.5'}" />
          <text x="${subX + subW / 2}" y="${a.y + 15}" text-anchor="middle" fill="#FFFFFF" font-size="10" font-family="sans-serif" font-weight="bold">${esc(trim(s.name, 16))}</text>
          <text x="${subX + subW / 2}" y="${a.y + 27}" text-anchor="middle" fill="${col}" font-size="8.8" font-family="monospace">${esc(s.status.toUpperCase())}${esc(secTag)}${esc(dmgTag)}</text>
        </g>
      `;
    }).join("");

    let coreDevLane = 0;
    const devNodesSvg = orderedDevs.map(({ d, origIdx }, pos) => {
      const y = contentTopY + pos * 44;
      const cy = y + 15;
      const isSel = selectedNode?.type === "dev" && selectedNode.idx === origIdx;
      const col = statusColor(d.status);
      const tgtSub = subAnchors[d.subsystemId];
      const busX = devX + devW + 12 + pos * 8;
      if (tgtSub) {
        addCable(
          [[devX + devW, cy], [busX, cy], [busX, tgtSub.cy], [subX, tgtSub.cy]],
          { stroke: col, opacity: (isSel || d.status === "Marked") ? "1" : "0.75", width: d.status === "Marked" ? "2.4" : "1.5", dash: "5 3" }
        );
      } else {
        const laneY = 16 + coreDevLane * 11;
        const entryX = coreX + 26 + coreDevLane * 12;
        coreDevLane++;
        addCable(
          [[devX + devW, cy], [busX, cy], [busX, laneY], [entryX, laneY], [entryX, coreY]],
          { stroke: col, opacity: (isSel || d.status === "Marked") ? "1" : "0.75", width: d.status === "Marked" ? "2.4" : "1.5", dash: "5 3" }
        );
      }
      return `
        <g data-swn-node="dev_${origIdx}" class="cursor-pointer ${isSel ? 'is-selected' : ''}" onclick="SR5GMHostBuilder.selectNode('dev', ${origIdx})">
          <rect x="${devX}" y="${y}" width="${devW}" height="30" rx="7" fill="${isSel ? '#0B5C6E' : '#1F2229'}" stroke="${isSel ? '#FFFFFF' : col}" stroke-width="${isSel ? '2.2' : '1.3'}" />
          <text x="${devX + 8}" y="${y + 19}" fill="#E2E2E9" font-size="10" font-family="monospace">${esc(trim(d.name, 20))}${d.matrixDmg > 0 ? ' !' + d.matrixDmg : ''}</text>
        </g>
      `;
    }).join("");

    let upperLane = 0;
    let lowerLane = 0;
    let coreFileLane = 0;
    const fileNodesSvg = orderedFiles.map(({ f, origIdx }, pos) => {
      const y = contentTopY + pos * 44;
      const cy = y + 15;
      const hBox = 30;
      const isSel = selectedNode?.type === "file" && selectedNode.idx === origIdx;
      const col = f.status === "Stolen" ? "#FFB4AB" : (f.dataBomb > 0 ? "#FFB4AB" : "#F0C06E");
      const tgtSub = subAnchors[f.subsystemId];
      const tier = fileTier(f);

      if (tgtSub && tier === 0) {
        const laneY = 16 + (coreDirectDevCount + upperLane) * 11;
        const leftUpX = subX + subW + 10 + upperLane * 8;
        const rightDropX = fileX - 14 - upperLane * 9;
        upperLane++;
        addCable(
          [[subX + subW, tgtSub.cy], [leftUpX, tgtSub.cy], [leftUpX, laneY], [rightDropX, laneY], [rightDropX, cy], [fileX, cy]],
          { stroke: col, opacity: isSel ? "1" : "0.78", width: isSel ? "2.2" : "1.5", dash: "" }
        );
      } else if (tgtSub && tier === 2) {
        const laneY = lowerCorridorTop + 8 + lowerLane * 11;
        const leftDnX = subX + subW + 10 + (upperSubFileCount + lowerLane) * 8;
        const rightUpX = fileX - 14 - (upperSubFileCount + coreFileCount + lowerLane) * 9;
        lowerLane++;
        addCable(
          [[subX + subW, tgtSub.cy], [leftDnX, tgtSub.cy], [leftDnX, laneY], [rightUpX, laneY], [rightUpX, cy], [fileX, cy]],
          { stroke: col, opacity: isSel ? "1" : "0.78", width: isSel ? "2.2" : "1.5", dash: "" }
        );
      } else {
        const startY = coreCy + (coreFileLane - (coreFileCount - 1) / 2) * Math.min(16, Math.floor(60 / Math.max(1, coreFileCount)));
        const midX = coreX + coreW + 16 + coreFileLane * 9;
        coreFileLane++;
        addCable(
          [[coreX + coreW, startY], [midX, startY], [midX, cy], [fileX, cy]],
          { stroke: col, opacity: isSel ? "1" : "0.78", width: isSel ? "2.2" : "1.5", dash: "" }
        );
      }

      const pts = `${fileX},${y} ${fileX + fileW - 11},${y} ${fileX + fileW},${y + 11} ${fileX + fileW},${y + hBox} ${fileX},${y + hBox}`;
      const fold = `M ${fileX + fileW - 11} ${y} V ${y + 11} H ${fileX + fileW}`;
      return `
        <g data-swn-node="file_${origIdx}" class="cursor-pointer ${isSel ? 'is-selected' : ''}" onclick="SR5GMHostBuilder.selectNode('file', ${origIdx})">
          <polygon points="${pts}" fill="${isSel ? '#5C4200' : '#1F2229'}" stroke="${isSel ? '#FFFFFF' : col}" stroke-width="${isSel ? '2.2' : '1.4'}" />
          <path d="${fold}" fill="none" stroke="${col}" stroke-width="1.2" />
          <text x="${fileX + 10}" y="${y + 19}" fill="#E2E2E9" font-size="10" font-family="monospace">${esc(trim(f.name, 23))}${f.dataBomb > 0 ? ' [B' + f.dataBomb + ']' : ''}</text>
        </g>
      `;
    }).join("");

    const icBusY = bottomY - 18;
    const icTrunkX = coreCx - 26;
    let icNodesSvg = "";
    if (ics.length > 0) {
      const firstIcCx = 20 + 54;
      const lastIcCx  = 20 + (ics.length - 1) * 116 + 54;
      const busMinX = Math.min(icTrunkX, firstIcCx);
      const busMaxX = Math.max(icTrunkX, lastIcCx);
      addCable([[icTrunkX, coreY + coreH], [icTrunkX, icBusY]], { stroke: "#FFB4AB", opacity: "0.65", width: "1.6", dash: "" });
      addCable([[busMinX, icBusY], [busMaxX, icBusY]], { stroke: "#FFB4AB", opacity: "0.65", width: "1.6", dash: "" });
      icNodesSvg = ics.map((ic, i) => {
        const x = 20 + i * 116, w = 108, hBox = 32;
        const cx = x + w / 2, cy = bottomY + hBox / 2;
        const isSel = selectedNode?.type === "ic" && selectedNode.idx === i;
        const pts = `${x + 12},${bottomY} ${x + w - 12},${bottomY} ${x + w},${cy} ${x + w - 12},${bottomY + hBox} ${x + 12},${bottomY + hBox} ${x},${cy}`;
        addCable([[cx, icBusY], [cx, bottomY]], { stroke: "#FFB4AB", opacity: isSel ? "1" : "0.65", width: isSel ? "2.2" : "1.5", dash: "" });
        return `
          <g data-swn-node="ic_${i}" class="cursor-pointer ${isSel ? 'is-selected' : ''}" onclick="SR5GMHostBuilder.selectNode('ic', ${i})">
            <polygon points="${pts}" fill="${isSel ? '#8C1D18' : '#292D36'}" stroke="${isSel ? '#FFFFFF' : '#FFB4AB'}" stroke-width="${isSel ? '2.2' : '1.4'}" />
            <text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="#FFEAE8" font-size="9.5" font-family="monospace" font-weight="bold">#${i + 1} ${esc(trim(ic.replace(" IC", ""), 9))}</text>
          </g>
        `;
      }).join("");
    }

    let linkedNodesSvg = "";
    if (linked.length > 0) {
      const linkTrunkX = coreCx + 26;
      const firstLCx = linkStartX + 76;
      const lastLCx  = linkStartX + (linked.length - 1) * 162 + 76;
      const busMinX = Math.min(linkTrunkX, firstLCx);
      const busMaxX = Math.max(linkTrunkX, lastLCx);
      addCable([[linkTrunkX, coreY + coreH], [linkTrunkX, icBusY]], { stroke: "#7AD4E6", opacity: "0.82", width: "1.8", dash: "6 3" });
      addCable([[busMinX, icBusY], [busMaxX, icBusY]], { stroke: "#7AD4E6", opacity: "0.82", width: "1.8", dash: "6 3" });
      linkedNodesSvg = linked.map((lh, i) => {
        const x = linkStartX + i * 162, w = 152, hBox = 32;
        const cx = x + w / 2, cy = bottomY + hBox / 2;
        const pts = `${x + 12},${bottomY} ${x + w},${bottomY} ${x + w - 12},${bottomY + hBox} ${x},${bottomY + hBox}`;
        addCable([[cx, icBusY], [cx, bottomY]], { stroke: "#7AD4E6", opacity: "0.82", width: "1.8", dash: "6 3" });
        return `
          <g data-swn-node="link_${i}" class="cursor-pointer" onclick="SR5GMHostBuilder.jumpToLinkedHost('${esc(lh.id)}')">
            <polygon points="${pts}" fill="#004E5C" stroke="#7AD4E6" stroke-width="1.8" />
            <text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="#E6FAFF" font-size="9.5" font-family="monospace" font-weight="bold">&rarr; ${esc(trim(lh.name, 12))} (R${lh.rating})</text>
          </g>
        `;
      }).join("");
    }

    const allVSegs = [];
    for (const c of cables) {
      for (const s of c.segs) {
        if (s.orient === "V") {
          allVSegs.push({ cableId: c.id, x: s.x1, yMin: Math.min(s.y1, s.y2), yMax: Math.max(s.y1, s.y2) });
        }
      }
    }

    const cablesSvg = cables.map(c => {
      if (!c.pts.length) return "";
      let d = `M ${c.pts[0][0]} ${c.pts[0][1]}`;
      for (const s of c.segs) {
        if (s.orient === "V") {
          d += ` V ${s.y2}`;
        } else {
          const dir = s.x2 >= s.x1 ? 1 : -1;
          const xLo = Math.min(s.x1, s.x2);
          const xHi = Math.max(s.x1, s.x2);
          const jumps = [];
          for (const v of allVSegs) {
            if (v.cableId === c.id) continue;
            if (v.x > xLo + 7 && v.x < xHi - 7 && s.y1 > v.yMin + 2 && s.y1 < v.yMax - 2) {
              jumps.push(v.x);
            }
          }
          jumps.sort((a, b) => dir > 0 ? a - b : b - a);
          const cleanJumps = [];
          for (const jx of jumps) {
            if (!cleanJumps.length || Math.abs(jx - cleanJumps[cleanJumps.length - 1]) >= 12) {
              cleanJumps.push(jx);
            }
          }
          for (const jx of cleanJumps) {
            if (dir > 0) d += ` H ${jx - 5} A 5 5 0 0 1 ${jx + 5} ${s.y1}`;
            else d += ` H ${jx + 5} A 5 5 0 0 0 ${jx - 5} ${s.y1}`;
          }
          d += ` H ${s.x2}`;
        }
      }
      const dashAttr = c.style.dash ? ` stroke-dasharray="${c.style.dash}"` : "";
      return `<path d="${d}" fill="none" stroke="${c.style.stroke}" stroke-opacity="${c.style.opacity}" stroke-width="${c.style.width}"${dashAttr} stroke-linejoin="miter" />`;
    }).join("");

    const octCut = 18;
    const corePts = [
      `${coreX + octCut},${coreY}`,
      `${coreX + coreW - octCut},${coreY}`,
      `${coreX + coreW},${coreY + octCut}`,
      `${coreX + coreW},${coreY + coreH - octCut}`,
      `${coreX + coreW - octCut},${coreY + coreH}`,
      `${coreX + octCut},${coreY + coreH}`,
      `${coreX},${coreY + coreH - octCut}`,
      `${coreX},${coreY + octCut}`
    ].join(" ");

    const pillLabel = (cx, y, txt, col) => {
      const pw = Math.max(96, txt.length * 6.8 + 16);
      return `<g><rect x="${Math.round(cx - pw / 2)}" y="${y - 12}" width="${Math.round(pw)}" height="16" rx="8" fill="#191C22" stroke="${col}" stroke-opacity="0.4" stroke-width="1" /><text x="${cx}" y="${y - 1}" text-anchor="middle" fill="${col}" font-size="9.5" font-family="monospace" font-weight="bold">${txt}</text></g>`;
    };

    const innerSvg = `
      ${cablesSvg}
      ${devs.length > 0 ? pillLabel(devX + devW / 2, contentTopY - 8, `SLAVED DEVICES (${devs.length})`, "#B4CBD6") : ""}
      ${subs.length > 0 ? pillLabel(subX + subW / 2, contentTopY - 8, `SUBSYSTEMS (${subs.length})`, "#7AD4E6") : ""}
      ${files.length > 0 ? pillLabel(fileX + fileW / 2, contentTopY - 8, `PAYDATA FILES (${files.length})`, "#F0C06E") : ""}
      ${ics.length > 0 ? pillLabel(76, bottomY - 26, `IC QUEUE (${ics.length})`, "#FFB4AB") : ""}
      ${linked.length > 0 ? pillLabel(linkStartX + 76, bottomY - 26, `SUB-HOSTS (${linked.length})`, "#7AD4E6") : ""}

      ${subNodesSvg}
      ${devNodesSvg}
      ${fileNodesSvg}
      ${icNodesSvg}
      ${linkedNodesSvg}

      <g data-swn-node="core">
        <polygon points="${corePts}" fill="#0B5C6E" stroke="${hasMarkedSlave ? '#F0C06E' : '#7AD4E6'}" stroke-width="${hasMarkedSlave ? '3' : '2.2'}" />
        <text x="${coreCx}" y="${coreY + 22}" text-anchor="middle" fill="#E6FAFF" font-size="10" font-family="monospace" font-weight="bold">HOST CORE // R${h.rating}</text>
        <text x="${coreCx}" y="${coreY + 42}" text-anchor="middle" fill="#FFFFFF" font-size="11.5" font-family="sans-serif" font-weight="bold">${esc(trim(h.name, 17))}</text>
        <text x="${coreCx}" y="${coreY + 61}" text-anchor="middle" fill="#B8EEFA" font-size="10.5" font-family="monospace">A:${h.asdf.attack} S:${h.asdf.sleaze} D:${h.asdf.dataProc} F:${h.asdf.firewall}</text>
        <text x="${coreCx}" y="${coreY + 78}" text-anchor="middle" fill="#FFE09E" font-size="9.5" font-family="monospace">IC ${h.rating * 2}d6 | WAN ${h.rating + h.asdf.firewall}d6</text>
        ${hasMarkedSlave ? `<text x="${coreCx}" y="${coreY + 94}" text-anchor="middle" fill="#F0C06E" font-size="9.5" font-family="monospace" font-weight="bold">! WAN MARK ON HOST !</text>` : `<text x="${coreCx}" y="${coreY + 94}" text-anchor="middle" fill="#B8EEFA" font-size="9" font-family="monospace">Dynamic Channel Map</text>`}
      </g>
    `;

    const canvasId = "swn-host-mindmap";
    if (window.SR5SvgCanvas) {
      setTimeout(() => window.SR5SvgCanvas.mount(canvasId), 0);
      return `
        <div class="space-y-2">
          ${renderNodeLegend()}
          ${window.SR5SvgCanvas.renderShell(canvasId, innerSvg, {
            title: `Matrix Host Map // ${h.name} (Drag anywhere to pan, wheel to zoom)`,
            height: 400,
            contentWidth: totalW,
            contentHeight: totalH
          })}
        </div>
      `;
    }
    return `
      <div class="space-y-2">
        ${renderNodeLegend()}
        <svg viewBox="0 0 ${totalW} ${totalH}" class="w-full h-auto rounded-xl select-none" style="background-color: var(--md-surface-container-lowest); border: 1px solid var(--md-outline-variant);" role="img" aria-label="Matrix Host Architecture Map">${innerSvg}</svg>
      </div>
    `;
  }

  return { renderNodeLegend, renderNodeSvg };
})();