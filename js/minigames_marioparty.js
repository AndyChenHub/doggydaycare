'use strict';
/* ============================================================================================
   minigames_marioparty.js — 6 Iconic Mario Party DS & Switch Minigames Re-Themed for Dogs!
   All 6 run full-screen 360x460 (720x920 2x DPI) with UNTIMED play-until-win-or-lose loops:

   DOG SHOP (+2):
     13. mp_booksquirm      — 📖 Kennel Squirm (Booksquirm — Mario Party 4 / Superstars Switch)
     14. mp_camera_shy      — 📸 Shutter Pup! (Camera Shy — Mario Party DS / Flash Forward Switch)

   KITCHEN (+2):
     15. mp_sizzling_stakes — 🥩 Sizzling Steaks (Sizzling Stakes — Super Mario Party Switch)
     16. mp_fast_food       — 🍔 Pup-Cafe Frenzy (Fast Food Frenzy — Mario Party DS)

   DAYCARE YARD (+2):
     17. mp_bumper_balls    — 🏐 Bumper Pups Arena (Bumper Balls — Mario Party Superstars Switch)
     18. mp_hot_rope        — 🔥 Hot Leash Jump (Hot Rope Jump — Mario Party Superstars Switch)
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
  var heartsStr = H.heartsStr, openArcadeModal = H.openArcadeModal, setHud = H.setHud, setProgress = H.setProgress;

  // ============================================================================================
  // 13. DOG SHOP — 📖 KENNEL SQUIRM (Inspired by Mario Party's Booksquirm!)
  // ============================================================================================
  var BOOK_CFG = {
    easy:   { goal: 6,  fallSec: 2.8, holeR: 46, cash: 70,  hearts: 4,  rep: 0.13, shave: 1000, fine: 25,  failRep: -0.10 },
    medium: { goal: 8,  fallSec: 2.35, holeR: 42, cash: 115, hearts: 6,  rep: 0.19, shave: 1700, fine: 50,  failRep: -0.18 },
    hard:   { goal: 10, fallSec: 2.0, holeR: 38, cash: 190, hearts: 9,  rep: 0.27, shave: 2900, fine: 85,  failRep: -0.26 },
    expert: { goal: 12, fallSec: 1.72, holeR: 34, cash: 300, hearts: 15, rep: 0.39, shave: 4700, fine: 135, failRep: -0.36 },
  };

  MINIGAMES.register('mp_booksquirm', {
    icon: '📖',
    title: 'Kennel Squirm',
    warn: '📖 Mario Party Classic: Kennel Squirm in {s}…',
    area: 'dog_shop',
    customTimer: true,
    noTimer: true,
    start: function (diff, api) {
      var cfg = BOOK_CFG[diff.id];
      var a = {
        kind: 'mp_booksquirm', diff: diff, cfg: cfg, cw: CW, ch: CH,
        pupArt: pickBreeds(1)[0],
        dog: { x: CW / 2, y: CH / 2, r: 17, squish: 0 },
        steer: null, lives: 3, maxLives: 3, survived: 0,
        pageProg: 0, slamPause: 0, holes: [],
        parts: [], floats: [], rings: [], confetti: [], shake: 0,
        timeLeft: 99, maxTime: 99, finished: false,
      };
      api.setActive(a);

      function nextPage() {
        a.pageProg = 0;
        var count = a.survived < 3 ? 2 : (Math.random() < 0.45 ? 2 : 1);
        a.holes = [];
        for (var i = 0; i < count; i++) {
          var hx = rand(68, CW - 68), hy = rand(96, CH - 84);
          var mov = a.survived >= 3 ? rand(-34, 34) : 0;
          a.holes.push({ x: hx, y: hy, r: cfg.holeR, vx: mov, vy: a.survived >= 5 ? rand(-24, 24) : 0 });
        }
        setHud(heartsStr(a.lives, a.maxLives), '📖 Page ' + (a.survived + 1) + '/' + cfg.goal, '🐾 Get in a hole!', a.survived + ' / ' + cfg.goal);
      }
      a._nextPage = nextPage;
      openArcadeModal(
        '📖 Kennel Squirm', api.diffPill(diff), '0 / ' + cfg.goal, '♾️ 3 Hearts',
        heartsStr(3, 3), '📖 Page 1/' + cfg.goal, '🐾 Get in a hole!',
        '<b>No timer!</b> Drag anywhere to steer your pup into the glowing storybook cutout hole before each giant page <b>SLAMS</b> down!'
      );
      nextPage();

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        function setPt(ev) { if (a && !a.finished) a.steer = canvasPt(cv, ev, CW, CH); }
        cv.addEventListener('pointerdown', function (ev) { if (typeof initAudio === 'function') initAudio(); setPt(ev); try { cv.setPointerCapture(ev.pointerId); } catch (e) {} });
        cv.addEventListener('pointermove', function (ev) { if (ev.buttons > 0 || ev.pointerType === 'touch') setPt(ev); });
        cv.addEventListener('pointerup', function () { a.steer = null; });
        cv.addEventListener('pointercancel', function () { a.steer = null; });
      }
    },
    tick: function (a, dt, api) {
      var cfg = a.cfg, dog = a.dog;
      stepJuice(a, dt);
      dog.squish = Math.max(0, dog.squish - dt * 2.5);

      if (a.steer && a.slamPause <= 0) {
        var dx = a.steer.x - dog.x, dy = a.steer.y - dog.y, d = Math.hypot(dx, dy);
        if (d > 3) {
          var spd = Math.min(d, 255 * dt);
          dog.x = clamp(dog.x + (dx / d) * spd, 38, CW - 38);
          dog.y = clamp(dog.y + (dy / d) * spd, 68, CH - 48);
          if (Math.random() < 0.28) addBurst(a, dog.x, dog.y + 12, '#ffe0b2', 1);
        }
      }

      if (a.slamPause > 0) {
        a.slamPause -= dt;
        if (a.slamPause <= 0 && !a.finished) a._nextPage();
      } else {
        // Move holes gently on later pages while page descends
        a.holes.forEach(function (h) {
          h.x += h.vx * dt; h.y += h.vy * dt;
          if (h.x < 64 || h.x > CW - 64) h.vx = -h.vx;
          if (h.y < 92 || h.y > CH - 78) h.vy = -h.vy;
        });
        var speedMult = 1 + a.survived * 0.04;
        a.pageProg += (dt / cfg.fallSec) * speedMult;
        if (a.pageProg >= 1.0) {
          a.pageProg = 1.0;
          a.slamPause = 0.62;
          a.shake = 0.34;
          var safe = a.holes.some(function (h) { return Math.hypot(dog.x - h.x, dog.y - h.y) <= h.r - 4; });
          if (safe) {
            a.survived++;
            api.playNote(640 + a.survived * 45, 0.14, 0.24);
            addRing(a, dog.x, dog.y, '#7ef27a', 68, 5);
            addConfetti(a, dog.x, dog.y - 10, 16);
            addFloat(a, dog.x, dog.y - 26, '✨ SAFE! ' + a.survived + '/' + cfg.goal, '#7ef27a', true);
            setProgress(a.survived, cfg.goal);
            setHud(heartsStr(a.lives, a.maxLives), '📖 Page ' + a.survived + '/' + cfg.goal, '✨ Dodged!', a.survived + ' / ' + cfg.goal);
            if (a.survived >= cfg.goal) {
              addConfetti(a, CW / 2, CH / 2, 34);
              api.finish(true, {
                headline: 'Storybook Survivor!',
                detail: 'Squeezed cleanly through all ' + cfg.goal + ' giant storybook pages!',
                cash: cfg.cash, hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave,
                xp: 18 + cfg.hearts * 2, shortTag: 'Booksquirm!',
              });
              return;
            }
          } else {
            a.lives--; dog.squish = 1.0; triggerFlash(a, '#ff5252', 0.38);
            if (typeof sfx === 'function') sfx('error');
            addBurst(a, dog.x, dog.y, '#ff5252', 16, '💥');
            addFloat(a, dog.x, dog.y - 24, '💥 SQUISHED! -1❤️', '#ff7b72', true);
            setHud(heartsStr(a.lives, a.maxLives), '😬 Ouch!', null, null);
            if (a.lives <= 0) {
              api.finish(false, {
                headline: 'Flattened Like a Bookmark!',
                detail: 'Survived ' + a.survived + ' / ' + cfg.goal + ' storybook pages before getting squished 3 times!',
                fine: cfg.fine, fineLabel: 'Book Binding', rep: cfg.failRep,
                failRepMsg: '📖 Got squished in Kennel Squirm!',
              });
              return;
            }
          }
        }
      }

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var ctx = cv.getContext('2d'), t = a._animT || 0;
        ctx.save(); ctx.scale(2, 2); applyShake(ctx, a);
        // Wooden table & giant open Doggy Breed Storybook floor
        ctx.fillStyle = '#4e342e'; ctx.fillRect(0, 0, CW, CH);
        rrect(ctx, 14, 24, CW - 28, CH - 48, 12);
        ctx.fillStyle = '#fbf1d8'; ctx.fill();
        ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 4; ctx.stroke();
        // Book spine binding on left edge + red ribbon bookmark
        ctx.fillStyle = '#d7ccc8'; ctx.fillRect(16, 26, 12, CH - 52);
        ctx.fillStyle = '#c62828'; ctx.fillRect(CW - 44, 18, 14, 34);
        // Subtle storybook text lines on floor page
        ctx.fillStyle = 'rgba(141,110,99,0.16)';
        for (var ly = 64; ly < CH - 54; ly += 26) ctx.fillRect(42, ly, CW - 84, 5);

        // Telegraphing cutout rings on the floor!
        var p = a.pageProg;
        var inHole = a.holes.some(function (h) { return Math.hypot(dog.x - h.x, dog.y - h.y) <= h.r - 4; });
        a.holes.forEach(function (h) {
          ctx.fillStyle = inHole && Math.hypot(dog.x - h.x, dog.y - h.y) <= h.r - 4 ? 'rgba(102,187,106,0.36)' : 'rgba(255,213,79,0.32)';
          ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = p > 0.78 ? '#ff5252' : '#43a047';
          ctx.lineWidth = 3; ctx.setLineDash([7, 5]);
          ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
          drawEmoji(ctx, '🐾', h.x, h.y, 20);
        });

        // Player's Pup (squishes flat briefly if hit!)
        ctx.save(); ctx.translate(dog.x, dog.y);
        if (dog.squish > 0) ctx.scale(1.45, 0.42);
        drawPup(ctx, a.pupArt, 0, 0, 42, dog.squish > 0 ? 'neutral' : 'excited');
        ctx.restore();

        // Incoming 3D Descending Giant Storybook Page (swings in from right & drops!)
        var pageAlpha = clamp(p * 0.92, 0.14, 0.94);
        var scaleX = 0.25 + p * 0.75;
        var pageX = CW - 14 - (CW - 28) * scaleX;
        var pageW = (CW - 28) * scaleX;
        ctx.save();
        // Clip out the cutout holes from the falling page so you literally see through them!
        ctx.beginPath();
        ctx.rect(pageX, 24, pageW, CH - 48);
        a.holes.forEach(function (h) {
          var hx = CW - 14 - (CW - 14 - h.x) * scaleX;
          ctx.moveTo(hx + h.r * scaleX, h.y);
          ctx.arc(hx, h.y, h.r * scaleX, 0, Math.PI * 2, true);
        });
        ctx.fillStyle = a.slamPause > 0 ? 'rgba(245,230,196,0.96)' : 'rgba(235,212,165,' + (pageAlpha * 0.78).toFixed(2) + ')';
        ctx.fill('evenodd');
        ctx.strokeStyle = p > 0.8 ? '#d32f2f' : '#8d6e63'; ctx.lineWidth = 3;
        ctx.strokeRect(pageX, 24, pageW, CH - 48);
        ctx.restore();

        // Countdown urgency shadow banner at top
        if (a.slamPause <= 0 && p > 0.65) {
          ctx.fillStyle = '#d32f2f'; rrect(ctx, CW / 2 - 74, 34, 148, 26, 8); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('⚠️ PAGE SLAMMING!', CW / 2, 47);
        }
        drawJuice(ctx, a, CW, CH);
        if (api.stage) api.stage.drawCanvasOverlay(ctx, a, CW, CH);
        ctx.restore();
      }
    },
  });

  // ============================================================================================
  // 14. DOG SHOP — 📸 SHUTTER PUP! (Inspired by Mario Party DS's Camera Shy!)
  // ============================================================================================
  var CAM_CFG = {
    easy:   { goal: 8,  film: 12, stay: 1.95, catP: 0.20, cash: 70,  hearts: 4,  rep: 0.13, shave: 1000, fine: 25,  failRep: -0.10 },
    medium: { goal: 11, film: 14, stay: 1.65, catP: 0.25, cash: 115, hearts: 6,  rep: 0.19, shave: 1700, fine: 50,  failRep: -0.18 },
    hard:   { goal: 14, film: 16, stay: 1.40, catP: 0.30, cash: 190, hearts: 9,  rep: 0.27, shave: 2900, fine: 85,  failRep: -0.26 },
    expert: { goal: 18, film: 18, stay: 1.18, catP: 0.35, cash: 300, hearts: 15, rep: 0.39, shave: 4700, fine: 135, failRep: -0.36 },
  };
  var STUDIO_SPOTS = [
    { x: 86,  y: 128, prop: '🪟', lbl: 'Curtain' },
    { x: 274, y: 128, prop: '🛁', lbl: 'Tub' },
    { x: 180, y: 214, prop: '🏠', lbl: 'Doghouse' },
    { x: 86,  y: 312, prop: '🎁', lbl: 'Toy Box' },
    { x: 274, y: 312, prop: '🛋️', lbl: 'Sofa' },
    { x: 180, y: 392, prop: '🌿', lbl: 'Bush' },
  ];

  MINIGAMES.register('mp_camera_shy', {
    icon: '📸',
    title: 'Shutter Pup!',
    warn: '📸 Mario Party DS Classic: Shutter Pup in {s}…',
    area: 'dog_shop',
    customTimer: true,
    noTimer: true,
    start: function (diff, api) {
      var cfg = CAM_CFG[diff.id];
      var a = {
        kind: 'mp_camera_shy', diff: diff, cfg: cfg, cw: CW, ch: CH,
        score: 0, film: cfg.film, lensX: CW / 2, lensY: CH / 2,
        peeks: [], polaroids: [], spawnT: 0.35,
        parts: [], floats: [], rings: [], confetti: [], shake: 0,
        timeLeft: 99, maxTime: 99, finished: false,
      };
      api.setActive(a);
      openArcadeModal(
        '📸 Shutter Pup!', api.diffPill(diff), '0 / ' + cfg.goal, '🎞️ ' + cfg.film + ' Film',
        '🎯 Goal ' + cfg.goal, '📸 Drag & Release!', '🐱 Dodge Cats!',
        '<b>No timer!</b> Drag the camera viewfinder onto peeking pups &amp; <b>RELEASE to snap!</b> Golden sparkle poses = <b>+2 pts</b>! Avoid photobombing cats!'
      );

      function snapPhoto() {
        if (!a || a.finished || a.film <= 0) return;
        a.film--;
        triggerFlash(a, '#ffffff', 0.65);
        addRing(a, a.lensX, a.lensY, '#ffffff', 64, 4);
        var hit = null, bd = 46;
        a.peeks.forEach(function (pk) {
          var d = Math.hypot(a.lensX - pk.x, a.lensY - pk.y);
          if (d < bd) { bd = d; hit = pk; }
        });
        if (hit && !hit.cat) {
          var pts = hit.gold ? 2 : 1;
          a.score += pts;
          hit.snapped = true;
          api.playNote(hit.gold ? 880 : 660, 0.12, 0.24);
          addBurst(a, hit.x, hit.y, '#ffeb3b', 12, '✨');
          if (hit.gold) addConfetti(a, hit.x, hit.y, 16);
          a.polaroids.push({ x: hit.x, y: hit.y, vx: rand(-60, 60), vy: -110, rot: rand(-0.3, 0.3), pup: hit.pup, life: 0.9 });
          addFloat(a, a.lensX, a.lensY - 30, hit.gold ? '🌟 GOLDEN POSE +2!' : '📸 CUTE SNAP +1!', '#7ef27a', hit.gold);
          setProgress(a.score, cfg.goal);
          setHud('🎯 ' + a.score + '/' + cfg.goal, '📸 Great shot!', '🎞️ Left: ' + a.film, a.score + ' / ' + cfg.goal, '🎞️ ' + a.film + ' Film');
          if (a.score >= cfg.goal) {
            addConfetti(a, CW / 2, CH / 2, 34);
            api.finish(true, {
              headline: 'Cover-Model Pup Shots!',
              detail: 'Snapped ' + a.score + ' prize-winning studio photos with ' + a.film + ' film to spare!',
              cash: cfg.cash, hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave,
              xp: 18 + cfg.hearts * 2, shortTag: 'Shutter Pup!',
            });
            return;
          }
        } else if (hit && hit.cat) {
          hit.snapped = true; a.shake = 0.28;
          if (typeof sfx === 'function') sfx('error');
          addFloat(a, a.lensX, a.lensY - 26, '🐱 CAT PHOTOBOMB! 0 pts', '#ff7b72', true);
          setHud(null, '🐱 Photobombed!', '🎞️ Left: ' + a.film, null, '🎞️ ' + a.film + ' Film');
        } else {
          a.shake = 0.14;
          if (typeof sfx === 'function') sfx('error');
          addFloat(a, a.lensX, a.lensY - 24, '💨 MISSED!', '#ffd54f');
          setHud(null, 'Aim at peeking pups!', '🎞️ Left: ' + a.film, null, '🎞️ ' + a.film + ' Film');
        }
        if (a.film <= 0 && a.score < cfg.goal && !a.finished) {
          api.finish(false, {
            headline: 'Out of Camera Film!',
            detail: 'Scored ' + a.score + ' / ' + cfg.goal + ' studio photo points before running out of film!',
            fine: cfg.fine, fineLabel: 'Film Roll', rep: cfg.failRep, failRepMsg: '📸 Ran out of film in Shutter Pup!',
          });
        }
      }

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        cv.addEventListener('pointerdown', function (ev) {
          if (!a || a.finished) return;
          if (typeof initAudio === 'function') initAudio();
          var p = canvasPt(cv, ev, CW, CH); a.lensX = p.x; a.lensY = p.y;
          try { cv.setPointerCapture(ev.pointerId); } catch (e) {}
        });
        cv.addEventListener('pointermove', function (ev) {
          if (!a || a.finished) return;
          if (ev.buttons > 0 || ev.pointerType === 'touch') {
            var p = canvasPt(cv, ev, CW, CH); a.lensX = clamp(p.x, 36, CW - 36); a.lensY = clamp(p.y, 44, CH - 44);
          }
        });
        cv.addEventListener('pointerup', snapPhoto);
      }
    },
    tick: function (a, dt, api) {
      var cfg = a.cfg;
      stepJuice(a, dt);
      a.spawnT -= dt;
      if (a.spawnT <= 0 && a.peeks.length < 3) {
        a.spawnT = rand(0.55, 0.95);
        var free = STUDIO_SPOTS.filter(function (sp) { return !a.peeks.some(function (pk) { return pk.x === sp.x && pk.y === sp.y; }); });
        if (free.length) {
          var sp = pick(free);
          var isCat = Math.random() < cfg.catP;
          var isGold = !isCat && Math.random() < 0.34;
          a.peeks.push({
            x: sp.x, y: sp.y, cat: isCat, gold: isGold, pup: pickBreeds(1)[0],
            t: 0, maxT: cfg.stay * (isGold ? 0.85 : 1.05), snapped: false,
          });
        }
      }
      for (var i = a.peeks.length - 1; i >= 0; i--) {
        a.peeks[i].t += dt;
        if (a.peeks[i].snapped || a.peeks[i].t >= a.peeks[i].maxT) a.peeks.splice(i, 1);
      }
      for (var pi = a.polaroids.length - 1; pi >= 0; pi--) {
        var pl = a.polaroids[pi]; pl.x += pl.vx * dt; pl.y += pl.vy * dt; pl.vy += 220 * dt; pl.life -= dt;
        if (pl.life <= 0) a.polaroids.splice(pi, 1);
      }

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var ctx = cv.getContext('2d'), t = a._animT || 0;
        ctx.save(); ctx.scale(2, 2); applyShake(ctx, a);
        // Studio pastel backdrop + checkered wood floor
        var bg = ctx.createLinearGradient(0, 0, 0, CH);
        bg.addColorStop(0, '#3e2759'); bg.addColorStop(0.55, '#5e3570'); bg.addColorStop(1, '#362140');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, CW, CH);
        drawAmbientSparkles(ctx, CW, CH, t, 'rgba(255,235,170,0.28)');

        // Studio props & peeking pups/cats
        STUDIO_SPOTS.forEach(function (sp) {
          ctx.fillStyle = 'rgba(255,255,255,0.12)';
          ctx.beginPath(); ctx.ellipse(sp.x, sp.y + 24, 38, 12, 0, 0, Math.PI * 2); ctx.fill();
          drawEmoji(ctx, sp.prop, sp.x, sp.y + 12, 36);
        });
        a.peeks.forEach(function (pk) {
          var pop = Math.sin(clamp(pk.t / pk.maxT, 0, 1) * Math.PI);
          var py = pk.y - pop * 28;
          ctx.save();
          if (pk.gold) {
            ctx.fillStyle = 'rgba(255,235,59,0.45)';
            ctx.beginPath(); ctx.arc(pk.x, py, 29 + Math.sin(t * 14) * 3, 0, Math.PI * 2); ctx.fill();
          }
          if (pk.cat) {
            drawEmoji(ctx, '🐱', pk.x, py, 38);
          } else {
            drawPup(ctx, pk.pup, pk.x, py, 48, 'excited');
            if (pk.gold) drawEmoji(ctx, '✨', pk.x + 22, py - 20, 16);
          }
          ctx.restore();
        });

        // Flying polaroid snapshots!
        a.polaroids.forEach(function (pl) {
          ctx.save(); ctx.globalAlpha = clamp(pl.life * 1.4, 0, 1);
          ctx.translate(pl.x, pl.y); ctx.rotate(pl.rot);
          ctx.fillStyle = '#ffffff'; ctx.fillRect(-20, -24, 40, 48);
          ctx.fillStyle = '#3e2759'; ctx.fillRect(-16, -20, 32, 32);
          drawPup(ctx, pl.pup, 0, -4, 28, 'happy');
          ctx.restore();
        });

        // DSLR Camera Viewfinder overlay!
        var locked = a.peeks.some(function (pk) { return !pk.cat && Math.hypot(a.lensX - pk.x, a.lensY - pk.y) < 42; });
        var lx = a.lensX, ly = a.lensY, fw = 52, fh = 42;
        ctx.strokeStyle = locked ? '#7ef27a' : '#ffffff'; ctx.lineWidth = 3.2;
        // 4 corner focus brackets
        [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(function (sg) {
          ctx.beginPath();
          ctx.moveTo(lx + sg[0] * fw, ly + sg[1] * (fh - 14));
          ctx.lineTo(lx + sg[0] * fw, ly + sg[1] * fh);
          ctx.lineTo(lx + sg[0] * (fw - 16), ly + sg[1] * fh);
          ctx.stroke();
        });
        ctx.strokeStyle = locked ? '#7ef27a' : 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(lx, ly, 10, 0, Math.PI * 2); ctx.stroke();
        if (locked) {
          ctx.fillStyle = '#7ef27a'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
          ctx.fillText('📸 RELEASE TO SNAP!', lx, ly - fh - 10);
        }

        drawJuice(ctx, a, CW, CH);
        if (api.stage) api.stage.drawCanvasOverlay(ctx, a, CW, CH);
        ctx.restore();
      }
    },
  });

  // ============================================================================================
  // 15. KITCHEN — 🥩 SIZZLING STEAKS (Inspired by Super Mario Party Switch's #1 Cooking Hit!)
  // ============================================================================================
  var STEAK_CFG = {
    easy:   { steaks: 2, cookSpd: 34, cash: 70,  hearts: 4,  rep: 0.13, shave: 1000, fine: 25,  failRep: -0.10, moodDrop: 8 },
    medium: { steaks: 3, cookSpd: 42, cash: 115, hearts: 6,  rep: 0.19, shave: 1700, fine: 50,  failRep: -0.18, moodDrop: 12 },
    hard:   { steaks: 3, cookSpd: 50, cash: 190, hearts: 9,  rep: 0.27, shave: 2900, fine: 85,  failRep: -0.26, moodDrop: 16 },
    expert: { steaks: 4, cookSpd: 58, cash: 300, hearts: 15, rep: 0.39, shave: 4700, fine: 135, failRep: -0.36, moodDrop: 22 },
  };
  var FACE_NAMES = ['FRONT', 'RIGHT', 'BACK', 'LEFT', 'TOP', 'BASE'];

  MINIGAMES.register('mp_sizzling_stakes', {
    icon: '🥩',
    title: 'Sizzling Steaks',
    warn: '🥩 Mario Party Switch Hit: Sizzling Steaks in {s}…',
    area: 'kitchen',
    customTimer: true,
    noTimer: true,
    start: function (diff, api) {
      var cfg = STEAK_CFG[diff.id];
      var a = {
        kind: 'mp_sizzling_stakes', diff: diff, cfg: cfg, cw: CW, ch: CH,
        steaksDone: 0, lives: 3, maxLives: 3,
        faces: [0, 0, 0, 0, 0, 0], locked: [false, false, false, false, false, false],
        curFace: 0, flipAnim: 0, flipDir: 'right', swipe: null, steam: [],
        parts: [], floats: [], rings: [], confetti: [], shake: 0,
        timeLeft: 99, maxTime: 99, finished: false,
      };
      api.setActive(a);

      function resetSteak() {
        a.faces = [0, 0, 0, 0, 0, 0];
        a.locked = [false, false, false, false, false, false];
        a.curFace = 0; a.flipAnim = 0;
        setHud(heartsStr(a.lives, a.maxLives), '🥩 Steak ' + (a.steaksDone + 1) + '/' + cfg.steaks, '✨ 0/6 Sides', a.steaksDone + ' / ' + cfg.steaks);
      }
      a._resetSteak = resetSteak;

      openArcadeModal(
        '🥩 Sizzling Steaks', api.diffPill(diff), '0 / ' + cfg.steaks, '♾️ 3 Hearts',
        heartsStr(3, 3), '🥩 Steak 1/' + cfg.steaks, '✨ 0/6 Sides',
        '<b>No timer!</b> Wait for the bottom side to hit <b>✨ GOLDEN (72%–96%)</b>, then <b>SWIPE any direction</b> to flip the 3D steak cube onto its next raw side!'
      );
      resetSteak();

      function flipCube(dir) {
        if (!a || a.finished || a.flipAnim > 0.05) return;
        var cur = a.curFace, val = a.faces[cur];
        if (!a.locked[cur]) {
          if (val >= 72 && val <= 96) {
            a.locked[cur] = true;
            api.playNote(720 + a.locked.filter(Boolean).length * 60, 0.12, 0.24);
            addBurst(a, CW / 2, 274, '#ffeb3b', 14, '✨');
            addRing(a, CW / 2, 274, '#ffeb3b', 68, 4.5);
            addFloat(a, CW / 2, 198, '✨ GOLDEN SEAR!', '#7ef27a', true);
          } else if (val < 72) {
            addFloat(a, CW / 2, 198, '🔄 FLIPPED EARLY', '#ffe082');
            api.playNote(460, 0.07, 0.16);
          }
        }
        // Pick next un-seared side cleanly so player never hunts blindly!
        a.flipDir = dir; a.flipAnim = 1.0;
        var doneCount = a.locked.filter(Boolean).length;
        setHud(heartsStr(a.lives, a.maxLives), '🥩 Steak ' + (a.steaksDone + 1) + '/' + cfg.steaks, '✨ ' + doneCount + '/6 Sides', a.steaksDone + ' / ' + cfg.steaks);
        setProgress(a.steaksDone * 6 + doneCount, cfg.steaks * 6);

        if (doneCount >= 6) {
          a.steaksDone++;
          triggerFlash(a, '#ffeb3b', 0.3); addConfetti(a, CW / 2, 250, 24);
          api.playNote(880, 0.18, 0.26);
          addFloat(a, CW / 2, 174, '🌟 PERFECT STEAK ' + a.steaksDone + '/' + cfg.steaks + '!', '#ffeb3b', true);
          if (a.steaksDone >= cfg.steaks) {
            api.finish(true, {
              headline: 'Michelin Sizzling Chef!',
              detail: 'Seared all 6 sides of ' + cfg.steaks + ' gourmet steak cubes to golden perfection!',
              cash: cfg.cash, hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave,
              xp: 18 + cfg.hearts * 2, shortTag: 'Sizzling Pro!',
            });
            return;
          }
          resetSteak();
          return;
        }
        // Advance to next unlocked face
        for (var step = 1; step <= 6; step++) {
          var nf = (cur + step) % 6;
          if (!a.locked[nf]) { a.curFace = nf; break; }
        }
      }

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
          if (Math.hypot(dx, dy) >= 24) {
            a.swipe.fired = true;
            flipCube(Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
          }
        });
        cv.addEventListener('pointerup', function () {
          if (a && a.swipe && !a.swipe.fired) flipCube('up');
          if (a) a.swipe = null;
        });
        cv.addEventListener('pointercancel', function () { if (a) a.swipe = null; });
      }
    },
    tick: function (a, dt, api) {
      var cfg = a.cfg;
      stepJuice(a, dt);
      a.flipAnim = Math.max(0, a.flipAnim - dt * 3.8);
      var cur = a.curFace;
      if (!a.locked[cur] && a.flipAnim <= 0.1) {
        a.faces[cur] += cfg.cookSpd * dt;
        if (Math.random() < dt * 9 && a.steam.length < 28) {
          a.steam.push({ x: CW / 2 + rand(-56, 56), y: 266 + rand(-36, 36), vy: -rand(30, 62), r: rand(4, 10), dark: a.faces[cur] > 94, life: 0.85 });
        }
        if (a.faces[cur] >= 100) {
          a.faces[cur] = 0; a.lives--; a.shake = 0.34; triggerFlash(a, '#ff5252', 0.35);
          if (typeof sfx === 'function') sfx('error');
          addFloat(a, CW / 2, 200, '🔥 CHARRED! -1❤️', '#ff7b72', true);
          setHud(heartsStr(a.lives, a.maxLives), 'Flip before 100%!', null, null);
          if (a.lives <= 0) {
            api.finish(false, {
              headline: 'Steak Charred!', detail: 'Seared ' + a.steaksDone + ' / ' + cfg.steaks + ' steaks before burning 3 sides!',
              fine: cfg.fine, fineLabel: 'Butcher Bill', moodDrop: cfg.moodDrop, rep: cfg.failRep, failRepMsg: '🥩 Burned the gourmet steak!',
            });
            return;
          }
        }
      }
      for (var si = a.steam.length - 1; si >= 0; si--) {
        a.steam[si].y += a.steam[si].vy * dt; a.steam[si].r += dt * 7; a.steam[si].life -= dt;
        if (a.steam[si].life <= 0) a.steam.splice(si, 1);
      }

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var ctx = cv.getContext('2d'), t = a._animT || 0;
        ctx.save(); ctx.scale(2, 2); applyShake(ctx, a);
        ctx.fillStyle = '#3d2c24'; ctx.fillRect(0, 0, CW, CH);

        // Top 6-Face Cube Progress Strip (shows all 6 sides at a glance!)
        ctx.fillStyle = '#261812'; rrect(ctx, 14, 14, CW - 28, 74, 12); ctx.fill();
        ctx.strokeStyle = '#ffca28'; ctx.lineWidth = 2; ctx.stroke();
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffe082'; ctx.font = 'bold 10.5px sans-serif'; ctx.fillText('6-SIDED GOURMET STEAK CUBE', CW / 2, 29);
        for (var fi = 0; fi < 6; fi++) {
          var fx = 44 + fi * 54, fy = 58, done = a.locked[fi], activeF = (fi === cur);
          rrect(ctx, fx - 21, fy - 18, 42, 36, 7);
          ctx.fillStyle = done ? '#43a047' : activeF ? '#ff9800' : '#4e342e'; ctx.fill();
          ctx.strokeStyle = activeF ? '#ffeb3b' : '#261812'; ctx.lineWidth = activeF ? 3 : 1.5; ctx.stroke();
          ctx.fillStyle = '#fff'; ctx.font = 'bold 9px sans-serif';
          ctx.fillText(FACE_NAMES[fi], fx, fy - 7);
          ctx.font = 'bold 11px sans-serif';
          ctx.fillText(done ? '✅' : Math.round(a.faces[fi]) + '%', fx, fy + 8);
        }

        // Giant Cast-Iron Skillet with flickering burner flames!
        var px = CW / 2, py = 276, pr = 114;
        for (var fl = 0; fl < 12; fl++) {
          var fa = (fl / 12) * Math.PI * 2 + t * 2.2;
          var fr = pr + 8 + Math.sin(t * 20 + fl) * 4;
          ctx.fillStyle = 'rgba(255,112,67,0.68)';
          ctx.beginPath(); ctx.arc(px + Math.cos(fa) * fr, py + Math.sin(fa) * fr, 7, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#263238'; ctx.fillRect(px - 12, py + pr - 8, 24, 52);
        ctx.fillStyle = '#37474f'; ctx.strokeStyle = '#1c2428'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#2b363c'; ctx.beginPath(); ctx.arc(px, py, pr - 12, 0, Math.PI * 2); ctx.fill();
        // Melting butter sheen
        ctx.fillStyle = 'rgba(255,235,59,0.22)';
        ctx.beginPath(); ctx.ellipse(px, py + 8, 76 + Math.sin(t * 7) * 4, 58, 0, 0, Math.PI * 2); ctx.fill();

        // 3D Sizzling Steak Cube with animated flip tumble!
        var val = a.faces[cur], gold = val >= 72 && val <= 96, hot = val > 96;
        var flipArc = Math.sin(a.flipAnim * Math.PI);
        var scX = a.flipDir === 'left' || a.flipDir === 'right' ? (1 - flipArc * 0.55) : (1 + flipArc * 0.25);
        var scY = a.flipDir === 'up' || a.flipDir === 'down' ? (1 - flipArc * 0.55) : (1 + flipArc * 0.25);
        ctx.save(); ctx.translate(px, py - flipArc * 42); ctx.scale(scX, scY);
        // 3D bottom bevel + top face color shifting Pink -> Sizzling -> Golden Brown -> Charred
        var topCol = hot ? '#3e1a0e' : gold ? '#b8621b' : val > 40 ? '#d86c52' : '#ef8a8a';
        ctx.fillStyle = '#6d311a'; rrect(ctx, -56, -42, 112, 96, 16); ctx.fill();
        ctx.fillStyle = topCol; rrect(ctx, -56, -54, 112, 96, 16); ctx.fill();
        ctx.strokeStyle = gold ? '#ffeb3b' : hot ? '#ff5252' : '#4e2212'; ctx.lineWidth = gold || hot ? 4.5 : 3; ctx.stroke();
        // Grill sear marks as it cooks!
        if (val > 35) {
          ctx.strokeStyle = 'rgba(55,20,8,' + clamp((val - 35) / 65, 0, 0.7).toFixed(2) + ')'; ctx.lineWidth = 6; ctx.lineCap = 'round';
          for (var g = -32; g <= 32; g += 22) { ctx.beginPath(); ctx.moveTo(g - 14, -34); ctx.lineTo(g + 14, 24); ctx.stroke(); }
        }
        drawEmoji(ctx, hot ? '🔥' : gold ? '✨' : '🥩', 0, -6, 36);
        ctx.restore();

        // Rising sizzle steam
        a.steam.forEach(function (st) {
          ctx.fillStyle = st.dark ? 'rgba(50,50,50,' + (st.life * 0.55).toFixed(2) + ')' : 'rgba(255,255,255,' + (st.life * 0.36).toFixed(2) + ')';
          ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2); ctx.fill();
        });

        // Big crisp Bottom Sizzle Meter (72%-96% Golden Window!)
        var bx = 34, by = CH - 38, bw = CW - 68, bh = 18;
        ctx.fillStyle = '#1c120d'; rrect(ctx, bx, by, bw, bh, 9); ctx.fill();
        ctx.fillStyle = 'rgba(102,187,106,0.45)'; ctx.fillRect(bx + bw * 0.72, by, bw * 0.24, bh);
        ctx.fillStyle = hot ? '#ef5350' : gold ? '#66bb6a' : '#ff9800';
        rrect(ctx, bx + 2, by + 2, Math.min(1, val / 100) * (bw - 4), bh - 4, 7); ctx.fill();
        ctx.strokeStyle = '#ffeb3b'; ctx.lineWidth = 2.2; ctx.strokeRect(bx + bw * 0.72, by, bw * 0.24, bh);
        if (gold) {
          ctx.fillStyle = '#ffeb3b'; ctx.font = 'bold 14px sans-serif';
          ctx.fillText('✨ SWIPE TO FLIP NOW!! ✨', CW / 2, 128 + Math.sin(t * 14) * 3);
        }

        drawFeverAura(ctx, CW, CH, t, gold, 'rgba(255,235,59,0.5)');
        drawJuice(ctx, a, CW, CH);
        if (api.stage) api.stage.drawCanvasOverlay(ctx, a, CW, CH);
        ctx.restore();
      }
    },
  });
})();

// ============================================================================================
// PART 2: PUP-CAFE FRENZY, BUMPER PUPS ARENA & HOT LEASH JUMP (MARIO PARTY DS & SWITCH!)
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
  var heartsStr = H.heartsStr, openArcadeModal = H.openArcadeModal, setHud = H.setHud, setProgress = H.setProgress;

  // ============================================================================================
  // 16. KITCHEN — 🍔 PUP-CAFE FRENZY (Inspired by Mario Party DS's Fast Food Frenzy!)
  // ============================================================================================
  var CAFE_CFG = {
    easy:   { goal: 8,  patSec: 8.5, spawn: 2.1, cash: 70,  hearts: 4,  rep: 0.13, shave: 1000, fine: 25,  failRep: -0.10, moodDrop: 8 },
    medium: { goal: 11, patSec: 7.2, spawn: 1.75, cash: 115, hearts: 6,  rep: 0.19, shave: 1700, fine: 50,  failRep: -0.18, moodDrop: 12 },
    hard:   { goal: 14, patSec: 6.2, spawn: 1.45, cash: 190, hearts: 9,  rep: 0.27, shave: 2900, fine: 85,  failRep: -0.26, moodDrop: 16 },
    expert: { goal: 18, patSec: 5.3, spawn: 1.20, cash: 300, hearts: 15, rep: 0.39, shave: 4700, fine: 135, failRep: -0.36, moodDrop: 22 },
  };
  var CAFE_MENU = [
    { id: 'burger', ico: '🍔', name: 'Burger', col: '#ff9800' },
    { id: 'hotdog', ico: '🌭', name: 'Hot-Dog', col: '#ef5350' },
    { id: 'fries',  ico: '🍟', name: 'Fries',   col: '#ffca28' },
    { id: 'shake',  ico: '🥤', name: 'Shake',   col: '#42a5f5' },
  ];
  var CAFE_LANES = [70, 180, 290];

  MINIGAMES.register('mp_fast_food', {
    icon: '🍔',
    title: 'Pup-Cafe Frenzy',
    warn: '🍔 Mario Party DS Classic: Pup-Cafe Frenzy in {s}…',
    area: 'kitchen',
    customTimer: true,
    noTimer: true,
    start: function (diff, api) {
      var cfg = CAFE_CFG[diff.id];
      var a = {
        kind: 'mp_fast_food', diff: diff, cfg: cfg, cw: CW, ch: CH,
        served: 0, lives: 3, maxLives: 3, customers: [null, null, null],
        trays: [], spawnT: 0.2, dragFood: null, selFood: null,
        parts: [], floats: [], rings: [], confetti: [], shake: 0,
        timeLeft: 99, maxTime: 99, finished: false,
      };
      api.setActive(a);

      function spawnCustomer() {
        var empties = [];
        for (var i = 0; i < 3; i++) if (!a.customers[i]) empties.push(i);
        if (!empties.length) return;
        var lane = pick(empties);
        a.customers[lane] = {
          lane: lane, x: CAFE_LANES[lane], pup: pickBreeds(1)[0],
          want: pick(CAFE_MENU), pat: cfg.patSec, maxPat: cfg.patSec, hop: 0,
        };
      }
      spawnCustomer(); spawnCustomer();
      a._spawnCust = spawnCustomer;

      openArcadeModal(
        '🍔 Pup-Cafe Frenzy', api.diffPill(diff), '0 / ' + cfg.goal, '♾️ 3 Hearts',
        heartsStr(3, 3), '🍽️ Drag Food to Pups!', '⚡ Match Orders!',
        '<b>No timer!</b> Drag the matching dish from the bottom kitchen bar straight up a lane to slide it to hungry pups! Don\'t let 3 pups walk away!'
      );

      function launchTray(lane, food) {
        if (!a || a.finished || !food) return;
        a.trays.push({ lane: lane, x: CAFE_LANES[lane], y: 344, vy: -540, food: food });
        api.playNote(520, 0.06, 0.16);
      }

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        cv.addEventListener('pointerdown', function (ev) {
          if (!a || a.finished) return;
          if (typeof initAudio === 'function') initAudio();
          var p = canvasPt(cv, ev, CW, CH);
          // Bottom food stations (y > 356)
          if (p.y > 350) {
            var idx = clamp(Math.floor(p.x / (CW / 4)), 0, 3);
            a.selFood = CAFE_MENU[idx];
            a.dragFood = { food: CAFE_MENU[idx], x: p.x, y: p.y };
          } else if (a.selFood) {
            var lane = clamp(Math.floor(p.x / (CW / 3)), 0, 2);
            launchTray(lane, a.selFood);
            a.selFood = null;
          }
          try { cv.setPointerCapture(ev.pointerId); } catch (e) {}
        });
        cv.addEventListener('pointermove', function (ev) {
          if (!a || !a.dragFood || a.finished) return;
          var p = canvasPt(cv, ev, CW, CH);
          a.dragFood.x = p.x; a.dragFood.y = p.y;
        });
        cv.addEventListener('pointerup', function (ev) {
          if (!a || !a.dragFood || a.finished) return;
          var p = canvasPt(cv, ev, CW, CH);
          var df = a.dragFood; a.dragFood = null;
          if (p.y < 342) {
            var lane = clamp(Math.floor(p.x / (CW / 3)), 0, 2);
            launchTray(lane, df.food);
            a.selFood = null;
          }
        });
        cv.addEventListener('pointercancel', function () { a.dragFood = null; });
      }
    },
    tick: function (a, dt, api) {
      var cfg = a.cfg;
      stepJuice(a, dt);
      a.spawnT -= dt;
      if (a.spawnT <= 0) { a.spawnT = cfg.spawn * rand(0.85, 1.15); a._spawnCust(); }

      function loseHeart(x, y, msg) {
        a.lives--; a.shake = 0.32; triggerFlash(a, '#ff5252', 0.32);
        if (typeof sfx === 'function') sfx('error');
        addFloat(a, x, y, msg, '#ff7b72', true);
        setHud(heartsStr(a.lives, a.maxLives), 'Serve fast!', null, null);
        if (a.lives <= 0 && !a.finished) {
          api.finish(false, {
            headline: 'Hangry Cafe Rush!', detail: 'Served ' + a.served + ' / ' + cfg.goal + ' pups before 3 mistakes!',
            fine: cfg.fine, fineLabel: 'Free Coupons', moodDrop: cfg.moodDrop, rep: cfg.failRep, failRepMsg: '🍔 Pup-Cafe orders fell behind!',
          });
        }
      }

      // Customer patience tick
      for (var i = 0; i < 3; i++) {
        var cust = a.customers[i]; if (!cust) continue;
        cust.pat -= dt;
        if (cust.pat <= 0) {
          a.customers[i] = null;
          loseHeart(cust.x, 108, '😿 WALKED OUT! -1❤️');
          if (a.finished) return;
        }
      }

      // Sliding trays shooting up the diner counter!
      for (var ti = a.trays.length - 1; ti >= 0; ti--) {
        var tr = a.trays[ti]; tr.y += tr.vy * dt;
        if (Math.random() < 0.45) addBurst(a, tr.x, tr.y + 12, '#fff59d', 1);
        if (tr.y <= 122) {
          var target = a.customers[tr.lane];
          a.trays.splice(ti, 1);
          if (target && target.want.id === tr.food.id) {
            a.served++; a.customers[tr.lane] = null;
            api.playNote(680 + (a.served % 6) * 55, 0.12, 0.24);
            addBurst(a, tr.x, 106, '#7ef27a', 14, '💛');
            addRing(a, tr.x, 106, '#ffeb3b', 56, 4);
            addConfetti(a, tr.x, 96, 14);
            addFloat(a, tr.x, 82, '😋 YUM! +1', '#7ef27a', true);
            setProgress(a.served, cfg.goal);
            setHud(heartsStr(a.lives, a.maxLives), '🍽️ Served ' + a.served, '😋 Happy Pups!', a.served + ' / ' + cfg.goal);
            if (a.served >= cfg.goal) {
              addConfetti(a, CW / 2, CH / 2, 34);
              api.finish(true, {
                headline: '5-Star Pup-Cafe Chef!',
                detail: 'Slid & served all ' + cfg.goal + ' diner trays with Mario Party speed!',
                cash: cfg.cash, hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave,
                xp: 18 + cfg.hearts * 2, shortTag: 'Cafe Chef!',
              });
              return;
            }
          } else {
            loseHeart(tr.x, 118, target ? '✗ WRONG ORDER! -1❤️' : '💨 EMPTY LANE! -1❤️');
            if (a.finished) return;
          }
        }
      }

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var ctx = cv.getContext('2d'), t = a._animT || 0;
        ctx.save(); ctx.scale(2, 2); applyShake(ctx, a);
        // Retro checkered Mario Party diner backdrop + 3 polished wood counter lanes
        ctx.fillStyle = '#fff3e0'; ctx.fillRect(0, 0, CW, 146);
        for (var cx = 0; cx < CW; cx += 24) {
          ctx.fillStyle = (cx / 24) % 2 === 0 ? '#ef5350' : '#ffffff';
          ctx.fillRect(cx, 0, 24, 18);
        }
        ctx.fillStyle = '#a46a34'; ctx.fillRect(0, 146, CW, 212);
        ctx.fillStyle = '#6d4c41'; ctx.fillRect(0, 142, CW, 8);
        // 3 gleaming lane dividers
        ctx.strokeStyle = 'rgba(255,244,210,0.35)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(120, 150); ctx.lineTo(120, 356); ctx.moveTo(240, 150); ctx.lineTo(240, 356); ctx.stroke();

        // Customers waiting at pass window
        a.customers.forEach(function (cust, li) {
          var lx = CAFE_LANES[li];
          if (!cust) {
            ctx.fillStyle = 'rgba(141,110,99,0.22)'; ctx.beginPath(); ctx.ellipse(lx, 128, 30, 8, 0, 0, Math.PI * 2); ctx.fill();
            return;
          }
          var pct = clamp(cust.pat / cust.maxPat, 0, 1);
          drawPup(ctx, cust.pup, lx, 108 + Math.sin(t * 6 + li) * 2, 54, pct < 0.35 ? 'neutral' : 'excited');
          // Order speech bubble above pup
          rrect(ctx, lx - 34, 24, 68, 48, 12);
          ctx.fillStyle = '#ffffff'; ctx.fill();
          ctx.strokeStyle = pct < 0.35 ? '#ef5350' : '#ffca28'; ctx.lineWidth = 3; ctx.stroke();
          drawEmoji(ctx, cust.want.ico, lx, 44, 28);
          // Patience bar inside bubble
          ctx.fillStyle = '#eceff1'; ctx.fillRect(lx - 26, 62, 52, 6);
          ctx.fillStyle = pct < 0.35 ? '#ef5350' : pct < 0.65 ? '#ff9800' : '#43a047';
          ctx.fillRect(lx - 26, 62, 52 * pct, 6);
        });

        // Sliding food trays
        a.trays.forEach(function (tr) {
          ctx.fillStyle = '#eceff1'; ctx.strokeStyle = '#607d8b'; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.ellipse(tr.x, tr.y + 8, 30, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          drawEmoji(ctx, tr.food.ico, tr.x, tr.y - 4, 30);
        });

        // Bottom 4-station kitchen bar
        ctx.fillStyle = '#2d1c14'; ctx.fillRect(0, 358, CW, CH - 358);
        CAFE_MENU.forEach(function (item, idx) {
          var bx = 8 + idx * 88, by = 368, bw = 80, bh = 80;
          var sel = a.selFood && a.selFood.id === item.id;
          rrect(ctx, bx, by, bw, bh, 12);
          ctx.fillStyle = sel ? '#ffeb3b' : '#4e342e'; ctx.fill();
          ctx.strokeStyle = sel ? '#ffffff' : item.col; ctx.lineWidth = sel ? 3.5 : 2.5; ctx.stroke();
          drawEmoji(ctx, item.ico, bx + bw / 2, by + 32, 34);
          ctx.fillStyle = sel ? '#2d1c14' : '#fff6dc'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
          ctx.fillText(item.name, bx + bw / 2, by + 64);
        });

        if (a.dragFood) {
          ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.ellipse(a.dragFood.x, a.dragFood.y + 10, 28, 11, 0, 0, Math.PI * 2); ctx.fill();
          drawEmoji(ctx, a.dragFood.food.ico, a.dragFood.x, a.dragFood.y - 2, 38);
        }
        drawJuice(ctx, a, CW, CH);
        if (api.stage) api.stage.drawCanvasOverlay(ctx, a, CW, CH);
        ctx.restore();
      }
    },
  });

  // ============================================================================================
  // 17. YARD — 🏐 BUMPER PUPS ARENA (Inspired by Mario Party's Legendary Bumper Balls!)
  // ============================================================================================
  var BUMP_CFG = {
    easy:   { rounds: 2, rivals: 2, aiSpd: 95,  cash: 70,  hearts: 4,  rep: 0.13, shave: 1000, fine: 25,  failRep: -0.10, muddy: 1 },
    medium: { rounds: 2, rivals: 3, aiSpd: 118, cash: 115, hearts: 6,  rep: 0.19, shave: 1700, fine: 50,  failRep: -0.18, muddy: 2 },
    hard:   { rounds: 3, rivals: 3, aiSpd: 138, cash: 190, hearts: 9,  rep: 0.27, shave: 2900, fine: 85,  failRep: -0.26, muddy: 2 },
    expert: { rounds: 3, rivals: 4, aiSpd: 158, cash: 300, hearts: 15, rep: 0.39, shave: 4700, fine: 135, failRep: -0.36, muddy: 3 },
  };
  var BALL_COLS = ['#ef5350', '#ab47bc', '#ff9800', '#26c6da'];

  MINIGAMES.register('mp_bumper_balls', {
    icon: '🏐',
    title: 'Bumper Pups Arena',
    warn: '🏐 Mario Party Legend: Bumper Pups Arena in {s}…',
    area: 'yard',
    customTimer: true,
    noTimer: true,
    start: function (diff, api) {
      var cfg = BUMP_CFG[diff.id];
      var CX = CW / 2, CY = CH / 2 + 6;
      var a = {
        kind: 'mp_bumper_balls', diff: diff, cfg: cfg, cw: CW, ch: CH,
        cx: CX, cy: CY, islandR: 146, round: 0, lives: 3, maxLives: 3,
        player: { x: CX, y: CY + 40, vx: 0, vy: 0, r: 23, pup: pickBreeds(1)[0] },
        rivals: [], steer: null,
        parts: [], floats: [], rings: [], confetti: [], shake: 0,
        timeLeft: 99, maxTime: 99, finished: false,
      };
      api.setActive(a);

      function setupRound(rd) {
        a.islandR = Math.max(122, 148 - rd * 10);
        a.player.x = CX; a.player.y = CY + 42; a.player.vx = 0; a.player.vy = 0;
        var pups = pickBreeds(cfg.rivals);
        a.rivals = [];
        for (var i = 0; i < cfg.rivals; i++) {
          var ang = -Math.PI / 2 + ((i - (cfg.rivals - 1) / 2) * 1.15);
          a.rivals.push({
            x: CX + Math.cos(ang) * 76, y: CY + Math.sin(ang) * 76,
            vx: 0, vy: 0, r: 22, col: BALL_COLS[i % BALL_COLS.length], pup: pups[i], alive: true,
          });
        }
        setHud(heartsStr(a.lives, a.maxLives), '🏆 Round ' + (rd + 1) + '/' + cfg.rounds, '🏐 Rivals: ' + cfg.rivals, 'Rd ' + (rd + 1) + '/' + cfg.rounds);
        setProgress(rd, cfg.rounds);
      }
      a._setupRound = setupRound;

      openArcadeModal(
        '🏐 Bumper Pups', api.diffPill(diff), 'Rd 1/' + cfg.rounds, '♾️ 3 Hearts',
        heartsStr(3, 3), '🏆 Round 1/' + cfg.rounds, '🏐 Knock em off!',
        '<b>No timer!</b> Touch &amp; drag to roll your Bumper Ball and <b>ram every rival pup off the island</b> into the pool!'
      );
      setupRound(0);

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        function setPt(ev) { if (a && !a.finished) a.steer = canvasPt(cv, ev, CW, CH); }
        cv.addEventListener('pointerdown', function (ev) { if (typeof initAudio === 'function') initAudio(); setPt(ev); try { cv.setPointerCapture(ev.pointerId); } catch (e) {} });
        cv.addEventListener('pointermove', function (ev) { if (ev.buttons > 0 || ev.pointerType === 'touch') setPt(ev); });
        cv.addEventListener('pointerup', function () { a.steer = null; });
        cv.addEventListener('pointercancel', function () { a.steer = null; });
      }
    },
    tick: function (a, dt, api) {
      var cfg = a.cfg, pl = a.player;
      stepJuice(a, dt);

      // Player rolling acceleration (authentic Bumper Balls momentum!)
      if (a.steer) {
        var dx = a.steer.x - pl.x, dy = a.steer.y - pl.y, d = Math.hypot(dx, dy);
        if (d > 6) {
          pl.vx += (dx / d) * 440 * dt;
          pl.vy += (dy / d) * 440 * dt;
        }
      }
      pl.vx *= Math.pow(0.18, dt); pl.vy *= Math.pow(0.18, dt);
      pl.x += pl.vx * dt; pl.y += pl.vy * dt;

      // Rival AI pups roll toward player (while trying to stay on island!)
      a.rivals.forEach(function (rv) {
        if (!rv.alive) return;
        var toC_x = a.cx - rv.x, toC_y = a.cy - rv.y, distC = Math.hypot(toC_x, toC_y);
        var tx = distC > a.islandR * 0.72 ? a.cx : pl.x;
        var ty = distC > a.islandR * 0.72 ? a.cy : pl.y;
        var dx = tx - rv.x, dy = ty - rv.y, d = Math.hypot(dx, dy) || 1;
        rv.vx += (dx / d) * cfg.aiSpd * 2.2 * dt;
        rv.vy += (dy / d) * cfg.aiSpd * 2.2 * dt;
        rv.vx *= Math.pow(0.24, dt); rv.vy *= Math.pow(0.24, dt);
        rv.x += rv.vx * dt; rv.y += rv.vy * dt;
      });

      // Elastic BOING! Ball-to-Ball collisions (Player vs Rivals & Rival vs Rival)
      var all = [pl].concat(a.rivals.filter(function (r) { return r.alive; }));
      for (var i = 0; i < all.length; i++) {
        for (var j = i + 1; j < all.length; j++) {
          var b1 = all[i], b2 = all[j];
          var dx = b2.x - b1.x, dy = b2.y - b1.y, d = Math.hypot(dx, dy), minD = b1.r + b2.r;
          if (d < minD && d > 0.01) {
            var nx = dx / d, ny = dy / d, ov = (minD - d) * 0.55;
            b1.x -= nx * ov; b1.y -= ny * ov; b2.x += nx * ov; b2.y += ny * ov;
            var hitBoost = (b1 === pl || b2 === pl) ? 255 : 190;
            var mx = (b1.x + b2.x) / 2, my = (b1.y + b2.y) / 2;
            // Player gets slightly heavier ramming power so aggressive charges feel AWESOME!
            var pMult1 = b1 === pl ? 0.65 : 1.18;
            var pMult2 = b2 === pl ? 0.65 : 1.18;
            b1.vx -= nx * hitBoost * pMult1; b1.vy -= ny * hitBoost * pMult1;
            b2.vx += nx * hitBoost * pMult2; b2.vy += ny * hitBoost * pMult2;
            a.shake = 0.2;
            api.playNote(420 + randi(0, 180), 0.08, 0.22);
            addRing(a, mx, my, '#ffeb3b', 46, 4);
            addBurst(a, mx, my, '#ffffff', 8);
            addFloat(a, mx, my - 12, 'BOING!', '#ffeb3b');
          }
        }
      }

      // Check Rival ring-outs!
      a.rivals.forEach(function (rv) {
        if (!rv.alive) return;
        if (Math.hypot(rv.x - a.cx, rv.y - a.cy) > a.islandR + 10) {
          rv.alive = false; a.shake = 0.26;
          api.playNote(780, 0.14, 0.24);
          addBurst(a, rv.x, rv.y, '#4fc3f7', 18, '💦');
          addRing(a, rv.x, rv.y, '#ffffff', 68, 5);
          addConfetti(a, rv.x, rv.y, 14);
          addFloat(a, clamp(rv.x, 60, CW - 60), clamp(rv.y, 60, CH - 60), '💦 SPLASH OUT!', '#7ef27a', true);
          var left = a.rivals.filter(function (r) { return r.alive; }).length;
          setHud(null, null, '🏐 Rivals: ' + left, null);
        }
      });

      // Check Player ring-out!
      if (Math.hypot(pl.x - a.cx, pl.y - a.cy) > a.islandR + 10) {
        a.lives--; a.shake = 0.35; triggerFlash(a, '#4fc3f7', 0.35);
        if (typeof sfx === 'function') sfx('error');
        addBurst(a, pl.x, pl.y, '#4fc3f7', 16, '💦');
        addFloat(a, CW / 2, a.cy, '💦 SPLASHED! -1❤️', '#ff7b72', true);
        pl.x = a.cx; pl.y = a.cy; pl.vx = 0; pl.vy = 0;
        setHud(heartsStr(a.lives, a.maxLives), null, null, null);
        if (a.lives <= 0 && !a.finished) {
          api.finish(false, {
            headline: 'Knocked Into the Pool!', detail: 'Cleared ' + a.round + ' / ' + cfg.rounds + ' Bumper Pups rounds!',
            fine: cfg.fine, fineLabel: 'Towel Dry', muddyDogs: cfg.muddy, rep: cfg.failRep, failRepMsg: '🏐 Splashed out of Bumper Pups!',
          });
          return;
        }
      }

      // Check Round Victory!
      if (!a.finished && a.rivals.every(function (r) { return !r.alive; })) {
        a.round++;
        if (a.round >= cfg.rounds) {
          addConfetti(a, CW / 2, CH / 2, 36);
          api.finish(true, {
            headline: 'Bumper Pups Champion!',
            detail: 'Knocked every rival pup off the island across all ' + cfg.rounds + ' rounds!',
            cash: cfg.cash, hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave,
            xp: 18 + cfg.hearts * 2, shortTag: 'Bumper Champ!',
          });
          return;
        }
        triggerFlash(a, '#ffeb3b', 0.28); addConfetti(a, CW / 2, a.cy, 22);
        addFloat(a, CW / 2, a.cy - 30, '🏆 ROUND ' + (a.round + 1) + '!', '#ffeb3b', true);
        a._setupRound(a.round);
      }

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var ctx = cv.getContext('2d'), t = a._animT || 0;
        ctx.save(); ctx.scale(2, 2); applyShake(ctx, a);
        // Sparkling blue swimming pool surrounding the island!
        var bg = ctx.createRadialGradient(a.cx, a.cy, 60, a.cx, a.cy, 260);
        bg.addColorStop(0, '#29b6f6'); bg.addColorStop(1, '#0277bd');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, CW, CH);
        ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 2.5;
        for (var w = 0; w < 3; w++) {
          ctx.beginPath(); ctx.arc(a.cx, a.cy, a.islandR + 18 + w * 22 + Math.sin(t * 3 + w) * 5, 0, Math.PI * 2); ctx.stroke();
        }

        // Circular Island Arena Platform!
        ctx.fillStyle = '#5d4037'; ctx.beginPath(); ctx.arc(a.cx, a.cy + 8, a.islandR + 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#66bb6a'; ctx.strokeStyle = '#ffeb3b'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(a.cx, a.cy, a.islandR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // Danger red rim ring
        ctx.strokeStyle = 'rgba(239,83,80,0.55)'; ctx.lineWidth = 3; ctx.setLineDash([10, 8]);
        ctx.beginPath(); ctx.arc(a.cx, a.cy, a.islandR - 14, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
        ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(a.cx, a.cy, 44, 0, Math.PI * 2); ctx.stroke();

        function drawBumperBall(ent, col, isPlayer) {
          ctx.fillStyle = 'rgba(0,0,0,0.25)';
          ctx.beginPath(); ctx.ellipse(ent.x, ent.y + 18, ent.r, ent.r * 0.48, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = col; ctx.strokeStyle = isPlayer ? '#ffeb3b' : '#ffffff'; ctx.lineWidth = isPlayer ? 3.5 : 2.5;
          ctx.beginPath(); ctx.arc(ent.x, ent.y + 4, ent.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          // Glossy beach-ball stripe
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          ctx.beginPath(); ctx.arc(ent.x - 6, ent.y - 2, ent.r * 0.42, 0, Math.PI * 2); ctx.fill();
          drawPup(ctx, ent.pup, ent.x, ent.y - 12, 34, 'excited');
          if (isPlayer) {
            ctx.fillStyle = '#ffeb3b'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
            ctx.fillText('▼ YOU', ent.x, ent.y - 34);
          }
        }
        a.rivals.forEach(function (rv) { if (rv.alive) drawBumperBall(rv, rv.col, false); });
        drawBumperBall(pl, '#42a5f5', true);

        drawJuice(ctx, a, CW, CH);
        if (api.stage) api.stage.drawCanvasOverlay(ctx, a, CW, CH);
        ctx.restore();
      }
    },
  });

  // ============================================================================================
  // 18. YARD — 🔥 HOT LEASH JUMP (Inspired by Mario Party's Iconic Hot Rope Jump!)
  // ============================================================================================
  var ROPE_JMP_CFG = {
    easy:   { goal: 12, baseSpd: 2.8, maxSpd: 4.5, cash: 70,  hearts: 4,  rep: 0.13, shave: 1000, fine: 25,  failRep: -0.10, muddy: 1 },
    medium: { goal: 16, baseSpd: 3.3, maxSpd: 5.2, cash: 115, hearts: 6,  rep: 0.19, shave: 1700, fine: 50,  failRep: -0.18, muddy: 2 },
    hard:   { goal: 20, baseSpd: 3.8, maxSpd: 6.0, cash: 190, hearts: 9,  rep: 0.27, shave: 2900, fine: 85,  failRep: -0.26, muddy: 2 },
    expert: { goal: 25, baseSpd: 4.3, maxSpd: 6.8, cash: 300, hearts: 15, rep: 0.39, shave: 4700, fine: 135, failRep: -0.36, muddy: 3 },
  };

  MINIGAMES.register('mp_hot_rope', {
    icon: '🔥',
    title: 'Hot Leash Jump',
    warn: '🔥 Mario Party Classic: Hot Leash Jump in {s}…',
    area: 'yard',
    customTimer: true,
    noTimer: true,
    start: function (diff, api) {
      var cfg = ROPE_JMP_CFG[diff.id];
      var a = {
        kind: 'mp_hot_rope', diff: diff, cfg: cfg, cw: CW, ch: CH,
        pupArt: pickBreeds(1)[0], crowd: pickBreeds(4),
        jumps: 0, lives: 3, maxLives: 3, streak: 0,
        ropeAng: Math.PI * 1.15, ropeSpd: cfg.baseSpd, feint: 'normal', feintT: 0,
        pupZ: 0, pupVz: 0, invuln: 0, sweptThisTurn: false,
        parts: [], floats: [], rings: [], confetti: [], shake: 0,
        timeLeft: 99, maxTime: 99, finished: false,
      };
      api.setActive(a);
      openArcadeModal(
        '🔥 Hot Leash Jump', api.diffPill(diff), '0 / ' + cfg.goal, '♾️ 3 Hearts',
        heartsStr(3, 3), '👆 Tap to Jump!', '🔥 Speed-Ups!',
        '<b>No timer!</b> TAP anywhere right before the blazing fire leash sweeps under your pup! Watch out for sneaky <b>⚠️ Slow Feints</b> &amp; <b>🔥 Blazing Speed</b>!'
      );
      var cv = document.getElementById('mgCanvas');
      if (cv) {
        cv.addEventListener('pointerdown', function () {
          if (!a || a.finished) return;
          if (typeof initAudio === 'function') initAudio();
          if (a.pupZ <= 2) {
            a.pupVz = 385;
            api.playNote(560, 0.08, 0.18);
            addBurst(a, CW / 2, 344, '#dcedc8', 6);
          }
        });
      }
    },
    tick: function (a, dt, api) {
      var cfg = a.cfg;
      stepJuice(a, dt);
      a.invuln = Math.max(0, a.invuln - dt);

      // Jump gravity
      if (a.pupZ > 0 || a.pupVz > 0) {
        a.pupZ += a.pupVz * dt; a.pupVz -= 960 * dt;
        if (a.pupZ <= 0) { a.pupZ = 0; a.pupVz = 0; }
      }

      // Dynamic Mario Party rope speed (gradual ramp + occasional slow feint or blazing burst!)
      var targetSpd = cfg.baseSpd + (a.jumps / Math.max(1, cfg.goal)) * (cfg.maxSpd - cfg.baseSpd);
      if (a.feint === 'slow') targetSpd *= 0.58;
      else if (a.feint === 'fast') targetSpd *= 1.24;
      a.ropeSpd += (targetSpd - a.ropeSpd) * Math.min(1, dt * 4);

      var prevAng = a.ropeAng;
      a.ropeAng += a.ropeSpd * dt;
      if (a.ropeAng >= Math.PI * 2) {
        a.ropeAng -= Math.PI * 2;
        a.sweptThisTurn = false;
        // Pick next rhythm variation after jump 3
        if (a.jumps >= 3) {
          var r = Math.random();
          if (r < 0.22) { a.feint = 'slow'; addFloat(a, CW / 2, 165, '⚠️ SLOW FEINT!', '#4fc3f7', true); }
          else if (r < 0.42) { a.feint = 'fast'; addFloat(a, CW / 2, 165, '🔥 BLAZING FAST!', '#ff9800', true); }
          else a.feint = 'normal';
        }
      }

      // Rope sweeps under pup's feet at angle ~ PI/2 (sin = +1 -> bottom front!)
      var sweepHit = !a.sweptThisTurn && prevAng < Math.PI / 2 && a.ropeAng >= Math.PI / 2;
      if (sweepHit) {
        a.sweptThisTurn = true;
        if (a.pupZ > 22) {
          a.jumps++; a.streak++;
          api.playNote(620 + Math.min(10, a.streak) * 45, 0.1, 0.22);
          addBurst(a, CW / 2, 342, '#ffeb3b', 10, '✨');
          addRing(a, CW / 2, 342, '#ffeb3b', 54, 4);
          if (a.streak >= 5) addConfetti(a, CW / 2, 260, 10);
          addFloat(a, CW / 2, 240, a.streak >= 5 ? '🔥 STREAK x' + a.streak + '!' : '✨ JUMP! ' + a.jumps + '/' + cfg.goal, '#7ef27a', a.streak >= 5);
          setProgress(a.jumps, cfg.goal);
          setHud(heartsStr(a.lives, a.maxLives), a.feint === 'fast' ? '🔥 BLAZING!' : a.feint === 'slow' ? '⚠️ SLOW FEINT!' : '🔥 Streak x' + a.streak, '🐾 ' + a.jumps + '/' + cfg.goal, a.jumps + ' / ' + cfg.goal);
          if (a.jumps >= cfg.goal && !a.finished) {
            addConfetti(a, CW / 2, CH / 2, 36);
            api.finish(true, {
              headline: 'Hot Leash Legend!',
              detail: 'Cleared all ' + cfg.goal + ' blazing fire-leash jumps without getting singed!',
              cash: cfg.cash, hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave,
              xp: 18 + cfg.hearts * 2, shortTag: 'Hot Rope Pro!',
            });
            return;
          }
        } else if (a.invuln <= 0) {
          a.lives--; a.streak = 0; a.invuln = 1.1; a.shake = 0.35; triggerFlash(a, '#ff5252', 0.38);
          if (typeof sfx === 'function') sfx('error');
          addBurst(a, CW / 2, 336, '#ff5722', 16, '🔥');
          addFloat(a, CW / 2, 252, '🔥 SINGED! -1❤️', '#ff7b72', true);
          setHud(heartsStr(a.lives, a.maxLives), 'Jump before sweep!', null, null);
          if (a.lives <= 0 && !a.finished) {
            api.finish(false, {
              headline: 'Toasted Paws!', detail: 'Cleared ' + a.jumps + ' / ' + cfg.goal + ' jumps before 3 rope hits!',
              fine: cfg.fine, fineLabel: 'Paw Balm', muddyDogs: cfg.muddy, rep: cfg.failRep, failRepMsg: '🔥 Got caught in Hot Leash Jump!',
            });
            return;
          }
        }
      }

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var ctx = cv.getContext('2d'), t = a._animT || 0;
        ctx.save(); ctx.scale(2, 2); applyShake(ctx, a);
        // Sunlit Stadium Sky, Stands & Turf
        var sky = ctx.createLinearGradient(0, 0, 0, 180);
        sky.addColorStop(0, '#ff8f00'); sky.addColorStop(0.55, '#ffd54f'); sky.addColorStop(1, '#fff3e0');
        ctx.fillStyle = sky; ctx.fillRect(0, 0, CW, 180);
        ctx.fillStyle = '#6d4c41'; ctx.fillRect(0, 168, CW, 18);
        var gr = ctx.createLinearGradient(0, 184, 0, CH);
        gr.addColorStop(0, '#66bb6a'); gr.addColorStop(1, '#2e7d32');
        ctx.fillStyle = gr; ctx.fillRect(0, 184, CW, CH - 184);

        // Cheering spectator crowd pups
        a.crowd.forEach(function (pup, pi) {
          drawPup(ctx, pup, 58 + pi * 81, 148 - Math.abs(Math.sin(t * 7 + pi)) * 8, 40, 'excited');
        });

        // Two Rope-Swinging Trainers on left & right!
        var handY = 290 + Math.sin(a.ropeAng) * 14;
        drawEmoji(ctx, '🧑‍🌾', 34, 294, 42);
        drawEmoji(ctx, '👩‍🌾', CW - 34, 294, 42);

        var ropeMidY = 278 + Math.sin(a.ropeAng) * 86;
        var inFront = Math.cos(a.ropeAng) >= 0; // sweeps downward in front of pup as sin approaches +1

        function drawFireRope() {
          ctx.save();
          ctx.strokeStyle = a.feint === 'fast' ? '#ff3d00' : '#ff9800';
          ctx.lineWidth = inFront ? 8 : 5; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(46, handY); ctx.quadraticCurveTo(CW / 2, ropeMidY, CW - 46, handY); ctx.stroke();
          ctx.strokeStyle = '#ffeb3b'; ctx.lineWidth = inFront ? 3.5 : 2;
          ctx.beginPath(); ctx.moveTo(46, handY); ctx.quadraticCurveTo(CW / 2, ropeMidY, CW - 46, handY); ctx.stroke();
          // Blazing flame orbs spaced along the rope!
          for (var f = 1; f <= 5; f++) {
            var u = f / 6;
            var rx = (1 - u) * (1 - u) * 46 + 2 * (1 - u) * u * (CW / 2) + u * u * (CW - 46);
            var ry = (1 - u) * (1 - u) * handY + 2 * (1 - u) * u * ropeMidY + u * u * handY;
            drawEmoji(ctx, '🔥', rx, ry - 4, inFront ? 22 : 15);
          }
          ctx.restore();
        }

        // Draw rope BEHIND pup when arcing overhead
        if (!inFront) drawFireRope();

        // Pup drop shadow + jumping pup!
        var groundY = 342, shSc = clamp(1 - a.pupZ / 130, 0.4, 1);
        ctx.fillStyle = 'rgba(0,0,0,0.32)';
        ctx.beginPath(); ctx.ellipse(CW / 2, groundY + 14, 24 * shSc, 9 * shSc, 0, 0, Math.PI * 2); ctx.fill();
        ctx.save();
        if (a.invuln > 0 && Math.floor(t * 14) % 2 === 0) ctx.globalAlpha = 0.45;
        drawPup(ctx, a.pupArt, CW / 2, groundY - 12 - a.pupZ, 54 * (1 + a.pupZ / 220), 'excited');
        ctx.restore();

        // Draw rope IN FRONT of pup when sweeping low!
        if (inFront) drawFireRope();

        // Crisp timing cue right before sweep
        if (inFront && a.ropeAng > 0.7 && a.ropeAng < 1.55) {
          ctx.fillStyle = '#ffeb3b'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center';
          ctx.fillText('⬆️ JUMP!! ⬆️', CW / 2, 212);
        }

        drawFeverAura(ctx, CW, CH, t, a.streak >= 5 || a.feint === 'fast', 'rgba(255,152,0,0.5)');
        drawJuice(ctx, a, CW, CH);
        if (api.stage) api.stage.drawCanvasOverlay(ctx, a, CW, CH);
        ctx.restore();
      }
    },
  });

  // ============================================================================================
  // WIRE ALL 6 ICONIC MARIO PARTY GAMES INTO THE ACTIVE 18-GAME FULL-SCREEN ROSTER!
  // ============================================================================================
  if (MINIGAMES.AREA_POOLS) {
    ['mp_booksquirm', 'mp_camera_shy'].forEach(function (k) {
      if (MINIGAMES.AREA_POOLS.dog_shop.indexOf(k) < 0) MINIGAMES.AREA_POOLS.dog_shop.push(k);
    });
    ['mp_sizzling_stakes', 'mp_fast_food'].forEach(function (k) {
      if (MINIGAMES.AREA_POOLS.kitchen.indexOf(k) < 0) MINIGAMES.AREA_POOLS.kitchen.push(k);
    });
    ['mp_bumper_balls', 'mp_hot_rope'].forEach(function (k) {
      if (MINIGAMES.AREA_POOLS.yard.indexOf(k) < 0) MINIGAMES.AREA_POOLS.yard.push(k);
    });
  }
  if (Array.isArray(MINIGAMES.ALL_KINDS)) {
    ['mp_booksquirm', 'mp_camera_shy', 'mp_sizzling_stakes', 'mp_fast_food', 'mp_bumper_balls', 'mp_hot_rope'].forEach(function (k) {
      if (MINIGAMES.ALL_KINDS.indexOf(k) < 0) MINIGAMES.ALL_KINDS.push(k);
    });
  }
})();
