'use strict';
/* ============================================================================================
   minigames_ios.js — 6 Iconic Popular iOS Games Re-Themed for Paws & Play (Build 47)
   Full-screen 360x460 (720x920 2x DPI) Games Within a Game powered by __ARCADE_HELPERS__:

   DOG SHOP (+2):
     13. ios_block_blast — 🧩 Paw-Block Blast (Block Blast! 6x6 drag-and-place row/col clearer)
     14. ios_cut_rope    — ✂️ Cut the Leash (Cut the Rope pendulum physics + stars + hungry pup!)

   KITCHEN (+2):
     15. ios_suika       — 🍉 Pup-Bowl Drop & Merge (Suika / Watermelon Game 2D physics merging!)
     16. ios_2048        — 🔢 Puppy Treats 2048 (Classic 2048 4x4 swipe-to-merge evolving treats!)

   DAYCARE YARD (+2):
     17. ios_flappy      — 🪽 Flappy Pup (Flappy Bird tap-to-flap winged pup + agility pipes!)
     18. ios_crossy      — 🚗 Crossy Pup (Crossy Road hop across roads, log rivers & trains!)
   ============================================================================================ */
(function () {
  if (typeof MINIGAMES === 'undefined' || !window.__ARCADE_HELPERS__) return;
  var H = window.__ARCADE_HELPERS__;
  var CW = H.CW, CH = H.CH, rand = H.rand, randi = H.randi, clamp = H.clamp, pick = H.pick;
  var pickBreeds = H.pickBreeds, drawPup = H.drawPup, drawEmoji = H.drawEmoji, rrect = H.rrect;
  var addBurst = H.addBurst, addConfetti = H.addConfetti, addRing = H.addRing, addBeam = H.addBeam;
  var triggerFlash = H.triggerFlash, addFloat = H.addFloat, stepJuice = H.stepJuice;
  var drawAmbientSparkles = H.drawAmbientSparkles, drawFeverAura = H.drawFeverAura;
  var drawJuice = H.drawJuice, applyShake = H.applyShake, canvasPt = H.canvasPt;
  var heartsStr = H.heartsStr, openArcadeModal = H.openArcadeModal, setHud = H.setHud;

  function segSegHit(x1, y1, x2, y2, x3, y3, x4, y4) {
    var d = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
    if (Math.abs(d) < 0.0001) return false;
    var t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / d;
    var u = -((x1 - x2) * (y1 - y3) - (y1 - y2) * (x1 - x3)) / d;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1;
  }

  // ============================================================================================
  // 13. DOG SHOP — 🧩 PAW-BLOCK BLAST (Inspired by Block Blast! — #1 iOS Puzzle Hit!)
  // ============================================================================================
  var BLAST_CFG = {
    easy:   { goal: 160, time: 34, cash: 70,  hearts: 4,  rep: 0.13, shave: 1000, fine: 25,  failRep: -0.10 },
    medium: { goal: 240, time: 36, cash: 115, hearts: 6,  rep: 0.19, shave: 1700, fine: 50,  failRep: -0.18 },
    hard:   { goal: 340, time: 38, cash: 190, hearts: 9,  rep: 0.27, shave: 2900, fine: 85,  failRep: -0.26 },
    expert: { goal: 460, time: 38, cash: 300, hearts: 15, rep: 0.39, shave: 4700, fine: 135, failRep: -0.36 },
  };
  var BLAST_SHAPES = [
    { cells: [[0,0]], col: '#42a5f5', ico: '🐾' },
    { cells: [[0,0],[0,1]], col: '#66bb6a', ico: '🎾' },
    { cells: [[0,0],[1,0]], col: '#66bb6a', ico: '🎾' },
    { cells: [[0,0],[0,1],[0,2]], col: '#ffca28', ico: '🦴' },
    { cells: [[0,0],[1,0],[2,0]], col: '#ffca28', ico: '🦴' },
    { cells: [[0,0],[0,1],[1,0],[1,1]], col: '#ff7043', ico: '🏠' },
    { cells: [[0,0],[1,0],[1,1]], col: '#ec407a', ico: '🎀' },
    { cells: [[0,0],[0,1],[1,1]], col: '#ab47bc', ico: '🧸' },
    { cells: [[0,1],[1,0],[1,1],[1,2]], col: '#26c6da', ico: '🍖' },
    { cells: [[0,0],[0,1],[0,2],[1,1]], col: '#ef5350', ico: '❤️' },
  ];

  MINIGAMES.register('ios_block_blast', {
    icon: '🧩',
    title: 'Paw-Block Blast',
    warn: '🧩 Dog Shop Hit: Paw-Block Blast in {s}…',
    area: 'dog_shop',
    start: function (diff, api) {
      var cfg = BLAST_CFG[diff.id];
      var N = 6, CELL = 46, OX = (CW - N * CELL) / 2, OY = 38;
      var grid = [];
      for (var r = 0; r < N; r++) { grid[r] = []; for (var c = 0; c < N; c++) grid[r][c] = null; }
      // Pre-seed 4 starter tiles so line clears happen fast & satisfyingly!
      for (var s = 0; s < 4; s++) {
        var sr = randi(0, N - 1), sc = randi(0, N - 1);
        grid[sr][sc] = { col: '#8d6e63', ico: '🦴', pop: 0 };
      }

      function makeTray() {
        var out = [];
        for (var i = 0; i < 3; i++) {
          var def = pick(BLAST_SHAPES);
          out.push({ cells: def.cells, col: def.col, ico: def.ico, used: false, tx: 66 + i * 114, ty: 386 });
        }
        return out;
      }

      var a = {
        kind: 'ios_block_blast', diff: diff, cfg: cfg, cw: CW, ch: CH,
        N: N, CELL: CELL, OX: OX, OY: OY, grid: grid, tray: makeTray(),
        score: 0, combo: 0, drag: null,
        parts: [], floats: [], rings: [], beams: [], confetti: [], shake: 0,
        timeLeft: cfg.time, maxTime: cfg.time, finished: false,
      };
      api.setActive(a);

      function canPlace(shape, r0, c0) {
        for (var i = 0; i < shape.cells.length; i++) {
          var rr = r0 + shape.cells[i][0], cc = c0 + shape.cells[i][1];
          if (rr < 0 || rr >= N || cc < 0 || cc >= N || grid[rr][cc]) return false;
        }
        return true;
      }
      function anyFit() {
        for (var t = 0; t < a.tray.length; t++) {
          if (a.tray[t].used) continue;
          for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) if (canPlace(a.tray[t], r, c)) return true;
        }
        return false;
      }
      a._canPlace = canPlace;

      openArcadeModal(
        '🧩 Paw-Block Blast', api.diffPill(diff), '0 / ' + cfg.goal, cfg.time,
        '🎯 Goal ' + cfg.goal, '🔥 Combo x0', '⚡ Fill Rows/Cols!',
        '<b>Drag paw blocks from the bottom tray</b> onto the 6×6 crate grid! Complete any full <b>row or column</b> to blast it for massive combos!'
      );

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        function snapTarget(shape, px, py) {
          var minR = 9, maxR = 0, minC = 9, maxC = 0;
          shape.cells.forEach(function (cl) {
            if (cl[0] < minR) minR = cl[0]; if (cl[0] > maxR) maxR = cl[0];
            if (cl[1] < minC) minC = cl[1]; if (cl[1] > maxC) maxC = cl[1];
          });
          var hC = (minC + maxC + 1) / 2, hR = (minR + maxR + 1) / 2;
          var c0 = Math.round((px - OX) / CELL - hC);
          var r0 = Math.round((py - 56 - OY) / CELL - hR);
          return { r0: r0, c0: c0 };
        }
        cv.addEventListener('pointerdown', function (ev) {
          if (!a || a.finished) return;
          if (typeof initAudio === 'function') initAudio();
          var p = canvasPt(cv, ev, CW, CH);
          var best = null, bd = 56;
          a.tray.forEach(function (tr) {
            if (tr.used) return;
            var d = Math.hypot(p.x - tr.tx, p.y - tr.ty);
            if (d < bd) { bd = d; best = tr; }
          });
          if (best) {
            a.drag = { piece: best, x: p.x, y: p.y, snap: snapTarget(best, p.x, p.y) };
            api.playNote(460, 0.05, 0.14);
          }
          try { cv.setPointerCapture(ev.pointerId); } catch (e) {}
        });
        cv.addEventListener('pointermove', function (ev) {
          if (!a || !a.drag || a.finished) return;
          var p = canvasPt(cv, ev, CW, CH);
          a.drag.x = p.x; a.drag.y = p.y;
          a.drag.snap = snapTarget(a.drag.piece, p.x, p.y);
        });
        function dropPiece() {
          if (!a || !a.drag || a.finished) return;
          var piece = a.drag.piece, sn = a.drag.snap;
          a.drag = null;
          if (!canPlace(piece, sn.r0, sn.c0)) {
            if (typeof sfx === 'function') sfx('error');
            return;
          }
          piece.used = true;
          piece.cells.forEach(function (cl) {
            var rr = sn.r0 + cl[0], cc = sn.c0 + cl[1];
            grid[rr][cc] = { col: piece.col, ico: piece.ico, pop: 1 };
            addBurst(a, OX + cc * CELL + CELL / 2, OY + rr * CELL + CELL / 2, piece.col, 4);
          });
          var gained = piece.cells.length * 8;

          // Check full rows & columns!
          var fullR = [], fullC = [];
          for (var r = 0; r < N; r++) {
            var okR = true; for (var c = 0; c < N; c++) if (!grid[r][c]) okR = false;
            if (okR) fullR.push(r);
          }
          for (var c2 = 0; c2 < N; c2++) {
            var okC = true; for (var r2 = 0; r2 < N; r2++) if (!grid[r2][c2]) okC = false;
            if (okC) fullC.push(c2);
          }
          var lines = fullR.length + fullC.length;
          if (lines > 0) {
            a.combo++;
            var bonus = lines * 45 * a.combo;
            gained += bonus;
            a.shake = 0.24 + lines * 0.08;
            triggerFlash(a, '#ffeb3b', 0.26);
            fullR.forEach(function (rr) {
              var y = OY + rr * CELL + CELL / 2;
              addBeam(a, OX, y, OX + N * CELL, y, '#ffeb3b', 18);
              for (var cc = 0; cc < N; cc++) {
                if (grid[rr][cc]) addBurst(a, OX + cc * CELL + CELL / 2, y, grid[rr][cc].col, 6);
                grid[rr][cc] = null;
              }
            });
            fullC.forEach(function (cc) {
              var x = OX + cc * CELL + CELL / 2;
              addBeam(a, x, OY, x, OY + N * CELL, '#4fc3f7', 18);
              for (var rr = 0; rr < N; rr++) {
                if (grid[rr][cc]) addBurst(a, x, OY + rr * CELL + CELL / 2, grid[rr][cc].col, 6);
                grid[rr][cc] = null;
              }
            });
            addConfetti(a, CW / 2, OY + N * CELL / 2, 16 + lines * 8);
            addFloat(a, CW / 2, OY + 80, (lines >= 2 ? '⚡ MULTI-BLAST ' : '✨ LINE CLEAR ') + '+' + bonus + '!', '#ffeb3b', true);
            api.playNote(660 + a.combo * 85, 0.14, 0.24);
          } else {
            a.combo = 0;
            api.playNote(520, 0.07, 0.16);
          }

          a.score += gained;
          setHud('🎯 ' + a.score + '/' + cfg.goal, '🔥 Combo x' + a.combo, lines > 0 ? '⚡ BLAST!' : '🧩 Placed', a.score + ' / ' + cfg.goal);
          if (a.score >= cfg.goal) {
            addConfetti(a, CW / 2, CH / 2, 34);
            api.finish(true, {
              headline: 'Block Blast Legend!',
              detail: 'Blasted ' + a.score + ' pts of dog-crate lines on the 6×6 grid!',
              cash: cfg.cash, hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave,
              xp: 18 + cfg.hearts * 2, shortTag: 'Block Blast!',
            });
            return;
          }
          if (a.tray.every(function (tr) { return tr.used; })) a.tray = makeTray();
          // If board gets stuck, auto-clear 1 row with a fresh tray so player stays in action (with small time cost)
          if (!anyFit()) {
            for (var clc = 0; clc < N; clc++) grid[randi(0, N - 1)][clc] = null;
            a.tray = makeTray();
            addFloat(a, CW / 2, OY + 140, '🔄 FRESH PIECES!', '#4fc3f7', true);
          }
        }
        cv.addEventListener('pointerup', dropPiece);
        cv.addEventListener('pointercancel', function () { a.drag = null; });
      }
    },
    tick: function (a, dt, api) {
      stepJuice(a, dt);
      for (var r = 0; r < a.N; r++) for (var c = 0; c < a.N; c++) {
        if (a.grid[r][c] && a.grid[r][c].pop > 0) a.grid[r][c].pop = Math.max(0, a.grid[r][c].pop - dt * 5);
      }
      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var ctx = cv.getContext('2d'), t = a._animT || 0;
        ctx.save(); ctx.scale(2, 2); applyShake(ctx, a);
        var bg = ctx.createLinearGradient(0, 0, 0, CH);
        bg.addColorStop(0, '#1e2b4d'); bg.addColorStop(1, '#11182c');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, CW, CH);
        drawAmbientSparkles(ctx, CW, CH, t, 'rgba(129,212,250,0.25)');

        // 6x6 Crate Board Frame
        rrect(ctx, a.OX - 7, a.OY - 7, a.N * a.CELL + 14, a.N * a.CELL + 14, 14);
        ctx.fillStyle = '#2b3d66'; ctx.fill();
        ctx.strokeStyle = '#ffca28'; ctx.lineWidth = 3; ctx.stroke();

        for (var rr = 0; rr < a.N; rr++) {
          for (var cc = 0; cc < a.N; cc++) {
            var x = a.OX + cc * a.CELL, y = a.OY + rr * a.CELL;
            rrect(ctx, x + 2, y + 2, a.CELL - 4, a.CELL - 4, 7);
            ctx.fillStyle = 'rgba(12,18,34,0.68)'; ctx.fill();
            var cell = a.grid[rr][cc];
            if (cell) {
              var sc = 1 + Math.sin(cell.pop * Math.PI) * 0.16;
              ctx.save(); ctx.translate(x + a.CELL / 2, y + a.CELL / 2); ctx.scale(sc, sc);
              rrect(ctx, -a.CELL / 2 + 3, -a.CELL / 2 + 3, a.CELL - 6, a.CELL - 6, 7);
              ctx.fillStyle = cell.col; ctx.fill();
              ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1.6; ctx.stroke();
              drawEmoji(ctx, cell.ico, 0, 1, 21);
              ctx.restore();
            }
          }
        }

        // Ghost preview on board while dragging!
        if (a.drag) {
          var sn = a.drag.snap, ok = a._canPlace(a.drag.piece, sn.r0, sn.c0);
          a.drag.piece.cells.forEach(function (cl) {
            var rr = sn.r0 + cl[0], cc = sn.c0 + cl[1];
            if (rr >= 0 && rr < a.N && cc >= 0 && cc < a.N) {
              rrect(ctx, a.OX + cc * a.CELL + 3, a.OY + rr * a.CELL + 3, a.CELL - 6, a.CELL - 6, 7);
              ctx.fillStyle = ok ? 'rgba(126,242,122,0.48)' : 'rgba(239,83,80,0.42)';
              ctx.fill();
              ctx.strokeStyle = ok ? '#7ef27a' : '#ff5252'; ctx.lineWidth = 2.2; ctx.stroke();
            }
          });
        }

        // Bottom 3-piece dock tray
        rrect(ctx, 12, 336, CW - 24, 108, 14);
        ctx.fillStyle = 'rgba(10,16,30,0.65)'; ctx.fill();
        ctx.strokeStyle = 'rgba(255,202,40,0.45)'; ctx.lineWidth = 2; ctx.stroke();

        a.tray.forEach(function (tr) {
          if (tr.used) return;
          var isDrag = a.drag && a.drag.piece === tr;
          var sz = isDrag ? a.CELL * 0.88 : 22;
          var minR = 9, maxR = 0, minC = 9, maxC = 0;
          tr.cells.forEach(function (cl) {
            if (cl[0] < minR) minR = cl[0]; if (cl[0] > maxR) maxR = cl[0];
            if (cl[1] < minC) minC = cl[1]; if (cl[1] > maxC) maxC = cl[1];
          });
          var w = (maxC - minC + 1) * sz, h = (maxR - minR + 1) * sz;
          var cx = isDrag ? a.drag.x : tr.tx, cy = isDrag ? (a.drag.y - 56) : tr.ty;
          tr.cells.forEach(function (cl) {
            var bx = cx - w / 2 + (cl[1] - minC) * sz, by = cy - h / 2 + (cl[0] - minR) * sz;
            rrect(ctx, bx + 1.5, by + 1.5, sz - 3, sz - 3, 5);
            ctx.fillStyle = tr.col; ctx.fill();
            ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.4; ctx.stroke();
            drawEmoji(ctx, tr.ico, bx + sz / 2, by + sz / 2 + 1, Math.round(sz * 0.56));
          });
        });

        drawFeverAura(ctx, CW, CH, t, a.combo >= 2, 'rgba(255,235,59,0.45)');
        drawJuice(ctx, a, CW, CH);
        if (api.stage) api.stage.drawCanvasOverlay(ctx, a, CW, CH);
        ctx.restore();
      }
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Block Blast Time Up!', detail: 'Scored ' + a.score + ' / ' + a.cfg.goal + ' pts!',
          fine: a.cfg.fine, fineLabel: 'Crate Cleanup', rep: a.cfg.failRep, failRepMsg: '🧩 Paw-Block Blast ran out of time!',
        });
      }
    },
  });

  // ============================================================================================
  // 14. DOG SHOP — ✂️ CUT THE LEASH (Inspired by Cut the Rope — Pendulum Physics & Stars!)
  // ============================================================================================
  var ROPE_CFG = {
    easy:   { stages: 3, time: 30, cash: 70,  hearts: 4,  rep: 0.13, shave: 1000, fine: 25,  failRep: -0.10 },
    medium: { stages: 4, time: 32, cash: 115, hearts: 6,  rep: 0.19, shave: 1700, fine: 50,  failRep: -0.18 },
    hard:   { stages: 5, time: 34, cash: 190, hearts: 9,  rep: 0.27, shave: 2900, fine: 85,  failRep: -0.26 },
    expert: { stages: 6, time: 34, cash: 300, hearts: 15, rep: 0.39, shave: 4700, fine: 135, failRep: -0.36 },
  };

  MINIGAMES.register('ios_cut_rope', {
    icon: '✂️',
    title: 'Cut the Leash',
    warn: '✂️ Dog Shop Hit: Cut the Leash Physics in {s}…',
    area: 'dog_shop',
    start: function (diff, api) {
      var cfg = ROPE_CFG[diff.id];
      var a = {
        kind: 'ios_cut_rope', diff: diff, cfg: cfg, cw: CW, ch: CH,
        stageIdx: 0, starsTotal: 0, pupArt: pickBreeds(1)[0],
        treat: null, ropes: [], stars: [], pads: [], pup: { x: CW / 2, y: CH - 46, r: 30, chomp: 0 },
        slashTrail: [], slashing: false, lastPt: null,
        parts: [], floats: [], rings: [], confetti: [], shake: 0,
        timeLeft: cfg.time, maxTime: cfg.time, finished: false,
      };
      api.setActive(a);

      function loadStage(idx) {
        a.pupArt = pickBreeds(1)[0];
        var layouts = [
          // Stage 1: Single swinging pendulum over hungry pup + 3 vertical stars
          {
            treat: { x: 102, y: 156, vx: 65, vy: 0 },
            ropes: [{ ax: 180, ay: 46, len: 136, cut: false }],
            pupX: 180,
            stars: [{ x: 180, y: 196 }, { x: 180, y: 266 }, { x: 180, y: 332 }],
            pads: [],
          },
          // Stage 2: Twin ropes holding treat suspended between left & right anchors
          {
            treat: { x: 180, y: 146, vx: 0, vy: 0 },
            ropes: [{ ax: 82, ay: 54, len: 144, cut: false }, { ax: 278, ay: 54, len: 144, cut: false }],
            pupX: 252,
            stars: [{ x: 224, y: 224 }, { x: 252, y: 294 }, { x: 252, y: 356 }],
            pads: [],
          },
          // Stage 3: Bouncy trampoline pad ricochets treat right into the pup!
          {
            treat: { x: 96, y: 120, vx: 15, vy: 0 },
            ropes: [{ ax: 96, ay: 38, len: 92, cut: false }],
            pupX: 268,
            stars: [{ x: 96, y: 230 }, { x: 186, y: 244 }, { x: 268, y: 320 }],
            pads: [{ x: 104, y: 318, ang: -0.45, vx: 245, vy: -290 }],
          },
          // Stage 4: Triple-rope swing across to left pup!
          {
            treat: { x: 244, y: 142, vx: -50, vy: 0 },
            ropes: [{ ax: 170, ay: 42, len: 124, cut: false }, { ax: 292, ay: 78, len: 108, cut: false }],
            pupX: 108,
            stars: [{ x: 170, y: 178 }, { x: 126, y: 264 }, { x: 108, y: 342 }],
            pads: [],
          },
        ];
        var lay = layouts[idx % layouts.length];
        a.treat = { x: lay.treat.x, y: lay.treat.y, vx: lay.treat.vx, vy: lay.treat.vy, r: 19, rot: 0 };
        a.ropes = lay.ropes.map(function (rp) { return { ax: rp.ax, ay: rp.ay, len: rp.len, cut: false }; });
        a.stars = lay.stars.map(function (st) { return { x: st.x, y: st.y, got: false }; });
        a.pads = lay.pads.map(function (pd) { return { x: pd.x, y: pd.y, ang: pd.ang, vx: pd.vx, vy: pd.vy, bounce: 0 }; });
        a.pup = { x: lay.pupX, y: CH - 48, r: 34, chomp: 0 };
        setHud('✂️ Stage ' + (idx + 1) + '/' + cfg.stages, '⭐ Stars: ' + a.starsTotal, '🔄 Tap Reset', idx + ' / ' + cfg.stages);
      }
      a._loadStage = loadStage;

      openArcadeModal(
        '✂️ Cut the Leash', api.diffPill(diff), '0 / ' + cfg.stages, cfg.time,
        '✂️ Stage 1/' + cfg.stages, '⭐ Stars: 0', '🍖 Feed the Pup!',
        '<b>Swipe across taut ropes</b> to cut them! Use pendulum swing &amp; bouncy pads to grab <b>⭐ Stars</b> and drop the Steak into the pup\'s mouth!'
      );
      loadStage(0);

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        cv.addEventListener('pointerdown', function (ev) {
          if (!a || a.finished) return;
          if (typeof initAudio === 'function') initAudio();
          a.slashing = true;
          var p = canvasPt(cv, ev, CW, CH); a.lastPt = p;
          a.slashTrail.push({ x: p.x, y: p.y, life: 0.22 });
          try { cv.setPointerCapture(ev.pointerId); } catch (e) {}
        });
        cv.addEventListener('pointermove', function (ev) {
          if (!a || a.finished || !a.slashing) return;
          var p = canvasPt(cv, ev, CW, CH);
          a.slashTrail.push({ x: p.x, y: p.y, life: 0.22 });
          if (a.slashTrail.length > 16) a.slashTrail.shift();
          if (a.lastPt && a.treat) {
            a.ropes.forEach(function (rp) {
              if (rp.cut) return;
              if (segSegHit(a.lastPt.x, a.lastPt.y, p.x, p.y, rp.ax, rp.ay, a.treat.x, a.treat.y)) {
                rp.cut = true;
                var mx = (rp.ax + a.treat.x) / 2, my = (rp.ay + a.treat.y) / 2;
                api.playNote(720, 0.08, 0.2);
                addBurst(a, mx, my, '#ffe082', 10);
                addRing(a, mx, my, '#ffffff', 36, 3);
                addFloat(a, mx, my - 10, '✂️ SNIP!', '#ffeb3b');
              }
            });
          }
          a.lastPt = p;
        });
        cv.addEventListener('pointerup', function () { a.slashing = false; a.lastPt = null; });
        cv.addEventListener('pointercancel', function () { a.slashing = false; a.lastPt = null; });
      }
    },
    tick: function (a, dt, api) {
      stepJuice(a, dt);
      var tr = a.treat;
      if (!tr) return;
      // Sub-stepped rope constraint physics for buttery pendulum swing!
      var sub = 4, sdt = dt / sub;
      for (var s = 0; s < sub; s++) {
        tr.vy += 460 * sdt;
        tr.x += tr.vx * sdt; tr.y += tr.vy * sdt;
        a.ropes.forEach(function (rp) {
          if (rp.cut) return;
          var dx = tr.x - rp.ax, dy = tr.y - rp.ay, d = Math.hypot(dx, dy);
          if (d > rp.len && d > 0.01) {
            var nx = dx / d, ny = dy / d;
            tr.x = rp.ax + nx * rp.len; tr.y = rp.ay + ny * rp.len;
            var radial = tr.vx * nx + tr.vy * ny;
            if (radial > 0) { tr.vx -= nx * radial; tr.vy -= ny * radial; }
            tr.vx *= 0.999; tr.vy *= 0.999;
          }
        });
      }
      tr.rot += tr.vx * 0.012 * dt;

      // Bouncy pads
      a.pads.forEach(function (pd) {
        pd.bounce = Math.max(0, pd.bounce - dt * 4);
        if (Math.hypot(tr.x - pd.x, tr.y - pd.y) < 34) {
          tr.vx = pd.vx; tr.vy = pd.vy; pd.bounce = 1.0; a.shake = 0.14;
          addRing(a, pd.x, pd.y, '#7ef27a', 48, 4);
          api.playNote(620, 0.1, 0.22); addFloat(a, pd.x, pd.y - 20, 'BOING!', '#7ef27a', true);
        }
      });

      // Collect Golden Stars!
      a.stars.forEach(function (st) {
        if (!st.got && Math.hypot(tr.x - st.x, tr.y - st.y) < 28) {
          st.got = true; a.starsTotal++;
          api.playNote(820 + a.starsTotal * 50, 0.1, 0.22);
          addBurst(a, st.x, st.y, '#ffeb3b', 12, '⭐'); addRing(a, st.x, st.y, '#ffeb3b', 42, 3.5);
          setHud(null, '⭐ Stars: ' + a.starsTotal, null, null);
        }
      });

      // Fed the waiting Pup?!
      if (Math.hypot(tr.x - a.pup.x, tr.y - a.pup.y) < tr.r + a.pup.r) {
        a.stageIdx++; a.pup.chomp = 1; a.shake = 0.16; triggerFlash(a, '#7ef27a', 0.25);
        api.playNote(880, 0.16, 0.25);
        addConfetti(a, a.pup.x, a.pup.y - 18, 20);
        addFloat(a, a.pup.x, a.pup.y - 40, '😋 NOM NOM!', '#7ef27a', true);
        if (a.stageIdx >= a.cfg.stages) {
          api.finish(true, {
            headline: 'Cut-the-Leash Master!',
            detail: 'Fed every pup across all ' + a.cfg.stages + ' rope puzzles & grabbed ' + a.starsTotal + ' ⭐!',
            cash: a.cfg.cash + a.starsTotal * 5, hearts: a.cfg.hearts, rep: a.cfg.rep, shave: a.cfg.shave,
            xp: 18 + a.cfg.hearts * 2, shortTag: 'Rope Pro!',
          });
          return;
        }
        a._loadStage(a.stageIdx);
      }

      // Fell off-screen? Instant painless respawn of the stage!
      if (tr.y > CH + 42 || tr.x < -42 || tr.x > CW + 42) {
        a.timeLeft = Math.max(0.2, a.timeLeft - 1.5); a.shake = 0.2;
        if (typeof sfx === 'function') sfx('error');
        addFloat(a, CW / 2, CH / 2, '🔄 MISSED! RETRYING (-1.5s)', '#ff7b72', true);
        a._loadStage(a.stageIdx);
      }

      for (var ti = a.slashTrail.length - 1; ti >= 0; ti--) { a.slashTrail[ti].life -= dt; if (a.slashTrail[ti].life <= 0) a.slashTrail.splice(ti, 1); }

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var ctx = cv.getContext('2d'), t = a._animT || 0;
        ctx.save(); ctx.scale(2, 2); applyShake(ctx, a);
        // Cozy cardboard Cut-the-Rope puzzle box background!
        var bg = ctx.createLinearGradient(0, 0, 0, CH);
        bg.addColorStop(0, '#d7b382'); bg.addColorStop(1, '#a97e4c');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, CW, CH);
        ctx.strokeStyle = 'rgba(90,55,25,0.12)'; ctx.lineWidth = 2;
        for (var gx = 30; gx < CW; gx += 40) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, CH); ctx.stroke(); }

        // Ropes & brass anchor rings
        a.ropes.forEach(function (rp) {
          ctx.fillStyle = '#5d4037'; ctx.strokeStyle = '#ffca28'; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.arc(rp.ax, rp.ay, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          if (rp.cut) return;
          ctx.strokeStyle = '#4e342e'; ctx.lineWidth = 5; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(rp.ax, rp.ay); ctx.lineTo(tr.x, tr.y); ctx.stroke();
          ctx.strokeStyle = '#d7a86e'; ctx.lineWidth = 2.5; ctx.setLineDash([6, 4]);
          ctx.beginPath(); ctx.moveTo(rp.ax, rp.ay); ctx.lineTo(tr.x, tr.y); ctx.stroke(); ctx.setLineDash([]);
        });

        // Bouncy trampoline pads
        a.pads.forEach(function (pd) {
          ctx.save(); ctx.translate(pd.x, pd.y); ctx.rotate(pd.ang);
          var sc = 1 + Math.sin(pd.bounce * Math.PI) * 0.25; ctx.scale(sc, sc);
          rrect(ctx, -32, -8, 64, 16, 8);
          ctx.fillStyle = '#66bb6a'; ctx.fill(); ctx.strokeStyle = '#1b5e20'; ctx.lineWidth = 2.5; ctx.stroke();
          drawEmoji(ctx, '⬆️', 0, 0, 14);
          ctx.restore();
        });

        // Floating Golden Stars
        a.stars.forEach(function (st, si) {
          if (st.got) return;
          var sc = 1 + Math.sin(t * 7 + si) * 0.14;
          ctx.save(); ctx.translate(st.x, st.y); ctx.scale(sc, sc);
          ctx.fillStyle = 'rgba(255,235,59,0.35)'; ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.fill();
          drawEmoji(ctx, '⭐', 0, 0, 26);
          ctx.restore();
        });

        // Hungry waiting pup at bottom opening mouth wide when treat approaches!
        var near = Math.hypot(tr.x - a.pup.x, tr.y - a.pup.y) < 120;
        ctx.fillStyle = '#5d4037'; rrect(ctx, a.pup.x - 36, a.pup.y + 18, 72, 16, 6); ctx.fill();
        drawPup(ctx, a.pupArt, a.pup.x, a.pup.y - (near ? Math.abs(Math.sin(t * 12)) * 6 : 0), near ? 64 : 56, 'excited');
        if (near) drawEmoji(ctx, '😋', a.pup.x + 28, a.pup.y - 26, 18);

        // Swinging giant steak treat!
        ctx.save(); ctx.translate(tr.x, tr.y); ctx.rotate(tr.rot);
        ctx.fillStyle = 'rgba(255,248,220,0.45)'; ctx.beginPath(); ctx.arc(0, 0, tr.r + 3, 0, Math.PI * 2); ctx.fill();
        drawEmoji(ctx, '🥩', 0, 0, 34);
        ctx.restore();

        // Scissor swipe trail
        if (a.slashTrail.length > 1) {
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(a.slashTrail[0].x, a.slashTrail[0].y);
          for (var k = 1; k < a.slashTrail.length; k++) ctx.lineTo(a.slashTrail[k].x, a.slashTrail[k].y);
          ctx.stroke();
        }
        drawJuice(ctx, a, CW, CH);
        if (api.stage) api.stage.drawCanvasOverlay(ctx, a, CW, CH);
        ctx.restore();
      }
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Treat Stayed Tied!', detail: 'Cleared ' + a.stageIdx + ' / ' + a.cfg.stages + ' rope puzzles!',
          fine: a.cfg.fine, fineLabel: 'Untangle Fee', rep: a.cfg.failRep, failRepMsg: '✂️ Cut the Leash timed out!',
        });
      }
    },
  });

  // ============================================================================================
  // 15. KITCHEN — 🍉 PUP-BOWL DROP & MERGE (Inspired by Suika / Watermelon Game Physics!)
  // ============================================================================================
  var SUIKA_CFG = {
    easy:   { goal: 180, time: 34, cash: 70,  hearts: 4,  rep: 0.13, shave: 1000, fine: 25,  failRep: -0.10, moodDrop: 8 },
    medium: { goal: 280, time: 36, cash: 115, hearts: 6,  rep: 0.19, shave: 1700, fine: 50,  failRep: -0.18, moodDrop: 12 },
    hard:   { goal: 400, time: 38, cash: 190, hearts: 9,  rep: 0.27, shave: 2900, fine: 85,  failRep: -0.26, moodDrop: 16 },
    expert: { goal: 540, time: 38, cash: 300, hearts: 15, rep: 0.39, shave: 4700, fine: 135, failRep: -0.36, moodDrop: 22 },
  };
  var SUIKA_TIERS = [
    { r: 15, ico: '🫐', col: '#5c6bc0', pts: 12 },
    { r: 20, ico: '🍪', col: '#d49b54', pts: 24 },
    { r: 25, ico: '🥕', col: '#ff7043', pts: 42 },
    { r: 31, ico: '🍎', col: '#ef5350', pts: 68 },
    { r: 37, ico: '🍗', col: '#c97a32', pts: 105 },
    { r: 44, ico: '🥩', col: '#c62828', pts: 160 },
    { r: 52, ico: '🎂', col: '#ec407a', pts: 250 },
  ];

  MINIGAMES.register('ios_suika', {
    icon: '🍉',
    title: 'Pup-Bowl Drop & Merge',
    warn: '🍉 Kitchen Hit: Pup-Bowl Suika Merge in {s}…',
    area: 'kitchen',
    start: function (diff, api) {
      var cfg = SUIKA_CFG[diff.id];
      var a = {
        kind: 'ios_suika', diff: diff, cfg: cfg, cw: CW, ch: CH,
        bowlL: 28, bowlR: CW - 28, bowlB: CH - 22, dangerY: 112,
        dropX: CW / 2, curTier: randi(0, 2), nextTier: randi(0, 2), dropCd: 0,
        balls: [], score: 0, merges: 0, overT: 0,
        parts: [], floats: [], rings: [], confetti: [], shake: 0,
        timeLeft: cfg.time, maxTime: cfg.time, finished: false,
      };
      api.setActive(a);
      openArcadeModal(
        '🍉 Pup-Bowl Merge', api.diffPill(diff), '0 / ' + cfg.goal, cfg.time,
        '🎯 Goal ' + cfg.goal, 'Next: ' + SUIKA_TIERS[a.nextTier].ico, '🔥 Drop & Merge!',
        '<b>Slide left/right &amp; release</b> to drop treats into the bowl! Matching treats <b>MERGE</b> into giant gourmet treats — don\'t overflow!'
      );
      var cv = document.getElementById('mgCanvas');
      if (cv) {
        function aim(ev) {
          var p = canvasPt(cv, ev, CW, CH);
          var r = SUIKA_TIERS[a.curTier].r;
          a.dropX = clamp(p.x, a.bowlL + r + 4, a.bowlR - r - 4);
        }
        cv.addEventListener('pointerdown', function (ev) {
          if (!a || a.finished) return;
          if (typeof initAudio === 'function') initAudio();
          aim(ev); try { cv.setPointerCapture(ev.pointerId); } catch (e) {}
        });
        cv.addEventListener('pointermove', function (ev) { if (ev.buttons > 0 || ev.pointerType === 'touch') aim(ev); });
        cv.addEventListener('pointerup', function (ev) {
          if (!a || a.finished || a.dropCd > 0) return;
          aim(ev);
          var tDef = SUIKA_TIERS[a.curTier];
          a.balls.push({ x: a.dropX, y: 74, vx: rand(-8, 8), vy: 40, r: tDef.r, tier: a.curTier, pop: 0, age: 0 });
          a.curTier = a.nextTier; a.nextTier = randi(0, 2); a.dropCd = 0.34;
          api.playNote(440, 0.06, 0.16);
          setHud(null, 'Next: ' + SUIKA_TIERS[a.nextTier].ico, null, null);
        });
      }
    },
    tick: function (a, dt, api) {
      var cfg = a.cfg;
      stepJuice(a, dt);
      a.dropCd = Math.max(0, a.dropCd - dt);

      // Sub-stepped 2D rigid-circle gravity & Suika merge physics!
      var sub = 3, sdt = dt / sub;
      for (var s = 0; s < sub; s++) {
        for (var i = 0; i < a.balls.length; i++) {
          var b = a.balls[i];
          b.age += sdt;
          if (b.pop > 0) b.pop = Math.max(0, b.pop - sdt * 4);
          b.vy += 580 * sdt;
          b.x += b.vx * sdt; b.y += b.vy * sdt;
          b.vx *= 0.992;
          if (b.x - b.r < a.bowlL) { b.x = a.bowlL + b.r; b.vx = Math.abs(b.vx) * 0.45; }
          if (b.x + b.r > a.bowlR) { b.x = a.bowlR - b.r; b.vx = -Math.abs(b.vx) * 0.45; }
          if (b.y + b.r > a.bowlB) { b.y = a.bowlB - b.r; b.vy = -Math.abs(b.vy) * 0.25; b.vx *= 0.88; }
        }
        // Pairwise collisions & merges
        for (var i2 = 0; i2 < a.balls.length; i2++) {
          for (var j2 = i2 + 1; j2 < a.balls.length; j2++) {
            var b1 = a.balls[i2], b2 = a.balls[j2];
            if (!b1 || !b2 || b1.dead || b2.dead) continue;
            var dx = b2.x - b1.x, dy = b2.y - b1.y, d = Math.hypot(dx, dy), minD = b1.r + b2.r;
            if (d < minD) {
              if (b1.tier === b2.tier && b1.tier < SUIKA_TIERS.length - 1) {
                b1.dead = true; b2.dead = true;
                var nt = b1.tier + 1, def = SUIKA_TIERS[nt];
                var mx = (b1.x + b2.x) / 2, my = (b1.y + b2.y) / 2;
                a.balls.push({ x: clamp(mx, a.bowlL + def.r, a.bowlR - def.r), y: Math.min(a.bowlB - def.r, my), vx: (b1.vx + b2.vx) * 0.3, vy: -80, r: def.r, tier: nt, pop: 1, age: 0.5 });
                a.score += def.pts; a.merges++; a.shake = 0.14 + nt * 0.03;
                api.playNote(500 + nt * 85, 0.12, 0.22);
                addBurst(a, mx, my, def.col, 12); addRing(a, mx, my, '#ffeb3b', def.r * 1.9, 4);
                if (nt >= 3) addConfetti(a, mx, my, 16);
                addFloat(a, mx, my - 12, def.ico + ' +' + def.pts + '!', '#ffeb3b', nt >= 3);
                setHud('🎯 ' + a.score + '/' + cfg.goal, 'Next: ' + SUIKA_TIERS[a.nextTier].ico, '✨ Merges: ' + a.merges, a.score + ' / ' + cfg.goal);
                if (a.score >= cfg.goal && !a.finished) {
                  addConfetti(a, CW / 2, CH / 2, 34);
                  api.finish(true, {
                    headline: 'Suika Master Chef!',
                    detail: 'Merged ' + a.merges + ' gourmet puppy treats for ' + a.score + ' pts!',
                    cash: cfg.cash, hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave,
                    xp: 18 + cfg.hearts * 2, shortTag: 'Suika Pro!',
                  });
                  return;
                }
              } else if (d > 0.001) {
                var nx = dx / d, ny = dy / d, ov = (minD - d) * 0.52;
                b1.x -= nx * ov; b1.y -= ny * ov; b2.x += nx * ov; b2.y += ny * ov;
                var rvx = b2.vx - b1.vx, rvy = b2.vy - b1.vy, vn = rvx * nx + rvy * ny;
                if (vn < 0) {
                  var imp = -vn * 0.55;
                  b1.vx -= nx * imp; b1.vy -= ny * imp; b2.vx += nx * imp; b2.vy += ny * imp;
                }
              }
            }
          }
        }
        a.balls = a.balls.filter(function (b) { return !b.dead; });
      }

      // Overflow check (settled ball sticking above danger line for 1.6s)
      var overflowing = a.balls.some(function (b) { return b.age > 1.2 && (b.y - b.r) < a.dangerY; });
      if (overflowing) a.overT += dt; else a.overT = Math.max(0, a.overT - dt * 2);
      if (a.overT >= 1.8 && !a.finished) {
        api.finish(false, {
          headline: 'Mixing Bowl Overflowed!', detail: 'Scored ' + a.score + ' / ' + cfg.goal + ' pts before treats spilled over!',
          fine: cfg.fine, fineLabel: 'Bowl Cleanup', moodDrop: cfg.moodDrop, rep: cfg.failRep, failRepMsg: '🍉 Pup-Bowl overflowed!',
        });
        return;
      }

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var ctx = cv.getContext('2d'), t = a._animT || 0;
        ctx.save(); ctx.scale(2, 2); applyShake(ctx, a);
        var bg = ctx.createLinearGradient(0, 0, 0, CH);
        bg.addColorStop(0, '#fff3e0'); bg.addColorStop(1, '#ffe0b2');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, CW, CH);

        // Glass Mixing Bowl
        ctx.fillStyle = 'rgba(255,255,255,0.62)';
        ctx.fillRect(a.bowlL, a.dangerY, a.bowlR - a.bowlL, a.bowlB - a.dangerY);
        ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(a.bowlL, a.dangerY - 8); ctx.lineTo(a.bowlL, a.bowlB); ctx.lineTo(a.bowlR, a.bowlB); ctx.lineTo(a.bowlR, a.dangerY - 8); ctx.stroke();

        // Danger overflow dashed line
        ctx.strokeStyle = overflowing ? '#ef5350' : 'rgba(239,83,80,0.45)';
        ctx.lineWidth = overflowing ? 3 : 1.8; ctx.setLineDash([7, 5]);
        ctx.beginPath(); ctx.moveTo(a.bowlL + 4, a.dangerY); ctx.lineTo(a.bowlR - 4, a.dangerY); ctx.stroke(); ctx.setLineDash([]);

        // Drop guide line & hovering treat!
        if (a.dropCd <= 0) {
          var curD = SUIKA_TIERS[a.curTier];
          ctx.strokeStyle = 'rgba(141,110,99,0.4)'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]);
          ctx.beginPath(); ctx.moveTo(a.dropX, 74); ctx.lineTo(a.dropX, a.bowlB); ctx.stroke(); ctx.setLineDash([]);
          ctx.fillStyle = curD.col; ctx.strokeStyle = '#3b2a20'; ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.arc(a.dropX, 70, curD.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          drawEmoji(ctx, curD.ico, a.dropX, 71, Math.round(curD.r * 1.25));
          drawEmoji(ctx, '🐾', a.dropX, 34, 24);
        }

        // Evolution chart strip at top
        ctx.fillStyle = 'rgba(59,42,32,0.75)'; rrect(ctx, 18, 6, CW - 36, 20, 8); ctx.fill();
        ctx.fillStyle = '#ffe082'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('🫐 → 🍪 → 🥕 → 🍎 → 🍗 → 🥩 → 🎂', CW / 2, 16);

        // Bouncing treats inside bowl!
        a.balls.forEach(function (b) {
          var def = SUIKA_TIERS[b.tier];
          var sc = 1 + Math.sin(b.pop * Math.PI) * 0.24;
          ctx.save(); ctx.translate(b.x, b.y); ctx.scale(sc, sc);
          ctx.fillStyle = def.col; ctx.strokeStyle = '#3b2a20'; ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          ctx.beginPath(); ctx.arc(-b.r * 0.28, -b.r * 0.28, b.r * 0.34, 0, Math.PI * 2); ctx.fill();
          drawEmoji(ctx, def.ico, 0, 1, Math.round(b.r * 1.25));
          ctx.restore();
        });

        drawJuice(ctx, a, CW, CH);
        if (api.stage) api.stage.drawCanvasOverlay(ctx, a, CW, CH);
        ctx.restore();
      }
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Kitchen Timer Buzzed!', detail: 'Merged ' + a.score + ' / ' + cfg.goal + ' pts in Pup-Bowl Merge!',
          fine: cfg.fine, fineLabel: 'Ingredient Waste', moodDrop: cfg.moodDrop, rep: cfg.failRep, failRepMsg: '🍉 Pup-Bowl Merge timed out!',
        });
      }
    },
  });
})();

// ============================================================================================
// PART 2: PUPPY TREATS 2048, FLAPPY PUP (Flappy Bird) & CROSSY PUP (Crossy Road)
// ============================================================================================
(function () {
  if (typeof MINIGAMES === 'undefined' || !window.__ARCADE_HELPERS__) return;
  var H = window.__ARCADE_HELPERS__;
  var CW = H.CW, CH = H.CH, rand = H.rand, randi = H.randi, clamp = H.clamp, pick = H.pick;
  var pickBreeds = H.pickBreeds, drawPup = H.drawPup, drawEmoji = H.drawEmoji, rrect = H.rrect;
  var addBurst = H.addBurst, addConfetti = H.addConfetti, addRing = H.addRing, addBeam = H.addBeam;
  var triggerFlash = H.triggerFlash, addFloat = H.addFloat, stepJuice = H.stepJuice;
  var drawAmbientSparkles = H.drawAmbientSparkles, drawFeverAura = H.drawFeverAura;
  var drawJuice = H.drawJuice, applyShake = H.applyShake, canvasPt = H.canvasPt;
  var heartsStr = H.heartsStr, openArcadeModal = H.openArcadeModal, setHud = H.setHud;

  // ============================================================================================
  // 16. KITCHEN — 🔢 PUPPY TREATS 2048 (Inspired by 2048 — Swipe-to-Merge Evolving Treats!)
  // ============================================================================================
  var M2048_CFG = {
    easy:   { goal: 180, time: 34, cash: 70,  hearts: 4,  rep: 0.13, shave: 1000, fine: 25,  failRep: -0.10, moodDrop: 8 },
    medium: { goal: 320, time: 36, cash: 115, hearts: 6,  rep: 0.19, shave: 1700, fine: 50,  failRep: -0.18, moodDrop: 12 },
    hard:   { goal: 480, time: 38, cash: 190, hearts: 9,  rep: 0.27, shave: 2900, fine: 85,  failRep: -0.26, moodDrop: 16 },
    expert: { goal: 680, time: 38, cash: 300, hearts: 15, rep: 0.39, shave: 4700, fine: 135, failRep: -0.36, moodDrop: 22 },
  };
  var T2048_META = {
    2:   { ico: '🫐', bg: '#eceff1', fg: '#37474f' },
    4:   { ico: '🍪', bg: '#ffe0b2', fg: '#5d4037' },
    8:   { ico: '🦴', bg: '#ffb74d', fg: '#ffffff' },
    16:  { ico: '🥕', bg: '#ff8a65', fg: '#ffffff' },
    32:  { ico: '🍗', bg: '#ef5350', fg: '#ffffff' },
    64:  { ico: '🥩', bg: '#ec407a', fg: '#ffffff' },
    128: { ico: '🎂', bg: '#ffca28', fg: '#3b2a20' },
    256: { ico: '👑', bg: '#ab47bc', fg: '#ffffff' },
  };

  MINIGAMES.register('ios_2048', {
    icon: '🔢',
    title: 'Puppy Treats 2048',
    warn: '🔢 Kitchen Classic: Puppy Treats 2048 in {s}…',
    area: 'kitchen',
    start: function (diff, api) {
      var cfg = M2048_CFG[diff.id];
      var N = 4, CELL = 76, OX = (CW - N * CELL) / 2, OY = 128;
      var grid = [[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]];
      var pops = [[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]];

      function spawnTile() {
        var empty = [];
        for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) if (grid[r][c] === 0) empty.push([r, c]);
        if (!empty.length) return false;
        var pt = pick(empty);
        grid[pt[0]][pt[1]] = Math.random() < 0.8 ? 2 : 4;
        pops[pt[0]][pt[1]] = 1.0;
        return true;
      }
      spawnTile(); spawnTile(); spawnTile();

      var a = {
        kind: 'ios_2048', diff: diff, cfg: cfg, cw: CW, ch: CH,
        N: N, CELL: CELL, OX: OX, OY: OY, grid: grid, pops: pops,
        pups: pickBreeds(2), score: 0, bestTile: 4, swipe: null,
        parts: [], floats: [], rings: [], confetti: [], shake: 0,
        timeLeft: cfg.time, maxTime: cfg.time, finished: false,
      };
      api.setActive(a);

      function slideLine(arr) {
        var vals = arr.filter(function (v) { return v > 0; });
        var out = [], mergedPts = 0, mergedIdxs = [];
        for (var i = 0; i < vals.length; i++) {
          if (i + 1 < vals.length && vals[i] === vals[i + 1]) {
            var nv = vals[i] * 2;
            out.push(nv); mergedPts += nv; mergedIdxs.push(out.length - 1); i++;
          } else out.push(vals[i]);
        }
        while (out.length < N) out.push(0);
        return { out: out, pts: mergedPts, mergedIdxs: mergedIdxs };
      }

      function doMove(dir) {
        if (!a || a.finished) return;
        var moved = false, totalPts = 0;
        for (var idx = 0; idx < N; idx++) {
          var line = [];
          for (var k = 0; k < N; k++) {
            var r = dir === 'left' || dir === 'right' ? idx : (dir === 'up' ? k : N - 1 - k);
            var c = dir === 'up' || dir === 'down' ? idx : (dir === 'left' ? k : N - 1 - k);
            line.push(grid[r][c]);
          }
          var res = slideLine(line);
          totalPts += res.pts;
          for (var k2 = 0; k2 < N; k2++) {
            var r2 = dir === 'left' || dir === 'right' ? idx : (dir === 'up' ? k2 : N - 1 - k2);
            var c2 = dir === 'up' || dir === 'down' ? idx : (dir === 'left' ? k2 : N - 1 - k2);
            if (grid[r2][c2] !== res.out[k2]) moved = true;
            grid[r2][c2] = res.out[k2];
            if (res.out[k2] > a.bestTile) a.bestTile = res.out[k2];
            if (res.mergedIdxs.indexOf(k2) >= 0) {
              pops[r2][c2] = 1.0;
              var px = OX + c2 * CELL + CELL / 2, py = OY + r2 * CELL + CELL / 2;
              var meta = T2048_META[res.out[k2]] || T2048_META[256];
              addBurst(a, px, py, meta.bg, 8);
              if (res.out[k2] >= 16) addRing(a, px, py, '#ffeb3b', 52, 4);
              if (res.out[k2] >= 64) { addConfetti(a, px, py, 16); a.shake = 0.18; }
            }
          }
        }
        if (!moved) return;
        spawnTile();
        a.score += totalPts;
        if (totalPts > 0) {
          api.playNote(480 + Math.min(360, totalPts * 4), 0.1, 0.2);
          addFloat(a, CW / 2, 102, '+' + totalPts + '!', '#ffeb3b', totalPts >= 16);
        } else {
          api.playNote(360, 0.05, 0.12);
        }
        setHud('🎯 ' + a.score + '/' + cfg.goal, '👑 Best: ' + a.bestTile, 'Swipe ⬆️⬇️⬅️➡️', a.score + ' / ' + cfg.goal);
        if (a.score >= cfg.goal) {
          addConfetti(a, CW / 2, CH / 2, 34);
          api.finish(true, {
            headline: '2048 Gourmet Master!',
            detail: 'Merged Puppy Treats to ' + a.score + ' pts (Top Treat: ' + a.bestTile + ')!',
            cash: cfg.cash, hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave,
            xp: 18 + cfg.hearts * 2, shortTag: '2048 Pro!',
          });
        }
      }
      a._move = doMove;

      openArcadeModal(
        '🔢 Puppy Treats 2048', api.diffPill(diff), '0 / ' + cfg.goal, cfg.time,
        '🎯 Goal ' + cfg.goal, '👑 Best: 4', 'Swipe ⬆️⬇️⬅️➡️',
        '<b>Swipe UP, DOWN, LEFT, or RIGHT</b> to slide &amp; merge matching treats! Combine 🫐→🍪→🦴→🥕→🍗→🥩 to hit the target score!'
      );

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        cv.addEventListener('pointerdown', function (ev) {
          if (!a || a.finished) return;
          if (typeof initAudio === 'function') initAudio();
          var p = canvasPt(cv, ev, CW, CH); a.swipe = { sx: p.x, sy: p.y, fired: false };
          try { cv.setPointerCapture(ev.pointerId); } catch (e) {}
        });
        cv.addEventListener('pointermove', function (ev) {
          if (!a || !a.swipe || a.swipe.fired || a.finished) return;
          var p = canvasPt(cv, ev, CW, CH);
          var dx = p.x - a.swipe.sx, dy = p.y - a.swipe.sy;
          if (Math.hypot(dx, dy) >= 26) {
            a.swipe.fired = true;
            doMove(Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
          }
        });
        cv.addEventListener('pointerup', function () { if (a) a.swipe = null; });
        cv.addEventListener('pointercancel', function () { if (a) a.swipe = null; });
      }
    },
    tick: function (a, dt, api) {
      stepJuice(a, dt);
      for (var r = 0; r < a.N; r++) for (var c = 0; c < a.N; c++) {
        if (a.pops[r][c] > 0) a.pops[r][c] = Math.max(0, a.pops[r][c] - dt * 5);
      }
      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var ctx = cv.getContext('2d'), t = a._animT || 0;
        ctx.save(); ctx.scale(2, 2); applyShake(ctx, a);
        var bg = ctx.createLinearGradient(0, 0, 0, CH);
        bg.addColorStop(0, '#5d4037'); bg.addColorStop(1, '#3e2723');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, CW, CH);
        drawAmbientSparkles(ctx, CW, CH, t, 'rgba(255,235,170,0.22)');

        // Top kitchen scoreboard with cheering dogs
        drawPup(ctx, a.pups[0], 54, 58 - Math.abs(Math.sin(t * 5)) * 4, 54, 'excited');
        drawPup(ctx, a.pups[1], CW - 54, 58 - Math.abs(Math.sin(t * 5 + 1.4)) * 4, 54, 'excited');
        ctx.fillStyle = '#2d1a12'; rrect(ctx, 98, 22, CW - 196, 66, 12); ctx.fill();
        ctx.strokeStyle = '#ffca28'; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffe082'; ctx.font = 'bold 11px sans-serif'; ctx.fillText('2048 TREAT SCORE', CW / 2, 38);
        ctx.fillStyle = '#ffffff'; ctx.font = 'bold 21px sans-serif'; ctx.fillText(a.score + ' / ' + a.cfg.goal, CW / 2, 62);
        rrect(ctx, 110, 76, CW - 220, 6, 3); ctx.fillStyle = '#180d08'; ctx.fill();
        rrect(ctx, 110, 76, (CW - 220) * clamp(a.score / a.cfg.goal, 0, 1), 6, 3); ctx.fillStyle = '#66bb6a'; ctx.fill();

        // 4x4 Glossy Kitchen Baking Tray
        rrect(ctx, a.OX - 8, a.OY - 8, a.N * a.CELL + 16, a.N * a.CELL + 16, 16);
        ctx.fillStyle = '#8d6e63'; ctx.fill();
        ctx.strokeStyle = '#ffca28'; ctx.lineWidth = 3; ctx.stroke();

        for (var rr = 0; rr < a.N; rr++) {
          for (var cc = 0; cc < a.N; cc++) {
            var x = a.OX + cc * a.CELL, y = a.OY + rr * a.CELL;
            rrect(ctx, x + 4, y + 4, a.CELL - 8, a.CELL - 8, 10);
            ctx.fillStyle = 'rgba(45,26,18,0.45)'; ctx.fill();
            var v = a.grid[rr][cc];
            if (v > 0) {
              var meta = T2048_META[v] || T2048_META[256];
              var sc = 1 + Math.sin(a.pops[rr][cc] * Math.PI) * 0.18;
              ctx.save(); ctx.translate(x + a.CELL / 2, y + a.CELL / 2); ctx.scale(sc, sc);
              rrect(ctx, -a.CELL / 2 + 4, -a.CELL / 2 + 4, a.CELL - 8, a.CELL - 8, 10);
              ctx.fillStyle = meta.bg; ctx.fill();
              ctx.strokeStyle = v >= 64 ? '#ffeb3b' : '#3b2a20'; ctx.lineWidth = v >= 64 ? 3 : 2; ctx.stroke();
              drawEmoji(ctx, meta.ico, 0, -9, 27);
              ctx.fillStyle = meta.fg; ctx.font = 'bold 16px sans-serif';
              ctx.fillText(String(v), 0, 17);
              ctx.restore();
            }
          }
        }
        drawJuice(ctx, a, CW, CH);
        if (api.stage) api.stage.drawCanvasOverlay(ctx, a, CW, CH);
        ctx.restore();
      }
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Oven Timer Buzzed!', detail: 'Scored ' + a.score + ' / ' + a.cfg.goal + ' pts in Puppy Treats 2048!',
          fine: a.cfg.fine, fineLabel: 'Tray Cleanup', moodDrop: a.cfg.moodDrop, rep: a.cfg.failRep, failRepMsg: '🔢 Puppy 2048 timed out!',
        });
      }
    },
  });

  // ============================================================================================
  // 17. YARD — 🪽 FLAPPY PUP (Inspired by Flappy Bird — Winged Pup Through Agility Pipes!)
  // ============================================================================================
  var FLAPPY_CFG = {
    easy:   { goal: 10, gap: 138, spd: 132, spawn: 1.55, time: 26, cash: 70,  hearts: 4,  rep: 0.13, shave: 1000, fine: 25,  failRep: -0.10, muddy: 1 },
    medium: { goal: 13, gap: 124, spd: 152, spawn: 1.38, time: 28, cash: 115, hearts: 6,  rep: 0.19, shave: 1700, fine: 50,  failRep: -0.18, muddy: 2 },
    hard:   { goal: 16, gap: 112, spd: 172, spawn: 1.24, time: 30, cash: 190, hearts: 9,  rep: 0.27, shave: 2900, fine: 85,  failRep: -0.26, muddy: 2 },
    expert: { goal: 20, gap: 102, spd: 192, spawn: 1.12, time: 30, cash: 300, hearts: 15, rep: 0.39, shave: 4700, fine: 135, failRep: -0.36, muddy: 3 },
  };

  MINIGAMES.register('ios_flappy', {
    icon: '🪽',
    title: 'Flappy Pup',
    warn: '🪽 Yard Classic: Flappy Pup in {s}…',
    area: 'yard',
    start: function (diff, api) {
      var cfg = FLAPPY_CFG[diff.id];
      var a = {
        kind: 'ios_flappy', diff: diff, cfg: cfg, cw: CW, ch: CH,
        pupArt: pickBreeds(1)[0],
        py: CH * 0.44, vy: -80, flapAnim: 0, invuln: 0,
        pipes: [], score: 0, lives: 3, maxLives: 3, spawnT: 0.6, hillOff: 0,
        parts: [], floats: [], rings: [], confetti: [], shake: 0,
        timeLeft: cfg.time, maxTime: cfg.time, finished: false,
      };
      api.setActive(a);
      openArcadeModal(
        '🪽 Flappy Pup', api.diffPill(diff), '0 / ' + cfg.goal, cfg.time,
        heartsStr(3, 3), '👆 TAP to Flap!', '🦴 Grab Bones (+1)!',
        '<b>TAP anywhere</b> to flap your winged pup through agility pipes! Collect floating <b>🦴 Golden Bones</b> for bonus points!'
      );
      var cv = document.getElementById('mgCanvas');
      if (cv) {
        cv.addEventListener('pointerdown', function () {
          if (!a || a.finished) return;
          if (typeof initAudio === 'function') initAudio();
          a.vy = -265; a.flapAnim = 1.0;
          api.playNote(580, 0.06, 0.16);
          addBurst(a, 96, a.py + 10, '#ffffff', 5);
        });
      }
    },
    tick: function (a, dt, api) {
      var cfg = a.cfg;
      stepJuice(a, dt);
      a.flapAnim = Math.max(0, a.flapAnim - dt * 5);
      a.invuln = Math.max(0, a.invuln - dt);
      a.hillOff = (a.hillOff + cfg.spd * 0.45 * dt) % 120;

      // Pup gravity physics
      a.vy += 680 * dt;
      a.py += a.vy * dt;
      if (a.py < 24) { a.py = 24; a.vy = 20; }
      if (a.py > CH - 48) {
        a.py = CH - 48; a.vy = -230;
        if (a.invuln <= 0) takeHit();
      }

      function addPoint(pts, x, y, lbl) {
        a.score += pts;
        api.playNote(660 + (a.score % 6) * 55, 0.09, 0.2);
        addFloat(a, x, y, lbl, '#ffeb3b', pts > 1);
        setHud(heartsStr(a.lives, a.maxLives), '🪽 Flap!', '🦴 ' + a.score, a.score + ' / ' + cfg.goal);
        if (a.score >= cfg.goal && !a.finished) {
          addConfetti(a, CW / 2, CH / 2, 34);
          api.finish(true, {
            headline: 'Sky-High Flappy Pup!',
            detail: 'Soared past agility pipes & scored ' + a.score + ' pts!',
            cash: cfg.cash, hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave,
            xp: 18 + cfg.hearts * 2, shortTag: 'Flappy Pup!',
          });
        }
      }

      function takeHit() {
        a.lives--; a.invuln = 1.4; a.shake = 0.34; triggerFlash(a, '#ff5252', 0.35);
        if (typeof sfx === 'function') sfx('error');
        addBurst(a, 100, a.py, '#ff5252', 12, '💥');
        addFloat(a, 100, a.py - 26, '💥 BONK! -1❤️', '#ff7b72', true);
        setHud(heartsStr(a.lives, a.maxLives), null, null, null);
        if (a.lives <= 0 && !a.finished) {
          api.finish(false, {
            headline: 'Bumped Too Many Pipes!', detail: 'Scored ' + a.score + ' / ' + cfg.goal + ' pts in Flappy Pup!',
            fine: cfg.fine, fineLabel: 'Wing Checkup', muddyDogs: cfg.muddy, rep: cfg.failRep, failRepMsg: '🪽 Flappy Pup crashed!',
          });
        }
      }

      // Spawn agility pipes + floating golden bones inside gaps
      a.spawnT -= dt;
      if (a.spawnT <= 0) {
        a.spawnT = cfg.spawn;
        var gapY = rand(108, CH - 148);
        a.pipes.push({ x: CW + 34, w: 50, gapY: gapY, gapH: cfg.gap, passed: false, bone: true });
      }

      for (var i = a.pipes.length - 1; i >= 0; i--) {
        var p = a.pipes[i]; p.x -= cfg.spd * dt;
        var px = 100, pr = 16;
        if (!p.passed && p.x + p.w / 2 < px) {
          p.passed = true; addPoint(1, px + 18, a.py - 20, '+1');
        }
        if (p.bone && Math.hypot(px - p.x, a.py - p.gapY) < 28) {
          p.bone = false; addBurst(a, p.x, p.gapY, '#ffeb3b', 10, '✨'); addRing(a, p.x, p.gapY, '#ffeb3b', 38, 3.5);
          addPoint(1, p.x, p.gapY - 14, '🦴 +1 BONUS!');
        }
        // Pipe collision
        if (a.invuln <= 0 && px + pr > p.x - p.w / 2 && px - pr < p.x + p.w / 2) {
          if (a.py - pr < p.gapY - p.gapH / 2 || a.py + pr > p.gapY + p.gapH / 2) {
            a.vy = -190; takeHit();
          }
        }
        if (p.x < -50) a.pipes.splice(i, 1);
      }

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var ctx = cv.getContext('2d'), t = a._animT || 0;
        ctx.save(); ctx.scale(2, 2); applyShake(ctx, a);
        var sky = ctx.createLinearGradient(0, 0, 0, CH);
        sky.addColorStop(0, '#29b6f6'); sky.addColorStop(0.85, '#b3e5fc'); sky.addColorStop(1, '#e1f5fe');
        ctx.fillStyle = sky; ctx.fillRect(0, 0, CW, CH);
        // Drifting clouds
        ctx.fillStyle = 'rgba(255,255,255,0.72)';
        for (var cl = 0; cl < 3; cl++) {
          var cx = ((CW - (t * (18 + cl * 8) + cl * 130) % (CW + 100)) + 40);
          ctx.beginPath(); ctx.ellipse(cx, 54 + cl * 48, 36, 14, 0, 0, Math.PI * 2); ctx.fill();
        }
        // Parallax rolling park hills
        ctx.fillStyle = '#81c784';
        for (var hx = -a.hillOff; hx < CW + 120; hx += 120) {
          ctx.beginPath(); ctx.arc(hx, CH - 24, 72, Math.PI, 0); ctx.fill();
        }

        // Pipes (Green Park Agility Pipes with red fire-hydrant caps!)
        a.pipes.forEach(function (p) {
          var topH = p.gapY - p.gapH / 2, botY = p.gapY + p.gapH / 2;
          var pg = ctx.createLinearGradient(p.x - p.w / 2, 0, p.x + p.w / 2, 0);
          pg.addColorStop(0, '#43a047'); pg.addColorStop(0.35, '#81c784'); pg.addColorStop(1, '#2e7d32');
          ctx.fillStyle = pg; ctx.strokeStyle = '#1b5e20'; ctx.lineWidth = 2.5;
          // Top pipe
          ctx.fillRect(p.x - p.w / 2, 0, p.w, topH); ctx.strokeRect(p.x - p.w / 2, -2, p.w, topH + 2);
          rrect(ctx, p.x - p.w / 2 - 4, topH - 18, p.w + 8, 18, 4); ctx.fill(); ctx.stroke();
          // Bottom pipe
          ctx.fillRect(p.x - p.w / 2, botY, p.w, CH - 28 - botY); ctx.strokeRect(p.x - p.w / 2, botY, p.w, CH - 28 - botY);
          rrect(ctx, p.x - p.w / 2 - 4, botY, p.w + 8, 18, 4); ctx.fill(); ctx.stroke();
          // Floating Golden Bone inside gap
          if (p.bone) drawEmoji(ctx, '🦴', p.x, p.gapY + Math.sin(t * 7 + p.x) * 4, 24);
        });

        // Scrolling grass ground strip
        ctx.fillStyle = '#558b2f'; ctx.fillRect(0, CH - 28, CW, 28);
        ctx.fillStyle = '#7cb342';
        for (var gx = -(a.hillOff * 2) % 28; gx < CW; gx += 28) ctx.fillRect(gx, CH - 28, 14, 8);

        // Winged Flappy Pup with dynamic tilt & flapping angel wings!
        ctx.save();
        ctx.translate(100, a.py);
        ctx.rotate(clamp(a.vy / 580, -0.45, 0.55));
        if (a.invuln > 0 && Math.floor(t * 14) % 2 === 0) ctx.globalAlpha = 0.45;
        // Flapping golden wings
        var wAng = -0.5 + a.flapAnim * 1.15;
        ctx.save(); ctx.translate(-12, -2); ctx.rotate(wAng);
        ctx.fillStyle = '#fff9c4'; ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(-10, -4, 14, 8, -0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
        drawPup(ctx, a.pupArt, 0, 0, 42, 'excited');
        ctx.restore();

        drawJuice(ctx, a, CW, CH);
        if (api.stage) api.stage.drawCanvasOverlay(ctx, a, CW, CH);
        ctx.restore();
      }
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Flight Time Up!', detail: 'Scored ' + a.score + ' / ' + cfg.goal + ' pts in Flappy Pup!',
          fine: cfg.fine, fineLabel: 'Landing Fee', muddyDogs: cfg.muddy, rep: cfg.failRep, failRepMsg: '🪽 Flappy Pup timed out!',
        });
      }
    },
  });

  // ============================================================================================
  // 18. YARD — 🚗 CROSSY PUP (Inspired by Crossy Road — Roads, Floating Log Rivers & Trains!)
  // ============================================================================================
  var CROSSY_CFG = {
    easy:   { goal: 12, spdM: 0.85, time: 28, cash: 70,  hearts: 4,  rep: 0.13, shave: 1000, fine: 25,  failRep: -0.10, muddy: 1 },
    medium: { goal: 16, spdM: 1.05, time: 30, cash: 115, hearts: 6,  rep: 0.19, shave: 1700, fine: 50,  failRep: -0.18, muddy: 2 },
    hard:   { goal: 20, spdM: 1.25, time: 32, cash: 190, hearts: 9,  rep: 0.27, shave: 2900, fine: 85,  failRep: -0.26, muddy: 2 },
    expert: { goal: 24, spdM: 1.45, time: 32, cash: 300, hearts: 15, rep: 0.39, shave: 4700, fine: 135, failRep: -0.36, muddy: 3 },
  };

  MINIGAMES.register('ios_crossy', {
    icon: '🚗',
    title: 'Crossy Pup',
    warn: '🚗 Yard Classic: Crossy Pup in {s}…',
    area: 'yard',
    start: function (diff, api) {
      var cfg = CROSSY_CFG[diff.id];
      var ROW_H = 44, COLS = 7, COL_W = CW / COLS;
      var lanes = {};
      function makeLane(idx) {
        if (idx <= 1) return { idx: idx, type: 'grass', objs: [] };
        var r = Math.random();
        if (idx % 5 === 0) return { idx: idx, type: 'grass', objs: [{ x: randi(0, COLS - 1) * COL_W + COL_W / 2, ico: '🪙', coin: true }] };
        if (r < 0.56) {
          var dir = Math.random() < 0.5 ? 1 : -1, spd = rand(72, 130) * cfg.spdM * dir;
          var ico = dir > 0 ? pick(['🚐', '🚕', '🚙']) : pick(['🚚', '🚗', '🚑']);
          var cars = [];
          for (var c = 0; c < 2; c++) cars.push({ x: c * 195 + rand(0, 50), w: 46, ico: ico });
          return { idx: idx, type: 'road', dir: dir, spd: spd, objs: cars };
        } else {
          var rdir = Math.random() < 0.5 ? 1 : -1, rspd = rand(52, 90) * cfg.spdM * rdir;
          var logs = [];
          for (var l = 0; l < 2; l++) logs.push({ x: l * 190 + rand(0, 30), w: 94 });
          return { idx: idx, type: 'river', dir: rdir, spd: rspd, objs: logs };
        }
      }
      for (var i = 0; i < 18; i++) lanes[i] = makeLane(i);

      var a = {
        kind: 'ios_crossy', diff: diff, cfg: cfg, cw: CW, ch: CH,
        ROW_H: ROW_H, COLS: COLS, COL_W: COL_W, lanes: lanes, makeLane: makeLane,
        pupArt: pickBreeds(1)[0],
        row: 0, maxRow: 0, px: CW / 2, hopAnim: 0, camRow: 0,
        lives: 3, maxLives: 3, invuln: 0, swipe: null,
        parts: [], floats: [], rings: [], confetti: [], shake: 0,
        timeLeft: cfg.time, maxTime: cfg.time, finished: false,
      };
      api.setActive(a);
      openArcadeModal(
        '🚗 Crossy Pup', api.diffPill(diff), '0 / ' + cfg.goal, cfg.time,
        heartsStr(3, 3), '👆 TAP = Hop Up!', '◀️ Swipe Sides ▶️',
        '<b>TAP (or Swipe UP)</b> to hop forward, <b>Swipe LEFT/RIGHT</b> to dodge vans &amp; hop onto drifting wooden <b>🪵 River Logs</b>!'
      );

      function hop(dr, dc) {
        if (!a || a.finished) return;
        if (typeof initAudio === 'function') initAudio();
        a.row = Math.max(0, a.row + dr);
        a.px = clamp(a.px + dc * COL_W, 24, CW - 24);
        a.hopAnim = 1.0;
        if (!a.lanes[a.row + 12]) a.lanes[a.row + 12] = makeLane(a.row + 12);
        api.playNote(480 + (a.row % 6) * 40, 0.06, 0.16);
        addBurst(a, a.px, CH - 68, '#dcedc8', 4);
        if (a.row > a.maxRow) {
          a.maxRow = a.row;
          setHud(heartsStr(a.lives, a.maxLives), '🐾 Row ' + a.maxRow, '🪵 Ride Logs!', a.maxRow + ' / ' + cfg.goal);
          if (a.maxRow >= cfg.goal) {
            addConfetti(a, CW / 2, CH / 2, 34);
            api.finish(true, {
              headline: 'Crossy Pup Champion!',
              detail: 'Hopped safely across ' + cfg.goal + ' roads & rivers without getting splatted!',
              cash: cfg.cash, hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave,
              xp: 18 + cfg.hearts * 2, shortTag: 'Crossy Pup!',
            });
          }
        }
      }

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        cv.addEventListener('pointerdown', function (ev) {
          if (!a || a.finished) return;
          var p = canvasPt(cv, ev, CW, CH); a.swipe = { sx: p.x, sy: p.y, moved: false };
          try { cv.setPointerCapture(ev.pointerId); } catch (e) {}
        });
        cv.addEventListener('pointermove', function (ev) {
          if (!a || !a.swipe || a.swipe.moved || a.finished) return;
          var p = canvasPt(cv, ev, CW, CH);
          var dx = p.x - a.swipe.sx, dy = p.y - a.swipe.sy;
          if (Math.hypot(dx, dy) >= 24) {
            a.swipe.moved = true;
            if (Math.abs(dx) >= Math.abs(dy)) hop(0, dx > 0 ? 1 : -1);
            else hop(dy < 0 ? 1 : -1, 0);
          }
        });
        cv.addEventListener('pointerup', function () { if (a && a.swipe && !a.swipe.moved) hop(1, 0); if (a) a.swipe = null; });
        cv.addEventListener('pointercancel', function () { if (a) a.swipe = null; });
      }
    },
    tick: function (a, dt, api) {
      var cfg = a.cfg;
      stepJuice(a, dt);
      a.hopAnim = Math.max(0, a.hopAnim - dt * 6);
      a.invuln = Math.max(0, a.invuln - dt);
      a.camRow += (Math.max(0, a.row - 2) - a.camRow) * Math.min(1, dt * 8);

      function takeSplashOrBonk(msg) {
        if (a.invuln > 0 || a.finished) return;
        a.lives--; a.invuln = 1.4; a.shake = 0.35; triggerFlash(a, '#ff5252', 0.35);
        if (typeof sfx === 'function') sfx('error');
        addFloat(a, a.px, CH - 120, msg, '#ff7b72', true);
        // Bounce safely back to nearest grass/previous row
        a.row = Math.max(0, a.row - 1); a.px = CW / 2;
        setHud(heartsStr(a.lives, a.maxLives), null, null, null);
        if (a.lives <= 0) {
          api.finish(false, {
            headline: 'Traffic Jam Wipeout!', detail: 'Hopped ' + a.maxRow + ' / ' + cfg.goal + ' lanes in Crossy Pup!',
            fine: cfg.fine, fineLabel: 'Crossing Guard', muddyDogs: cfg.muddy, rep: cfg.failRep, failRepMsg: '🚗 Crossy Pup took a tumble!',
          });
        }
      }

      // Move all visible lanes
      for (var r = Math.max(0, Math.floor(a.camRow) - 2); r <= Math.floor(a.camRow) + 12; r++) {
        var ln = a.lanes[r]; if (!ln) { ln = a.makeLane(r); a.lanes[r] = ln; }
        if (ln.type === 'road' || ln.type === 'river') {
          ln.objs.forEach(function (o) {
            o.x += ln.spd * dt;
            if (ln.spd > 0 && o.x > CW + 60) o.x = -60;
            if (ln.spd < 0 && o.x < -60) o.x = CW + 60;
          });
        }
      }

      // Check current lane interaction!
      var curLn = a.lanes[a.row];
      if (curLn && a.hopAnim < 0.35) {
        if (curLn.type === 'road') {
          for (var c = 0; c < curLn.objs.length; c++) {
            if (Math.abs(a.px - curLn.objs[c].x) < 28) { takeSplashOrBonk('🚗 BEEP! -1❤️'); break; }
          }
        } else if (curLn.type === 'river') {
          var onLog = false;
          for (var l = 0; l < curLn.objs.length; l++) {
            var lg = curLn.objs[l];
            if (Math.abs(a.px - lg.x) <= lg.w / 2 + 6) {
              onLog = true;
              a.px = clamp(a.px + curLn.spd * dt, 18, CW - 18);
              break;
            }
          }
          if (!onLog) takeSplashOrBonk('💦 SPLASH! -1❤️');
        } else if (curLn.type === 'grass') {
          curLn.objs.forEach(function (co) {
            if (co.coin && !co.got && Math.abs(a.px - co.x) < 28) {
              co.got = true; a.timeLeft = Math.min(a.maxTime, a.timeLeft + 2.0);
              api.playNote(860, 0.1, 0.22); addBurst(a, co.x, CH - 80, '#ffeb3b', 10, '🪙');
              addFloat(a, co.x, CH - 100, '🪙 +2.0s!', '#ffeb3b', true);
            }
          });
        }
      }

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var ctx = cv.getContext('2d'), t = a._animT || 0;
        ctx.save(); ctx.scale(2, 2); applyShake(ctx, a);
        ctx.fillStyle = '#558b2f'; ctx.fillRect(0, 0, CW, CH);

        var baseY = CH - 52;
        for (var r2 = Math.max(0, Math.floor(a.camRow) - 1); r2 <= Math.floor(a.camRow) + 12; r2++) {
          var ln2 = a.lanes[r2]; if (!ln2) continue;
          var ry = baseY - (r2 - a.camRow) * a.ROW_H;
          if (ry < -a.ROW_H || ry > CH + a.ROW_H) continue;
          if (ln2.type === 'grass') {
            ctx.fillStyle = r2 % 2 === 0 ? '#7cb342' : '#689f38';
            ctx.fillRect(0, ry - a.ROW_H / 2, CW, a.ROW_H);
            ln2.objs.forEach(function (co) { if (co.coin && !co.got) drawEmoji(ctx, '🪙', co.x, ry + Math.sin(t * 7) * 3, 22); });
          } else if (ln2.type === 'road') {
            ctx.fillStyle = '#455a64'; ctx.fillRect(0, ry - a.ROW_H / 2, CW, a.ROW_H);
            ctx.strokeStyle = 'rgba(255,235,59,0.55)'; ctx.lineWidth = 2; ctx.setLineDash([12, 12]);
            ctx.beginPath(); ctx.moveTo(0, ry); ctx.lineTo(CW, ry); ctx.stroke(); ctx.setLineDash([]);
            ln2.objs.forEach(function (car) {
              ctx.save(); ctx.translate(car.x, ry);
              if (ln2.dir > 0) ctx.scale(-1, 1);
              drawEmoji(ctx, car.ico, 0, 0, 32);
              ctx.restore();
            });
          } else if (ln2.type === 'river') {
            ctx.fillStyle = '#29b6f6'; ctx.fillRect(0, ry - a.ROW_H / 2, CW, a.ROW_H);
            ctx.fillStyle = 'rgba(255,255,255,0.22)';
            ctx.fillRect(((t * 35 + r2 * 40) % CW), ry - 6, 28, 3);
            ln2.objs.forEach(function (lg) {
              rrect(ctx, lg.x - lg.w / 2, ry - 14, lg.w, 28, 10);
              ctx.fillStyle = '#8d6e63'; ctx.fill();
              ctx.strokeStyle = '#4e342e'; ctx.lineWidth = 2.5; ctx.stroke();
              ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 2;
              ctx.beginPath(); ctx.moveTo(lg.x - lg.w / 2 + 10, ry - 4); ctx.lineTo(lg.x + lg.w / 2 - 10, ry - 4); ctx.stroke();
            });
          }
          // Checkered Finish Line on goal row!
          if (r2 === cfg.goal) {
            for (var fx = 0; fx < CW; fx += 18) {
              ctx.fillStyle = (fx / 18) % 2 === 0 ? '#ffffff' : '#212121';
              ctx.fillRect(fx, ry - a.ROW_H / 2, 18, 10);
            }
          }
        }

        // Hopping Crossy Pup!
        var pupY = baseY - (a.row - a.camRow) * a.ROW_H;
        var hopArc = Math.sin(a.hopAnim * Math.PI) * 18;
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath(); ctx.ellipse(a.px, pupY + 13, 15, 6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.save();
        if (a.invuln > 0 && Math.floor(t * 14) % 2 === 0) ctx.globalAlpha = 0.45;
        drawPup(ctx, a.pupArt, a.px, pupY - hopArc, 38 * (1 + hopArc / 90), 'excited');
        ctx.restore();

        drawJuice(ctx, a, CW, CH);
        if (api.stage) api.stage.drawCanvasOverlay(ctx, a, CW, CH);
        ctx.restore();
      }
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Crosswalk Closed!', detail: 'Hopped ' + a.maxRow + ' / ' + cfg.goal + ' lanes in Crossy Pup!',
          fine: cfg.fine, fineLabel: 'Crossing Fine', muddyDogs: cfg.muddy, rep: cfg.failRep, failRepMsg: '🚗 Crossy Pup timed out!',
        });
      }
    },
  });

  // ============================================================================================
  // APPEND ALL 6 NEW ICONIC iOS GAMES TO THE ACTIVE FULL-SCREEN ARCADE POOLS (18 TOTAL GAMES!)
  // ============================================================================================
  if (MINIGAMES.AREA_POOLS) {
    ['ios_block_blast', 'ios_cut_rope'].forEach(function (k) {
      if (MINIGAMES.AREA_POOLS.dog_shop.indexOf(k) < 0) MINIGAMES.AREA_POOLS.dog_shop.push(k);
    });
    ['ios_suika', 'ios_2048'].forEach(function (k) {
      if (MINIGAMES.AREA_POOLS.kitchen.indexOf(k) < 0) MINIGAMES.AREA_POOLS.kitchen.push(k);
    });
    ['ios_flappy', 'ios_crossy'].forEach(function (k) {
      if (MINIGAMES.AREA_POOLS.yard.indexOf(k) < 0) MINIGAMES.AREA_POOLS.yard.push(k);
    });
  }
  if (Array.isArray(MINIGAMES.ALL_KINDS)) {
    ['ios_block_blast', 'ios_cut_rope', 'ios_suika', 'ios_2048', 'ios_flappy', 'ios_crossy'].forEach(function (k) {
      if (MINIGAMES.ALL_KINDS.indexOf(k) < 0) MINIGAMES.ALL_KINDS.push(k);
    });
  }
})();
