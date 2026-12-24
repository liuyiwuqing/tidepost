"use strict";
(() => {
  // src/levels.ts
  var levels = [
    {
      name: "风帆湾·启航",
      rows: ["S.M..", ".....", ".....", ".....", "....H"],
      par: 2,
      limit: 5
    },
    {
      name: "风帆湾·双邮",
      rows: ["S.M..", ".....", "..#..", ".....", "...MH"],
      par: 4,
      limit: 7
    },
    {
      name: "风帆湾·绕礁",
      rows: ["S...M", ".###.", ".....", ".###.", "H...M"],
      par: 3,
      limit: 6
    },
    {
      name: "风帆湾·顺序",
      rows: ["S..M.", ".....", "..#..", ".....", "M...H"],
      par: 4,
      limit: 7
    },
    {
      name: "浮灯港·涨门初见",
      rows: ["S.#..", "..#..", "..AM.", "#....", "..#.H"],
      par: 4,
      limit: 7
    },
    {
      name: "浮灯港·退门初见",
      rows: ["S.#..", "..#..", "..BM.", "#....", "..#.H"],
      par: 3,
      limit: 6
    },
    {
      name: "浮灯港·潮门内湾",
      rows: ["S.#..M", "..#...", "..A...", "#.#...", "..#.#.", "..#..H"],
      par: 5,
      limit: 8
    },
    {
      name: "浮灯港·退汐回廊",
      rows: ["S..#..", "...#M.", "...#..", "...B..", "#..#..", "...#MH"],
      par: 6,
      limit: 9
    },
    {
      name: "双汐群岛·穿塔水道",
      rows: ["SMM.#..", ".##.##.", "...H..M", "##A#B##", ".......", ".##.##.", "......."],
      par: 6,
      limit: 9
    },
    {
      name: "双汐群岛·门礁泊位",
      rows: ["S.M....", ".#####.", "..B#...", "#......", ".##A##.", ".......", "M.....H"],
      par: 4,
      limit: 7
    },
    {
      name: "双汐群岛·逆岸灯塔",
      rows: ["M....H", ".####.", "..A...", ".B###.", "......", "S.M..."],
      par: 4,
      limit: 7
    },
    {
      name: "双汐群岛·双汐终章",
      rows: ["S.#.#..", "..#.#..", "..A.B.M", "#.#.#..", "..#.#..", "..#.#..", "..#.#MH"],
      par: 7,
      limit: 10
    }
  ];

  // src/core.ts
  var DIRS = ["up", "right", "down", "left"];
  var VEC = {
    up: [-1, 0],
    right: [0, 1],
    down: [1, 0],
    left: [0, -1]
  };
  function levelAt(level) {
    if (!Number.isInteger(level) || level < 0 || level >= levels.length) {
      throw new RangeError("invalid level");
    }
    return levels[level];
  }
  function colsOf(level) {
    return level.rows[0].length;
  }
  function flatOf(level) {
    return level.rows.join("");
  }
  function charAt(level, index) {
    return flatOf(level)[index];
  }
  function slideTo(level, from, d, tide) {
    const cols = colsOf(level);
    const rowsCount = level.rows.length;
    const [dr, dc] = VEC[d];
    let r = Math.floor(from / cols);
    let c = from % cols;
    let cur = from;
    for (; ; ) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= rowsCount || nc < 0 || nc >= cols) break;
      const ch = level.rows[nr][nc];
      if (ch === "#") break;
      if (ch === "A" && tide !== "high") break;
      if (ch === "B" && tide !== "low") break;
      r = nr;
      c = nc;
      cur = nr * cols + nc;
    }
    return cur;
  }
  function pathBetween(level, from, to, d) {
    const cols = colsOf(level);
    const [dr, dc] = VEC[d];
    const out = [];
    let r = Math.floor(from / cols);
    let c = from % cols;
    for (; ; ) {
      out.push(r * cols + c);
      if (r * cols + c === to) break;
      r += dr;
      c += dc;
    }
    return out;
  }
  function hasLegalMove(level, boat, tide) {
    for (const d of DIRS) {
      if (slideTo(level, boat, d, tide) !== boat) return true;
    }
    return false;
  }
  function unlockedFrom(best) {
    let u = 0;
    while (u < levels.length - 1 && best[u] > 0) u++;
    return u;
  }
  function defaultSave() {
    return { v: 1, best: levels.map(() => 0), active: null, muted: false };
  }
  function stampsFor(level, moves) {
    const l = levelAt(level);
    if (!Number.isInteger(moves) || moves <= 0) return 0;
    if (moves === l.par) return 3;
    if (moves === l.par + 1) return 2;
    return 1;
  }
  function start(level) {
    const l = levelAt(level);
    const flat = flatOf(l);
    const boat = flat.indexOf("S");
    const remaining = [];
    for (let i = 0; i < flat.length; i++) {
      if (flat[i] === "M") remaining.push(i);
    }
    return { level, boat, remaining, tide: "high", moves: [], phase: "playing", stamps: 0 };
  }
  function move(s, d) {
    if (s.phase !== "playing") return s;
    if (!DIRS.includes(d)) return s;
    const level = levelAt(s.level);
    const target = slideTo(level, s.boat, d, s.tide);
    if (target === s.boat) return s;
    const delivered = new Set(pathBetween(level, s.boat, target, d));
    const remaining = s.remaining.filter((i) => !delivered.has(i));
    const moves = [...s.moves, d];
    const tide = s.tide === "high" ? "low" : "high";
    if (remaining.length === 0 && charAt(level, target) === "H") {
      return { ...s, boat: target, remaining, tide, moves, phase: "won", stamps: stampsFor(s.level, moves.length) };
    }
    if (moves.length >= level.limit || !hasLegalMove(level, target, tide)) {
      return { ...s, boat: target, remaining, tide, moves, phase: "lost", stamps: 0 };
    }
    return { ...s, boat: target, remaining, tide, moves, phase: "playing", stamps: 0 };
  }
  function undo(s) {
    if (s.phase === "won" || s.moves.length === 0) return s;
    let cur = start(s.level);
    for (let i = 0; i < s.moves.length - 1; i++) {
      cur = move(cur, s.moves[i]);
    }
    return cur;
  }
  function unlocked(save) {
    return unlockedFrom(save.best);
  }
  function record(save, s) {
    if (s === null) return { ...save, active: null };
    if (s.level > unlocked(save)) return save;
    if (s.phase === "won") {
      const best = save.best.slice();
      const prev = best[s.level];
      if (prev === 0 || s.moves.length < prev) best[s.level] = s.moves.length;
      return { ...save, best, active: null };
    }
    return { ...save, active: s };
  }
  function encode(save) {
    const active = save.active === null ? null : { level: save.active.level, moves: save.active.moves };
    return JSON.stringify({ v: 1, best: save.best, muted: save.muted, active });
  }
  function decode(raw) {
    const def = defaultSave();
    if (raw === null) return { save: def, damaged: false };
    try {
      const parsed = JSON.parse(raw);
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
        return { save: def, damaged: true };
      }
      const obj = parsed;
      if (obj.v !== 1) return { save: def, damaged: true };
      if (!Array.isArray(obj.best) || obj.best.length !== levels.length) {
        return { save: def, damaged: true };
      }
      const best = [];
      for (let i = 0; i < levels.length; i++) {
        const b = obj.best[i];
        if (typeof b !== "number" || !Number.isInteger(b) || b < 0 || b > levels[i].limit) {
          return { save: def, damaged: true };
        }
        if (b > 0 && b < levels[i].par) return { save: def, damaged: true };
        best.push(b);
      }
      let seenZero = false;
      for (const b of best) {
        if (b === 0) seenZero = true;
        else if (seenZero) return { save: def, damaged: true };
      }
      if (typeof obj.muted !== "boolean") return { save: def, damaged: true };
      if (!("active" in obj)) return { save: def, damaged: true };
      let active = null;
      if (obj.active !== null) {
        const aRaw = obj.active;
        if (typeof aRaw !== "object" || aRaw === null || Array.isArray(aRaw)) {
          return { save: def, damaged: true };
        }
        const a = aRaw;
        if (typeof a.level !== "number" || !Number.isInteger(a.level) || a.level < 0 || a.level >= levels.length) {
          return { save: def, damaged: true };
        }
        if (a.level > unlockedFrom(best)) return { save: def, damaged: true };
        if (!Array.isArray(a.moves)) return { save: def, damaged: true };
        if (a.moves.length > levels[a.level].limit) return { save: def, damaged: true };
        let cur = start(a.level);
        for (const dRaw of a.moves) {
          if (typeof dRaw !== "string" || !DIRS.includes(dRaw)) return { save: def, damaged: true };
          if (cur.phase !== "playing") return { save: def, damaged: true };
          const next = move(cur, dRaw);
          if (next === cur) return { save: def, damaged: true };
          cur = next;
        }
        if (cur.phase === "won") return { save: def, damaged: true };
        active = cur;
      }
      return { save: { v: 1, best, active, muted: obj.muted }, damaged: false };
    } catch (e) {
      return { save: def, damaged: true };
    }
  }

  // src/input.ts
  var MIN_DRAG_PX = 18;
  var AXIS_RATIO = 1.2;
  function directionFromDrag(start2, end) {
    const dx = end.x - start2.x;
    const dy = end.y - start2.y;
    const ax = Math.abs(dx);
    const ay = Math.abs(dy);
    const major = Math.max(ax, ay);
    const minor = Math.min(ax, ay);
    if (major < MIN_DRAG_PX) return null;
    if (major < minor * AXIS_RATIO) return null;
    if (ax > ay) return dx > 0 ? "right" : "left";
    if (ay > ax) return dy > 0 ? "down" : "up";
    return null;
  }

  // src/sea.ts
  var PAPER = "#FFF6DF";
  var INK = "#12384A";
  var SHALLOW = "#83DCD0";
  var DEEP = "#227B91";
  var RED = "#AF382B";
  var YELLOW = "#FFD169";
  var FOAM = "#F4FFFB";
  function createSea(canvas, viewport) {
    const maybeCtx = canvas.getContext("2d");
    if (maybeCtx === null) {
      return { resize: () => {
      }, render: () => {
      }, destroy: () => {
      } };
    }
    const ctx = maybeCtx;
    let observer = null;
    let last = null;
    let dpr = 1;
    function metrics(model) {
      var _a, _b, _c, _d, _e, _f;
      const cssW = (_b = (_a = viewport == null ? void 0 : viewport.width()) != null ? _a : canvas.clientWidth) != null ? _b : 320;
      const cssH = (_d = (_c = viewport == null ? void 0 : viewport.height()) != null ? _c : canvas.clientHeight) != null ? _d : 320;
      const cols = (_f = (_e = model.rows[0]) == null ? void 0 : _e.length) != null ? _f : 1;
      const rows = model.rows.length;
      const pad = Math.max(8, Math.min(cssW, cssH) * 0.06);
      const cell = Math.max(1, Math.min((cssW - pad * 2) / cols, (cssH - pad * 2) / rows));
      const w = cell * cols;
      const h = cell * rows;
      return { x: (cssW - w) / 2, y: (cssH - h) / 2, w, h, cell, cols, rows };
    }
    function center(box, index) {
      const col = index % box.cols;
      const row = Math.floor(index / box.cols);
      return { x: box.x + (col + 0.5) * box.cell, y: box.y + (row + 0.5) * box.cell };
    }
    function resize() {
      var _a, _b, _c, _d, _e;
      dpr = Math.min(2, Math.max(1, (_a = viewport == null ? void 0 : viewport.dpr()) != null ? _a : 1));
      const cssW = (_c = (_b = viewport == null ? void 0 : viewport.width()) != null ? _b : canvas.clientWidth) != null ? _c : 320;
      const cssH = (_e = (_d = viewport == null ? void 0 : viewport.height()) != null ? _d : canvas.clientHeight) != null ? _e : 320;
      const w = Math.max(1, Math.round(cssW * dpr));
      const h = Math.max(1, Math.round(cssH * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      if (last) render(last);
    }
    function render(model) {
      var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j;
      last = model;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, (_b = (_a = viewport == null ? void 0 : viewport.width()) != null ? _a : canvas.clientWidth) != null ? _b : 320, (_d = (_c = viewport == null ? void 0 : viewport.height()) != null ? _c : canvas.clientHeight) != null ? _d : 320);
      if (!model || model.rows.length === 0) return;
      const box = metrics(model);
      const s = box.cell;
      drawPaper(box);
      drawWater(box);
      drawGrid(box);
      for (let i = 0; i < model.rows.length * box.cols; i += 1) {
        const ch = (_f = (_e = model.rows[Math.floor(i / box.cols)]) == null ? void 0 : _e[i % box.cols]) != null ? _f : ".";
        const p = center(box, i);
        if (ch === "#") drawReef(p.x, p.y, s);
        else if (ch === "H") drawLighthouse(p.x, p.y, s);
        else if (ch === "S") drawDock(p.x, p.y, s);
        else if (ch === "A" || ch === "B") drawGate(p.x, p.y, s, ch, model.tide);
      }
      const sent = /* @__PURE__ */ new Set();
      for (let i = 0; i < model.rows.length * box.cols; i += 1) {
        const ch = (_h = (_g = model.rows[Math.floor(i / box.cols)]) == null ? void 0 : _g[i % box.cols]) != null ? _h : ".";
        if (ch === "M" && !model.remaining.includes(i)) sent.add(i);
      }
      for (const i of sent) {
        const p = center(box, i);
        drawStamp(p.x, p.y, s);
      }
      for (const i of model.remaining) {
        const ch = (_j = (_i = model.rows[Math.floor(i / box.cols)]) == null ? void 0 : _i[i % box.cols]) != null ? _j : ".";
        if (ch === "M") {
          const p = center(box, i);
          drawEnvelope(p.x, p.y, s);
        }
      }
      drawBoat(box, model);
    }
    function drawPaper(box) {
      ctx.fillStyle = PAPER;
      ctx.fillRect(box.x - 6, box.y - 6, box.w + 12, box.h + 12);
      ctx.strokeStyle = "rgba(18,56,74,0.5)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(box.x - 6, box.y - 6, box.w + 12, box.h + 12);
    }
    function drawGrid(box) {
      ctx.strokeStyle = "rgba(244,255,251,0.22)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let c = 0; c <= box.cols; c += 1) {
        const x = box.x + c * box.cell;
        ctx.moveTo(x, box.y);
        ctx.lineTo(x, box.y + box.h);
      }
      for (let r = 0; r <= box.rows; r += 1) {
        const y = box.y + r * box.cell;
        ctx.moveTo(box.x, y);
        ctx.lineTo(box.x + box.w, y);
      }
      ctx.stroke();
    }
    function drawWater(box) {
      ctx.fillStyle = DEEP;
      ctx.fillRect(box.x, box.y, box.w, box.h);
      ctx.fillStyle = "rgba(131,220,208,0.55)";
      ctx.fillRect(box.x, box.y, box.w, box.cell * 0.7);
      ctx.fillRect(box.x, box.y + box.h - box.cell * 0.7, box.w, box.cell * 0.7);
      ctx.fillStyle = "rgba(131,220,208,0.12)";
      for (let r = 1; r < box.rows - 1; r += 2) {
        const y = box.y + r * box.cell;
        ctx.beginPath();
        ctx.ellipse(box.x + box.w * 0.3, y, box.cell * 0.9, box.cell * 0.22, -0.3, 0, Math.PI * 2);
        ctx.ellipse(box.x + box.w * 0.78, y + box.cell * 0.4, box.cell * 0.7, box.cell * 0.18, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = "rgba(244,255,251,0.22)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let r = 0; r < box.rows; r += 1) {
        for (let c = 0; c < box.cols; c += 1) {
          const cx = box.x + (c + 0.28) * box.cell;
          const cy = box.y + (r + 0.42 + c % 2 * 0.18) * box.cell;
          const w = Math.min(box.cell * 0.32, 14);
          ctx.moveTo(cx, cy);
          ctx.quadraticCurveTo(cx + w / 2, cy - 2, cx + w, cy);
          ctx.moveTo(cx + w + 3, cy);
          ctx.quadraticCurveTo(cx + w + 3 + w / 2, cy - 2, cx + w * 2 + 3, cy);
        }
      }
      ctx.stroke();
    }
    function drawReef(x, y, s) {
      ctx.fillStyle = "rgba(18,56,74,0.22)";
      ctx.beginPath();
      ctx.ellipse(x + s * 0.06, y + s * 0.1, s * 0.36, s * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#6F8B7A";
      ctx.beginPath();
      ctx.moveTo(x - s * 0.34, y + s * 0.18);
      ctx.lineTo(x - s * 0.16, y - s * 0.2);
      ctx.lineTo(x + s * 0.08, y + s * 0.02);
      ctx.lineTo(x + s * 0.3, y - s * 0.16);
      ctx.lineTo(x + s * 0.36, y + s * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = FOAM;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - s * 0.38, y + s * 0.24);
      ctx.quadraticCurveTo(x, y + s * 0.34, x + s * 0.4, y + s * 0.22);
      ctx.stroke();
    }
    function drawLighthouse(x, y, s) {
      ctx.fillStyle = "rgba(18,56,74,0.25)";
      ctx.beginPath();
      ctx.ellipse(x, y + s * 0.27, s * 0.42, s * 0.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#6F8B7A";
      ctx.beginPath();
      ctx.moveTo(x - s * 0.4, y + s * 0.26);
      ctx.lineTo(x - s * 0.26, y + s * 0.12);
      ctx.lineTo(x + s * 0.22, y + s * 0.13);
      ctx.lineTo(x + s * 0.42, y + s * 0.26);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(255,209,105,0.18)";
      ctx.beginPath();
      ctx.moveTo(x, y - s * 0.2);
      ctx.lineTo(x + s * 0.72, y - s * 0.44);
      ctx.lineTo(x + s * 0.72, y + s * 0.04);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PAPER;
      ctx.beginPath();
      ctx.moveTo(x - s * 0.14, y + s * 0.22);
      ctx.lineTo(x - s * 0.09, y - s * 0.12);
      ctx.lineTo(x + s * 0.09, y - s * 0.12);
      ctx.lineTo(x + s * 0.14, y + s * 0.22);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = RED;
      ctx.fillRect(x - s * 0.115, y - s * 0.02, s * 0.23, s * 0.07);
      ctx.fillRect(x - s * 0.1, y + s * 0.13, s * 0.2, s * 0.06);
      ctx.fillStyle = YELLOW;
      ctx.beginPath();
      ctx.arc(x, y - s * 0.2, s * 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = RED;
      ctx.beginPath();
      ctx.moveTo(x - s * 0.13, y - s * 0.19);
      ctx.lineTo(x, y - s * 0.34);
      ctx.lineTo(x + s * 0.13, y - s * 0.19);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    function drawDock(x, y, s) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - s * 0.28, y + s * 0.16);
      ctx.lineTo(x + s * 0.28, y + s * 0.16);
      ctx.moveTo(x - s * 0.2, y + s * 0.16);
      ctx.lineTo(x - s * 0.2, y - s * 0.1);
      ctx.moveTo(x + s * 0.2, y + s * 0.16);
      ctx.lineTo(x + s * 0.2, y - s * 0.1);
      ctx.stroke();
    }
    function drawGate(x, y, s, kind, tide) {
      const open = kind === "A" ? tide === "high" : tide === "low";
      ctx.save();
      if (open) {
        ctx.strokeStyle = "rgba(244,255,251,0.85)";
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(x - s * 0.32, y);
        ctx.lineTo(x + s * 0.32, y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = kind === "A" ? RED : DEEP;
        ctx.beginPath();
        ctx.arc(x - s * 0.32, y, s * 0.07, 0, Math.PI * 2);
        ctx.arc(x + s * 0.32, y, s * 0.07, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = INK;
        ctx.fillRect(x - s * 0.34, y - s * 0.09, s * 0.68, s * 0.18);
        ctx.strokeStyle = RED;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x - s * 0.16, y - s * 0.07);
        ctx.lineTo(x + s * 0.16, y + s * 0.07);
        ctx.moveTo(x + s * 0.16, y - s * 0.07);
        ctx.lineTo(x - s * 0.16, y + s * 0.07);
        ctx.stroke();
      }
      ctx.fillStyle = PAPER;
      ctx.font = `600 ${Math.max(9, s * 0.26)}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(kind, x, y - s * 0.3);
      ctx.restore();
    }
    function drawEnvelope(x, y, s) {
      ctx.fillStyle = PAPER;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.fillRect(x - s * 0.22, y - s * 0.15, s * 0.44, s * 0.3);
      ctx.strokeRect(x - s * 0.22, y - s * 0.15, s * 0.44, s * 0.3);
      ctx.beginPath();
      ctx.moveTo(x - s * 0.22, y - s * 0.15);
      ctx.lineTo(x, y + s * 0.02);
      ctx.lineTo(x + s * 0.22, y - s * 0.15);
      ctx.stroke();
      ctx.fillStyle = RED;
      ctx.fillRect(x - s * 0.05, y + s * 0.05, s * 0.1, s * 0.06);
      ctx.strokeStyle = "rgba(244,255,251,0.9)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x - s * 0.18, y - s * 0.1);
      ctx.lineTo(x - s * 0.08, y - s * 0.1);
      ctx.stroke();
    }
    function drawStamp(x, y, s) {
      ctx.strokeStyle = RED;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, s * 0.19, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, s * 0.13, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = RED;
      ctx.font = `700 ${Math.max(8, s * 0.2)}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✓", x, y);
    }
    function drawBoat(box, model) {
      const a = center(box, model.boatFrom);
      const b = center(box, model.boat);
      const t = model.reducedMotion ? 1 : Math.min(1, Math.max(0, model.progress));
      const x = a.x + (b.x - a.x) * t;
      const y = a.y + (b.y - a.y) * t;
      const s = box.cell;
      const shake = model.shake && !model.reducedMotion ? Math.sin(t * Math.PI * 6) * s * 0.08 : 0;
      ctx.save();
      if (a.x !== b.x || a.y !== b.y) {
        ctx.strokeStyle = `rgba(244,255,251,${0.55 * (1 - t)})`;
        ctx.lineWidth = Math.max(2, s * 0.12);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
      ctx.translate(x + shake, y);
      ctx.fillStyle = "rgba(18,56,74,0.28)";
      ctx.beginPath();
      ctx.ellipse(s * 0.04, s * 0.2, s * 0.34, s * 0.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(244,255,251,0.85)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-s * 0.32, s * 0.12);
      ctx.quadraticCurveTo(-s * 0.5, s * 0.16, -s * 0.42, s * 0.22);
      ctx.moveTo(s * 0.3, s * 0.12);
      ctx.quadraticCurveTo(s * 0.42, s * 0.16, s * 0.34, s * 0.22);
      ctx.stroke();
      ctx.fillStyle = PAPER;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-s * 0.32, s * 0.02);
      ctx.lineTo(s * 0.3, s * 0.02);
      ctx.lineTo(s * 0.18, s * 0.2);
      ctx.lineTo(-s * 0.2, s * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(-s * 0.29, s * 0.09);
      ctx.lineTo(s * 0.27, s * 0.09);
      for (const px of [-s * 0.22, -s * 0.1, s * 0.02, s * 0.14, s * 0.24]) {
        ctx.moveTo(px, s * 0.09);
        ctx.lineTo(px, s * 0.16);
      }
      ctx.stroke();
      ctx.fillStyle = RED;
      ctx.beginPath();
      ctx.moveTo(-s * 0.2, s * 0.02);
      ctx.lineTo(-s * 0.08, -s * 0.22);
      ctx.lineTo(s * 0.12, -s * 0.22);
      ctx.lineTo(s * 0.24, s * 0.02);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(s * 0.02, -s * 0.22);
      ctx.lineTo(s * 0.02, -s * 0.38);
      ctx.stroke();
      ctx.fillStyle = RED;
      ctx.beginPath();
      ctx.moveTo(s * 0.02, -s * 0.36);
      ctx.lineTo(s * 0.2, -s * 0.31);
      ctx.lineTo(s * 0.02, -s * 0.27);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = SHALLOW;
      for (const px of [-s * 0.08, s * 0.05]) {
        ctx.beginPath();
        ctx.arc(px, -s * 0.06, s * 0.045, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = PAPER;
      ctx.fillRect(-s * 0.07, s * 0.11, s * 0.14, s * 0.07);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.8;
      ctx.strokeRect(-s * 0.07, s * 0.11, s * 0.14, s * 0.07);
      ctx.beginPath();
      ctx.moveTo(-s * 0.07, s * 0.11);
      ctx.lineTo(0, s * 0.16);
      ctx.lineTo(s * 0.07, s * 0.11);
      ctx.stroke();
      ctx.restore();
    }
    function destroy() {
      if (observer) observer.disconnect();
      observer = null;
      last = null;
    }
    const observerCtor = globalThis.ResizeObserver;
    if ((viewport == null ? void 0 : viewport.observeResize) !== false && observerCtor) {
      observer = new observerCtor(() => resize());
      observer.observe(canvas);
    }
    resize();
    return { resize, render, destroy };
  }

  // src/native-runtime.ts
  var STORAGE_KEY = "tidepost.v1";
  var CHAPTERS = ["风帆湾", "浮灯港", "双汐群岛"];
  var PAPER2 = "#FFF6DF";
  var INK2 = "#12384A";
  var DEEP2 = "#227B91";
  var RED2 = "#AF382B";
  var YELLOW2 = "#FFD169";
  var PANEL = "#D9F0EA";
  var MUTED = "#B8C8C4";
  function clamp(v, lo, hi) {
    return Math.min(hi, Math.max(lo, v));
  }
  function adaptContext(raw) {
    var _a, _b;
    raw.lineCap = (_a = raw.lineCap) != null ? _a : "butt";
    raw.setLineDash = (_b = raw.setLineDash) != null ? _b : (() => {
    });
    if (!raw.ellipse) {
      raw.ellipse = (x, y, rx, ry, rot, s, e) => {
        raw.save();
        raw.translate(x, y);
        if (raw.rotate && rot) raw.rotate(rot);
        if (raw.scale) raw.scale(1, ry / rx);
        raw.arc(0, 0, rx, s, e);
        raw.restore();
      };
    }
    if (!raw.setTransform) {
      let lastScale = 1;
      raw.setTransform = (a, _b2, _c, d, e, f) => {
        var _a2;
        if (raw.resetTransform) {
          raw.resetTransform();
          (_a2 = raw.scale) == null ? void 0 : _a2.call(raw, a, d);
          raw.translate(e / a, f / d);
        } else if (raw.scale) {
          raw.scale(a / lastScale, d / lastScale);
        }
        lastScale = a;
      };
    }
    return raw;
  }
  function layoutOf(info) {
    var _a, _b, _c, _d;
    const w = info.windowWidth;
    const h = info.windowHeight;
    const dpr = Math.min(2, Math.max(1, info.pixelRatio || 1));
    const sa = info.safeArea;
    const left = clamp((_a = sa == null ? void 0 : sa.left) != null ? _a : 0, 0, Math.max(0, w - 100));
    const right = clamp((_b = sa == null ? void 0 : sa.right) != null ? _b : w, left + 100, w);
    const top = clamp((_c = sa == null ? void 0 : sa.top) != null ? _c : 0, 0, Math.max(0, h - 100));
    const bottom = clamp((_d = sa == null ? void 0 : sa.bottom) != null ? _d : h, top + 100, h);
    const compact = bottom - top < 520;
    const pad = compact ? 8 : 12;
    const headH = compact ? 52 : 68;
    const ctrlH = compact ? 84 : 96;
    const hintH = 24;
    const boardLeft = left + pad;
    const boardRight = right - pad;
    const boardTop = top + headH;
    const boardBottom = Math.max(boardTop + 60, bottom - ctrlH - hintH);
    return {
      w,
      h,
      dpr,
      left,
      right,
      top,
      bottom,
      pad,
      headH,
      ctrlH,
      hintH,
      boardLeft,
      boardRight,
      boardTop,
      boardBottom,
      boardW: boardRight - boardLeft,
      boardH: boardBottom - boardTop,
      mid: (left + right) / 2
    };
  }
  function mount(host, info, point) {
    var _a, _b, _c, _d;
    const canvas = host.createCanvas();
    const raw = canvas.getContext("2d");
    if (!raw) return;
    const ctx = adaptContext(raw);
    const L = layoutOf(info);
    canvas.width = Math.round(L.w * L.dpr);
    canvas.height = Math.round(L.h * L.dpr);
    let save = decode(null).save;
    let storageDenied = false;
    let state = null;
    let scene = "home";
    let paused = false;
    let resultOpen = false;
    let primaryAction = "next";
    let hidden = false;
    let warning = "";
    let confirmPending = null;
    let buttons = [];
    let audio = null;
    let audioBroken = false;
    let activeIds = /* @__PURE__ */ new Set();
    let anonymous = false;
    let drag = null;
    const seaCanvas = {
      width: 0,
      height: 0,
      clientWidth: L.boardW,
      clientHeight: L.boardH,
      getContext: () => ctx
    };
    const sea = createSea(seaCanvas, {
      width: () => L.boardW,
      height: () => L.boardH,
      dpr: () => L.dpr,
      observeResize: false
    });
    function persist() {
      if (storageDenied) return;
      try {
        host.setStorageSync(STORAGE_KEY, encode(save));
      } catch (e) {
        storageDenied = true;
        warning = "本次进度仅在此局保留";
      }
    }
    function load() {
      try {
        const decoded = decode(host.getStorageSync(STORAGE_KEY));
        save = decoded.save;
        if (decoded.damaged) warning = "存档损坏，已恢复为初始进度";
      } catch (e) {
        storageDenied = true;
        warning = "存储不可用，仅本局保留";
      }
      if (warning === "存档损坏，已恢复为初始进度") persist();
    }
    function destroyAudio() {
      if (!audio) return;
      try {
        audio.destroy();
      } catch (e) {
      }
      audio = null;
    }
    function ensureAudio() {
      if (audio || audioBroken || save.muted || !host.createInnerAudioContext) return;
      try {
        const next = host.createInnerAudioContext();
        next.onError(() => {
          audioBroken = true;
        });
        next.src = "tone-delivery.wav";
        audio = next;
      } catch (e) {
        audioBroken = true;
      }
    }
    function sound(kind) {
      if (save.muted || !audio || audioBroken) return;
      try {
        audio.stop();
        audio.src = kind === "delivery" ? "tone-delivery.wav" : kind === "whistle" ? "tone-whistle.wav" : "tone-blocked.wav";
        audio.play();
      } catch (e) {
        audioBroken = true;
      }
    }
    function isResumable(a) {
      return a !== null && a.level <= unlocked(save) && (a.phase === "playing" || a.phase === "lost");
    }
    function routeAtRisk() {
      const routes = scene === "game" ? [state, save.active] : [save.active];
      return routes.some((s) => s !== null && s.phase === "playing" && s.moves.length > 0);
    }
    function canInput() {
      return scene === "game" && !paused && !resultOpen && !confirmPending && !hidden && state !== null && state.phase === "playing";
    }
    function noticeText() {
      return warning || (storageDenied ? "本次进度仅在此局保留" : "");
    }
    function tideText(s) {
      const rows = levels[s.level].rows;
      const hasA = rows.some((r) => r.includes("A"));
      const hasB = rows.some((r) => r.includes("B"));
      if (!hasA && !hasB) return "本海图无潮门";
      return s.tide === "high" ? "涨潮 · A 开放" : "退潮 · B 开放";
    }
    function hintText() {
      const s = state;
      if (!s) return "";
      if (s.phase === "won") return "完成归港，邮戳已加盖";
      if (s.phase === "lost") return "航次已用尽，可撤销或重来";
      if (s.remaining.length === 0) return "信件已送完，停在灯塔完成归港";
      if (s.level === 0 && s.moves.length === 0) return "向右划，路过信封就能投递";
      if (levels[s.level].rows.some((r) => r.includes("A") || r.includes("B"))) {
        return s.tide === "high" ? "当前涨门开放，退门关闭" : "当前退门开放，涨门关闭";
      }
      return "沿直线滑行，遇礁石或海界停下";
    }
    function row(ids, labels, y, h, primaryIndex = -1) {
      const gap = 6;
      const bw = (L.right - L.left - L.pad * 2 - gap * (ids.length - 1)) / ids.length;
      return ids.map((id, i) => ({
        id,
        x: L.left + L.pad + i * (bw + gap),
        y,
        w: bw,
        h,
        label: labels[i],
        tone: i === primaryIndex ? "primary" : "normal"
      }));
    }
    function buttonsFor() {
      var _a2;
      if (confirmPending) {
        const y = L.top + (L.bottom - L.top) * 0.58;
        const bw = Math.min(180, (L.right - L.left - 48) / 2);
        return [
          { id: "confirm:yes", x: L.mid - bw - 6, y, w: bw, h: 44, label: "确定", tone: "primary" },
          { id: "confirm:no", x: L.mid + 6, y, w: bw, h: 44, label: "取消", tone: "normal" }
        ];
      }
      if (resultOpen) {
        const s = state;
        const won = (s == null ? void 0 : s.phase) === "won";
        const last = (s == null ? void 0 : s.level) === levels.length - 1;
        const labels = won ? [last ? "回邮册" : "下一关", "重玩本关", "回邮册", "回首页"] : ["撤销", "重来", "回邮册", "回首页"];
        const ids = ["result:primary", "result:secondary", "album", "home"];
        const startY = L.top + (L.bottom - L.top) * 0.56;
        const bh2 = 42;
        return ids.map((id, i) => ({
          id,
          x: L.left + L.pad,
          y: startY + i * (bh2 + 8),
          w: L.right - L.left - L.pad * 2,
          h: bh2,
          label: labels[i],
          tone: i === 0 ? "primary" : "normal"
        })).filter((b) => !(won && last && b.id === "album"));
      }
      if (paused) {
        const startY = L.top + (L.bottom - L.top) * 0.46;
        const bh2 = 44;
        return [
          { id: "resume", x: L.left + L.pad, y: startY, w: L.right - L.left - L.pad * 2, h: bh2, label: "继续", tone: "primary" },
          { id: "mute", x: L.left + L.pad, y: startY + bh2 + 10, w: L.right - L.left - L.pad * 2, h: bh2, label: save.muted ? "声音：关" : "声音：开", tone: "normal" },
          { id: "home", x: L.left + L.pad, y: startY + (bh2 + 10) * 2, w: L.right - L.left - L.pad * 2, h: bh2, label: "回首页", tone: "normal" }
        ];
      }
      if (scene === "home") {
        const bw = Math.min(280, L.right - L.left - L.pad * 2);
        const bh2 = 48;
        const startY = L.top + (L.bottom - L.top) * 0.46;
        return [
          { id: "start", x: L.mid - bw / 2, y: startY, w: bw, h: bh2, label: isResumable(save.active) ? "继续投递" : "开始投递", tone: "primary" },
          { id: "album", x: L.mid - bw / 2, y: startY + bh2 + 12, w: bw, h: bh2, label: "邮册", tone: "normal" },
          { id: "mute", x: L.mid - bw / 2, y: startY + (bh2 + 12) * 2, w: bw, h: bh2, label: save.muted ? "声音：关" : "声音：开", tone: "normal" }
        ];
      }
      if (scene === "album") {
        const cols = L.right - L.left >= 420 ? 3 : 2;
        const rowsCount = Math.ceil(levels.length / cols);
        const gap = 6;
        const bw = (L.right - L.left - L.pad * 2 - gap * (cols - 1)) / cols;
        const avail = L.bottom - L.top - 64;
        const bh2 = Math.min(60, Math.floor((avail - gap * (rowsCount - 1)) / rowsCount));
        const startY = L.top + 42;
        const maxIndex = unlocked(save);
        const out = [];
        for (let i = 0; i < levels.length; i += 1) {
          const open = i <= maxIndex;
          const best = (_a2 = save.best[i]) != null ? _a2 : 0;
          const stamps = best > 0 ? "✦".repeat(stampsFor(i, best)) : "·";
          out.push({
            id: `album:${i}`,
            x: L.left + L.pad + i % cols * (bw + gap),
            y: startY + Math.floor(i / cols) * (bh2 + gap),
            w: bw,
            h: bh2,
            label: `第${i + 1}关 ${open ? stamps : "未解锁"}`,
            tone: open ? "normal" : "disabled"
          });
        }
        out.push({
          id: "back",
          x: L.left + L.pad,
          y: L.bottom - 48,
          w: L.right - L.left - L.pad * 2,
          h: 38,
          label: "返回首页",
          tone: "primary"
        });
        return out;
      }
      const bh = L.ctrlH > 90 ? 36 : 34;
      const row1Y = L.bottom - L.ctrlH;
      const row2Y = row1Y + bh + 6;
      const canUndo = state !== null && state.moves.length > 0 && state.phase !== "won";
      const undoBtn = row(["undo", "restart", "pause", "mute"], ["撤销", "重来", "暂停", save.muted ? "声音：关" : "声音：开"], row1Y, bh);
      if (!canUndo) undoBtn[0].tone = "disabled";
      return [...undoBtn, ...row(["up", "left", "down", "right"], ["↑", "←", "↓", "→"], row2Y, bh)];
    }
    function drawButton(b) {
      ctx.fillStyle = b.tone === "primary" ? YELLOW2 : b.tone === "disabled" ? MUTED : PANEL;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = INK2;
      ctx.lineWidth = 1;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
      ctx.fillStyle = b.tone === "primary" ? RED2 : INK2;
      ctx.font = `600 ${b.label.length > 8 ? 12 : 15}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2);
    }
    function draw() {
      var _a2;
      if (hidden) return;
      ctx.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
      ctx.fillStyle = DEEP2;
      ctx.fillRect(0, 0, L.w, L.h);
      ctx.fillStyle = PAPER2;
      ctx.fillRect(L.left, L.top, L.right - L.left, L.bottom - L.top);
      buttons = buttonsFor();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = INK2;
      if (scene === "home") {
        ctx.font = "700 26px system-ui, sans-serif";
        ctx.fillText("潮汐邮局", L.mid, L.top + L.headH);
        ctx.font = "14px system-ui, sans-serif";
        const count = save.best.reduce((sum, b, i) => sum + (b > 0 ? stampsFor(i, b) : 0), 0);
        ctx.fillText(`邮戳 ${count}/36 · 三章 12 关`, L.mid, L.top + L.headH + 30);
        if (noticeText()) ctx.fillText(noticeText(), L.mid, L.top + L.headH + 56);
        for (const b of buttons) drawButton(b);
        return;
      }
      if (scene === "album") {
        ctx.font = "700 20px system-ui, sans-serif";
        ctx.fillText("航海邮册", L.mid, L.top + 22);
        for (const b of buttons) drawButton(b);
        return;
      }
      const s = state;
      if (!s) return;
      const level = levels[s.level];
      const total = level.rows.join("").split("M").length - 1;
      ctx.font = "700 16px system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(`第${s.level + 1}关 · ${CHAPTERS[Math.min(2, Math.floor(s.level / 4))]}`, L.left + L.pad, L.top + 18);
      ctx.font = "13px system-ui, sans-serif";
      ctx.fillText(`${level.name} · 已送 ${total - s.remaining.length}/${total} · 余 ${Math.max(0, level.limit - s.moves.length)} 航次 · ${tideText(s)}`, L.left + L.pad, L.top + 40);
      ctx.fillStyle = INK2;
      ctx.strokeStyle = "rgba(18,56,74,0.5)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(L.boardLeft, L.boardTop, L.boardW, L.boardH);
      sea.render({
        rows: level.rows,
        boat: s.boat,
        boatFrom: s.boat,
        progress: 1,
        remaining: s.remaining,
        tide: s.tide,
        shake: false,
        reducedMotion: true
      });
      ctx.textAlign = "center";
      ctx.fillStyle = INK2;
      ctx.font = "13px system-ui, sans-serif";
      ctx.fillText(noticeText() || hintText(), L.mid, L.bottom - L.ctrlH - L.hintH / 2);
      if (paused || resultOpen || confirmPending) {
        const result = state;
        ctx.fillStyle = "rgba(18,56,74,0.35)";
        ctx.fillRect(L.left, L.top, L.right - L.left, L.bottom - L.top);
        ctx.fillStyle = PAPER2;
        ctx.fillRect(L.left + L.pad, L.top + L.headH, L.right - L.left - L.pad * 2, L.bottom - L.top - L.headH * 2);
        ctx.fillStyle = INK2;
        ctx.font = "700 20px system-ui, sans-serif";
        if (confirmPending) {
          ctx.fillText("放弃当前路线？", L.mid, L.top + L.headH + 40);
        } else if (paused) {
          ctx.fillText("已暂停", L.mid, L.top + L.headH + 40);
        } else if (result) {
          const won = result.phase === "won";
          const got = won ? stampsFor(result.level, result.moves.length) : 0;
          const best = (_a2 = save.best[result.level]) != null ? _a2 : 0;
          const totalStamps = save.best.reduce((sum, b, i) => sum + (b > 0 ? stampsFor(i, b) : 0), 0);
          ctx.fillText(won ? result.level === levels.length - 1 ? "航线全部完成" : "投递完成" : "本次未完成", L.mid, L.top + L.headH + 32);
          ctx.font = "13px system-ui, sans-serif";
          const detail = won ? `${"✦".repeat(Math.max(1, got))} ${result.moves.length} 航次 · 最短 ${levels[result.level].par} · 累计 ${totalStamps}/36` : `${result.remaining.length > 0 ? `还有 ${result.remaining.length} 封信未送达` : "船未停在灯塔"} · 可撤销或重来`;
          ctx.fillText(detail, L.mid, L.top + L.headH + 62);
          ctx.fillText(`历史最好 ${best || "—"} 航次`, L.mid, L.top + L.headH + 84);
        }
      }
      for (const b of buttons) drawButton(b);
    }
    function syncPrimaryAction() {
      if (!state) return;
      primaryAction = state.phase === "lost" ? "undo" : state.level === levels.length - 1 ? "album" : "next";
    }
    function enterLevel(index, resume = null) {
      if (resume) state = resume;
      else {
        state = start(index);
        save = record(save, state);
        persist();
      }
      scene = "game";
      paused = false;
      resultOpen = false;
      confirmPending = null;
      warning = "";
      destroyAudio();
      audioBroken = false;
      if ((resume == null ? void 0 : resume.phase) === "lost") {
        resultOpen = true;
        syncPrimaryAction();
      }
      draw();
    }
    function applyMove(dir) {
      if (!canInput() || !state) return;
      ensureAudio();
      const before = state;
      const after = move(before, dir);
      if (after === before) {
        warning = "此方向被阻挡，航次不变";
        sound("blocked");
        draw();
        return;
      }
      const delivered = after.remaining.length < before.remaining.length;
      save = record(save, after);
      persist();
      state = after;
      warning = "";
      if (delivered) sound("delivery");
      if (after.phase === "won") sound("whistle");
      if (after.phase === "won" || after.phase === "lost") {
        resultOpen = true;
        syncPrimaryAction();
      }
      draw();
    }
    function doUndo() {
      if (!state || state.moves.length === 0 || state.phase === "won" || paused) return;
      const next = undo(state);
      if (next === state) return;
      state = next;
      save = record(save, next);
      persist();
      resultOpen = false;
      warning = "";
      draw();
    }
    function requestDiscard(fn) {
      if (routeAtRisk()) {
        confirmPending = fn;
        draw();
      } else fn();
    }
    function dispatch(id) {
      ensureAudio();
      if (id === "confirm:yes") {
        const fn = confirmPending;
        confirmPending = null;
        fn == null ? void 0 : fn();
        return;
      }
      if (id === "confirm:no") {
        confirmPending = null;
        draw();
        return;
      }
      if (id === "mute") {
        save = { ...save, muted: !save.muted };
        persist();
        if (save.muted) destroyAudio();
        draw();
        return;
      }
      if (id === "album") {
        scene = "album";
        draw();
        return;
      }
      if (id === "back" || id === "home") {
        scene = "home";
        paused = false;
        resultOpen = false;
        confirmPending = null;
        draw();
        return;
      }
      if (id === "start") {
        const active = save.active;
        enterLevel(isResumable(active) ? active.level : unlocked(save), isResumable(active) ? active : null);
        return;
      }
      if (id === "resume") {
        paused = false;
        draw();
        return;
      }
      if (id === "pause") {
        paused = true;
        drag = null;
        draw();
        return;
      }
      if (id === "undo") {
        doUndo();
        return;
      }
      if (id === "restart" && state) {
        const target = state.level;
        requestDiscard(() => enterLevel(target));
        return;
      }
      if (id.startsWith("album:")) {
        const index = Number(id.slice(6));
        if (Number.isInteger(index) && index >= 0 && index < levels.length && index <= unlocked(save)) {
          requestDiscard(() => enterLevel(index));
        }
        return;
      }
      if (id === "result:primary") {
        if (primaryAction === "undo") {
          doUndo();
          return;
        }
        if (primaryAction === "album") {
          resultOpen = false;
          scene = "album";
          draw();
          return;
        }
        const next = state ? Math.min(state.level + 1, levels.length - 1) : 0;
        enterLevel(next);
        return;
      }
      if (id === "result:secondary" && state) {
        const target = state.level;
        resultOpen = false;
        enterLevel(target);
        return;
      }
      if (id === "up" || id === "down" || id === "left" || id === "right") applyMove(id);
    }
    function findButton(x, y) {
      return buttons.find((b) => b.tone !== "disabled" && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    }
    function clearTouches() {
      activeIds.clear();
      anonymous = false;
      drag = null;
    }
    host.onTouchStart((event) => {
      const touches = event == null ? void 0 : event.changedTouches;
      if (hidden || !(touches == null ? void 0 : touches.length)) return;
      for (const raw2 of touches) {
        const { x, y, identifier } = point(raw2);
        if (!Number.isFinite(x + y)) continue;
        const id = identifier != null ? identifier : -1;
        if (identifier === void 0) {
          if (anonymous) continue;
          anonymous = true;
        } else {
          if (activeIds.has(id)) continue;
          activeIds.add(id);
        }
        if (activeIds.size > 1 || anonymous && activeIds.size > 0) {
          drag = null;
          continue;
        }
        const b = findButton(x, y);
        if (b) {
          dispatch(b.id);
          continue;
        }
        if (canInput() && x >= L.boardLeft && x <= L.boardRight && y >= L.boardTop && y <= L.boardBottom) {
          drag = { id: identifier === void 0 ? null : id, x, y };
        }
      }
    });
    host.onTouchEnd((event) => {
      const touches = event == null ? void 0 : event.changedTouches;
      if (!(touches == null ? void 0 : touches.length)) {
        clearTouches();
        return;
      }
      for (const raw2 of touches) {
        const { x, y, identifier } = point(raw2);
        if (identifier === void 0) anonymous = false;
        else activeIds.delete(identifier);
        if (drag && (drag.id === null ? identifier === void 0 : drag.id === identifier)) {
          const dir = directionFromDrag({ x: drag.x, y: drag.y }, { x, y });
          drag = null;
          if (dir) applyMove(dir);
        }
      }
    });
    (_a = host.onTouchCancel) == null ? void 0 : _a.call(host, () => clearTouches());
    (_b = host.onHide) == null ? void 0 : _b.call(host, () => {
      clearTouches();
      hidden = true;
      destroyAudio();
      if (scene === "game" && !resultOpen) paused = true;
    });
    (_c = host.onShow) == null ? void 0 : _c.call(host, () => {
      hidden = false;
      draw();
    });
    (_d = host.onError) == null ? void 0 : _d.call(host, () => {
      warning = "运行异常，请重启";
      draw();
    });
    load();
    draw();
  }

  // native/douyin.game.ts
  mount(tt, tt.getSystemInfoSync(), (t) => ({ x: t.screenX, y: t.screenY, identifier: t.identifier }));
})();
