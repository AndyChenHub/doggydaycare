'use strict';
/* ============================================================================================
   minigames_pummel.js — 6 Iconic Mario Party & Pummel Party Minigames Re-Themed for Dogs!
   All 6 run full-screen 360x460 (720x920 2x DPI), UNTIMED play-until-win-or-lose, and every
   character-controlled game uses the Floating Virtual Joy-Con (touch origin = reference point):

   DOG SHOP (+2 -> 8 total):
     19. mp_wanted         — 🔎 WANTED! Pup (Wanted! — Super Mario 64 DS / NSMB DS)
     20. mp_hexagon_heat   — ⬡ Hexa-Tile Collapse (Hexagon Heat — Mario Party 2/Superstars + Pummel Party)

   KITCHEN (+2 -> 8 total):
     21. mp_explosive_pass — 💣 Hot Bone Potato (Explosive Exchange — Pummel Party #1 Hit!)
     22. mp_shy_guy_says   — 🚩 Captain Pup Says (Shy Guy Says — Mario Party 1/2/Superstars)

   DAYCARE YARD (+2 -> 8 total):
     23. mp_knockout_brawl — 🥊 Kennel Knockout! (Pummel Party Arena Knockout / Smash Ring-Out!)
     24. mp_spike_dodge    — ⚡ Laser & Saw Survival (Spike It & Laser Leap — Pummel Party!)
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
  var attachJoystick = H.attachJoystick, getJoyVec = H.getJoyVec, drawJoystick = H.drawJoystick;
  var heartsStr = H.heartsStr, openArcadeModal = H.openArcadeModal, setHud = H.setHud, setProgress = H.setProgress;

  // ============================================================================================
  // 19. DOG SHOP — 🔎 WANTED! PUP (Inspired by Super Mario 64 DS / New Super Mario Bros. Wanted!)
  // ============================================================================================
  var WANTED_CFG = {
    easy:   { goal: 6,  baseN: 14, maxN: 28, cash: 75,  hearts: 4,  rep: 0.14, shave: 1050, fine: 25,  failRep: -0.10 },
    medium: { goal: 8,  baseN: 18, maxN: 34, cash: 120, hearts: 6,  rep: 0.20, shave: 1800, fine: 50,  failRep: -0.18 },
    hard:   { goal: 10, baseN: 22, maxN: 42, cash: 200, hearts: 9,  rep: 0.28, shave: 3000, fine: 85,  failRep: -0.26 },
    expert: { goal: 12, baseN: 26, maxN: 50, cash: 320, hearts: 15, rep: 0.40, shave: 4800, fine: 135, failRep: -0.36 },
  };

  MINIGAMES.register('mp_wanted', {
    icon: '🔎',
    title: 'WANTED! Pup',
    warn: '🔎 DS Classic: WANTED! Pup in {s}…',
    area: 'dog_shop',
    customTimer: true,
    noTimer: true,
    start: function (diff, api) {
      var cfg = WANTED_CFG[diff.id];
      var a = {
        kind: 'mp_wanted', diff: diff, cfg: cfg, cw: CW, ch: CH,
        found: 0, lives: 3, maxLives: 3, streak: 0,
        target: null, crowd: [], foundPause: 0, mode: 'static', spotX: CW / 2, spotY: 280,
        parts: [], floats: [], rings: [], confetti: [], shake: 0,
        timeLeft: 99, maxTime: 99, finished: false,
      };
      api.setActive(a);

      function setupStage() {
        var lvl = a.found;
        var all = (typeof BREEDS !== 'undefined' && BREEDS.length >= 12) ? BREEDS.slice() : pickBreeds(12).map(function (p) { return { id: p.id, name: p.id, coats: [{}] }; });
        // Pick 1 distinct target breed and a pool of non-matching decoy breeds!
        var tgtB = pick(all);
        var decoys = all.filter(function (b) { return b.id !== tgtB.id; });
        var n = Math.min(cfg.maxN, cfg.baseN + lvl * 4);
        a.target = { id: tgtB.id, name: tgtB.name || tgtB.id, coat: 0 };
        a.mode = lvl < 2 ? 'bob' : (lvl < 4 ? 'rows' : (lvl % 2 === 0 ? 'roam' : 'spotlight'));
        a.crowd = [];
        var stageTop = 128, stageBot = CH - 24, stageL = 28, stageR = CW - 28;
        // Place decoys first
        for (var i = 0; i < n; i++) {
          var db = decoys[i % decoys.length];
          var px, py, vx = 0, vy = 0;
          if (a.mode === 'rows') {
            var row = i % 5;
            py = stageTop + 18 + row * 58 + rand(-8, 8);
            px = rand(stageL, stageR);
            vx = (row % 2 === 0 ? 1 : -1) * (42 + lvl * 7);
          } else {
            px = rand(stageL, stageR);
            py = rand(stageTop + 10, stageBot - 10);
            if (a.mode === 'roam' || a.mode === 'spotlight') {
              var ang = rand(0, Math.PI * 2), spd = 34 + lvl * 5;
              vx = Math.cos(ang) * spd; vy = Math.sin(ang) * spd;
            }
          }
          a.crowd.push({
            pup: { id: db.id, coat: 0 }, x: px, y: py, vx: vx, vy: vy,
            isTarget: false, phase: rand(0, 6.28), fleeVx: 0, fleeVy: 0, wrongT: 0,
          });
        }
        // Place the ONE wanted target at a readable spot (never buried completely under 10 decoys!)
        var tx = rand(52, CW - 52), ty = rand(stageTop + 26, stageBot - 26);
        var tvx = 0, tvy = 0;
        if (a.mode === 'rows') {
          var trow = randi(0, 4);
          ty = stageTop + 18 + trow * 58;
          tvx = (trow % 2 === 0 ? 1 : -1) * (42 + lvl * 7);
        } else if (a.mode === 'roam' || a.mode === 'spotlight') {
          var tang = rand(0, Math.PI * 2), tspd = 32 + lvl * 5;
          tvx = Math.cos(tang) * tspd; tvy = Math.sin(tang) * tspd;
        }
        var tgtEnt = {
          pup: { id: tgtB.id, coat: 0 }, x: tx, y: ty, vx: tvx, vy: tvy,
          isTarget: true, phase: 0, fleeVx: 0, fleeVy: 0, wrongT: 0,
        };
        // Insert near top half of z-order so target face is always spot-able!
        var insertAt = Math.max(0, a.crowd.length - Math.min(5, Math.floor(a.crowd.length * 0.22)));
        a.crowd.splice(insertAt, 0, tgtEnt);
        a._tgtEnt = tgtEnt;
        setHud(heartsStr(a.lives, a.maxLives), '🔎 Lv ' + (a.found + 1) + '/' + cfg.goal, '🐾 ' + a.target.name, a.found + ' / ' + cfg.goal);
      }
      a._setupStage = setupStage;

      openArcadeModal(
        '🔎 WANTED! Pup', api.diffPill(diff), '0 / ' + cfg.goal, '♾️ 3 Hearts',
        heartsStr(3, 3), '🔎 Lv 1/' + cfg.goal, '👆 Spot the Pup!',
        '<b>No timer!</b> Match the <b>WANTED</b> poster at the top and <b>TAP</b> that exact pup hiding in the crowd! 3 wrong taps = game over!'
      );
      setupStage();

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        cv.addEventListener('pointerdown', function (ev) {
          if (!a || a.finished || a.foundPause > 0) return;
          if (typeof initAudio === 'function') initAudio();
          var p = canvasPt(cv, ev, CW, CH);
          if (p.y < 110) return; // clicked poster area
          var te = a._tgtEnt;
          // Generous forgiving check on target first so overlaps never feel unfair!
          if (te && Math.hypot(p.x - te.x, p.y - te.y) <= 30) {
            a.found++; a.streak++; a.foundPause = 0.95;
            api.playNote(720 + a.streak * 45, 0.14, 0.26);
            addRing(a, te.x, te.y, '#ffeb3b', 74, 5);
            addConfetti(a, te.x, te.y, 20);
            addBurst(a, te.x, te.y, '#ffeb3b', 14, '⭐');
            addFloat(a, te.x, te.y - 26, '✨ FOUND! +1', '#7ef27a', true);
            setProgress(a.found, cfg.goal);
            setHud(heartsStr(a.lives, a.maxLives), '✨ SPOTTED!', '🔥 Streak x' + a.streak, a.found + ' / ' + cfg.goal);
            // Scatter every decoy offstage in classic Mario 64 DS style!
            a.crowd.forEach(function (c) {
              if (!c.isTarget) {
                var ang = Math.atan2(c.y - te.y, c.x - te.x) + rand(-0.3, 0.3);
                c.fleeVx = Math.cos(ang) * 420;
                c.fleeVy = Math.sin(ang) * 420;
              }
            });
            if (a.found >= cfg.goal) {
              addConfetti(a, CW / 2, CH / 2, 38);
              api.finish(true, {
                headline: 'Master Pup Detective!',
                detail: 'Spotted all ' + cfg.goal + ' WANTED pups in the bustling crowd!',
                cash: cfg.cash, hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave,
                xp: 20 + cfg.hearts * 2, shortTag: 'WANTED Pro!',
              });
            }
          } else {
            // Find closest decoy tapped for comic feedback
            var closest = null, bestD = 34;
            a.crowd.forEach(function (c) {
              if (!c.isTarget) {
                var d = Math.hypot(p.x - c.x, p.y - c.y);
                if (d < bestD) { bestD = d; closest = c; }
              }
            });
            if (closest) closest.wrongT = 0.55;
            a.lives--; a.streak = 0; a.shake = 0.3; triggerFlash(a, '#ff5252', 0.3);
            if (typeof sfx === 'function') sfx('error');
            addFloat(a, p.x, p.y - 14, '❌ NOT ME! -1❤️', '#ff7b72', true);
            setHud(heartsStr(a.lives, a.maxLives), 'Check the Poster!', null, null);
            if (a.lives <= 0 && !a.finished) {
              api.finish(false, {
                headline: 'Wrong Pup Identified!', detail: 'Found ' + a.found + ' / ' + cfg.goal + ' WANTED pups before 3 misses!',
                fine: cfg.fine, fineLabel: 'Poster Print', rep: cfg.failRep, failRepMsg: '🔎 Missed the WANTED pup!',
              });
            }
          }
        });
      }
    },
    tick: function (a, dt, api) {
      stepJuice(a, dt);
      var t = a._animT || 0;
      var stageTop = 128, stageBot = CH - 24;

      if (a.foundPause > 0) {
        a.foundPause -= dt;
        a.crowd.forEach(function (c) {
          if (!c.isTarget) { c.x += c.fleeVx * dt; c.y += c.fleeVy * dt; }
        });
        if (a.foundPause <= 0 && !a.finished) a._setupStage();
      } else {
        a.crowd.forEach(function (c) {
          if (c.wrongT > 0) c.wrongT = Math.max(0, c.wrongT - dt);
          if (a.mode === 'rows') {
            c.x += c.vx * dt;
            if (c.x > CW + 24) c.x = -24;
            if (c.x < -24) c.x = CW + 24;
          } else if (a.mode === 'roam' || a.mode === 'spotlight') {
            c.x += c.vx * dt; c.y += c.vy * dt;
            if (c.x < 24 || c.x > CW - 24) { c.vx = -c.vx; c.x = clamp(c.x, 24, CW - 24); }
            if (c.y < stageTop + 8 || c.y > stageBot - 8) { c.vy = -c.vy; c.y = clamp(c.y, stageTop + 8, stageBot - 8); }
          }
        });
        a.spotX = CW / 2 + Math.sin(t * 1.65) * 118;
        a.spotY = 284 + Math.cos(t * 1.15) * 92;
      }

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var ctx = cv.getContext('2d');
        ctx.save(); ctx.scale(2, 2); applyShake(ctx, a);
        // Dark red theater backdrop
        ctx.fillStyle = '#1b1116'; ctx.fillRect(0, 0, CW, CH);
        // Top wooden bulletin header + authentic WANTED poster!
        ctx.fillStyle = '#3e2723'; ctx.fillRect(0, 0, CW, 112);
        ctx.fillStyle = '#5d4037'; ctx.fillRect(0, 106, CW, 6);
        rrect(ctx, 26, 8, CW - 52, 94, 10);
        ctx.fillStyle = '#f8ebc9'; ctx.fill();
        ctx.strokeStyle = '#6d4c41'; ctx.lineWidth = 3; ctx.stroke();
        // Poster red header ribbon
        rrect(ctx, 134, 15, 184, 24, 6);
        ctx.fillStyle = '#c62828'; ctx.fill();
        ctx.fillStyle = '#fff9c4'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('★  W A N T E D  ★', 226, 27);
        // Target portrait badge inside poster
        ctx.fillStyle = '#fffdf7'; ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 2.2;
        rrect(ctx, 38, 15, 82, 80, 8); ctx.fill(); ctx.stroke();
        if (a.target) {
          drawPup(ctx, a.target, 79, 55, 68, 'happy');
          ctx.fillStyle = '#3b2a20'; ctx.font = 'bold 14.5px sans-serif';
          ctx.fillText(a.target.name, 226, 59);
          ctx.fillStyle = '#795548'; ctx.font = 'bold 11px sans-serif';
          var modeTxt = a.mode === 'rows' ? '↔ Moving Crowd!' : a.mode === 'roam' ? '🔀 Bustling Crowd!' : a.mode === 'spotlight' ? '🔦 Spotlight Stage!' : '👀 Tap Exact Match!';
          ctx.fillText(modeTxt, 226, 80);
        }

        // Theater stage floor (clipped to y >= 112)
        ctx.save();
        ctx.beginPath(); ctx.rect(0, 112, CW, CH - 112); ctx.clip();
        var stg = ctx.createRadialGradient(CW / 2, 285, 30, CW / 2, 285, 220);
        stg.addColorStop(0, '#3a222c'); stg.addColorStop(1, '#120a0e');
        ctx.fillStyle = stg; ctx.fillRect(0, 112, CW, CH - 112);

        // Draw crowd pups
        a.crowd.forEach(function (c) {
          var bob = a.foundPause > 0 && c.isTarget ? Math.sin(t * 24) * 5 : Math.sin(t * 4.5 + c.phase) * 2.5;
          var sc = (a.foundPause > 0 && c.isTarget) ? 58 : 42;
          ctx.save();
          if (c.wrongT > 0) ctx.translate(Math.sin(t * 50) * 5, 0);
          drawPup(ctx, c.pup, c.x, c.y + bob, sc, c.wrongT > 0 ? 'sad' : (a.foundPause > 0 && c.isTarget ? 'excited' : 'neutral'));
          ctx.restore();
        });

        // Dramatic Spotlight Overlay during spotlight rounds or FOUND freeze-frame!
        if (a.foundPause > 0 && a._tgtEnt) {
          var te = a._tgtEnt;
          ctx.fillStyle = 'rgba(0,0,0,0.68)';
          ctx.beginPath(); ctx.rect(0, 112, CW, CH - 112);
          ctx.arc(te.x, te.y, 46, 0, Math.PI * 2, true);
          ctx.fill('evenodd');
          ctx.strokeStyle = '#ffeb3b'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(te.x, te.y, 46, 0, Math.PI * 2); ctx.stroke();
        } else if (a.mode === 'spotlight') {
          ctx.fillStyle = 'rgba(8,5,12,0.58)';
          ctx.beginPath(); ctx.rect(0, 112, CW, CH - 112);
          ctx.arc(a.spotX, a.spotY, 92, 0, Math.PI * 2, true);
          ctx.fill('evenodd');
          ctx.strokeStyle = 'rgba(255,235,59,0.5)'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(a.spotX, a.spotY, 92, 0, Math.PI * 2); ctx.stroke();
        }

        // Red theater side curtains
        ctx.fillStyle = '#7f1d1d';
        ctx.fillRect(0, 112, 10, CH - 112);
        ctx.fillRect(CW - 10, 112, 10, CH - 112);
        ctx.restore();

        drawJuice(ctx, a, CW, CH);
        if (api.stage) api.stage.drawCanvasOverlay(ctx, a, CW, CH);
        ctx.restore();
      }
    },
  });

  // ============================================================================================
  // 20. DOG SHOP — ⬡ HEXA-TILE COLLAPSE (Mario Party's Hexagon Heat + Pummel Party Knockouts!)
  // ============================================================================================
  var HEX_CFG = {
    easy:   { goal: 6,  warnSec: 2.55, rivals: 3, cash: 75,  hearts: 4,  rep: 0.14, shave: 1050, fine: 25,  failRep: -0.10 },
    medium: { goal: 8,  warnSec: 2.15, rivals: 3, cash: 120, hearts: 6,  rep: 0.20, shave: 1800, fine: 50,  failRep: -0.18 },
    hard:   { goal: 10, warnSec: 1.80, rivals: 4, cash: 200, hearts: 9,  rep: 0.28, shave: 3000, fine: 85,  failRep: -0.26 },
    expert: { goal: 12, warnSec: 1.50, rivals: 4, cash: 320, hearts: 15, rep: 0.40, shave: 4800, fine: 135, failRep: -0.36 },
  };
  var HEX_TILES_DEF = [
    { name: 'GOLD',   ico: '🟡', col: '#ffca28', rim: '#f57f17', dx: 0,    dy: 0 },
    { name: 'RED',    ico: '🔴', col: '#ef5350', rim: '#b71c1c', dx: 0,    dy: -102 },
    { name: 'BLUE',   ico: '🔵', col: '#42a5f5', rim: '#1565c0', dx: 88,   dy: -51 },
    { name: 'GREEN',  ico: '🟢', col: '#66bb6a', rim: '#2e7d32', dx: 88,   dy: 51 },
    { name: 'PURPLE', ico: '🟣', col: '#ab47bc', rim: '#6a1b9a', dx: 0,    dy: 102 },
    { name: 'ORANGE', ico: '🟠', col: '#ff7043', rim: '#bf360c', dx: -88,  dy: 51 },
    { name: 'CYAN',   ico: '🩵', col: '#26c6da', rim: '#00838f', dx: -88,  dy: -51 },
  ];

  function drawHexPath(c, cx, cy, r) {
    c.beginPath();
    for (var i = 0; i < 6; i++) {
      var ang = (i * Math.PI) / 3;
      var x = cx + Math.cos(ang) * r, y = cy + Math.sin(ang) * r;
      if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.closePath();
  }

  MINIGAMES.register('mp_hexagon_heat', {
    icon: '⬡',
    title: 'Hexa-Tile Collapse',
    warn: '⬡ Mario Party Legend: Hexa-Tile Collapse in {s}…',
    area: 'dog_shop',
    customTimer: true,
    noTimer: true,
    start: function (diff, api) {
      var cfg = HEX_CFG[diff.id];
      var CX = CW / 2, CY = 276, R = 52;
      var tiles = HEX_TILES_DEF.map(function (t, i) {
        return { idx: i, name: t.name, ico: t.ico, col: t.col, rim: t.rim, x: CX + t.dx, y: CY + t.dy, r: R, sunk: 0 };
      });
      var pups = pickBreeds(cfg.rivals + 2);
      var rivals = [];
      for (var i = 0; i < cfg.rivals; i++) {
        var st = tiles[(i + 1) % tiles.length];
        rivals.push({ x: st.x, y: st.y, vx: 0, vy: 0, r: 17, pup: pups[i + 1], alive: true, skill: rand(0.75, 1.05) });
      }
      var a = {
        kind: 'mp_hexagon_heat', diff: diff, cfg: cfg, cw: CW, ch: CH,
        cx: CX, cy: CY, tiles: tiles, hostPup: pups[pups.length - 1],
        player: { x: CX, y: CY, vx: 0, vy: 0, r: 17, pup: pups[0] },
        rivals: rivals, safeIdx: 0, phase: 'warn', phaseT: cfg.warnSec, maxPhaseT: cfg.warnSec,
        wave: 0, lives: 3, maxLives: 3,
        parts: [], floats: [], rings: [], confetti: [], shake: 0,
        timeLeft: 99, maxTime: 99, finished: false,
      };
      api.setActive(a);

      function nextWave() {
        var nextI = randi(0, tiles.length - 1);
        if (nextI === a.safeIdx) nextI = (nextI + 1 + randi(0, 4)) % tiles.length;
        a.safeIdx = nextI;
        a.phase = 'warn';
        a.maxPhaseT = Math.max(1.18, cfg.warnSec - a.wave * 0.08);
        a.phaseT = a.maxPhaseT;
        var st = tiles[a.safeIdx];
        setHud(heartsStr(a.lives, a.maxLives), st.ico + ' GO TO ' + st.name + '!', '🏆 Wave ' + (a.wave + 1) + '/' + cfg.goal, a.wave + ' / ' + cfg.goal);
      }
      a._nextWave = nextWave;

      openArcadeModal(
        '⬡ Hexa-Tile Collapse', api.diffPill(diff), '0 / ' + cfg.goal, '♾️ 3 Hearts',
        heartsStr(3, 3), '🟡 Watch Flag!', '🏆 Wave 1/' + cfg.goal,
        '<b>No timer!</b> Use the <b>Virtual Joy-Con</b> (hold &amp; drag anywhere) to race onto the flagged color tile &amp; <b>shove rivals off</b> before the rest sink!'
      );
      nextWave();
      attachJoystick(document.getElementById('mgCanvas'), a);
    },
    tick: function (a, dt, api) {
      var cfg = a.cfg, pl = a.player, safe = a.tiles[a.safeIdx];
      stepJuice(a, dt);

      // Player Floating Joy-Con movement
      var jv = getJoyVec(a);
      if (jv.mag > 0) {
        pl.vx += jv.x * 760 * dt;
        pl.vy += jv.y * 760 * dt;
      }
      pl.vx *= Math.pow(0.06, dt); pl.vy *= Math.pow(0.06, dt);
      pl.x = clamp(pl.x + pl.vx * dt, 24, CW - 24);
      pl.y = clamp(pl.y + pl.vy * dt, 106, CH - 24);

      // Rival AI pups race toward safe hexagon!
      a.rivals.forEach(function (rv) {
        if (!rv.alive) return;
        var tx = safe.x + Math.sin((a._animT || 0) * 2 + rv.skill * 9) * 16;
        var ty = safe.y + Math.cos((a._animT || 0) * 2 + rv.skill * 9) * 16;
        var dx = tx - rv.x, dy = ty - rv.y, d = Math.hypot(dx, dy);
        if (d > 8) {
          rv.vx += (dx / d) * 320 * rv.skill * dt;
          rv.vy += (dy / d) * 320 * rv.skill * dt;
        }
        rv.vx *= Math.pow(0.1, dt); rv.vy *= Math.pow(0.1, dt);
        rv.x = clamp(rv.x + rv.vx * dt, 24, CW - 24);
        rv.y = clamp(rv.y + rv.vy * dt, 106, CH - 24);
      });

      // Elastic BOING! Shoving collisions so you can KNOCK rivals off the safe tile!
      var ents = [pl].concat(a.rivals.filter(function (r) { return r.alive; }));
      for (var i = 0; i < ents.length; i++) {
        for (var j = i + 1; j < ents.length; j++) {
          var b1 = ents[i], b2 = ents[j];
          var dx = b2.x - b1.x, dy = b2.y - b1.y, d = Math.hypot(dx, dy), minD = b1.r + b2.r;
          if (d < minD && d > 0.01) {
            var nx = dx / d, ny = dy / d, ov = (minD - d) * 0.55;
            b1.x -= nx * ov; b1.y -= ny * ov; b2.x += nx * ov; b2.y += ny * ov;
            var p1 = b1 === pl ? 0.55 : 1.35, p2 = b2 === pl ? 0.55 : 1.35;
            b1.vx -= nx * 240 * p1; b1.vy -= ny * 240 * p1;
            b2.vx += nx * 240 * p2; b2.vy += ny * 240 * p2;
            api.playNote(460, 0.06, 0.16);
            addRing(a, (b1.x + b2.x) / 2, (b1.y + b2.y) / 2, '#ffeb3b', 34, 3);
            addFloat(a, (b1.x + b2.x) / 2, (b1.y + b2.y) / 2 - 14, 'BOING!', '#ffeb3b');
          }
        }
      }

      // Wave phase progression: warn -> drop -> rise!
      a.phaseT -= dt;
      if (a.phase === 'warn') {
        a.tiles.forEach(function (tl) { tl.sunk = Math.max(0, tl.sunk - dt * 4); });
        if (a.phaseT <= 0) {
          a.phase = 'drop'; a.phaseT = 1.05; a.shake = 0.25;
          api.playNote(260, 0.14, 0.22);
          // Check rival ring-outs!
          a.rivals.forEach(function (rv) {
            if (!rv.alive) return;
            if (Math.hypot(rv.x - safe.x, rv.y - safe.y) > safe.r + 2) {
              rv.alive = false;
              addBurst(a, rv.x, rv.y, '#4fc3f7', 16, '💦');
              addRing(a, rv.x, rv.y, '#ffffff', 58, 4);
              addFloat(a, rv.x, rv.y - 16, '💦 K.O.!', '#7ef27a', true);
            }
          });
          // Check player safe on tile!
          if (Math.hypot(pl.x - safe.x, pl.y - safe.y) <= safe.r + 4) {
            a.wave++;
            api.playNote(700 + a.wave * 35, 0.12, 0.24);
            addRing(a, pl.x, pl.y, '#7ef27a', 60, 4);
            addConfetti(a, pl.x, pl.y - 12, 14);
            addFloat(a, pl.x, pl.y - 24, '✨ SAFE! ' + a.wave + '/' + cfg.goal, '#7ef27a', true);
            setProgress(a.wave, cfg.goal);
            var allRivalsOut = a.rivals.every(function (r) { return !r.alive; });
            if ((a.wave >= cfg.goal || allRivalsOut) && !a.finished) {
              addConfetti(a, CW / 2, CH / 2, 38);
              api.finish(true, {
                headline: allRivalsOut ? 'Hexa-Tile Knockout!' : 'Hexagon Heat Champion!',
                detail: allRivalsOut ? 'Knocked every rival pup into the pool!' : 'Survived all ' + cfg.goal + ' collapsing tile waves!',
                cash: cfg.cash, hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave,
                xp: 20 + cfg.hearts * 2, shortTag: 'Hexa Champ!',
              });
              return;
            }
          } else {
            a.lives--; a.shake = 0.36; triggerFlash(a, '#4fc3f7', 0.34);
            if (typeof sfx === 'function') sfx('error');
            addBurst(a, pl.x, pl.y, '#4fc3f7', 18, '💦');
            addFloat(a, pl.x, pl.y - 18, '💦 SPLASHED! -1❤️', '#ff7b72', true);
            pl.x = safe.x; pl.y = safe.y; pl.vx = 0; pl.vy = 0;
            setHud(heartsStr(a.lives, a.maxLives), '💦 Stay on safe tile!', null, null);
            if (a.lives <= 0 && !a.finished) {
              api.finish(false, {
                headline: 'Plunged Into the Pool!', detail: 'Survived ' + a.wave + ' / ' + cfg.goal + ' waves before 3 splashes!',
                fine: cfg.fine, fineLabel: 'Pool Rescue', rep: cfg.failRep, failRepMsg: '⬡ Splashed in Hexa-Tile Collapse!',
              });
              return;
            }
          }
        }
      } else if (a.phase === 'drop') {
        a.tiles.forEach(function (tl) { if (tl.idx !== a.safeIdx) tl.sunk = Math.min(1, tl.sunk + dt * 5.2); });
        if (a.phaseT <= 0 && !a.finished) a._nextWave();
      }

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var ctx = cv.getContext('2d'), t = a._animT || 0;
        ctx.save(); ctx.scale(2, 2); applyShake(ctx, a);
        // Sparkling turquoise pool water
        var bg = ctx.createLinearGradient(0, 0, 0, CH);
        bg.addColorStop(0, '#0288d1'); bg.addColorStop(1, '#01579b');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, CW, CH);
        ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 2;
        for (var w = 0; w < 5; w++) {
          ctx.beginPath(); ctx.arc(CW / 2, 276, 80 + w * 46 + Math.sin(t * 2.5 + w) * 6, 0, Math.PI * 2); ctx.stroke();
        }

        // Top Host Pup Flag Banner!
        rrect(ctx, 18, 12, CW - 36, 72, 12);
        ctx.fillStyle = '#261812'; ctx.fill();
        ctx.strokeStyle = safe.col; ctx.lineWidth = 3.5; ctx.stroke();
        drawPup(ctx, a.hostPup, 54, 48, 46, 'excited');
        // Big glowing color flag icon
        rrect(ctx, 90, 22, 166, 32, 8);
        ctx.fillStyle = safe.col; ctx.fill();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#1d120b'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(safe.ico + ' STAND ON ' + safe.name + '!', 173, 38);
        // Urgency countdown bar inside flag banner
        var pct = a.phase === 'warn' ? clamp(a.phaseT / a.maxPhaseT, 0, 1) : 0;
        rrect(ctx, 90, 62, 166, 12, 6);
        ctx.fillStyle = '#3e2723'; ctx.fill();
        ctx.fillStyle = pct < 0.3 ? '#ff5252' : '#7ef27a';
        rrect(ctx, 91, 63, 164 * pct, 10, 5); ctx.fill();
        ctx.fillStyle = '#ffe082'; ctx.font = 'bold 12px sans-serif';
        ctx.fillText(a.phase === 'drop' ? 'SPLASH!' : a.phaseT.toFixed(1) + 's', 300, 48);

        // Draw 7 Hexagonal Tiles
        a.tiles.forEach(function (tl) {
          var isSafe = tl.idx === a.safeIdx;
          var jitter = (!isSafe && a.phase === 'warn' && a.phaseT < 0.55) ? Math.sin(t * 60) * 3 : 0;
          var sc = 1 - tl.sunk * 0.55;
          if (sc <= 0.15) return;
          ctx.save();
          ctx.translate(tl.x + jitter, tl.y + tl.sunk * 24);
          ctx.scale(sc, sc);
          ctx.globalAlpha = 1 - tl.sunk * 0.85;
          // 3D base bevel
          drawHexPath(ctx, 0, 8, tl.r);
          ctx.fillStyle = tl.rim; ctx.fill();
          // Top face
          drawHexPath(ctx, 0, 0, tl.r);
          ctx.fillStyle = tl.col; ctx.fill();
          ctx.strokeStyle = isSafe ? '#ffffff' : 'rgba(255,255,255,0.45)';
          ctx.lineWidth = isSafe ? 4 : 2; ctx.stroke();
          if (isSafe) {
            ctx.fillStyle = 'rgba(255,255,255,0.28)';
            ctx.beginPath(); ctx.arc(0, 0, 18 + Math.sin(t * 10) * 3, 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();
        });

        // Draw rivals & player pup
        a.rivals.forEach(function (rv) {
          if (!rv.alive) return;
          ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(rv.x, rv.y + 15, 16, 7, 0, 0, Math.PI * 2); ctx.fill();
          drawPup(ctx, rv.pup, rv.x, rv.y - 2, 34, 'excited');
        });
        ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.beginPath(); ctx.ellipse(pl.x, pl.y + 16, 17, 8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffeb3b'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(pl.x, pl.y + 2, 20, 0, Math.PI * 2); ctx.stroke();
        drawPup(ctx, pl.pup, pl.x, pl.y - 2, 38, 'excited');
        ctx.fillStyle = '#ffeb3b'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('▼ YOU', pl.x, pl.y - 26);

        drawJuice(ctx, a, CW, CH);
        drawJoystick(ctx, a);
        if (api.stage) api.stage.drawCanvasOverlay(ctx, a, CW, CH);
        ctx.restore();
      }
    },
  });

  // ============================================================================================
  // 21. KITCHEN — 💣 HOT BONE POTATO (Pummel Party's #1 Hit: Explosive Exchange!)
  // ============================================================================================
  var BOMB_CFG = {
    easy:   { rounds: 1, rivals: 3, fuse: 5.5, aiSpd: 148, cash: 75,  hearts: 4,  rep: 0.14, shave: 1050, fine: 25,  failRep: -0.10 },
    medium: { rounds: 1, rivals: 4, fuse: 4.8, aiSpd: 168, cash: 120, hearts: 6,  rep: 0.20, shave: 1800, fine: 50,  failRep: -0.18 },
    hard:   { rounds: 2, rivals: 4, fuse: 4.3, aiSpd: 184, cash: 200, hearts: 9,  rep: 0.28, shave: 3000, fine: 85,  failRep: -0.26 },
    expert: { rounds: 2, rivals: 5, fuse: 3.9, aiSpd: 198, cash: 320, hearts: 15, rep: 0.40, shave: 4800, fine: 135, failRep: -0.36 },
  };

  MINIGAMES.register('mp_explosive_pass', {
    icon: '💣',
    title: 'Hot Bone Potato',
    warn: '💣 Pummel Party Hit: Hot Bone Potato in {s}…',
    area: 'kitchen',
    customTimer: true,
    noTimer: true,
    start: function (diff, api) {
      var cfg = BOMB_CFG[diff.id];
      var a = {
        kind: 'mp_explosive_pass', diff: diff, cfg: cfg, cw: CW, ch: CH,
        round: 0, lives: 3, maxLives: 3,
        ents: [], holderIdx: 0, fuse: cfg.fuse, maxFuse: cfg.fuse,
        passCd: 0, boostOrb: null, boostSpawnT: 2.0,
        parts: [], floats: [], rings: [], confetti: [], shake: 0,
        timeLeft: 99, maxTime: 99, finished: false,
      };
      api.setActive(a);

      function setupRound(rd) {
        var pups = pickBreeds(cfg.rivals + 1);
        a.ents = [{ isPlayer: true, x: CW / 2, y: CH - 92, vx: 0, vy: 0, r: 19, pup: pups[0], alive: true, turbo: 0 }];
        for (var i = 0; i < cfg.rivals; i++) {
          var ang = -Math.PI * 0.85 + (i / Math.max(1, cfg.rivals - 1)) * Math.PI * 0.7;
          a.ents.push({
            isPlayer: false, x: CW / 2 + Math.cos(ang) * 115, y: 210 + Math.sin(ang) * 90,
            vx: 0, vy: 0, r: 18, pup: pups[i + 1], alive: true, turbo: 0,
          });
        }
        // Start bomb on player on Round 0 (exciting instant chase!) or random rival
        a.holderIdx = 0;
        a.fuse = cfg.fuse; a.maxFuse = cfg.fuse; a.passCd = 0.4; a.boostOrb = null;
        setHud(heartsStr(a.lives, a.maxLives), '💣 PASS THE BOMB!', '🐾 Rivals: ' + cfg.rivals, 'Rd ' + (rd + 1) + '/' + cfg.rounds);
        setProgress(rd, cfg.rounds);
      }
      a._setupRound = setupRound;

      openArcadeModal(
        '💣 Hot Bone Potato', api.diffPill(diff), 'Rd 1/' + cfg.rounds, '♾️ 3 Hearts',
        heartsStr(3, 3), '💣 PASS THE BOMB!', '🐾 Rivals: ' + cfg.rivals,
        '<b>No timer!</b> Use the <b>Virtual Joy-Con</b> (hold &amp; drag anywhere) to <b>RAM rivals</b> and pass the ticking bomb before 💥 KABOOM! Be the last pup standing!'
      );
      setupRound(0);
      attachJoystick(document.getElementById('mgCanvas'), a);
    },
    tick: function (a, dt, api) {
      var cfg = a.cfg, pl = a.ents[0];
      stepJuice(a, dt);
      a.passCd = Math.max(0, a.passCd - dt);
      a.fuse -= dt;

      // Spawn periodic Turbo Dash-Treat orbs!
      a.boostSpawnT -= dt;
      if (a.boostSpawnT <= 0 && !a.boostOrb) {
        a.boostOrb = { x: rand(56, CW - 56), y: rand(96, CH - 64), r: 16 };
        a.boostSpawnT = 4.6;
      }

      // Player Floating Joy-Con movement (holder runs slightly faster for thrilling chases!)
      var jv = getJoyVec(a);
      var plSpd = (a.holderIdx === 0 ? 255 : 225) * (pl.turbo > 0 ? 1.38 : 1);
      if (jv.mag > 0) {
        pl.vx = jv.x * plSpd;
        pl.vy = jv.y * plSpd;
      } else {
        pl.vx *= Math.pow(0.05, dt); pl.vy *= Math.pow(0.05, dt);
      }

      // AI movement: holder chases closest alive target; everyone else flees holder!
      var holder = a.ents[a.holderIdx];
      a.ents.forEach(function (e, idx) {
        if (!e.alive) return;
        e.turbo = Math.max(0, e.turbo - dt);
        if (!e.isPlayer) {
          var spd = cfg.aiSpd * (idx === a.holderIdx ? 1.15 : 0.96) * (e.turbo > 0 ? 1.3 : 1);
          var tx = CW / 2, ty = CH / 2;
          if (idx === a.holderIdx) {
            var best = null, bestD = 9999;
            a.ents.forEach(function (o, oi) {
              if (oi !== idx && o.alive) {
                var d = Math.hypot(o.x - e.x, o.y - e.y);
                if (d < bestD) { bestD = d; best = o; }
              }
            });
            if (best) { tx = best.x; ty = best.y; }
          } else if (holder && holder.alive) {
            // Flee away from bomb holder + gently bias away from arena walls
            var fx = e.x - holder.x, fy = e.y - holder.y, fd = Math.hypot(fx, fy) || 1;
            tx = e.x + (fx / fd) * 90 + (CW / 2 - e.x) * 0.45;
            ty = e.y + (fy / fd) * 90 + (CH / 2 - e.y) * 0.45;
          }
          var dx = tx - e.x, dy = ty - e.y, dd = Math.hypot(dx, dy) || 1;
          e.vx += ((dx / dd) * spd - e.vx) * Math.min(1, dt * 6);
          e.vy += ((dy / dd) * spd - e.vy) * Math.min(1, dt * 6);
        }
        e.x = clamp(e.x + e.vx * dt, 30, CW - 30);
        e.y = clamp(e.y + e.vy * dt, 76, CH - 30);

        if (a.boostOrb && Math.hypot(e.x - a.boostOrb.x, e.y - a.boostOrb.y) < e.r + a.boostOrb.r) {
          e.turbo = 2.6; a.boostOrb = null;
          api.playNote(820, 0.1, 0.2);
          addRing(a, e.x, e.y, '#ffeb3b', 54, 4);
          if (e.isPlayer) addFloat(a, e.x, e.y - 24, '⚡ SPEED BOOST!', '#ffeb3b', true);
        }
      });

      // Tag / Pass the Bomb on contact!
      if (a.passCd <= 0 && holder && holder.alive) {
        for (var ti = 0; ti < a.ents.length; ti++) {
          var other = a.ents[ti];
          if (ti === a.holderIdx || !other.alive) continue;
          if (Math.hypot(other.x - holder.x, other.y - holder.y) < other.r + holder.r + 4) {
            var nx = (other.x - holder.x) / (Math.hypot(other.x - holder.x, other.y - holder.y) || 1);
            var ny = (other.y - holder.y) / (Math.hypot(other.x - holder.x, other.y - holder.y) || 1);
            holder.vx -= nx * 170; holder.vy -= ny * 170;
            other.vx += nx * 170; other.vy += ny * 170;
            a.holderIdx = ti; a.passCd = 0.62; a.shake = 0.16;
            api.playNote(ti === 0 ? 320 : 680, 0.1, 0.22);
            addRing(a, other.x, other.y, '#ff9800', 54, 4);
            addBurst(a, other.x, other.y, '#ffeb3b', 10, '💣');
            addFloat(a, other.x, other.y - 24, ti === 0 ? '😱 TAGGED YOU!' : '💣 PASSED!', ti === 0 ? '#ff7b72' : '#7ef27a', true);
            setHud(null, ti === 0 ? '💣 PASS THE BOMB!' : '🏃 DODGE THE BOMB!', null, null);
            break;
          }
        }
      }

      // Fuse hits 0 -> KABOOM!!
      if (a.fuse <= 0 && !a.finished) {
        var victim = a.ents[a.holderIdx];
        a.shake = 0.45; triggerFlash(a, '#ff9800', 0.42);
        addBurst(a, victim.x, victim.y, '#ff5722', 26, '💥');
        addRing(a, victim.x, victim.y, '#ffeb3b', 96, 6);
        addConfetti(a, victim.x, victim.y, 18);
        if (victim.isPlayer) {
          a.lives--;
          if (typeof sfx === 'function') sfx('error');
          addFloat(a, victim.x, victim.y - 24, '💥 KABOOM! -1❤️', '#ff7b72', true);
          setHud(heartsStr(a.lives, a.maxLives), '💥 Watch the Fuse!', null, null);
          if (a.lives <= 0) {
            api.finish(false, {
              headline: 'Blown Out of the Kitchen!', detail: 'Caught holding the Hot Bone Potato 3 times!',
              fine: cfg.fine, fineLabel: 'Soot Cleanup', rep: cfg.failRep, failRepMsg: '💣 Got blasted in Hot Bone Potato!',
            });
            return;
          }
          // Hand next bomb to a random alive rival!
          var aliveR = [];
          a.ents.forEach(function (e, i) { if (i > 0 && e.alive) aliveR.push(i); });
          a.holderIdx = aliveR.length ? pick(aliveR) : 0;
          a.fuse = cfg.fuse; a.maxFuse = cfg.fuse; a.passCd = 0.6;
        } else {
          victim.alive = false;
          api.playNote(760, 0.16, 0.26);
          addFloat(a, victim.x, victim.y - 24, '💥 RIVAL OUT!', '#7ef27a', true);
          var rem = a.ents.filter(function (e, i) { return i > 0 && e.alive; });
          setHud(heartsStr(a.lives, a.maxLives), '💥 BOOM!', '🐾 Rivals: ' + rem.length, null);
          if (rem.length === 0) {
            a.round++;
            if (a.round >= cfg.rounds) {
              addConfetti(a, CW / 2, CH / 2, 40);
              api.finish(true, {
                headline: 'Explosive Exchange Champion!',
                detail: 'Outlasted every rival pup in Hot Bone Potato!',
                cash: cfg.cash, hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave,
                xp: 20 + cfg.hearts * 2, shortTag: 'Bomb Pro!',
              });
              return;
            }
            addFloat(a, CW / 2, CH / 2 - 20, '🏆 ROUND ' + (a.round + 1) + '!', '#ffeb3b', true);
            a._setupRound(a.round);
            return;
          }
          // Next bomb starts on a random alive pup
          var pool = [];
          a.ents.forEach(function (e, i) { if (e.alive) pool.push(i); });
          a.holderIdx = pick(pool);
          a.fuse = Math.max(3.2, cfg.fuse - (cfg.rivals - rem.length) * 0.25);
          a.maxFuse = a.fuse; a.passCd = 0.5;
          setHud(null, a.holderIdx === 0 ? '💣 PASS THE BOMB!' : '🏃 DODGE THE BOMB!', null, null);
        }
      }

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var ctx = cv.getContext('2d'), t = a._animT || 0;
        ctx.save(); ctx.scale(2, 2); applyShake(ctx, a);
        // Checkered warm kitchen patio floor
        var ts = 36;
        for (var ry = 0; ry < CH; ry += ts) {
          for (var rx = 0; rx < CW; rx += ts) {
            ctx.fillStyle = ((Math.floor(rx / ts) + Math.floor(ry / ts)) % 2 === 0) ? '#d7b589' : '#c49d6e';
            ctx.fillRect(rx, ry, ts, ts);
          }
        }
        // Arena fence rim
        ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 10; ctx.strokeRect(10, 56, CW - 20, CH - 66);
        // Top fuse countdown banner
        ctx.fillStyle = '#2a1a12'; ctx.fillRect(0, 0, CW, 52);
        var fp = clamp(a.fuse / a.maxFuse, 0, 1);
        rrect(ctx, 22, 16, CW - 44, 20, 10);
        ctx.fillStyle = '#4e342e'; ctx.fill();
        ctx.fillStyle = fp < 0.3 ? '#ff3d00' : fp < 0.6 ? '#ff9800' : '#ffeb3b';
        rrect(ctx, 24, 18, (CW - 48) * fp, 16, 8); ctx.fill();
        ctx.fillStyle = '#1d120b'; ctx.font = 'bold 11.5px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('💣 FUSE: ' + Math.max(0, a.fuse).toFixed(1) + 's', CW / 2, 26);

        // Speed Boost Treat Orb
        if (a.boostOrb) {
          var bo = a.boostOrb;
          ctx.fillStyle = 'rgba(255,235,59,0.34)';
          ctx.beginPath(); ctx.arc(bo.x, bo.y, bo.r + 5 + Math.sin(t * 9) * 3, 0, Math.PI * 2); ctx.fill();
          drawEmoji(ctx, '⚡', bo.x, bo.y, 24);
        }

        // Draw pups
        a.ents.forEach(function (e, idx) {
          if (!e.alive) return;
          var hasBomb = idx === a.holderIdx;
          ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(e.x, e.y + 16, 17, 7, 0, 0, Math.PI * 2); ctx.fill();
          if (hasBomb) {
            var pulse = 25 + Math.sin(t * (fp < 0.35 ? 28 : 12)) * 5;
            ctx.strokeStyle = fp < 0.35 ? '#ff3d00' : '#ff9800'; ctx.lineWidth = 4;
            ctx.beginPath(); ctx.arc(e.x, e.y, pulse, 0, Math.PI * 2); ctx.stroke();
          } else if (e.isPlayer) {
            ctx.strokeStyle = '#7ef27a'; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(e.x, e.y, 22, 0, Math.PI * 2); ctx.stroke();
          }
          drawPup(ctx, e.pup, e.x, e.y - 2, e.isPlayer ? 38 : 34, hasBomb ? 'sad' : 'excited');
          if (hasBomb) drawEmoji(ctx, '💣', e.x + 14, e.y - 18 + Math.sin(t * 20) * 3, 24);
          if (e.isPlayer) {
            ctx.fillStyle = '#ffeb3b'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
            ctx.fillText('▼ YOU', e.x, e.y - 27);
          }
        });

        drawFeverAura(ctx, CW, CH, t, a.holderIdx === 0 && fp < 0.4, 'rgba(255,61,0,0.55)');
        drawJuice(ctx, a, CW, CH);
        drawJoystick(ctx, a);
        if (api.stage) api.stage.drawCanvasOverlay(ctx, a, CW, CH);
        ctx.restore();
      }
    },
  });

  // ============================================================================================
  // 22. KITCHEN — 🚩 CAPTAIN PUP SAYS (Mario Party's Iconic Shy Guy Says!)
  // ============================================================================================
  var FLAG_CFG = {
    easy:   { goal: 8,  react: 1.55, fakeP: 0.25, cash: 75,  hearts: 4,  rep: 0.14, shave: 1050, fine: 25,  failRep: -0.10 },
    medium: { goal: 11, react: 1.30, fakeP: 0.38, cash: 120, hearts: 6,  rep: 0.20, shave: 1800, fine: 50,  failRep: -0.18 },
    hard:   { goal: 14, react: 1.08, fakeP: 0.50, cash: 200, hearts: 9,  rep: 0.28, shave: 3000, fine: 85,  failRep: -0.26 },
    expert: { goal: 17, react: 0.90, fakeP: 0.62, cash: 320, hearts: 15, rep: 0.40, shave: 4800, fine: 135, failRep: -0.36 },
  };

  MINIGAMES.register('mp_shy_guy_says', {
    icon: '🚩',
    title: 'Captain Pup Says',
    warn: '🚩 Mario Party Classic: Captain Pup Says in {s}…',
    area: 'kitchen',
    customTimer: true,
    noTimer: true,
    start: function (diff, api) {
      var cfg = FLAG_CFG[diff.id];
      var pups = pickBreeds(5);
      var a = {
        kind: 'mp_shy_guy_says', diff: diff, cfg: cfg, cw: CW, ch: CH,
        captain: pups[0], playerPup: pups[1],
        rivals: [
          { pup: pups[2], alive: true, flag: null },
          { pup: pups[3], alive: true, flag: null },
          { pup: pups[4], alive: true, flag: null },
        ],
        cleared: 0, lives: 3, maxLives: 3, streak: 0,
        phase: 'wait', phaseT: 0.75, maxReact: cfg.react,
        shownFlag: null, realFlag: null, isFakeout: false, fakeDone: false, playerFlag: null,
        parts: [], floats: [], rings: [], confetti: [], shake: 0,
        timeLeft: 99, maxTime: 99, finished: false,
      };
      api.setActive(a);

      function nextCommand() {
        a.phase = 'wait'; a.phaseT = rand(0.55, 0.95);
        a.shownFlag = null; a.realFlag = Math.random() < 0.5 ? 'L' : 'R';
        a.isFakeout = a.cleared >= 2 && Math.random() < cfg.fakeP;
        a.fakeDone = false; a.playerFlag = null;
        a.rivals.forEach(function (rv) { rv.flag = null; });
        a.maxReact = Math.max(0.68, cfg.react - a.cleared * 0.025);
      }
      a._nextCommand = nextCommand;

      openArcadeModal(
        '🚩 Captain Pup Says', api.diffPill(diff), '0 / ' + cfg.goal, '♾️ 3 Hearts',
        heartsStr(3, 3), '👀 Watch Captain!', '🚩 Match Flag!',
        '<b>No timer!</b> Match Captain Pup\'s <b>🔴 LEFT</b> or <b>🔵 RIGHT</b> flag when he calls it — watch out for sneaky <b>FAKE-OUTS</b>!'
      );
      nextCommand();

      function pickFlag(side) {
        if (!a || a.finished || a.playerFlag) return;
        if (typeof initAudio === 'function') initAudio();
        if (a.phase !== 'go') {
          // Jumped the gun during fakeout or wait!
          a.lives--; a.streak = 0; a.shake = 0.34; triggerFlash(a, '#ff5252', 0.34);
          if (typeof sfx === 'function') sfx('error');
          addFloat(a, CW / 2, 275, a.phase === 'fake' ? '😜 TRICKED! -1❤️' : '⏰ TOO EARLY! -1❤️', '#ff7b72', true);
          a.playerFlag = side;
          a.phase = 'resolve'; a.phaseT = 0.75;
          setHud(heartsStr(a.lives, a.maxLives), 'Wait for NOW!', null, null);
          if (a.lives <= 0) {
            api.finish(false, {
              headline: 'Walked the Plank!', detail: 'Cleared ' + a.cleared + ' / ' + cfg.goal + ' flag commands!',
              fine: cfg.fine, fineLabel: 'Life Vest', rep: cfg.failRep, failRepMsg: '🚩 Fooled by Captain Pup!',
            });
          }
          return;
        }
        a.playerFlag = side;
        if (side === a.realFlag) {
          a.cleared++; a.streak++;
          api.playNote(660 + Math.min(8, a.streak) * 45, 0.12, 0.24);
          addRing(a, CW / 2, 300, '#7ef27a', 64, 4);
          addConfetti(a, CW / 2, 280, 14);
          addFloat(a, CW / 2, 258, a.streak >= 4 ? '🔥 PERFECT x' + a.streak + '!' : '✨ MATCHED! +1', '#7ef27a', true);
          setProgress(a.cleared, cfg.goal);
          setHud(heartsStr(a.lives, a.maxLives), '🚩 Nice Reflex!', '🔥 Streak x' + a.streak, a.cleared + ' / ' + cfg.goal);
          if (a.cleared >= cfg.goal) {
            addConfetti(a, CW / 2, CH / 2, 40);
            api.finish(true, {
              headline: 'First Mate Pup!',
              detail: 'Matched all ' + cfg.goal + ' Captain Pup commands without walking the plank!',
              cash: cfg.cash, hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave,
              xp: 20 + cfg.hearts * 2, shortTag: 'Flag Master!',
            });
            return;
          }
          a.phase = 'resolve'; a.phaseT = 0.55;
        } else {
          a.lives--; a.streak = 0; a.shake = 0.34; triggerFlash(a, '#ff5252', 0.34);
          if (typeof sfx === 'function') sfx('error');
          addFloat(a, CW / 2, 275, '💦 WRONG FLAG! -1❤️', '#ff7b72', true);
          setHud(heartsStr(a.lives, a.maxLives), 'Check the color!', null, null);
          if (a.lives <= 0) {
            api.finish(false, {
              headline: 'Walked the Plank!', detail: 'Cleared ' + a.cleared + ' / ' + cfg.goal + ' flag commands!',
              fine: cfg.fine, fineLabel: 'Life Vest', rep: cfg.failRep, failRepMsg: '🚩 Fooled by Captain Pup!',
            });
            return;
          }
          a.phase = 'resolve'; a.phaseT = 0.72;
        }
      }

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        cv.addEventListener('pointerdown', function (ev) {
          var p = canvasPt(cv, ev, CW, CH);
          pickFlag(p.x < CW / 2 ? 'L' : 'R');
        });
      }
    },
    tick: function (a, dt, api) {
      var cfg = a.cfg;
      stepJuice(a, dt);
      a.phaseT -= dt;

      if (a.phase === 'wait' && a.phaseT <= 0) {
        if (a.isFakeout && !a.fakeDone) {
          a.phase = 'fake'; a.phaseT = 0.44; a.fakeDone = true;
          a.shownFlag = a.realFlag === 'L' ? 'R' : 'L';
          api.playNote(420, 0.08, 0.16);
          addFloat(a, CW / 2, 162, '👀 HOLD ON…', '#ffd54f');
        } else {
          a.phase = 'go'; a.phaseT = a.maxReact;
          a.shownFlag = a.realFlag;
          api.playNote(a.realFlag === 'L' ? 540 : 680, 0.11, 0.22);
          // Rivals react (occasionally falling for fake-outs!)
          a.rivals.forEach(function (rv) {
            if (!rv.alive) return;
            if (a.isFakeout && Math.random() < 0.22) {
              rv.flag = a.realFlag === 'L' ? 'R' : 'L';
              rv.alive = false;
              addBurst(a, CW / 2, 310, '#4fc3f7', 10, '💦');
            } else {
              rv.flag = a.realFlag;
            }
          });
        }
      } else if (a.phase === 'fake' && a.phaseT <= 0) {
        a.phase = 'go'; a.phaseT = a.maxReact;
        a.shownFlag = a.realFlag;
        api.playNote(740, 0.12, 0.24);
        addFloat(a, CW / 2, 162, '⚡ FAKE-OUT! MATCH NOW!', '#ffeb3b', true);
      } else if (a.phase === 'go' && a.phaseT <= 0 && !a.playerFlag) {
        a.lives--; a.streak = 0; a.shake = 0.34; triggerFlash(a, '#ff5252', 0.34);
        if (typeof sfx === 'function') sfx('error');
        addFloat(a, CW / 2, 275, '⏰ TOO SLOW! -1❤️', '#ff7b72', true);
        setHud(heartsStr(a.lives, a.maxLives), 'Tap faster!', null, null);
        if (a.lives <= 0 && !a.finished) {
          api.finish(false, {
            headline: 'Walked the Plank!', detail: 'Cleared ' + a.cleared + ' / ' + cfg.goal + ' flag commands!',
            fine: cfg.fine, fineLabel: 'Life Vest', rep: cfg.failRep, failRepMsg: '🚩 Too slow for Captain Pup!',
          });
          return;
        }
        a.phase = 'resolve'; a.phaseT = 0.7;
      } else if (a.phase === 'resolve' && a.phaseT <= 0 && !a.finished) {
        a._nextCommand();
      }

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var ctx = cv.getContext('2d'), t = a._animT || 0;
        ctx.save(); ctx.scale(2, 2); applyShake(ctx, a);
        // Sunny ocean & pirate sky
        var sky = ctx.createLinearGradient(0, 0, 0, 260);
        sky.addColorStop(0, '#29b6f6'); sky.addColorStop(1, '#b3e5fc');
        ctx.fillStyle = sky; ctx.fillRect(0, 0, CW, 260);
        // Ocean waves at bottom
        ctx.fillStyle = '#0277bd'; ctx.fillRect(0, 250, CW, CH - 250);
        ctx.fillStyle = '#0288d1';
        for (var wx = -20; wx < CW + 40; wx += 44) {
          ctx.beginPath(); ctx.arc(wx + Math.sin(t * 2.5 + wx) * 10, 260, 24, 0, Math.PI * 2); ctx.fill();
        }
        // Wooden pirate ship deck & mast
        ctx.fillStyle = '#6d4c41'; ctx.fillRect(18, 92, CW - 36, 178);
        ctx.strokeStyle = '#3e2723'; ctx.lineWidth = 4; ctx.strokeRect(18, 92, CW - 36, 178);
        ctx.fillStyle = '#8d6e63'; ctx.fillRect(CW / 2 - 68, 22, 136, 118);
        ctx.strokeRect(CW / 2 - 68, 22, 136, 118);

        // Captain Pup raising Red (Left) or Blue (Right) flag!
        drawPup(ctx, a.captain, CW / 2, 82, 56, 'excited');
        drawEmoji(ctx, '🏴‍☠️', CW / 2, 34, 24);
        if (a.shownFlag === 'L') {
          ctx.fillStyle = '#ef5350'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
          rrect(ctx, 26, 46, 86, 62, 12); ctx.fill(); ctx.stroke();
          drawEmoji(ctx, '🔴', 69, 68, 28);
          ctx.fillStyle = '#fff'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('LEFT!', 69, 96);
        } else if (a.shownFlag === 'R') {
          ctx.fillStyle = '#42a5f5'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
          rrect(ctx, CW - 112, 46, 86, 62, 12); ctx.fill(); ctx.stroke();
          drawEmoji(ctx, '🔵', CW - 69, 68, 28);
          ctx.fillStyle = '#fff'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('RIGHT!', CW - 69, 96);
        }

        // Reaction timer bar when command is LIVE!
        if (a.phase === 'go') {
          var rp = clamp(a.phaseT / a.maxReact, 0, 1);
          rrect(ctx, 44, 152, CW - 88, 16, 8);
          ctx.fillStyle = '#261812'; ctx.fill();
          ctx.fillStyle = rp < 0.35 ? '#ff5252' : '#ffeb3b';
          rrect(ctx, 46, 154, (CW - 92) * rp, 12, 6); ctx.fill();
          ctx.fillStyle = '#1d120b'; ctx.font = 'bold 10.5px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('MATCH NOW!', CW / 2, 160);
        }

        // Player & Rival pups on ship planks!
        var slots = [66, 142, 218, 294];
        a.rivals.forEach(function (rv, i) {
          var sx = slots[i < 1 ? 0 : i + 1];
          ctx.fillStyle = '#a1887f'; ctx.fillRect(sx - 24, 240, 48, 86);
          if (rv.alive) {
            drawPup(ctx, rv.pup, sx, 288, 38, 'happy');
            if (rv.flag) drawEmoji(ctx, rv.flag === 'L' ? '🔴' : '🔵', sx, 250, 20);
          } else {
            drawEmoji(ctx, '💦', sx, 298, 22);
          }
        });
        // Player plank (slot 1 = center-left, highlighted gold!)
        var px = slots[1];
        ctx.fillStyle = '#d7ccc8'; ctx.fillRect(px - 28, 236, 56, 94);
        ctx.strokeStyle = '#ffeb3b'; ctx.lineWidth = 3; ctx.strokeRect(px - 28, 236, 56, 94);
        drawPup(ctx, a.playerPup, px, 288, 44, 'excited');
        if (a.playerFlag) drawEmoji(ctx, a.playerFlag === 'L' ? '🔴' : '🔵', px, 248, 24);
        ctx.fillStyle = '#ffeb3b'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('▼ YOU', px, 320);

        // Two HUGE tactile Red & Blue Flag Buttons along bottom!
        rrect(ctx, 14, 348, CW / 2 - 22, 98, 16);
        ctx.fillStyle = a.playerFlag === 'L' ? '#ff8a80' : '#d32f2f'; ctx.fill();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.5; ctx.stroke();
        drawEmoji(ctx, '🔴', CW * 0.25, 384, 34);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('LEFT RED', CW * 0.25, 424);

        rrect(ctx, CW / 2 + 8, 348, CW / 2 - 22, 98, 16);
        ctx.fillStyle = a.playerFlag === 'R' ? '#82b1ff' : '#1976d2'; ctx.fill();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.5; ctx.stroke();
        drawEmoji(ctx, '🔵', CW * 0.75, 384, 34);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('RIGHT BLUE', CW * 0.75, 424);

        drawJuice(ctx, a, CW, CH);
        if (api.stage) api.stage.drawCanvasOverlay(ctx, a, CW, CH);
        ctx.restore();
      }
    },
  });

  // ============================================================================================
  // 23. DAYCARE YARD — 🥊 KENNEL KNOCKOUT! (Pummel Party Arena Knockout + Smash % Ring-Out!)
  // ============================================================================================
  var KO_CFG = {
    easy:   { goal: 3, aiSpd: 108, cash: 75,  hearts: 4,  rep: 0.14, shave: 1050, fine: 25,  failRep: -0.10, muddy: 1 },
    medium: { goal: 4, aiSpd: 128, cash: 120, hearts: 6,  rep: 0.20, shave: 1800, fine: 50,  failRep: -0.18, muddy: 2 },
    hard:   { goal: 5, aiSpd: 146, cash: 200, hearts: 9,  rep: 0.28, shave: 3000, fine: 85,  failRep: -0.26, muddy: 2 },
    expert: { goal: 6, aiSpd: 164, cash: 320, hearts: 15, rep: 0.40, shave: 4800, fine: 135, failRep: -0.36, muddy: 3 },
  };

  MINIGAMES.register('mp_knockout_brawl', {
    icon: '🥊',
    title: 'Kennel Knockout!',
    warn: '🥊 Pummel Party Arena: Kennel Knockout! in {s}…',
    area: 'yard',
    customTimer: true,
    noTimer: true,
    start: function (diff, api) {
      var cfg = KO_CFG[diff.id];
      var CX = CW / 2, CY = 212;
      var pups = pickBreeds(cfg.goal + 2);
      var a = {
        kind: 'mp_knockout_brawl', diff: diff, cfg: cfg, cw: CW, ch: CH,
        cx: CX, cy: CY, ringR: 144, kos: 0, lives: 3, maxLives: 3,
        player: { x: CX, y: CY + 45, vx: 0, vy: 0, dirX: 0, dirY: -1, r: 20, dmg: 0, dashT: 0, dashCd: 0, megaT: 0, pup: pups[0] },
        rivals: [], nextPupIdx: 1, allPups: pups, powerBone: null, powerT: 3.5,
        parts: [], floats: [], rings: [], confetti: [], shake: 0,
        timeLeft: 99, maxTime: 99, finished: false,
      };
      api.setActive(a);

      function spawnRival() {
        var ang = rand(0, Math.PI * 2);
        var pArt = a.allPups[a.nextPupIdx % a.allPups.length];
        a.nextPupIdx++;
        a.rivals.push({
          x: CX + Math.cos(ang) * 74, y: CY + Math.sin(ang) * 74,
          vx: 0, vy: 0, r: 19, dmg: 0, pup: pArt, alive: true, dashCd: rand(1.4, 2.8),
        });
      }
      spawnRival(); spawnRival();
      if (cfg.goal >= 5) spawnRival();
      a._spawnRival = spawnRival;

      openArcadeModal(
        '🥊 Kennel Knockout!', api.diffPill(diff), '0 / ' + cfg.goal, '♾️ 3 Hearts',
        heartsStr(3, 3), '🥊 Smash % & Ring-Out!', '💥 K.O.s: 0',
        '<b>No timer!</b> Steer with the <b>Virtual Joy-Con</b> (hold &amp; drag anywhere) &amp; tap <b>⚡ BONK!</b> to build rivals\' Smash % and launch them off the rooftop!'
      );

      function triggerDash() {
        var pl = a.player;
        if (!a || a.finished || pl.dashCd > 0) return;
        pl.dashT = 0.24; pl.dashCd = 0.85;
        var jv = getJoyVec(a);
        if (jv.mag > 0.1) { pl.dirX = jv.x / jv.mag; pl.dirY = jv.y / jv.mag; }
        var boost = pl.megaT > 0 ? 520 : 410;
        pl.vx = pl.dirX * boost; pl.vy = pl.dirY * boost;
        api.playNote(620, 0.09, 0.2);
        addRing(a, pl.x, pl.y, pl.megaT > 0 ? '#ffeb3b' : '#4fc3f7', 52, 4);
        addBurst(a, pl.x, pl.y, '#fff59d', 8);
      }

      var cv = document.getElementById('mgCanvas');
      attachJoystick(cv, a, {
        onButton: function (p) {
          // Bottom-right big tactile DASH-BONK button!
          if (Math.hypot(p.x - (CW - 56), p.y - (CH - 54)) <= 44) {
            triggerDash();
            return true;
          }
          return false;
        },
      });
      a._triggerDash = triggerDash;
    },
    tick: function (a, dt, api) {
      var cfg = a.cfg, pl = a.player;
      stepJuice(a, dt);
      pl.dashT = Math.max(0, pl.dashT - dt);
      pl.dashCd = Math.max(0, pl.dashCd - dt);
      pl.megaT = Math.max(0, pl.megaT - dt);

      // Gentle arena shrink as K.O.s climb!
      var tgtR = Math.max(114, 144 - a.kos * 6);
      a.ringR += (tgtR - a.ringR) * dt * 2;

      a.powerT -= dt;
      if (a.powerT <= 0 && !a.powerBone) {
        var pa = rand(0, Math.PI * 2), pr = rand(18, a.ringR * 0.55);
        a.powerBone = { x: a.cx + Math.cos(pa) * pr, y: a.cy + Math.sin(pa) * pr, r: 16 };
        a.powerT = 6.5;
      }

      // Player Virtual Joy-Con physics
      var jv = getJoyVec(a);
      if (jv.mag > 0) {
        pl.dirX = jv.x / jv.mag; pl.dirY = jv.y / jv.mag;
        if (pl.dashT <= 0) {
          pl.vx += jv.x * 640 * dt;
          pl.vy += jv.y * 640 * dt;
        }
      }
      pl.vx *= Math.pow(pl.dashT > 0 ? 0.35 : 0.14, dt);
      pl.vy *= Math.pow(pl.dashT > 0 ? 0.35 : 0.14, dt);
      pl.x += pl.vx * dt; pl.y += pl.vy * dt;

      if (a.powerBone && Math.hypot(pl.x - a.powerBone.x, pl.y - a.powerBone.y) < pl.r + a.powerBone.r) {
        pl.megaT = 4.5; a.powerBone = null;
        api.playNote(860, 0.14, 0.24);
        addRing(a, pl.x, pl.y, '#ffeb3b', 72, 5);
        addFloat(a, pl.x, pl.y - 26, '⭐ MEGA BONE!', '#ffeb3b', true);
      }

      // Rival AI brawlers
      a.rivals.forEach(function (rv) {
        if (!rv.alive) return;
        rv.dashCd -= dt;
        var distC = Math.hypot(rv.x - a.cx, rv.y - a.cy);
        var tx = distC > a.ringR * 0.72 ? a.cx : pl.x;
        var ty = distC > a.ringR * 0.72 ? a.cy : pl.y;
        var dx = tx - rv.x, dy = ty - rv.y, d = Math.hypot(dx, dy) || 1;
        rv.vx += (dx / d) * cfg.aiSpd * 2.5 * dt;
        rv.vy += (dy / d) * cfg.aiSpd * 2.5 * dt;
        if (rv.dashCd <= 0 && d < 110 && distC < a.ringR * 0.65) {
          rv.dashCd = rand(2.2, 3.6);
          rv.vx += (dx / d) * 210; rv.vy += (dy / d) * 210;
        }
        rv.vx *= Math.pow(0.18, dt); rv.vy *= Math.pow(0.18, dt);
        rv.x += rv.vx * dt; rv.y += rv.vy * dt;
      });

      // Smash-style Knockback Collisions!
      var ents = [pl].concat(a.rivals.filter(function (r) { return r.alive; }));
      for (var i = 0; i < ents.length; i++) {
        for (var j = i + 1; j < ents.length; j++) {
          var b1 = ents[i], b2 = ents[j];
          var dx = b2.x - b1.x, dy = b2.y - b1.y, d = Math.hypot(dx, dy), minD = b1.r + b2.r;
          if (d < minD && d > 0.01) {
            var nx = dx / d, ny = dy / d, ov = (minD - d) * 0.55;
            b1.x -= nx * ov; b1.y -= ny * ov; b2.x += nx * ov; b2.y += ny * ov;
            var mx = (b1.x + b2.x) / 2, my = (b1.y + b2.y) / 2;
            var pDash = (b1 === pl && pl.dashT > 0) || (b2 === pl && pl.dashT > 0);
            var mega = pl.megaT > 0 ? 1.45 : 1.0;
            if (b1 === pl) {
              b2.dmg = Math.min(200, b2.dmg + Math.round((pDash ? 34 : 18) * mega));
              b1.dmg = Math.min(160, b1.dmg + (pDash ? 4 : 10));
              var kb2 = (220 + b2.dmg * 2.3) * (pDash ? 1.38 : 1.0) * mega;
              var kb1 = (115 + b1.dmg * 1.1) * (pDash ? 0.45 : 0.85);
              b2.vx = nx * kb2; b2.vy = ny * kb2;
              b1.vx -= nx * kb1; b1.vy -= ny * kb1;
            } else if (b2 === pl) {
              b1.dmg = Math.min(200, b1.dmg + Math.round((pDash ? 34 : 18) * mega));
              b2.dmg = Math.min(160, b2.dmg + (pDash ? 4 : 10));
              var kbA = (220 + b1.dmg * 2.3) * (pDash ? 1.38 : 1.0) * mega;
              var kbB = (115 + b2.dmg * 1.1) * (pDash ? 0.45 : 0.85);
              b1.vx = -nx * kbA; b1.vy = -ny * kbA;
              b2.vx += nx * kbB; b2.vy += ny * kbB;
            } else {
              b1.vx -= nx * 180; b1.vy -= ny * 180;
              b2.vx += nx * 180; b2.vy += ny * 180;
            }
            a.shake = pDash ? 0.28 : 0.16;
            api.playNote(pDash ? 780 : 480, 0.09, 0.22);
            addRing(a, mx, my, pDash ? '#ffeb3b' : '#ffffff', pDash ? 62 : 40, 4);
            addBurst(a, mx, my, '#ffeb3b', pDash ? 14 : 7, pDash ? '💥' : '⭐');
            addFloat(a, mx, my - 14, pDash ? '⚡ SMASH!!' : 'BONK!', pDash ? '#ffeb3b' : '#ffffff', pDash);
          }
        }
      }

      // Rival Ring-Outs!
      a.rivals.forEach(function (rv) {
        if (!rv.alive) return;
        if (Math.hypot(rv.x - a.cx, rv.y - a.cy) > a.ringR + 12) {
          rv.alive = false; a.kos++; a.shake = 0.34;
          api.playNote(820, 0.15, 0.26);
          addBurst(a, clamp(rv.x, 30, CW - 30), clamp(rv.y, 40, CH - 60), '#ffeb3b', 20, '💥');
          addConfetti(a, clamp(rv.x, 40, CW - 40), clamp(rv.y, 50, CH - 60), 18);
          addFloat(a, clamp(rv.x, 64, CW - 64), clamp(rv.y, 64, CH - 80), '💥 K.O.!! ' + a.kos + '/' + cfg.goal, '#7ef27a', true);
          setProgress(a.kos, cfg.goal);
          setHud(heartsStr(a.lives, a.maxLives), '💥 SMASH K.O.!', '🥊 K.O.s: ' + a.kos, a.kos + ' / ' + cfg.goal);
          if (a.kos >= cfg.goal && !a.finished) {
            addConfetti(a, CW / 2, CH / 2, 42);
            api.finish(true, {
              headline: 'Kennel Knockout Champion!',
              detail: 'Launched all ' + cfg.goal + ' rival pups off the rooftop arena!',
              cash: cfg.cash, hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave,
              xp: 20 + cfg.hearts * 2, shortTag: 'K.O. King!',
            });
            return;
          }
          // Spawn replacement challenger if more K.O.s needed!
          var aliveCount = a.rivals.filter(function (r) { return r.alive; }).length;
          if (a.kos + aliveCount < cfg.goal) a._spawnRival();
        }
      });

      // Player Ring-Out!
      if (Math.hypot(pl.x - a.cx, pl.y - a.cy) > a.ringR + 12) {
        a.lives--; pl.dmg = 0; a.shake = 0.38; triggerFlash(a, '#ff5252', 0.35);
        if (typeof sfx === 'function') sfx('error');
        addFloat(a, CW / 2, a.cy, '💨 RING OUT! -1❤️', '#ff7b72', true);
        pl.x = a.cx; pl.y = a.cy; pl.vx = 0; pl.vy = 0;
        setHud(heartsStr(a.lives, a.maxLives), 'Watch the Edge!', null, null);
        if (a.lives <= 0 && !a.finished) {
          api.finish(false, {
            headline: 'Knocked Out of the Ring!', detail: 'Scored ' + a.kos + ' / ' + cfg.goal + ' K.O.s before 3 ring-outs!',
            fine: cfg.fine, fineLabel: 'Soft Landing', muddyDogs: cfg.muddy, rep: cfg.failRep, failRepMsg: '🥊 Knocked out in Kennel Knockout!',
          });
          return;
        }
      }

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var ctx = cv.getContext('2d'), t = a._animT || 0;
        ctx.save(); ctx.scale(2, 2); applyShake(ctx, a);
        // Dramatic Sunset Rooftop Sky with drifting clouds
        var sky = ctx.createLinearGradient(0, 0, 0, CH);
        sky.addColorStop(0, '#311b92'); sky.addColorStop(0.55, '#c2185b'); sky.addColorStop(1, '#ff8f00');
        ctx.fillStyle = sky; ctx.fillRect(0, 0, CW, CH);
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        for (var cl = 0; cl < 4; cl++) {
          var cx2 = ((cl * 110 + t * 18) % (CW + 90)) - 45;
          ctx.beginPath(); ctx.ellipse(cx2, 54 + cl * 105, 48, 16, 0, 0, Math.PI * 2); ctx.fill();
        }

        // Floating Rooftop Knockout Ring
        ctx.fillStyle = '#37474f'; ctx.beginPath(); ctx.arc(a.cx, a.cy + 10, a.ringR + 4, 0, Math.PI * 2); ctx.fill();
        var rg = ctx.createRadialGradient(a.cx, a.cy, 20, a.cx, a.cy, a.ringR);
        rg.addColorStop(0, '#cfd8dc'); rg.addColorStop(0.78, '#90a4ae'); rg.addColorStop(1, '#ef5350');
        ctx.fillStyle = rg; ctx.strokeStyle = '#ffeb3b'; ctx.lineWidth = 4.5;
        ctx.beginPath(); ctx.arc(a.cx, a.cy, a.ringR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.arc(a.cx, a.cy, a.ringR - 18, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);

        if (a.powerBone) {
          ctx.fillStyle = 'rgba(255,235,59,0.36)';
          ctx.beginPath(); ctx.arc(a.powerBone.x, a.powerBone.y, 20 + Math.sin(t * 10) * 3, 0, Math.PI * 2); ctx.fill();
          drawEmoji(ctx, '🦴', a.powerBone.x, a.powerBone.y, 24);
        }

        // Draw rivals with Smash % damage pill above each head!
        a.rivals.forEach(function (rv) {
          if (!rv.alive) return;
          ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(rv.x, rv.y + 15, 17, 7, 0, 0, Math.PI * 2); ctx.fill();
          drawPup(ctx, rv.pup, rv.x, rv.y - 2, 36, rv.dmg >= 80 ? 'sad' : 'excited');
          rrect(ctx, rv.x - 20, rv.y - 34, 40, 15, 6);
          ctx.fillStyle = rv.dmg >= 90 ? '#d32f2f' : rv.dmg >= 45 ? '#f57c00' : '#263238'; ctx.fill();
          ctx.fillStyle = '#fff'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(rv.dmg + '%', rv.x, rv.y - 26.5);
        });

        // Draw player with dash glow + Smash %
        ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.beginPath(); ctx.ellipse(pl.x, pl.y + 16, 18, 8, 0, 0, Math.PI * 2); ctx.fill();
        if (pl.dashT > 0 || pl.megaT > 0) {
          ctx.strokeStyle = pl.megaT > 0 ? '#ffeb3b' : '#4fc3f7'; ctx.lineWidth = 4.5;
          ctx.beginPath(); ctx.arc(pl.x, pl.y, 25, 0, Math.PI * 2); ctx.stroke();
        }
        drawPup(ctx, pl.pup, pl.x, pl.y - 2, 40, 'excited');
        rrect(ctx, pl.x - 22, pl.y - 37, 44, 15, 6);
        ctx.fillStyle = '#1565c0'; ctx.fill();
        ctx.strokeStyle = '#ffeb3b'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('YOU ' + pl.dmg + '%', pl.x, pl.y - 29.5);

        // Tactile Bottom-Right ⚡ BONK! Dash Button (works alongside left-thumb Joy-Con!)
        var bx = CW - 56, by = CH - 54, ready = pl.dashCd <= 0;
        ctx.save();
        ctx.fillStyle = ready ? '#ff9800' : '#546e7a';
        ctx.strokeStyle = ready ? '#ffeb3b' : '#90a4ae'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(bx, by, 38, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        drawEmoji(ctx, '⚡', bx, by - 9, 24);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(ready ? 'BONK!' : pl.dashCd.toFixed(1) + 's', bx, by + 15);
        ctx.restore();

        drawFeverAura(ctx, CW, CH, t, pl.megaT > 0, 'rgba(255,235,59,0.55)');
        drawJuice(ctx, a, CW, CH);
        drawJoystick(ctx, a);
        if (api.stage) api.stage.drawCanvasOverlay(ctx, a, CW, CH);
        ctx.restore();
      }
    },
  });

  // ============================================================================================
  // 24. DAYCARE YARD — ⚡ LASER & SAW SURVIVAL (Pummel Party's Spike It & Laser Leap!)
  // ============================================================================================
  var SURV_CFG = {
    easy:   { goal: 5,  waveSec: 3.6, beamSpd: 1.05, spikes: 3, cash: 75,  hearts: 4,  rep: 0.14, shave: 1050, fine: 25,  failRep: -0.10 },
    medium: { goal: 7,  waveSec: 3.3, beamSpd: 1.25, spikes: 4, cash: 120, hearts: 6,  rep: 0.20, shave: 1800, fine: 50,  failRep: -0.18 },
    hard:   { goal: 9,  waveSec: 3.0, beamSpd: 1.45, spikes: 5, cash: 200, hearts: 9,  rep: 0.28, shave: 3000, fine: 85,  failRep: -0.26 },
    expert: { goal: 11, waveSec: 2.7, beamSpd: 1.65, spikes: 6, cash: 320, hearts: 15, rep: 0.40, shave: 4800, fine: 135, failRep: -0.36 },
  };

  MINIGAMES.register('mp_spike_dodge', {
    icon: '⚡',
    title: 'Laser & Saw Survival',
    warn: '⚡ Pummel Party Survival: Laser & Saw Survival in {s}…',
    area: 'yard',
    customTimer: true,
    noTimer: true,
    start: function (diff, api) {
      var cfg = SURV_CFG[diff.id];
      var pups = pickBreeds(4);
      var a = {
        kind: 'mp_spike_dodge', diff: diff, cfg: cfg, cw: CW, ch: CH,
        cx: CW / 2, cy: 245, wave: 0, waveT: cfg.waveSec, lives: 3, maxLives: 3,
        player: { x: CW / 2, y: 345, vx: 0, vy: 0, r: 16, invuln: 0, pup: pups[0] },
        rivals: [
          { x: 96, y: 160, vx: 0, vy: 0, r: 15, pup: pups[1], alive: true },
          { x: CW - 96, y: 160, vx: 0, vy: 0, r: 15, pup: pups[2], alive: true },
          { x: CW / 2, y: 135, vx: 0, vy: 0, r: 15, pup: pups[3], alive: true },
        ],
        beamAng: -Math.PI / 2, beamDir: 1, spikes: [], boulders: [],
        parts: [], floats: [], rings: [], confetti: [], shake: 0,
        timeLeft: 99, maxTime: 99, finished: false,
      };
      api.setActive(a);

      function spawnWaveHazards() {
        a.spikes = [];
        for (var i = 0; i < cfg.spikes; i++) {
          var sx = rand(56, CW - 56), sy = rand(96, CH - 52);
          if (Math.hypot(sx - a.cx, sy - a.cy) < 42) sy = sy < a.cy ? 110 : CH - 70;
          a.spikes.push({ x: sx, y: sy, r: 28, warn: 1.05, active: 0.95 });
        }
        // Launch 1-2 rolling giant tennis boulders across the arena!
        var bc = a.wave >= 2 ? 2 : 1;
        for (var b = 0; b < bc; b++) {
          var fromL = Math.random() < 0.5;
          a.boulders.push({ x: fromL ? -20 : CW + 20, y: rand(105, CH - 55), vx: (fromL ? 1 : -1) * (135 + a.wave * 10), r: 17 });
        }
        if (a.wave >= 2 && Math.random() < 0.5) {
          a.beamDir = -a.beamDir;
          addFloat(a, a.cx, a.cy - 28, '🔄 LASER REVERSE!', '#ffeb3b', true);
        }
      }
      a._spawnWave = spawnWaveHazards;

      openArcadeModal(
        '⚡ Laser Survival', api.diffPill(diff), '0 / ' + cfg.goal, '♾️ 3 Hearts',
        heartsStr(3, 3), '⚡ Wave 1/' + cfg.goal, '🔥 Dodge & Shove!',
        '<b>No timer!</b> Steer with the <b>Virtual Joy-Con</b> (hold &amp; drag anywhere) to dodge spinning <b>🔥 Lasers</b>, <b>⚡ Floor Spikes</b> &amp; rolling boulders — shove rivals into hazards!'
      );
      spawnWaveHazards();
      attachJoystick(document.getElementById('mgCanvas'), a);
    },
    tick: function (a, dt, api) {
      var cfg = a.cfg, pl = a.player;
      stepJuice(a, dt);
      pl.invuln = Math.max(0, pl.invuln - dt);
      a.beamAng += cfg.beamSpd * (1 + a.wave * 0.04) * a.beamDir * dt;

      // Player Virtual Joy-Con movement
      var jv = getJoyVec(a);
      if (jv.mag > 0) { pl.vx = jv.x * 235; pl.vy = jv.y * 235; }
      else { pl.vx *= Math.pow(0.05, dt); pl.vy *= Math.pow(0.05, dt); }
      pl.x = clamp(pl.x + pl.vx * dt, 26, CW - 26);
      pl.y = clamp(pl.y + pl.vy * dt, 70, CH - 26);
      // Keep out of center turret
      var dc = Math.hypot(pl.x - a.cx, pl.y - a.cy);
      if (dc < 36 && dc > 0.1) { pl.x = a.cx + ((pl.x - a.cx) / dc) * 36; pl.y = a.cy + ((pl.y - a.cy) / dc) * 36; }

      // Rival AI orbits around the spinning laser!
      a.rivals.forEach(function (rv, idx) {
        if (!rv.alive) return;
        var safeAng = a.beamAng + Math.PI * 0.55 + idx * 0.7;
        var tx = a.cx + Math.cos(safeAng) * 105, ty = a.cy + Math.sin(safeAng) * 115;
        var dx = tx - rv.x, dy = ty - rv.y, d = Math.hypot(dx, dy) || 1;
        rv.vx += ((dx / d) * 135 - rv.vx) * dt * 4;
        rv.vy += ((dy / d) * 135 - rv.vy) * dt * 4;
        rv.x = clamp(rv.x + rv.vx * dt, 26, CW - 26);
        rv.y = clamp(rv.y + rv.vy * dt, 70, CH - 26);
        // Shove rival on bump!
        var pd = Math.hypot(rv.x - pl.x, rv.y - pl.y);
        if (pd < rv.r + pl.r && pd > 0.1) {
          var nx = (rv.x - pl.x) / pd, ny = (rv.y - pl.y) / pd;
          rv.vx += nx * 240; rv.vy += ny * 240;
          api.playNote(480, 0.06, 0.16);
          addFloat(a, rv.x, rv.y - 16, 'SHOVE!', '#ffeb3b');
        }
      });

      // Step floor spikes & boulders
      for (var si = a.spikes.length - 1; si >= 0; si--) {
        var sp = a.spikes[si];
        if (sp.warn > 0) sp.warn -= dt;
        else { sp.active -= dt; if (sp.active <= 0) a.spikes.splice(si, 1); }
      }
      for (var bi = a.boulders.length - 1; bi >= 0; bi--) {
        var b = a.boulders[bi]; b.x += b.vx * dt;
        if (b.x < -36 || b.x > CW + 36) a.boulders.splice(bi, 1);
      }

      function hitsHazard(ent) {
        // 1. Sweeping laser ray from center turret (radius 24..165)
        var rx = ent.x - a.cx, ry = ent.y - a.cy, dist = Math.hypot(rx, ry);
        if (dist > 26 && dist < 172) {
          var lx = Math.cos(a.beamAng), ly = Math.sin(a.beamAng);
          var proj = rx * lx + ry * ly;
          if (proj > 0) {
            var perp = Math.abs(rx * ly - ry * lx);
            if (perp < ent.r + 5) return true;
          }
        }
        // 2. Active floor spikes
        for (var i = 0; i < a.spikes.length; i++) {
          var sp = a.spikes[i];
          if (sp.warn <= 0 && Math.hypot(ent.x - sp.x, ent.y - sp.y) < sp.r + ent.r - 8) return true;
        }
        // 3. Rolling boulders
        for (var j = 0; j < a.boulders.length; j++) {
          var bo = a.boulders[j];
          if (Math.hypot(ent.x - bo.x, ent.y - bo.y) < bo.r + ent.r - 4) return true;
        }
        return false;
      }

      // Check rivals hit by hazards -> instant K.O.!
      a.rivals.forEach(function (rv) {
        if (rv.alive && hitsHazard(rv)) {
          rv.alive = false;
          api.playNote(740, 0.12, 0.22);
          addBurst(a, rv.x, rv.y, '#ff9800', 16, '💥');
          addFloat(a, rv.x, rv.y - 16, '💥 RIVAL OUT!', '#7ef27a', true);
        }
      });

      // Check player hit
      if (pl.invuln <= 0 && hitsHazard(pl)) {
        a.lives--; pl.invuln = 1.25; a.shake = 0.36; triggerFlash(a, '#ff5252', 0.36);
        if (typeof sfx === 'function') sfx('error');
        addBurst(a, pl.x, pl.y, '#ff5722', 16, '⚡');
        addFloat(a, pl.x, pl.y - 22, '⚡ ZAPPED! -1❤️', '#ff7b72', true);
        setHud(heartsStr(a.lives, a.maxLives), 'Watch the Lasers!', null, null);
        if (a.lives <= 0 && !a.finished) {
          api.finish(false, {
            headline: 'Zapped in the Arena!', detail: 'Survived ' + a.wave + ' / ' + cfg.goal + ' hazard waves!',
            fine: cfg.fine, fineLabel: 'Static Comb', rep: cfg.failRep, failRepMsg: '⚡ Zapped in Laser & Saw Survival!',
          });
          return;
        }
      }

      // Advance wave!
      a.waveT -= dt;
      if (a.waveT <= 0 && !a.finished) {
        a.wave++; a.waveT = cfg.waveSec;
        api.playNote(680 + a.wave * 30, 0.11, 0.22);
        addConfetti(a, CW / 2, 120, 14);
        addFloat(a, CW / 2, 110, '✨ WAVE ' + a.wave + ' CLEARED!', '#7ef27a', true);
        setProgress(a.wave, cfg.goal);
        var aliveR = a.rivals.filter(function (r) { return r.alive; }).length;
        setHud(heartsStr(a.lives, a.maxLives), '⚡ Wave ' + Math.min(cfg.goal, a.wave + 1) + '/' + cfg.goal, '🐾 Rivals: ' + aliveR, a.wave + ' / ' + cfg.goal);
        if ((a.wave >= cfg.goal || aliveR === 0) && !a.finished) {
          addConfetti(a, CW / 2, CH / 2, 42);
          api.finish(true, {
            headline: aliveR === 0 ? 'Last Pup Standing!' : 'Laser Survival Legend!',
            detail: aliveR === 0 ? 'Outlasted every rival pup in the neon hazard arena!' : 'Survived all ' + cfg.goal + ' Laser & Saw waves!',
            cash: cfg.cash, hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave,
            xp: 20 + cfg.hearts * 2, shortTag: 'Survivor!',
          });
          return;
        }
        a._spawnWave();
      }

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var ctx = cv.getContext('2d'), t = a._animT || 0;
        ctx.save(); ctx.scale(2, 2); applyShake(ctx, a);
        // High-tech Neon Pummel Arena Floor
        ctx.fillStyle = '#181c2c'; ctx.fillRect(0, 0, CW, CH);
        ctx.strokeStyle = 'rgba(79,195,247,0.14)'; ctx.lineWidth = 1.5;
        for (var gx = 20; gx < CW; gx += 32) { ctx.beginPath(); ctx.moveTo(gx, 52); ctx.lineTo(gx, CH - 12); ctx.stroke(); }
        for (var gy = 52; gy < CH; gy += 32) { ctx.beginPath(); ctx.moveTo(12, gy); ctx.lineTo(CW - 12, gy); ctx.stroke(); }
        ctx.strokeStyle = '#ff9800'; ctx.lineWidth = 4; ctx.strokeRect(12, 54, CW - 24, CH - 66);

        // Floor Spike Zones (yellow warning -> neon red spikes!)
        a.spikes.forEach(function (sp) {
          if (sp.warn > 0) {
            ctx.fillStyle = 'rgba(255,235,59,' + (0.22 + Math.sin(t * 24) * 0.14).toFixed(2) + ')';
            ctx.beginPath(); ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#ffeb3b'; ctx.lineWidth = 2.5; ctx.setLineDash([6, 4]);
            ctx.beginPath(); ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
            drawEmoji(ctx, '⚠️', sp.x, sp.y, 18);
          } else {
            ctx.fillStyle = 'rgba(255,61,0,0.45)';
            ctx.beginPath(); ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#ff3d00'; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2); ctx.stroke();
            drawEmoji(ctx, '⚡', sp.x, sp.y, 24);
          }
        });

        // Spinning Center Turret + Sweeping Flame Laser Beam!
        var lx = a.cx + Math.cos(a.beamAng) * 172, ly = a.cy + Math.sin(a.beamAng) * 172;
        ctx.strokeStyle = 'rgba(255,61,0,0.42)'; ctx.lineWidth = 14; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(a.cx, a.cy); ctx.lineTo(lx, ly); ctx.stroke();
        ctx.strokeStyle = '#ffeb3b'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(a.cx, a.cy); ctx.lineTo(lx, ly); ctx.stroke();
        ctx.fillStyle = '#37474f'; ctx.strokeStyle = '#ff9800'; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.arc(a.cx, a.cy, 22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        drawEmoji(ctx, '🔥', a.cx, a.cy, 20);

        // Rolling Giant Boulders
        a.boulders.forEach(function (bo) {
          ctx.fillStyle = '#cddc39'; ctx.strokeStyle = '#33691e'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(bo.x, bo.y, bo.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          drawEmoji(ctx, '🎾', bo.x, bo.y, 24);
        });

        // Rivals & Player Pup
        a.rivals.forEach(function (rv) {
          if (!rv.alive) return;
          drawPup(ctx, rv.pup, rv.x, rv.y, 32, 'excited');
        });
        ctx.save();
        if (pl.invuln > 0 && Math.floor(t * 14) % 2 === 0) ctx.globalAlpha = 0.45;
        ctx.strokeStyle = '#7ef27a'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(pl.x, pl.y, 20, 0, Math.PI * 2); ctx.stroke();
        drawPup(ctx, pl.pup, pl.x, pl.y, 36, 'excited');
        ctx.fillStyle = '#ffeb3b'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('▼ YOU', pl.x, pl.y - 25);
        ctx.restore();

        drawJuice(ctx, a, CW, CH);
        drawJoystick(ctx, a);
        if (api.stage) api.stage.drawCanvasOverlay(ctx, a, CW, CH);
        ctx.restore();
      }
    },
  });

  // ============================================================================================
  // WIRE ALL 6 NEW MARIO PARTY & PUMMEL PARTY GAMES INTO THE ACTIVE 24-GAME ROSTER!
  // ============================================================================================
  if (MINIGAMES.AREA_POOLS) {
    ['mp_wanted', 'mp_hexagon_heat'].forEach(function (k) {
      if (MINIGAMES.AREA_POOLS.dog_shop.indexOf(k) < 0) MINIGAMES.AREA_POOLS.dog_shop.push(k);
    });
    ['mp_explosive_pass', 'mp_shy_guy_says'].forEach(function (k) {
      if (MINIGAMES.AREA_POOLS.kitchen.indexOf(k) < 0) MINIGAMES.AREA_POOLS.kitchen.push(k);
    });
    ['mp_knockout_brawl', 'mp_spike_dodge'].forEach(function (k) {
      if (MINIGAMES.AREA_POOLS.yard.indexOf(k) < 0) MINIGAMES.AREA_POOLS.yard.push(k);
    });
  }
  if (Array.isArray(MINIGAMES.ALL_KINDS)) {
    ['mp_wanted', 'mp_hexagon_heat', 'mp_explosive_pass', 'mp_shy_guy_says', 'mp_knockout_brawl', 'mp_spike_dodge'].forEach(function (k) {
      if (MINIGAMES.ALL_KINDS.indexOf(k) < 0) MINIGAMES.ALL_KINDS.push(k);
    });
  }
})();
