'use strict';
/* ============================================================================================
   minigames_arcade.js — 12 Full-Screen "Games Within a Game" for Paws & Play (Build 46)
   - Full-screen 100vw x 100dvh arcade takeover with pixel-exact dynamic canvas scaling
   - Crisp 360x460 (720x920 2x DPI) portrait arcade canvas + rich 60 FPS animations:
     * Expanding shockwave rings, 3D tumbling confetti ribbons, energy beams, juice splats
     * Full-screen impact flashes, hit-stop freeze frames, anime speed-line Fever vignette
     * Parallax clouds, animated flames, steam wisps, spinning gears, crowd waves, disco lasers
   ============================================================================================ */
(function () {
  if (typeof MINIGAMES === 'undefined' || typeof MINIGAMES.register !== 'function') return;

  var CW = 360, CH = 460;

  // ---------------- Dynamic Full-Screen Exact Canvas Fitter ----------------
  function fitArcadeCanvas() {
    var cv = document.getElementById('mgCanvas');
    if (!cv) return;
    var wrap = cv.parentElement;
    if (!wrap || !wrap.classList || !wrap.classList.contains('arcade')) return;
    var cw = parseFloat(cv.getAttribute('data-cw')) || CW;
    var ch = parseFloat(cv.getAttribute('data-ch')) || CH;
    var availW = Math.max(160, wrap.clientWidth - 12);
    var availH = Math.max(160, wrap.clientHeight - 12);
    var sc = Math.min(availW / cw, availH / ch);
    cv.style.width = Math.max(140, Math.floor(cw * sc)) + 'px';
    cv.style.height = Math.max(140, Math.floor(ch * sc)) + 'px';
  }
  window.__fitArcadeCanvas = fitArcadeCanvas;
  window.addEventListener('resize', fitArcadeCanvas);

  // ---------------- Shared Arcade Juice & Next-Level Animation Helpers ----------------
  function rand(a, b) { return a + Math.random() * (b - a); }
  function randi(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  function pickBreeds(n) {
    var src = (typeof BREEDS !== 'undefined' && BREEDS.length) ? BREEDS : [
      { id: 'golden', name: 'Golden', coats: [{}] },
      { id: 'corgi', name: 'Corgi', coats: [{}] },
      { id: 'husky', name: 'Husky', coats: [{}] },
      { id: 'shiba', name: 'Shiba', coats: [{}] },
      { id: 'pug', name: 'Pug', coats: [{}] },
    ];
    var out = [];
    for (var i = 0; i < n; i++) {
      var b = src[(Math.floor(Math.random() * src.length) + i) % src.length];
      out.push({ id: b.id, coat: (b.coats && b.coats.length) ? randi(0, b.coats.length - 1) : 0, seed: randi(1, 9999) });
    }
    return out;
  }

  function drawPup(c, pup, x, y, sz, mood) {
    if (typeof drawDogPortrait === 'function' && pup && pup.id) {
      try {
        drawDogPortrait(c, pup.id, pup.coat || 0, x - sz / 2, y - sz / 2, sz, { mood: mood || 'happy', seed: pup.seed || 7 });
        return;
      } catch (e) {}
    }
    c.fillStyle = '#ffffff';
    c.font = Math.round(sz * 0.78) + 'px sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('🐶', x, y);
  }

  function drawEmoji(c, ico, x, y, px) {
    c.fillStyle = '#ffffff';
    c.font = (px || 22) + 'px sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(ico, x, y);
  }

  function rrect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function addBurst(a, x, y, col, count, ico) {
    if (!a.parts) a.parts = [];
    for (var i = 0; i < (count || 12); i++) {
      var ang = rand(0, Math.PI * 2), spd = rand(55, 190);
      a.parts.push({
        x: x, y: y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 45,
        r: rand(2.5, 6), col: col || '#ffd54f', ico: ico || null,
        life: rand(0.35, 0.78), maxLife: 0.78, rot: rand(0, 6.28), vr: rand(-9, 9),
      });
    }
    if (a.parts.length > 130) a.parts.splice(0, a.parts.length - 130);
  }

  function addConfetti(a, x, y, count) {
    if (!a.confetti) a.confetti = [];
    var cols = ['#ff5252', '#ffca28', '#66bb6a', '#42a5f5', '#ec407a', '#ab47bc', '#ffffff'];
    for (var i = 0; i < (count || 16); i++) {
      var ang = rand(-Math.PI, 0), spd = rand(80, 220);
      a.confetti.push({
        x: x, y: y, vx: Math.cos(ang) * spd + rand(-40, 40), vy: Math.sin(ang) * spd - 40,
        col: pick(cols), w: rand(5, 9), h: rand(3, 5),
        rot: rand(0, 6.28), vr: rand(-10, 10), spin: rand(0, 6.28), life: rand(0.7, 1.3), maxLife: 1.3,
      });
    }
    if (a.confetti.length > 90) a.confetti.splice(0, a.confetti.length - 90);
  }

  function addRing(a, x, y, col, maxR, lw) {
    if (!a.rings) a.rings = [];
    a.rings.push({ x: x, y: y, r: 8, maxR: maxR || 56, col: col || '#ffeb3b', lw: lw || 4, life: 0.36, maxLife: 0.36 });
  }

  function addBeam(a, x1, y1, x2, y2, col, w) {
    if (!a.beams) a.beams = [];
    a.beams.push({ x1: x1, y1: y1, x2: x2, y2: y2, col: col || '#ffeb3b', w: w || 12, life: 0.28, maxLife: 0.28 });
  }

  function addSplat(a, x, y, col, r) {
    if (!a.splats) a.splats = [];
    a.splats.push({ x: x, y: y, col: col || '#ff7043', r: r || rand(12, 22), life: 2.2, maxLife: 2.2, drops: [
      { dx: rand(-14, 14), dy: rand(-14, 14), r: rand(3, 6) },
      { dx: rand(-16, 16), dy: rand(-14, 16), r: rand(2, 5) },
    ] });
    if (a.splats.length > 16) a.splats.shift();
  }

  function triggerFlash(a, col, alpha) {
    a._flashCol = col || '#ffffff';
    a._flashA = alpha || 0.35;
  }

  function addFloat(a, x, y, text, col, big) {
    if (!a.floats) a.floats = [];
    a.floats.push({ x: x, y: y, text: text, col: col || '#ffeb3b', life: 0.85, maxLife: 0.85, big: !!big });
    if (a.floats.length > 16) a.floats.shift();
  }

  function stepJuice(a, dt) {
    a.shake = Math.max(0, (a.shake || 0) - dt);
    a._flashA = Math.max(0, (a._flashA || 0) - dt * 1.4);
    if (a.parts) {
      for (var i = a.parts.length - 1; i >= 0; i--) {
        var p = a.parts[i];
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 290 * dt; p.rot += (p.vr || 0) * dt; p.life -= dt;
        if (p.life <= 0) a.parts.splice(i, 1);
      }
    }
    if (a.confetti) {
      for (var ci = a.confetti.length - 1; ci >= 0; ci--) {
        var cf = a.confetti[ci];
        cf.x += cf.vx * dt; cf.y += cf.vy * dt; cf.vy += 220 * dt; cf.vx *= Math.pow(0.45, dt);
        cf.rot += cf.vr * dt; cf.spin += 11 * dt; cf.life -= dt;
        if (cf.life <= 0) a.confetti.splice(ci, 1);
      }
    }
    if (a.rings) {
      for (var ri = a.rings.length - 1; ri >= 0; ri--) {
        var rg = a.rings[ri];
        rg.life -= dt;
        rg.r = rg.maxR * (1 - clamp(rg.life / rg.maxLife, 0, 1));
        if (rg.life <= 0) a.rings.splice(ri, 1);
      }
    }
    if (a.beams) {
      for (var bi = a.beams.length - 1; bi >= 0; bi--) {
        a.beams[bi].life -= dt;
        if (a.beams[bi].life <= 0) a.beams.splice(bi, 1);
      }
    }
    if (a.splats) {
      for (var si = a.splats.length - 1; si >= 0; si--) {
        a.splats[si].y += 4 * dt; a.splats[si].life -= dt;
        if (a.splats[si].life <= 0) a.splats.splice(si, 1);
      }
    }
    if (a.floats) {
      for (var j = a.floats.length - 1; j >= 0; j--) {
        a.floats[j].y -= 34 * dt; a.floats[j].life -= dt;
        if (a.floats[j].life <= 0) a.floats.splice(j, 1);
      }
    }
  }

  function drawSplats(c, a) {
    if (!a.splats) return;
    a.splats.forEach(function (sp) {
      c.save(); c.globalAlpha = clamp(sp.life / sp.maxLife, 0, 1) * 0.42;
      c.fillStyle = sp.col;
      c.beginPath(); c.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2); c.fill();
      sp.drops.forEach(function (d) { c.beginPath(); c.arc(sp.x + d.dx, sp.y + d.dy, d.r, 0, Math.PI * 2); c.fill(); });
      c.restore();
    });
  }

  function drawAmbientSparkles(c, cw, ch, t, col) {
    c.save();
    c.fillStyle = col || 'rgba(255,248,210,0.32)';
    for (var i = 0; i < 10; i++) {
      var sx = ((i * 73 + t * (12 + (i % 3) * 6)) % (cw + 20)) - 10;
      var sy = ((i * 97 - t * (14 + (i % 4) * 5)) % (ch + 20) + ch + 20) % (ch + 20) - 10;
      var sr = 1.6 + Math.sin(t * 5 + i) * 1.1;
      c.beginPath(); c.arc(sx, sy, Math.max(0.6, sr), 0, Math.PI * 2); c.fill();
    }
    c.restore();
  }

  function drawFeverAura(c, cw, ch, t, active, col) {
    if (!active) return;
    c.save();
    var cx = cw / 2, cy = ch / 2;
    c.strokeStyle = col || 'rgba(255,235,59,0.28)';
    c.lineWidth = 2.5;
    for (var i = 0; i < 16; i++) {
      var ang = (i / 16) * Math.PI * 2 + t * 0.7;
      var r0 = Math.max(cw, ch) * 0.44 + Math.sin(t * 14 + i) * 12;
      var r1 = Math.max(cw, ch) * 0.72;
      c.beginPath();
      c.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
      c.lineTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
      c.stroke();
    }
    c.strokeStyle = col || 'rgba(255,235,59,0.75)';
    c.lineWidth = 5 + Math.sin(t * 12) * 2;
    c.strokeRect(2.5, 2.5, cw - 5, ch - 5);
    c.restore();
  }

  function drawJuice(c, a, cw, ch) {
    var w = cw || CW, h = ch || CH;
    if (a.beams) {
      a.beams.forEach(function (bm) {
        var f = clamp(bm.life / bm.maxLife, 0, 1);
        c.save(); c.globalAlpha = f; c.lineCap = 'round';
        c.strokeStyle = bm.col; c.lineWidth = bm.w * f + 4;
        c.beginPath(); c.moveTo(bm.x1, bm.y1); c.lineTo(bm.x2, bm.y2); c.stroke();
        c.strokeStyle = '#ffffff'; c.lineWidth = Math.max(2, bm.w * f * 0.45);
        c.beginPath(); c.moveTo(bm.x1, bm.y1); c.lineTo(bm.x2, bm.y2); c.stroke();
        c.restore();
      });
    }
    if (a.rings) {
      a.rings.forEach(function (rg) {
        var f = clamp(rg.life / rg.maxLife, 0, 1);
        c.save(); c.globalAlpha = f;
        c.strokeStyle = rg.col; c.lineWidth = rg.lw * f + 1;
        c.beginPath(); c.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2); c.stroke();
        c.restore();
      });
    }
    if (a.parts) {
      a.parts.forEach(function (p) {
        c.save(); c.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        if (p.ico) {
          c.translate(p.x, p.y); c.rotate(p.rot || 0);
          drawEmoji(c, p.ico, 0, 0, p.r * 3.2);
        } else {
          c.fillStyle = p.col;
          c.beginPath(); c.arc(p.x, p.y, p.r, 0, Math.PI * 2); c.fill();
        }
        c.restore();
      });
    }
    if (a.confetti) {
      a.confetti.forEach(function (cf) {
        c.save(); c.globalAlpha = clamp(cf.life / cf.maxLife * 1.4, 0, 1);
        c.translate(cf.x, cf.y); c.rotate(cf.rot); c.scale(1, Math.cos(cf.spin));
        c.fillStyle = cf.col; c.fillRect(-cf.w / 2, -cf.h / 2, cf.w, cf.h);
        c.restore();
      });
    }
    if (a._flashA > 0.01) {
      c.save(); c.globalAlpha = a._flashA;
      c.fillStyle = a._flashCol || '#ffffff';
      c.fillRect(0, 0, w, h);
      c.restore();
    }
    if (a.floats) {
      c.textAlign = 'center'; c.textBaseline = 'middle';
      a.floats.forEach(function (f) {
        var age = 1 - clamp(f.life / f.maxLife, 0, 1);
        var pop = age < 0.18 ? (0.7 + (age / 0.18) * 0.45) : 1.0;
        c.save(); c.globalAlpha = clamp(f.life * 1.6, 0, 1);
        c.translate(f.x, f.y); c.scale(pop, pop);
        c.font = (f.big ? 'bold 17px' : 'bold 12.5px') + ' sans-serif';
        c.lineWidth = 3.8; c.strokeStyle = '#1d120b';
        c.strokeText(f.text, 0, 0);
        c.fillStyle = f.col; c.fillText(f.text, 0, 0);
        c.restore();
      });
    }
  }

  function applyShake(c, a) {
    if (a.shake > 0) {
      var mag = a.shake * 16;
      c.translate(rand(-mag, mag), rand(-mag, mag));
    }
  }

  function canvasPt(cv, ev, cw, ch) {
    var rect = cv.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left) * ((cw || CW) / Math.max(1, rect.width)),
      y: (ev.clientY - rect.top) * ((ch || CH) / Math.max(1, rect.height)),
    };
  }

  // ---- Shared Floating Virtual Joy-Con Joystick (mirrors main game's UI.joy!) ----
  // Touch anywhere -> that spot becomes the origin (ox, oy). Drag left of it = move left, etc.!
  var ARCADE_KEYS = {};
  if (typeof window !== 'undefined' && !window.__ARCADE_KEYS_WIRED__) {
    window.__ARCADE_KEYS_WIRED__ = true;
    window.addEventListener('keydown', function (e) { ARCADE_KEYS[e.key] = true; });
    window.addEventListener('keyup', function (e) { ARCADE_KEYS[e.key] = false; });
    window.addEventListener('blur', function () { ARCADE_KEYS = {}; });
  }

  function attachJoystick(cv, a, opts) {
    var maxR = (opts && opts.maxR) || 40;
    a.joy = { active: false, id: null, ox: 0, oy: 0, cx: 0, cy: 0, dx: 0, dy: 0, mag: 0, maxR: maxR, hintT: 3.0 };
    if (!cv) return;
    cv.addEventListener('pointerdown', function (ev) {
      if (!a || a.finished) return;
      if (typeof initAudio === 'function') initAudio();
      var p = canvasPt(cv, ev, CW, CH);
      if (opts && opts.onButton && opts.onButton(p, ev)) return;
      if (a.joy.active && a.joy.id !== ev.pointerId) return;
      a.joy.active = true;
      a.joy.id = ev.pointerId;
      a.joy.ox = p.x; a.joy.oy = p.y;
      a.joy.cx = p.x; a.joy.cy = p.y;
      a.joy.dx = 0; a.joy.dy = 0; a.joy.mag = 0;
      a.joy.hintT = 0;
      try { cv.setPointerCapture(ev.pointerId); } catch (e) {}
    });
    cv.addEventListener('pointermove', function (ev) {
      if (!a || a.finished || !a.joy || !a.joy.active) return;
      if (a.joy.id !== null && ev.pointerId !== a.joy.id) return;
      var p = canvasPt(cv, ev, CW, CH);
      var rx = p.x - a.joy.ox, ry = p.y - a.joy.oy, d = Math.hypot(rx, ry);
      if (d > maxR) {
        a.joy.ox = p.x - (rx / d) * maxR;
        a.joy.oy = p.y - (ry / d) * maxR;
        rx = p.x - a.joy.ox; ry = p.y - a.joy.oy; d = maxR;
      }
      a.joy.cx = p.x; a.joy.cy = p.y;
      if (d < 3.5) {
        a.joy.dx = 0; a.joy.dy = 0; a.joy.mag = 0;
      } else {
        a.joy.dx = rx / maxR;
        a.joy.dy = ry / maxR;
        a.joy.mag = Math.min(1, d / maxR);
      }
    });
    function releaseJoy(ev) {
      if (!a || !a.joy) return;
      if (a.joy.id !== null && ev.pointerId !== a.joy.id) return;
      a.joy.active = false; a.joy.id = null;
      a.joy.dx = 0; a.joy.dy = 0; a.joy.mag = 0;
      if (opts && opts.onRelease) opts.onRelease();
    }
    cv.addEventListener('pointerup', releaseJoy);
    cv.addEventListener('pointercancel', releaseJoy);
  }

  function getJoyVec(a) {
    if (a && a.joy && a.joy.active && a.joy.mag > 0.02) {
      return { x: a.joy.dx, y: a.joy.dy, mag: a.joy.mag };
    }
    var kx = (ARCADE_KEYS.ArrowRight || ARCADE_KEYS.d || ARCADE_KEYS.D ? 1 : 0) - (ARCADE_KEYS.ArrowLeft || ARCADE_KEYS.a || ARCADE_KEYS.A ? 1 : 0);
    var ky = (ARCADE_KEYS.ArrowDown || ARCADE_KEYS.s || ARCADE_KEYS.S ? 1 : 0) - (ARCADE_KEYS.ArrowUp || ARCADE_KEYS.w || ARCADE_KEYS.W ? 1 : 0);
    if (kx || ky) {
      var kd = Math.hypot(kx, ky);
      return { x: kx / kd, y: ky / kd, mag: 1 };
    }
    return { x: 0, y: 0, mag: 0 };
  }

  function drawJoystick(c, a) {
    if (!a || !a.joy) return;
    var j = a.joy;
    if (j.active) {
      c.save();
      // Outer Joy-Con floating ring at touch origin
      c.fillStyle = 'rgba(255,248,230,0.16)';
      c.strokeStyle = 'rgba(255,240,200,0.68)';
      c.lineWidth = 2.5;
      c.beginPath(); c.arc(j.ox, j.oy, j.maxR, 0, Math.PI * 2); c.fill(); c.stroke();
      // Subtle compass pips (N/S/E/W)
      c.fillStyle = 'rgba(255,235,180,0.5)';
      var pr = j.maxR - 7;
      [[0, -pr], [0, pr], [-pr, 0], [pr, 0]].forEach(function (pt) {
        c.beginPath(); c.arc(j.ox + pt[0], j.oy + pt[1], 2.2, 0, Math.PI * 2); c.fill();
      });
      // Tether line
      if (j.mag > 0.08) {
        c.strokeStyle = 'rgba(255,235,59,0.55)'; c.lineWidth = 3; c.lineCap = 'round';
        c.beginPath(); c.moveTo(j.ox, j.oy); c.lineTo(j.cx, j.cy); c.stroke();
      }
      // Tactile glowing thumbstick knob
      c.fillStyle = 'rgba(255,244,210,0.88)';
      c.strokeStyle = '#3b2a20'; c.lineWidth = 2.4;
      c.beginPath(); c.arc(j.cx, j.cy, 15.5, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.6)';
      c.beginPath(); c.arc(j.cx - 4, j.cy - 4, 4.5, 0, Math.PI * 2); c.fill();
      c.restore();
    } else if (j.hintT > 0) {
      j.hintT = Math.max(0, j.hintT - 0.016);
      c.save();
      c.globalAlpha = clamp(j.hintT, 0, 0.82);
      rrect(c, 16, CH - 40, 166, 26, 13);
      c.fillStyle = 'rgba(24,14,10,0.72)'; c.fill();
      c.strokeStyle = 'rgba(255,224,130,0.65)'; c.lineWidth = 1.5; c.stroke();
      c.fillStyle = '#fff6dc'; c.font = 'bold 11px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('🕹️ Drag Anywhere = Joy-Con', 99, CH - 27);
      c.restore();
    }
  }

  function heartsStr(hp, maxHp) {
    var s = '';
    for (var i = 0; i < (maxHp || 3); i++) s += i < hp ? '❤️' : '🖤';
    return s;
  }

  function openArcadeModal(titleHtml, diffHtml, scoreTxt, timeSec, hudLeft, hudMid, hudRight, subHtml, extraControlsHtml, ch) {
    var h = ch || CH;
    var isUntimed = (timeSec === null || timeSec === undefined || typeof timeSec === 'string');
    var timerHtml = isUntimed
      ? '<span class="mg-timer untimed" id="mgTimer">' + (typeof timeSec === 'string' ? timeSec : '♾️ Free') + '</span>'
      : '<span class="mg-timer" id="mgTimer">' + timeSec.toFixed(1) + 's</span>';
    openModal(
      '<div class="mg-head">' +
        '<span>' + titleHtml + '</span>' + diffHtml +
        '<span class="mg-score" id="mgScore">' + scoreTxt + '</span>' +
        timerHtml +
      '</div>' +
      '<div class="mg-tbar"><div id="mgTbarFill" style="width:' + (isUntimed ? '0%' : '100%') + '"></div></div>' +
      '<div class="mg-arcade-hud">' +
        '<span class="hearts" id="mgHudL">' + hudLeft + '</span>' +
        '<span class="stage" id="mgHudM">' + hudMid + '</span>' +
        '<span class="stat" id="mgHudR">' + hudRight + '</span>' +
      '</div>' +
      '<div class="mg-photo-wrap arcade"><canvas id="mgCanvas" data-cw="' + CW + '" data-ch="' + h + '" width="' + (CW * 2) + '" height="' + (h * 2) + '"></canvas></div>' +
      (extraControlsHtml || '') +
      '<p class="mg-sub">' + subHtml + '</p>',
      'minigame', 'mg-card'
    );
    fitArcadeCanvas();
    requestAnimationFrame(fitArcadeCanvas);
  }

  function setProgress(cur, goal) {
    var f = document.getElementById('mgTbarFill');
    if (f) f.style.width = Math.max(0, Math.min(100, (cur / Math.max(1, goal)) * 100)).toFixed(1) + '%';
  }

  function setHud(l, m, r, sc, timerTxt) {
    var el;
    if (l != null && (el = document.getElementById('mgHudL'))) el.textContent = l;
    if (m != null && (el = document.getElementById('mgHudM'))) el.textContent = m;
    if (r != null && (el = document.getElementById('mgHudR'))) el.textContent = r;
    if (sc != null && (el = document.getElementById('mgScore'))) el.textContent = sc;
    if (timerTxt != null && (el = document.getElementById('mgTimer'))) el.textContent = timerTxt;
  }

  // ============================================================================================
  // 1. DOG SHOP — 💎 PAW-SWAP MATCH-3 (Full-Screen 360x460 · Cheering Pups + Laser Blasts!)
  // ============================================================================================
  var MATCH3_CFG = {
    easy:   { goal: 320, moves: 16, types: 5, cash: 65,  hearts: 4,  rep: 0.12, shave: 950,  fine: 25,  failRep: -0.10 },
    medium: { goal: 480, moves: 18, types: 5, cash: 110, hearts: 6,  rep: 0.18, shave: 1650, fine: 50,  failRep: -0.18 },
    hard:   { goal: 650, moves: 20, types: 6, cash: 185, hearts: 9,  rep: 0.26, shave: 2800, fine: 85,  failRep: -0.26 },
    expert: { goal: 840, moves: 22, types: 6, cash: 295, hearts: 15, rep: 0.38, shave: 4600, fine: 135, failRep: -0.36 },
  };
  var M3_TILES = [
    { ico: '🦴', bg: '#f59e0b', rim: '#b45309' },
    { ico: '🎾', bg: '#84cc16', rim: '#4d7c0f' },
    { ico: '🧸', bg: '#f97316', rim: '#c2410c' },
    { ico: '🎀', bg: '#ec4899', rim: '#be185d' },
    { ico: '🥩', bg: '#ef4444', rim: '#b91c1c' },
    { ico: '🐾', bg: '#38bdf8', rim: '#0369a1' },
  ];

  MINIGAMES.register('shop_match3', {
    icon: '💎',
    title: 'Paw-Swap Match-3',
    warn: '💎 Dog Shop Arcade: Paw-Swap Match-3 in {s}…',
    area: 'dog_shop',
    customTimer: true,
    noTimer: true,
    start: function (diff, api) {
      var cfg = MATCH3_CFG[diff.id];
      var N = 6, CELL = 52, OX = (CW - N * CELL) / 2, OY = 122;
      var board = [];
      for (var r = 0; r < N; r++) {
        board[r] = [];
        for (var col = 0; col < N; col++) {
          var t;
          do {
            t = randi(0, cfg.types - 1);
          } while (
            (col >= 2 && board[r][col - 1].t === t && board[r][col - 2].t === t) ||
            (r >= 2 && board[r - 1][col].t === t && board[r - 2][col].t === t)
          );
          board[r][col] = { t: t, bomb: false, yOff: -(N - r) * 32, scale: 1, bounce: 0 };
        }
      }
      var a = {
        kind: 'shop_match3', diff: diff, cfg: cfg, cw: CW, ch: CH,
        N: N, CELL: CELL, OX: OX, OY: OY, board: board, cheerPups: pickBreeds(2),
        score: 0, movesLeft: cfg.moves, chain: 0, bestChain: 0, sel: null, dragStart: null,
        swapAnim: null, settleT: 0, parts: [], floats: [], rings: [], beams: [], confetti: [], shake: 0,
        timeLeft: 99, maxTime: 99, finished: false,
      };
      api.setActive(a);
      openArcadeModal(
        '💎 Paw-Swap Match-3', api.diffPill(diff), '0 / ' + cfg.goal, cfg.moves + ' Moves',
        '🎯 Goal ' + cfg.goal, '🔥 Chain x1', '⚡ 4-Match = Laser!',
        '<b>No timer!</b> Drag any tile into a neighbor to match 3+ before running out of moves! Match 4+ for a <b>⚡ Cross-Laser Bone</b>!'
      );

      function findMatches() {
        var matched = [];
        for (var r = 0; r < N; r++) {
          var run = 1;
          for (var c = 1; c <= N; c++) {
            if (c < N && board[r][c] && board[r][c - 1] && board[r][c].t === board[r][c - 1].t) run++;
            else {
              if (run >= 3) { var g = []; for (var k = c - run; k < c; k++) g.push({ r: r, c: k }); matched.push(g); }
              run = 1;
            }
          }
        }
        for (var c2 = 0; c2 < N; c2++) {
          var run2 = 1;
          for (var r2 = 1; r2 <= N; r2++) {
            if (r2 < N && board[r2][c2] && board[r2 - 1][c2] && board[r2][c2].t === board[r2 - 1][c2].t) run2++;
            else {
              if (run2 >= 3) { var g2 = []; for (var k2 = r2 - run2; k2 < r2; k2++) g2.push({ r: k2, c: c2 }); matched.push(g2); }
              run2 = 1;
            }
          }
        }
        return matched;
      }

      function hasValidMove() {
        for (var r = 0; r < N; r++) {
          for (var c = 0; c < N; c++) {
            var dirs = [[0, 1], [1, 0]];
            for (var d = 0; d < dirs.length; d++) {
              var nr = r + dirs[d][0], nc = c + dirs[d][1];
              if (nr >= N || nc >= N) continue;
              var tmp = board[r][c]; board[r][c] = board[nr][nc]; board[nr][nc] = tmp;
              var m = findMatches();
              tmp = board[r][c]; board[r][c] = board[nr][nc]; board[nr][nc] = tmp;
              if (m.length > 0) return true;
            }
          }
        }
        return false;
      }

      function resolveMatches() {
        var groups = findMatches();
        if (!groups.length) {
          a.chain = 0; setHud(null, '🔥 Chain x1', null, null);
          if (!hasValidMove()) {
            for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) { board[r][c].t = randi(0, cfg.types - 1); board[r][c].bounce = 1; }
            addFloat(a, CW / 2, CH / 2, '🔀 BOARD SHUFFLED!', '#ffeb3b', true);
          }
          return false;
        }
        a.chain++;
        if (a.chain > a.bestChain) a.bestChain = a.chain;
        var toClear = {}, spawnBombs = [];
        groups.forEach(function (g) {
          if (g.length >= 4) spawnBombs.push({ r: g[1].r, c: g[1].c, t: board[g[1].r][g[1].c].t });
          g.forEach(function (pt) { toClear[pt.r + ',' + pt.c] = pt; });
        });
        Object.keys(toClear).forEach(function (k) {
          var pt = toClear[k], cell = board[pt.r][pt.c];
          if (cell && cell.bomb) {
            var bx = OX + pt.c * CELL + CELL / 2, by = OY + pt.r * CELL + CELL / 2;
            a.shake = 0.34; triggerFlash(a, '#ffeb3b', 0.32);
            addBeam(a, OX, by, OX + N * CELL, by, '#ffeb3b', 18);
            addBeam(a, bx, OY, bx, OY + N * CELL, '#ffeb3b', 18);
            addRing(a, bx, by, '#ffffff', 95, 6);
            addConfetti(a, bx, by, 20);
            addFloat(a, bx, by, '⚡ CROSS LASER!', '#ffeb3b', true);
            for (var i = 0; i < N; i++) {
              toClear[pt.r + ',' + i] = { r: pt.r, c: i };
              toClear[i + ',' + pt.c] = { r: i, c: pt.c };
            }
          }
        });
        var count = 0;
        Object.keys(toClear).forEach(function (k) {
          var pt = toClear[k], cell = board[pt.r][pt.c];
          if (!cell) return;
          count++;
          var meta = M3_TILES[cell.t];
          var px = OX + pt.c * CELL + CELL / 2, py = OY + pt.r * CELL + CELL / 2;
          addBurst(a, px, py, meta ? meta.bg : '#ffeb3b', 8);
          addRing(a, px, py, meta ? meta.bg : '#fff', 36, 3);
          board[pt.r][pt.c] = null;
        });
        spawnBombs.forEach(function (sb) {
          board[sb.r][sb.c] = { t: sb.t, bomb: true, yOff: 0, scale: 1.4, bounce: 1 };
        });
        var pts = count * 18 * a.chain;
        a.score += pts;
        setProgress(a.score, cfg.goal);
        if (a.chain >= 2) { addConfetti(a, CW / 2, 84, 14); a.shake = 0.16; }
        api.playNote(480 + Math.min(8, a.chain) * 75, 0.11, 0.22);
        addFloat(a, CW / 2, 100, '+' + pts + (a.chain > 1 ? ' CASCADE x' + a.chain + '!' : '!'), a.chain > 1 ? '#ffeb3b' : '#7ef27a', a.chain > 1);
        setHud('🎯 ' + a.score + '/' + cfg.goal, '🔥 Chain x' + a.chain, '🏆 Best x' + a.bestChain, a.score + ' / ' + cfg.goal, a.movesLeft + ' Moves');

        for (var col = 0; col < N; col++) {
          var writeR = N - 1;
          for (var row = N - 1; row >= 0; row--) {
            if (board[row][col]) {
              var drop = (writeR - row) * CELL;
              board[writeR][col] = board[row][col];
              if (writeR !== row) { board[writeR][col].yOff = -drop; board[row][col] = null; }
              writeR--;
            }
          }
          for (var fill = writeR; fill >= 0; fill--) {
            board[fill][col] = { t: randi(0, cfg.types - 1), bomb: false, yOff: -(writeR + 1) * CELL - 26, scale: 1, bounce: 0 };
          }
        }
        a.settleT = 0.25;
        if (a.score >= cfg.goal) {
          addConfetti(a, CW / 2, CH / 2, 34);
          api.finish(true, {
            headline: 'Match-3 Master!',
            detail: 'Scored ' + a.score + ' pts with a x' + Math.max(1, a.bestChain) + ' cascade chain!',
            cash: cfg.cash, hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave,
            xp: 18 + cfg.hearts * 2, shortTag: 'Match-3 Pro!',
          });
        }
        return true;
      }
      a._resolve = resolveMatches;

      function trySwap(r1, c1, r2, c2) {
        if (a.swapAnim || a.settleT > 0 || a.finished) return;
        if (r2 < 0 || r2 >= N || c2 < 0 || c2 >= N) return;
        if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return;
        a.sel = null;
        a.swapAnim = { r1: r1, c1: c1, r2: r2, c2: c2, t: 0, dur: 0.14, reverting: false };
      }

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        function cellAt(ev) {
          var p = canvasPt(cv, ev, CW, CH);
          var c = Math.floor((p.x - OX) / CELL), r = Math.floor((p.y - OY) / CELL);
          if (r < 0 || r >= N || c < 0 || c >= N) return null;
          return { r: r, c: c, x: p.x, y: p.y };
        }
        cv.addEventListener('pointerdown', function (ev) {
          if (!a || a.finished || a.swapAnim || a.settleT > 0) return;
          if (typeof initAudio === 'function') initAudio();
          var hit = cellAt(ev);
          if (!hit) return;
          if (a.sel && Math.abs(a.sel.r - hit.r) + Math.abs(a.sel.c - hit.c) === 1) {
            trySwap(a.sel.r, a.sel.c, hit.r, hit.c); a.dragStart = null; return;
          }
          a.sel = { r: hit.r, c: hit.c }; a.dragStart = hit;
          try { cv.setPointerCapture(ev.pointerId); } catch (e) {}
        });
        cv.addEventListener('pointermove', function (ev) {
          if (!a || a.finished || !a.dragStart || a.swapAnim || a.settleT > 0) return;
          var p = canvasPt(cv, ev, CW, CH);
          var dx = p.x - a.dragStart.x, dy = p.y - a.dragStart.y;
          if (Math.hypot(dx, dy) >= 18) {
            var dr = Math.abs(dy) > Math.abs(dx) ? (dy > 0 ? 1 : -1) : 0;
            var dc = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 1 : -1) : 0;
            var s = a.dragStart; a.dragStart = null;
            trySwap(s.r, s.c, s.r + dr, s.c + dc);
          }
        });
        cv.addEventListener('pointerup', function () { a.dragStart = null; });
        cv.addEventListener('pointercancel', function () { a.dragStart = null; });
      }
    },
    tick: function (a, dt, api) {
      stepJuice(a, dt);
      if (a.swapAnim) {
        var sa = a.swapAnim; sa.t += dt;
        if (sa.t >= sa.dur) {
          var tmp = a.board[sa.r1][sa.c1]; a.board[sa.r1][sa.c1] = a.board[sa.r2][sa.c2]; a.board[sa.r2][sa.c2] = tmp;
          if (sa.reverting) a.swapAnim = null;
          else {
            a.swapAnim = null;
            if (!a._resolve()) {
              if (typeof sfx === 'function') sfx('error');
              a.swapAnim = { r1: sa.r1, c1: sa.c1, r2: sa.r2, c2: sa.c2, t: 0, dur: 0.14, reverting: true };
            } else {
              a.movesLeft = Math.max(0, a.movesLeft - 1);
              setHud(null, null, null, null, a.movesLeft + ' Moves');
            }
          }
        }
      }
      var falling = false;
      for (var r = 0; r < a.N; r++) {
        for (var c = 0; c < a.N; c++) {
          var cell = a.board[r][c]; if (!cell) continue;
          if (cell.yOff < 0) {
            cell.yOff = Math.min(0, cell.yOff + 640 * dt);
            if (cell.yOff === 0) cell.bounce = 1;
            else falling = true;
          }
          if (cell.bounce > 0) cell.bounce = Math.max(0, cell.bounce - dt * 4.5);
          if (cell.scale > 1) cell.scale = Math.max(1, cell.scale - 2.6 * dt);
        }
      }
      if (a.settleT > 0 && !falling) {
        a.settleT -= dt;
        if (a.settleT <= 0 && !a.finished) {
          var more = a._resolve();
          if (!more && a.movesLeft <= 0 && a.score < a.cfg.goal && !a.finished) {
            api.finish(false, {
              headline: 'Out of Moves!', detail: 'Scored ' + a.score + ' / ' + a.cfg.goal + ' pts in ' + a.cfg.moves + ' swaps!',
              fine: a.cfg.fine, fineLabel: 'Shelf Restock', rep: a.cfg.failRep, failRepMsg: '💎 Ran out of swaps in Match-3!',
            });
            return;
          }
        }
      }

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var ctx = cv.getContext('2d'), t = a._animT || 0;
        ctx.save(); ctx.scale(2, 2); applyShake(ctx, a);
        var bg = ctx.createLinearGradient(0, 0, 0, CH);
        bg.addColorStop(0, '#4a2545'); bg.addColorStop(0.28, '#3b2030'); bg.addColorStop(1, '#1d1018');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, CW, CH);
        drawAmbientSparkles(ctx, CW, CH, t, 'rgba(255,235,150,0.28)');

        // Top Animated Cheering Dog Shop Marquee
        var prog = clamp(a.score / a.cfg.goal, 0, 1);
        drawPup(ctx, a.cheerPups[0], 54, 56 - Math.abs(Math.sin(t * (a.chain > 1 ? 12 : 4))) * (a.chain > 1 ? 12 : 4), 56, a.chain > 1 ? 'excited' : 'happy');
        drawPup(ctx, a.cheerPups[1], CW - 54, 56 - Math.abs(Math.sin(t * (a.chain > 1 ? 12 : 4) + 1.5)) * (a.chain > 1 ? 12 : 4), 56, a.chain > 1 ? 'excited' : 'happy');
        ctx.fillStyle = '#2a1622'; rrect(ctx, 98, 22, CW - 196, 62, 12); ctx.fill();
        ctx.strokeStyle = '#ffca28'; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffe082'; ctx.font = 'bold 11px sans-serif'; ctx.fillText('PAW-SWAP SCORE', CW / 2, 38);
        ctx.fillStyle = '#ffffff'; ctx.font = 'bold 20px sans-serif'; ctx.fillText(a.score + ' / ' + a.cfg.goal, CW / 2, 60);
        // Goal progress bar
        rrect(ctx, 108, 72, CW - 216, 7, 4); ctx.fillStyle = '#120810'; ctx.fill();
        rrect(ctx, 108, 72, (CW - 216) * prog, 7, 4); ctx.fillStyle = '#66bb6a'; ctx.fill();

        // 6x6 Glossy Board Frame
        rrect(ctx, a.OX - 7, a.OY - 7, a.N * a.CELL + 14, a.N * a.CELL + 14, 14);
        ctx.fillStyle = '#5d3948'; ctx.fill();
        ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3; ctx.stroke();

        for (var rr = 0; rr < a.N; rr++) {
          for (var cc = 0; cc < a.N; cc++) {
            ctx.fillStyle = (rr + cc) % 2 === 0 ? 'rgba(255,244,214,0.13)' : 'rgba(0,0,0,0.24)';
            rrect(ctx, a.OX + cc * a.CELL + 2, a.OY + rr * a.CELL + 2, a.CELL - 4, a.CELL - 4, 8);
            ctx.fill();
          }
        }

        for (var r2 = 0; r2 < a.N; r2++) {
          for (var c2 = 0; c2 < a.N; c2++) {
            var tile = a.board[r2][c2]; if (!tile) continue;
            var cx = a.OX + c2 * a.CELL + a.CELL / 2, cy = a.OY + r2 * a.CELL + a.CELL / 2 + tile.yOff;
            if (a.swapAnim) {
              var p = clamp(a.swapAnim.t / a.swapAnim.dur, 0, 1);
              if (r2 === a.swapAnim.r1 && c2 === a.swapAnim.c1) { cx += (a.swapAnim.c2 - a.swapAnim.c1) * a.CELL * p; cy += (a.swapAnim.r2 - a.swapAnim.r1) * a.CELL * p; }
              else if (r2 === a.swapAnim.r2 && c2 === a.swapAnim.c2) { cx += (a.swapAnim.c1 - a.swapAnim.c2) * a.CELL * p; cy += (a.swapAnim.r1 - a.swapAnim.r2) * a.CELL * p; }
            }
            var meta = M3_TILES[tile.t] || M3_TILES[0];
            var isSel = a.sel && a.sel.r === r2 && a.sel.c === c2;
            var sqX = tile.scale * (1 + Math.sin(tile.bounce * Math.PI) * 0.16) * (isSel ? 1.12 + Math.sin(t * 12) * 0.05 : 1);
            var sqY = tile.scale * (1 - Math.sin(tile.bounce * Math.PI) * 0.14) * (isSel ? 1.12 + Math.sin(t * 12) * 0.05 : 1);
            ctx.save(); ctx.translate(cx, cy); ctx.scale(sqX, sqY);
            rrect(ctx, -21, -21, 42, 42, 10);
            ctx.fillStyle = meta.bg; ctx.fill();
            ctx.strokeStyle = isSel ? '#ffffff' : tile.bomb ? '#ffeb3b' : meta.rim;
            ctx.lineWidth = isSel || tile.bomb ? 3.2 : 2; ctx.stroke();
            ctx.fillStyle = 'rgba(255,255,255,0.32)';
            rrect(ctx, -16, -18, 32, 11, 5); ctx.fill();
            drawEmoji(ctx, meta.ico, 0, 1, 24);
            if (tile.bomb) {
              ctx.strokeStyle = '#ffeb3b'; ctx.lineWidth = 2;
              ctx.beginPath(); ctx.arc(0, 0, 20 + Math.sin(t * 14) * 2, 0, Math.PI * 2); ctx.stroke();
              drawEmoji(ctx, '⚡', 13, -13, 15);
            }
            ctx.restore();
          }
        }
        drawFeverAura(ctx, CW, CH, t, a.chain >= 2, 'rgba(255,235,59,0.45)');
        drawJuice(ctx, a, CW, CH);
        if (api.stage) api.stage.drawCanvasOverlay(ctx, a, CW, CH);
        ctx.restore();
      }
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Out of Time!', detail: 'Scored ' + a.score + ' / ' + a.cfg.goal + ' pts in Paw-Swap Match-3!',
          fine: a.cfg.fine, fineLabel: 'Shelf Restock', rep: a.cfg.failRep, failRepMsg: '💎 Paw-Swap puzzle timed out!',
        });
      }
    },
  });

  // ============================================================================================
  // 2. DOG SHOP — 🧱 PAW-PADDLE BRICK BREAKER (Full-Screen 360x460 · Plasma Trails & TNT!)
  // ============================================================================================
  var BRICK_CFG = {
    easy:   { goal: 18, rows: 5, time: 30, spd: 260, padW: 92, cash: 65,  hearts: 4,  rep: 0.12, shave: 950,  fine: 25,  failRep: -0.10 },
    medium: { goal: 24, rows: 5, time: 32, spd: 295, padW: 84, cash: 110, hearts: 6,  rep: 0.18, shave: 1650, fine: 50,  failRep: -0.18 },
    hard:   { goal: 30, rows: 6, time: 34, spd: 325, padW: 76, cash: 185, hearts: 9,  rep: 0.26, shave: 2800, fine: 85,  failRep: -0.26 },
    expert: { goal: 36, rows: 6, time: 34, spd: 355, padW: 68, cash: 295, hearts: 15, rep: 0.38, shave: 4600, fine: 135, failRep: -0.36 },
  };
  var BRICK_COLS = ['#ef5350', '#ff9800', '#ffca28', '#66bb6a', '#42a5f5', '#ab47bc'];

  MINIGAMES.register('shop_brick', {
    icon: '🧱',
    title: 'Paw-Paddle Brick Breaker',
    warn: '🧱 Dog Shop Arcade: Brick Breaker in {s}…',
    area: 'dog_shop',
    customTimer: true,
    noTimer: true,
    start: function (diff, api) {
      var cfg = BRICK_CFG[diff.id];
      var cols = 7, bw = 44, bh = 22, gap = 4;
      var ox = (CW - (cols * bw + (cols - 1) * gap)) / 2, oy = 32;
      var bricks = [];
      for (var r = 0; r < cfg.rows; r++) {
        for (var c = 0; c < cols; c++) {
          var isTnt = (r === 1 && (c === 1 || c === 5)) || (r === 3 && c === 3);
          var isArmor = (!isTnt && r === 0 && c % 2 === 0);
          var isGold = (!isTnt && !isArmor && r === 2 && (c === 2 || c === 4));
          bricks.push({
            r: r, c: c, x: ox + c * (bw + gap), y: oy + r * (bh + gap), w: bw, h: bh,
            hp: isArmor ? 2 : 1, maxHp: isArmor ? 2 : 1,
            col: isTnt ? '#d32f2f' : isGold ? '#ffca28' : BRICK_COLS[r % BRICK_COLS.length],
            tnt: isTnt, gold: isGold, alive: true, hitFlash: 0,
          });
        }
      }
      var a = {
        kind: 'shop_brick', diff: diff, cfg: cfg, cw: CW, ch: CH,
        bricks: bricks, broken: 0, lives: 3, maxLives: 3,
        padX: CW / 2, padW: cfg.padW, wideT: 0, padRecoil: 0,
        balls: [{ x: CW / 2, y: CH - 64, vx: cfg.spd * 0.48, vy: -cfg.spd * 0.88, r: 8, trail: [] }],
        pups: [], parts: [], floats: [], rings: [], confetti: [], shake: 0, combo: 0,
        timeLeft: 99, maxTime: 99, finished: false,
      };
      api.setActive(a);
      openArcadeModal(
        '🧱 Paw-Paddle Breaker', api.diffPill(diff), '0 / ' + cfg.goal, '♾️ 3 Balls',
        heartsStr(3, 3), '🎾 Balls: 1', '🔥 Power-Ups ON',
        '<b>No timer!</b> Slide left &amp; right to smash ' + cfg.goal + ' Treat Crates without losing all 3 balls!'
      );
      var cv = document.getElementById('mgCanvas');
      if (cv) {
        function movePad(ev) {
          if (!a || a.finished) return;
          var p = canvasPt(cv, ev, CW, CH);
          var hw = a.padW / 2;
          a.padX = clamp(p.x, hw + 6, CW - hw - 6);
        }
        cv.addEventListener('pointerdown', function (ev) { if (typeof initAudio === 'function') initAudio(); movePad(ev); try { cv.setPointerCapture(ev.pointerId); } catch (e) {} });
        cv.addEventListener('pointermove', function (ev) { if (ev.buttons > 0 || ev.pointerType === 'touch') movePad(ev); });
      }
    },
    tick: function (a, dt, api) {
      var cfg = a.cfg;
      stepJuice(a, dt);
      a.padRecoil = Math.max(0, a.padRecoil - dt * 5);
      if (a.wideT > 0) { a.wideT -= dt; a.padW = cfg.padW * 1.48; } else { a.padW = cfg.padW; }
      var padY = CH - 34;

      function breakBrick(br) {
        if (!br.alive) return;
        br.hp--; br.hitFlash = 0.2;
        if (br.hp > 0) {
          api.playNote(360, 0.06, 0.16);
          addBurst(a, br.x + br.w / 2, br.y + br.h / 2, '#cfd8dc', 6);
          addRing(a, br.x + br.w / 2, br.y + br.h / 2, '#ffffff', 28, 3);
          return;
        }
        br.alive = false; a.broken++; a.combo++;
        api.playNote(520 + Math.min(10, a.combo) * 45, 0.08, 0.19);
        addBurst(a, br.x + br.w / 2, br.y + br.h / 2, br.col, 11);
        addRing(a, br.x + br.w / 2, br.y + br.h / 2, br.col, 42, 3.5);
        if (br.tnt) {
          a.shake = 0.34; triggerFlash(a, '#ff9800', 0.3);
          addRing(a, br.x + br.w / 2, br.y + br.h / 2, '#ffeb3b', 96, 6);
          addFloat(a, br.x + br.w / 2, br.y, '💥 CHAIN BOOM!', '#ffeb3b', true);
          a.bricks.forEach(function (o) {
            if (o.alive && Math.abs(o.r - br.r) <= 1 && Math.abs(o.c - br.c) <= 1) breakBrick(o);
          });
        }
        if (br.gold || Math.random() < 0.22) {
          a.pups.push({ x: br.x + br.w / 2, y: br.y + br.h / 2, vy: 115, kind: Math.random() < 0.55 ? 'multi' : 'wide' });
        }
        setHud(heartsStr(a.lives, a.maxLives), '🎾 Balls: ' + a.balls.length, '🔥 x' + a.combo, a.broken + ' / ' + cfg.goal);
        setProgress(a.broken, cfg.goal);
        if (a.broken >= cfg.goal) {
          addConfetti(a, CW / 2, CH / 2, 32);
          api.finish(true, {
            headline: 'Piñata Crates Smashed!', detail: 'Smashed ' + a.broken + ' treat crates with arcade precision!',
            cash: cfg.cash, hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave, xp: 18 + cfg.hearts * 2, shortTag: 'Brick Pro!',
          });
        }
      }

      for (var bi = a.balls.length - 1; bi >= 0; bi--) {
        var b = a.balls[bi];
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 10) b.trail.shift();
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.x - b.r < 6) { b.x = 6 + b.r; b.vx = Math.abs(b.vx); addRing(a, b.x, b.y, '#81d4fa', 18, 2); }
        if (b.x + b.r > CW - 6) { b.x = CW - 6 - b.r; b.vx = -Math.abs(b.vx); addRing(a, b.x, b.y, '#81d4fa', 18, 2); }
        if (b.y - b.r < 6) { b.y = 6 + b.r; b.vy = Math.abs(b.vy); addRing(a, b.x, b.y, '#81d4fa', 18, 2); }

        if (b.vy > 0 && b.y + b.r >= padY - 8 && b.y - b.r <= padY + 9 && Math.abs(b.x - a.padX) <= a.padW / 2 + b.r) {
          var rel = clamp((b.x - a.padX) / (a.padW / 2), -0.92, 0.92);
          var spd = Math.hypot(b.vx, b.vy);
          var ang = -Math.PI / 2 + rel * 1.05;
          b.vx = Math.cos(ang) * spd; b.vy = Math.sin(ang) * spd; b.y = padY - 9 - b.r;
          a.combo = 0; a.padRecoil = 1.0;
          api.playNote(380, 0.06, 0.15);
          addBurst(a, b.x, padY - 7, '#ffeb3b', 6);
          addRing(a, b.x, padY - 7, '#ffeb3b', 26, 2.5);
        }

        for (var k = 0; k < a.bricks.length; k++) {
          var br = a.bricks[k]; if (!br.alive) continue;
          if (b.x + b.r > br.x && b.x - b.r < br.x + br.w && b.y + b.r > br.y && b.y - b.r < br.y + br.h) {
            var ox = Math.min(b.x + b.r - br.x, br.x + br.w - (b.x - b.r));
            var oy = Math.min(b.y + b.r - br.y, br.y + br.h - (b.y - b.r));
            if (ox < oy) b.vx = -b.vx; else b.vy = -b.vy;
            breakBrick(br); break;
          }
        }
        if (b.y > CH + 18) a.balls.splice(bi, 1);
      }

      if (a.balls.length === 0 && !a.finished) {
        a.lives--; a.shake = 0.35; triggerFlash(a, '#ef5350', 0.35);
        if (typeof sfx === 'function') sfx('error');
        setHud(heartsStr(a.lives, a.maxLives), '🎾 Balls: 1', '💔 Dropped!', null);
        if (a.lives <= 0) {
          api.finish(false, {
            headline: 'Out of Tennis Balls!', detail: 'Broke ' + a.broken + ' / ' + cfg.goal + ' treat crates before losing all 3 balls!',
            fine: cfg.fine, fineLabel: 'Ball Replacement', rep: cfg.failRep, failRepMsg: '🧱 Lost all balls in Brick Breaker!',
          });
          return;
        }
        a.balls.push({ x: a.padX, y: padY - 24, vx: cfg.spd * rand(-0.45, 0.45), vy: -cfg.spd * 0.88, r: 8, trail: [] });
      }

      for (var pi = a.pups.length - 1; pi >= 0; pi--) {
        var pu = a.pups[pi]; pu.y += pu.vy * dt;
        if (Math.abs(pu.y - padY) < 18 && Math.abs(pu.x - a.padX) <= a.padW / 2 + 14) {
          if (pu.kind === 'multi' && a.balls.length < 6) {
            var ref = a.balls[0] || { x: a.padX, y: padY - 26 };
            a.balls.push({ x: ref.x, y: ref.y, vx: cfg.spd * 0.58, vy: -cfg.spd * 0.82, r: 8, trail: [] });
            a.balls.push({ x: ref.x, y: ref.y, vx: -cfg.spd * 0.58, vy: -cfg.spd * 0.82, r: 8, trail: [] });
            addFloat(a, a.padX, padY - 24, '🔥 MULTIBALL x3!', '#ffeb3b', true);
          } else {
            a.wideT = 8.0; addFloat(a, a.padX, padY - 24, '📏 WIDE PADDLE!', '#7ef27a', true);
          }
          addRing(a, a.padX, padY, '#ffeb3b', 58, 4);
          api.playNote(780, 0.12, 0.22);
          setHud(null, '🎾 Balls: ' + a.balls.length, null, null);
          a.pups.splice(pi, 1);
        } else if (pu.y > CH + 24) a.pups.splice(pi, 1);
      }

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var ctx = cv.getContext('2d'), t = a._animT || 0;
        ctx.save(); ctx.scale(2, 2); applyShake(ctx, a);
        var bg = ctx.createLinearGradient(0, 0, 0, CH);
        bg.addColorStop(0, '#161b5e'); bg.addColorStop(0.6, '#0d133d'); bg.addColorStop(1, '#070a24');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, CW, CH);
        // Animated scrolling neon arcade grid
        ctx.strokeStyle = 'rgba(100,181,246,0.10)'; ctx.lineWidth = 1;
        var gOff = (t * 28) % 30;
        for (var gx = 20; gx < CW; gx += 30) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, CH); ctx.stroke(); }
        for (var gy = gOff; gy < CH; gy += 30) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(CW, gy); ctx.stroke(); }

        a.bricks.forEach(function (br) {
          if (!br.alive) return;
          br.hitFlash = Math.max(0, br.hitFlash - dt);
          rrect(ctx, br.x, br.y, br.w, br.h, 5);
          ctx.fillStyle = br.hitFlash > 0 ? '#ffffff' : br.col; ctx.fill();
          ctx.strokeStyle = br.maxHp === 2 ? '#eceff1' : 'rgba(0,0,0,0.45)'; ctx.lineWidth = br.maxHp === 2 ? 2.4 : 1.5; ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(br.x + 3, br.y + 2, br.w - 6, 5);
          if (br.tnt) drawEmoji(ctx, '💣', br.x + br.w / 2, br.y + br.h / 2 + 1, 14);
          else if (br.gold) drawEmoji(ctx, '⭐', br.x + br.w / 2, br.y + br.h / 2 + 1, 14);
          else if (br.hp === 2) drawEmoji(ctx, '🛡️', br.x + br.w / 2, br.y + br.h / 2 + 1, 13);
        });

        a.pups.forEach(function (pu) {
          ctx.save(); ctx.translate(pu.x, pu.y); ctx.scale(1 + Math.sin(t * 14) * 0.1, 1 + Math.sin(t * 14) * 0.1);
          rrect(ctx, -18, -11, 36, 22, 9);
          ctx.fillStyle = pu.kind === 'multi' ? '#ff5722' : '#43a047'; ctx.fill();
          ctx.strokeStyle = '#ffeb3b'; ctx.lineWidth = 2.2; ctx.stroke();
          drawEmoji(ctx, pu.kind === 'multi' ? '🔥' : '📏', 0, 1, 14);
          ctx.restore();
        });

        var py = padY + a.padRecoil * 6, px = a.padX - a.padW / 2;
        rrect(ctx, px, py - 8, a.padW, 16, 8);
        var pg = ctx.createLinearGradient(0, py - 8, 0, py + 8);
        pg.addColorStop(0, a.wideT > 0 ? '#a5d6a7' : '#fff3e0');
        pg.addColorStop(1, a.wideT > 0 ? '#43a047' : '#d7a86e');
        ctx.fillStyle = pg; ctx.fill();
        ctx.strokeStyle = a.wideT > 0 ? '#ffeb3b' : '#3e2723'; ctx.lineWidth = 2.2; ctx.stroke();
        drawEmoji(ctx, '🦴', a.padX, py, 14);

        a.balls.forEach(function (b) {
          b.trail.forEach(function (tp, idx) {
            ctx.fillStyle = 'rgba(205,220,57,' + ((idx + 1) / (b.trail.length + 2) * 0.55).toFixed(2) + ')';
            ctx.beginPath(); ctx.arc(tp.x, tp.y, b.r * (0.4 + 0.55 * idx / b.trail.length), 0, Math.PI * 2); ctx.fill();
          });
          ctx.fillStyle = '#cddc39'; ctx.strokeStyle = '#33691e'; ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.arc(b.x - 2, b.y, b.r * 0.55, -0.9, 0.9); ctx.stroke();
        });

        drawFeverAura(ctx, CW, CH, t, a.balls.length >= 2 || a.combo >= 4, 'rgba(255,235,59,0.45)');
        drawJuice(ctx, a, CW, CH);
        if (api.stage) api.stage.drawCanvasOverlay(ctx, a, CW, CH);
        ctx.restore();
      }
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Time Up on the Court!', detail: 'Smashed ' + a.broken + ' / ' + cfg.goal + ' treat crates!',
          fine: cfg.fine, fineLabel: 'Court Fee', rep: cfg.failRep, failRepMsg: '🧱 Brick Breaker timed out!',
        });
      }
    },
  });

  // ============================================================================================
  // 3. DOG SHOP — 🎯 TREAT SLINGSHOT (Full-Screen 360x460 · Parallax Clouds + Wood Splinters!)
  // ============================================================================================
  var SLING_CFG = {
    easy:   { stages: 3, ammo: 12, cash: 65,  hearts: 4,  rep: 0.12, shave: 950,  fine: 25,  failRep: -0.10 },
    medium: { stages: 4, ammo: 14, cash: 110, hearts: 6,  rep: 0.18, shave: 1650, fine: 50,  failRep: -0.18 },
    hard:   { stages: 5, ammo: 16, cash: 185, hearts: 9,  rep: 0.26, shave: 2800, fine: 85,  failRep: -0.26 },
    expert: { stages: 6, ammo: 18, cash: 295, hearts: 15, rep: 0.38, shave: 4600, fine: 135, failRep: -0.36 },
  };

  MINIGAMES.register('shop_slingshot', {
    icon: '🎯',
    title: 'Treat Slingshot',
    warn: '🎯 Dog Shop Arcade: Treat Slingshot in {s}…',
    area: 'dog_shop',
    customTimer: true,
    noTimer: true,
    start: function (diff, api) {
      var cfg = SLING_CFG[diff.id];
      var SLX = 72, SLY = CH - 118, GRAV = 450;
      var a = {
        kind: 'shop_slingshot', diff: diff, cfg: cfg, cw: CW, ch: CH,
        slX: SLX, slY: SLY, grav: GRAV, stageIdx: 0, shots: 0, ammoLeft: cfg.ammo,
        pulling: false, pullX: SLX, pullY: SLY,
        projs: [], targets: [], crates: [], bumpers: [],
        parts: [], floats: [], rings: [], confetti: [], shake: 0,
        timeLeft: 99, maxTime: 99, finished: false,
      };
      api.setActive(a);

      function buildStage(idx) {
        var pups = pickBreeds(idx >= 2 ? 3 : 2);
        a.targets = []; a.crates = []; a.bumpers = [];
        var layouts = [
          { t: [{ x: 268, y: 360, vy: 0 }, { x: 304, y: 210, vy: 0 }], cr: [{ x: 230, y: 346, w: 18, h: 66 }], bm: [{ x: 192, y: 164, r: 19 }] },
          { t: [{ x: 252, y: 232, vy: 56 }, { x: 308, y: 360, vy: 0 }], cr: [{ x: 274, y: 340, w: 18, h: 72 }], bm: [{ x: 196, y: 270, r: 19 }, { x: 236, y: 120, r: 19 }] },
          { t: [{ x: 242, y: 360, vy: 0 }, { x: 302, y: 262, vy: 64 }, { x: 276, y: 130, vy: 0 }], cr: [{ x: 208, y: 346, w: 18, h: 64 }, { x: 240, y: 132, w: 18, h: 58 }], bm: [{ x: 184, y: 192, r: 19 }] },
        ];
        var lay = layouts[idx % layouts.length];
        lay.t.forEach(function (tp, i) { a.targets.push({ x: tp.x, y: tp.y, baseY: tp.y, vy: tp.vy, r: 23, fed: false, pup: pups[i % pups.length], ph: i * 1.7, hop: 0 }); });
        lay.cr.forEach(function (cr) { a.crates.push({ x: cr.x, y: cr.y, w: cr.w, h: cr.h, alive: true }); });
        lay.bm.forEach(function (bm) { a.bumpers.push({ x: bm.x, y: bm.y, r: bm.r, flash: 0 }); });
        setHud('🎯 Stage ' + (idx + 1) + '/' + cfg.stages, '🐶 Feed all pups!', '✨ Ricochet Bonus', idx + ' / ' + cfg.stages, '🦴 ' + a.ammoLeft);
        setProgress(idx, cfg.stages);
      }
      a._buildStage = buildStage;
      openArcadeModal(
        '🎯 Treat Slingshot', api.diffPill(diff), '0 / ' + cfg.stages, '🦴 ' + cfg.ammo,
        '🎯 Stage 1/' + cfg.stages, '🐶 Feed all pups!', '✨ Ricochet Bonus',
        '<b>No timer!</b> Take aim, pull back &amp; launch bouncing biscuits to feed every pup before running out of biscuits!'
      );
      buildStage(0);

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        cv.addEventListener('pointerdown', function (ev) {
          if (!a || a.finished || a.ammoLeft <= 0) return;
          if (typeof initAudio === 'function') initAudio();
          var p = canvasPt(cv, ev, CW, CH);
          a.pulling = true; a.pullX = p.x; a.pullY = p.y;
          try { cv.setPointerCapture(ev.pointerId); } catch (e) {}
        });
        cv.addEventListener('pointermove', function (ev) {
          if (!a || !a.pulling) return;
          var p = canvasPt(cv, ev, CW, CH);
          var dx = p.x - SLX, dy = p.y - SLY, d = Math.hypot(dx, dy);
          if (d > 74) { dx = dx / d * 74; dy = dy / d * 74; }
          a.pullX = SLX + dx; a.pullY = SLY + dy;
        });
        function fireShot() {
          if (!a || !a.pulling || a.finished) return;
          a.pulling = false;
          var dx = SLX - a.pullX, dy = SLY - a.pullY;
          if (Math.hypot(dx, dy) < 10 || a.ammoLeft <= 0) { a.pullX = SLX; a.pullY = SLY; return; }
          a.shots++; a.ammoLeft--;
          setHud(null, null, null, null, '🦴 ' + a.ammoLeft);
          a.projs.push({ x: SLX, y: SLY, vx: dx * 9.2, vy: dy * 9.2, r: 10, rot: 0, bounces: 0, life: 3.4, trail: [] });
          if (a.projs.length > 5) a.projs.shift();
          addRing(a, SLX, SLY, '#ffeb3b', 34, 3);
          a.pullX = SLX; a.pullY = SLY;
          api.playNote(360 + Math.hypot(dx, dy) * 5, 0.09, 0.18);
        }
        cv.addEventListener('pointerup', fireShot);
        cv.addEventListener('pointercancel', function () { a.pulling = false; a.pullX = SLX; a.pullY = SLY; });
      }
    },
    tick: function (a, dt, api) {
      stepJuice(a, dt);
      var t = a._animT || 0;
      a.targets.forEach(function (tg) {
        if (!tg.fed && tg.vy) tg.y = tg.baseY + Math.sin(t * 2.2 + tg.ph) * 44;
        if (tg.hop > 0) tg.hop = Math.max(0, tg.hop - dt * 3);
      });
      a.bumpers.forEach(function (bm) { bm.flash = Math.max(0, bm.flash - dt); });

      for (var i = a.projs.length - 1; i >= 0; i--) {
        var pr = a.projs[i];
        pr.trail.push({ x: pr.x, y: pr.y }); if (pr.trail.length > 10) pr.trail.shift();
        pr.vy += a.grav * dt; pr.x += pr.vx * dt; pr.y += pr.vy * dt; pr.rot += 10 * dt; pr.life -= dt;
        if (pr.y + pr.r > CH - 24) { pr.y = CH - 24 - pr.r; pr.vy = -Math.abs(pr.vy) * 0.66; pr.vx *= 0.85; pr.bounces++; addBurst(a, pr.x, CH - 24, '#d7ccc8', 4); }
        if (pr.x + pr.r > CW - 6) { pr.x = CW - 6 - pr.r; pr.vx = -Math.abs(pr.vx) * 0.72; pr.bounces++; }
        if (pr.y - pr.r < 6) { pr.y = 6 + pr.r; pr.vy = Math.abs(pr.vy) * 0.72; pr.bounces++; }

        a.bumpers.forEach(function (bm) {
          var dx = pr.x - bm.x, dy = pr.y - bm.y, d = Math.hypot(dx, dy);
          if (d < pr.r + bm.r && d > 0.01) {
            var nx = dx / d, ny = dy / d, spd = Math.max(280, Math.hypot(pr.vx, pr.vy) * 1.12);
            pr.vx = nx * spd; pr.vy = ny * spd; pr.x = bm.x + nx * (pr.r + bm.r + 1); pr.y = bm.y + ny * (pr.r + bm.r + 1);
            pr.bounces++; bm.flash = 0.28; a.shake = 0.14;
            addRing(a, bm.x, bm.y, '#ffeb3b', 48, 4);
            api.playNote(680, 0.08, 0.2); addFloat(a, bm.x, bm.y - 20, 'BOING!', '#ffeb3b', true);
          }
        });
        a.crates.forEach(function (cr) {
          if (!cr.alive) return;
          if (pr.x + pr.r > cr.x && pr.x - pr.r < cr.x + cr.w && pr.y + pr.r > cr.y && pr.y - pr.r < cr.y + cr.h) {
            cr.alive = false; pr.vx *= 0.78; a.shake = 0.22;
            api.playNote(290, 0.08, 0.18);
            addBurst(a, cr.x + cr.w / 2, cr.y + cr.h / 2, '#c89b63', 14);
            addRing(a, cr.x + cr.w / 2, cr.y + cr.h / 2, '#ffe082', 42, 3);
          }
        });
        var hitPup = false;
        a.targets.forEach(function (tg) {
          if (tg.fed) return;
          if (Math.hypot(pr.x - tg.x, pr.y - tg.y) <= pr.r + tg.r) {
            tg.fed = true; tg.hop = 1.0; hitPup = true; a.shake = 0.16;
            api.playNote(740 + pr.bounces * 80, 0.14, 0.24);
            addBurst(a, tg.x, tg.y, '#ffeb3b', 14, '💛');
            addRing(a, tg.x, tg.y, '#7ef27a', 54, 4);
            if (pr.bounces > 0) addConfetti(a, tg.x, tg.y, 16);
            addFloat(a, tg.x, tg.y - 28, pr.bounces > 0 ? '🎯 TRICK SHOT!' : '😋 YUM!', '#7ef27a', true);
          }
        });
        if (hitPup || pr.life <= 0 || pr.x < -20) a.projs.splice(i, 1);
      }

      if (!a.finished && a.targets.every(function (tg) { return tg.fed; })) {
        a.stageIdx++;
        if (a.stageIdx >= a.cfg.stages) {
          addConfetti(a, CW / 2, CH / 2, 32);
          api.finish(true, {
            headline: 'Slingshot Sharpshooter!', detail: 'Fed every hungry pup across all ' + a.cfg.stages + ' stages!',
            cash: a.cfg.cash, hearts: a.cfg.hearts, rep: a.cfg.rep, shave: a.cfg.shave, xp: 18 + a.cfg.hearts * 2, shortTag: 'Slingshot Pro!',
          });
          return;
        }
        a.projs = []; triggerFlash(a, '#ffeb3b', 0.25);
        addConfetti(a, CW / 2, 120, 18);
        addFloat(a, CW / 2, 100, '🌟 STAGE ' + (a.stageIdx + 1) + '!', '#ffeb3b', true);
        a._buildStage(a.stageIdx);
      }

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var ctx = cv.getContext('2d');
        ctx.save(); ctx.scale(2, 2); applyShake(ctx, a);
        var bg = ctx.createLinearGradient(0, 0, 0, CH);
        bg.addColorStop(0, '#4fc3f7'); bg.addColorStop(0.76, '#e1f5fe'); bg.addColorStop(0.76, '#8d6e63'); bg.addColorStop(1, '#5d4037');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, CW, CH);
        // Drifting parallax clouds
        ctx.fillStyle = 'rgba(255,255,255,0.68)';
        for (var cl = 0; cl < 3; cl++) {
          var cx = ((cl * 140 + t * (10 + cl * 5)) % (CW + 80)) - 40, cy = 44 + cl * 38;
          ctx.beginPath(); ctx.ellipse(cx, cy, 34, 13, 0, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.ellipse(cx - 14, cy + 4, 20, 10, 0, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.ellipse(cx + 16, cy + 4, 22, 10, 0, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#4e342e'; ctx.fillRect(0, CH - 24, CW, 24);

        if (a.pulling) {
          var vx = (a.slX - a.pullX) * 9.2, vy = (a.slY - a.pullY) * 9.2;
          if (Math.hypot(vx, vy) > 80) {
            ctx.fillStyle = 'rgba(255,255,255,0.92)';
            for (var s = 1; s <= 14; s++) {
              var st = s * 0.055;
              var ax = a.slX + vx * st, ay = a.slY + vy * st + 0.5 * a.grav * st * st;
              if (ax > CW || ay > CH - 20) break;
              ctx.beginPath(); ctx.arc(ax, ay, Math.max(2, 4.5 - s * 0.2), 0, Math.PI * 2); ctx.fill();
            }
          }
        }

        ctx.strokeStyle = '#4e342e'; ctx.lineWidth = 8; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(a.slX, CH - 24); ctx.lineTo(a.slX, a.slY + 24);
        ctx.lineTo(a.slX - 14, a.slY - 4); ctx.moveTo(a.slX, a.slY + 24); ctx.lineTo(a.slX + 14, a.slY - 4); ctx.stroke();
        ctx.strokeStyle = '#d32f2f'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(a.slX - 13, a.slY - 2); ctx.lineTo(a.pullX, a.pullY); ctx.lineTo(a.slX + 13, a.slY - 2); ctx.stroke();
        drawEmoji(ctx, '🦴', a.pullX, a.pullY, 22);
        if (!a.pulling && a.shots === 0) {
          ctx.fillStyle = 'rgba(30,20,12,0.78)'; rrect(ctx, 14, a.slY - 62, 130, 26, 8); ctx.fill();
          ctx.fillStyle = '#ffeb3b'; ctx.font = 'bold 11.5px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('↙️ PULL BACK & AIM!', 79, a.slY - 49);
        }

        a.bumpers.forEach(function (bm) {
          var sc = bm.flash > 0 ? 1.24 : 1 + Math.sin(t * 5) * 0.04;
          ctx.save(); ctx.translate(bm.x, bm.y); ctx.scale(sc, sc);
          ctx.fillStyle = bm.flash > 0 ? '#ffeb3b' : '#ec407a';
          ctx.strokeStyle = '#880e4f'; ctx.lineWidth = 2.8;
          ctx.beginPath(); ctx.arc(0, 0, bm.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          drawEmoji(ctx, '⭐', 0, 1, 16);
          ctx.restore();
        });

        a.crates.forEach(function (cr) {
          if (!cr.alive) return;
          ctx.fillStyle = '#c89b63'; ctx.strokeStyle = '#5d3a1a'; ctx.lineWidth = 2.2;
          ctx.fillRect(cr.x, cr.y, cr.w, cr.h); ctx.strokeRect(cr.x, cr.y, cr.w, cr.h);
          ctx.beginPath(); ctx.moveTo(cr.x, cr.y); ctx.lineTo(cr.x + cr.w, cr.y + cr.h); ctx.stroke();
        });

        a.targets.forEach(function (tg) {
          ctx.fillStyle = '#6d4c41'; ctx.fillRect(tg.x - 26, tg.y + 21, 52, 8);
          var hopY = Math.sin(tg.hop * Math.PI) * 16;
          drawPup(ctx, tg.pup, tg.x, tg.y - hopY, 44, tg.fed ? 'happy' : 'excited');
          if (!tg.fed) drawEmoji(ctx, '🍖', tg.x + 20, tg.y - 18 + Math.sin(t * 6) * 3, 15);
          else drawEmoji(ctx, '✅', tg.x + 18, tg.y - 16 - hopY, 16);
        });

        a.projs.forEach(function (pr) {
          pr.trail.forEach(function (tp, idx) {
            ctx.fillStyle = 'rgba(255,255,255,' + ((idx + 1) / (pr.trail.length + 2) * 0.55).toFixed(2) + ')';
            ctx.beginPath(); ctx.arc(tp.x, tp.y, 3.5, 0, Math.PI * 2); ctx.fill();
          });
          ctx.save(); ctx.translate(pr.x, pr.y); ctx.rotate(pr.rot);
          drawEmoji(ctx, '🦴', 0, 0, 22);
          ctx.restore();
        });

        drawJuice(ctx, a, CW, CH);
        if (api.stage) api.stage.drawCanvasOverlay(ctx, a, CW, CH);
        ctx.restore();
      }
      if (!a.finished && a.ammoLeft <= 0 && a.projs.length === 0) {
        api.finish(false, {
          headline: 'Out of Biscuits!', detail: 'Cleared ' + a.stageIdx + ' / ' + a.cfg.stages + ' Slingshot stages!',
          fine: a.cfg.fine, fineLabel: 'Missed Snacks', rep: a.cfg.failRep, failRepMsg: '🎯 Ran out of slingshot biscuits!',
        });
      }
    },
  });

  // ============================================================================================
  // 4. DOG SHOP — 🎸 PAW-HERO RHYTHM STAGE (Full-Screen 360x460 · Equalizer + Light Pillars!)
  // ============================================================================================
  var RHYTHM_CFG = {
    easy:   { goal: 18, time: 23, spd: 215, spawn: 0.55, winY: 36, cash: 65,  hearts: 4,  rep: 0.12, shave: 950,  fine: 25,  failRep: -0.10 },
    medium: { goal: 24, time: 24, spd: 255, spawn: 0.45, winY: 32, cash: 110, hearts: 6,  rep: 0.18, shave: 1650, fine: 50,  failRep: -0.18 },
    hard:   { goal: 32, time: 25, spd: 295, spawn: 0.37, winY: 28, cash: 185, hearts: 9,  rep: 0.26, shave: 2800, fine: 85,  failRep: -0.26 },
    expert: { goal: 40, time: 25, spd: 335, spawn: 0.30, winY: 25, cash: 295, hearts: 15, rep: 0.38, shave: 4600, fine: 135, failRep: -0.36 },
  };
  var LANE_META = [
    { ico: '🐾', col: '#ef5350', freq: 392 },
    { ico: '🦴', col: '#ffca28', freq: 440 },
    { ico: '🎾', col: '#66bb6a', freq: 523 },
    { ico: '⭐', col: '#42a5f5', freq: 659 },
  ];

  MINIGAMES.register('bark_rhythm', {
    icon: '🎸',
    title: 'Paw-Hero Rhythm Stage',
    warn: '🎸 Dog Shop Concert: Paw-Hero Rhythm in {s}…',
    area: 'dog_shop',
    start: function (diff, api) {
      var cfg = RHYTHM_CFG[diff.id];
      var a = {
        kind: 'bark_rhythm', diff: diff, cfg: cfg, cw: CW, ch: CH,
        pups: pickBreeds(3), notes: [], score: 0, combo: 0, fever: 0,
        spawnT: 0.25, hitY: CH - 58, laneFlash: [0, 0, 0, 0],
        parts: [], floats: [], rings: [], beams: [], confetti: [], shake: 0,
        timeLeft: cfg.time, maxTime: cfg.time, finished: false,
      };
      api.setActive(a);
      openArcadeModal(
        '🎸 Paw-Hero Stage', api.diffPill(diff), '0 / ' + cfg.goal, cfg.time,
        '🔥 Combo x0', '⭐ Fever 0%', '🎵 4-Lane Stage',
        '<b>Tap the 4 neon highway lanes</b> right as notes cross the glowing bar! 6+ streak activates <b>⭐ 2× STAR FEVER</b>!'
      );

      function hitLane(lane) {
        if (!a || a.finished) return;
        if (typeof initAudio === 'function') initAudio();
        a.laneFlash[lane] = 0.26;
        var best = null, bestD = a.cfg.winY;
        a.notes.forEach(function (n) {
          if (!n.hit && n.lane === lane) { var d = Math.abs(n.y - a.hitY); if (d < bestD) { bestD = d; best = n; } }
        });
        var lx = 48 + lane * 88;
        if (best) {
          best.hit = true; a.combo++;
          var isPerf = bestD <= 15, inFever = a.combo >= 6;
          var pts = (isPerf ? 2 : 1) * (inFever ? 2 : 1);
          a.score += pts; a.fever = Math.min(100, a.combo * 16.7);
          api.playNote(LANE_META[lane].freq * (inFever ? 1.25 : 1), 0.13, 0.22);
          addBurst(a, lx, a.hitY, LANE_META[lane].col, isPerf ? 14 : 8);
          addRing(a, lx, a.hitY, LANE_META[lane].col, isPerf ? 54 : 36, 4);
          if (isPerf) addBeam(a, lx, a.hitY, lx, 128, LANE_META[lane].col, 16);
          if (a.combo === 6) { triggerFlash(a, '#ffeb3b', 0.28); addConfetti(a, CW / 2, 130, 18); }
          addFloat(a, lx, a.hitY - 28, (isPerf ? 'PERFECT!' : 'GREAT!') + ' +' + pts, inFever ? '#ffeb3b' : '#7ef27a', isPerf);
          setHud('🔥 Combo x' + a.combo, inFever ? '🌟 2× FEVER!' : '⭐ Fever ' + Math.round(a.fever) + '%', '🎵 Hit!', a.score + ' / ' + cfg.goal);
          if (a.score >= cfg.goal) {
            addConfetti(a, CW / 2, CH / 2, 34);
            api.finish(true, {
              headline: 'Rockstar Paw-Hero!', detail: 'Rocked the Dog Shop stage with ' + a.score + ' points & x' + a.combo + ' streak!',
              cash: cfg.cash, hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave, xp: 18 + cfg.hearts * 2, shortTag: 'Paw-Hero!',
            });
          }
        } else {
          a.combo = 0; a.fever = 0; a.shake = 0.16;
          if (typeof sfx === 'function') sfx('error');
          addFloat(a, lx, a.hitY - 20, 'MISS', '#ff7b72');
          setHud('🔥 Combo x0', '⭐ Fever 0%', '💨 Miss', null);
        }
      }
      var cv = document.getElementById('mgCanvas');
      if (cv) {
        cv.addEventListener('pointerdown', function (ev) {
          var p = canvasPt(cv, ev, CW, CH);
          hitLane(clamp(Math.floor(p.x / (CW / 4)), 0, 3));
        });
      }
    },
    tick: function (a, dt, api) {
      var cfg = a.cfg;
      stepJuice(a, dt);
      for (var l = 0; l < 4; l++) a.laneFlash[l] = Math.max(0, a.laneFlash[l] - dt);
      a.spawnT -= dt;
      if (a.spawnT <= 0) {
        a.spawnT = cfg.spawn * rand(0.84, 1.15);
        var lane = randi(0, 3);
        a.notes.push({ lane: lane, y: 132, hit: false });
        if ((a.diff.id === 'hard' || a.diff.id === 'expert') && Math.random() < 0.26) {
          a.notes.push({ lane: (lane + 2) % 4, y: 132, hit: false });
        }
      }
      for (var i = a.notes.length - 1; i >= 0; i--) {
        var n = a.notes[i]; n.y += cfg.spd * dt;
        if (n.hit || n.y > CH + 14) {
          if (!n.hit && n.y > a.hitY + cfg.winY) { a.combo = 0; a.fever = 0; setHud('🔥 Combo x0', '⭐ Fever 0%', null, null); }
          a.notes.splice(i, 1);
        }
      }

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var ctx = cv.getContext('2d'), t = a._animT || 0, inFever = a.combo >= 6;
        ctx.save(); ctx.scale(2, 2); applyShake(ctx, a);
        var bg = ctx.createLinearGradient(0, 0, 0, CH);
        bg.addColorStop(0, inFever ? '#6a1b9a' : '#1a1033');
        bg.addColorStop(0.32, '#2d1654'); bg.addColorStop(1, '#0e0720');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, CW, CH);

        // Live animated neon equalizer bars behind the stage pups!
        for (var eq = 0; eq < 18; eq++) {
          var eqH = 14 + Math.abs(Math.sin(t * 9 + eq * 0.7)) * (inFever ? 52 : 30);
          ctx.fillStyle = inFever ? 'rgba(255,235,59,0.28)' : 'rgba(126,87,194,0.32)';
          ctx.fillRect(10 + eq * 19, 132 - eqH, 13, eqH);
        }
        // Sweeping disco laser spotlights
        for (var s = 0; s < 3; s++) {
          ctx.fillStyle = inFever ? 'rgba(255,235,59,0.18)' : 'rgba(129,212,250,0.12)';
          var sx = CW * (0.2 + s * 0.3) + Math.sin(t * 3.5 + s * 2) * 48;
          ctx.beginPath(); ctx.moveTo(CW * (0.2 + s * 0.3), 0); ctx.lineTo(sx - 34, 134); ctx.lineTo(sx + 34, 134); ctx.closePath(); ctx.fill();
        }
        var beat = Math.abs(Math.sin(t * 7));
        a.pups.forEach(function (pup, pi) {
          drawPup(ctx, pup, 76 + pi * 104, 72 - beat * (inFever ? 16 : 8), 54, inFever ? 'excited' : 'happy');
        });

        // 4-lane perspective highway
        ctx.fillStyle = '#161028';
        ctx.beginPath(); ctx.moveTo(46, 132); ctx.lineTo(CW - 46, 132); ctx.lineTo(CW - 6, CH); ctx.lineTo(6, CH); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = inFever ? '#ffeb3b' : '#7e57c2'; ctx.lineWidth = 2.8; ctx.stroke();

        for (var ln = 0; ln < 4; ln++) {
          var topX = 46 + ((CW - 92) / 4) * (ln + 0.5), botX = 6 + ((CW - 12) / 4) * (ln + 0.5);
          if (ln > 0) {
            var dTop = 46 + ((CW - 92) / 4) * ln, dBot = 6 + ((CW - 12) / 4) * ln;
            ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1.4;
            ctx.beginPath(); ctx.moveTo(dTop, 132); ctx.lineTo(dBot, CH); ctx.stroke();
          }
          var hx = topX + (botX - topX) * ((a.hitY - 132) / (CH - 132));
          var fl = a.laneFlash[ln] > 0;
          ctx.fillStyle = fl ? LANE_META[ln].col : 'rgba(255,255,255,0.10)';
          ctx.strokeStyle = LANE_META[ln].col; ctx.lineWidth = fl ? 4 : 2.5;
          ctx.beginPath(); ctx.ellipse(hx, a.hitY, 30, 15, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          drawEmoji(ctx, LANE_META[ln].ico, hx, a.hitY + 1, 20);
        }
        ctx.strokeStyle = inFever ? '#ffeb3b' : 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(12, a.hitY); ctx.lineTo(CW - 12, a.hitY); ctx.stroke();

        a.notes.forEach(function (n) {
          var frac = clamp((n.y - 132) / (CH - 132), 0, 1.1);
          var topX = 46 + ((CW - 92) / 4) * (n.lane + 0.5), botX = 6 + ((CW - 12) / 4) * (n.lane + 0.5);
          var nx = topX + (botX - topX) * frac, r = 11 + frac * 13;
          ctx.fillStyle = LANE_META[n.lane].col; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.ellipse(nx, n.y, r * 1.25, r * 0.72, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          drawEmoji(ctx, LANE_META[n.lane].ico, nx, n.y + 1, Math.round(13 + frac * 9));
        });

        drawFeverAura(ctx, CW, CH, t, inFever, 'rgba(255,235,59,0.55)');
        drawJuice(ctx, a, CW, CH);
        if (api.stage) api.stage.drawCanvasOverlay(ctx, a, CW, CH);
        ctx.restore();
      }
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Encore Cut Short!', detail: 'Scored ' + a.score + ' / ' + cfg.goal + ' rhythm points!',
          fine: cfg.fine, fineLabel: 'Stage Rental', rep: cfg.failRep, failRepMsg: '🎸 Paw-Hero show timed out!',
        });
      }
    },
  });

  window.__ARCADE_HELPERS__ = {
    CW: CW, CH: CH, rand: rand, randi: randi, clamp: clamp, pick: pick,
    pickBreeds: pickBreeds, drawPup: drawPup, drawEmoji: drawEmoji, rrect: rrect,
    addBurst: addBurst, addConfetti: addConfetti, addRing: addRing, addBeam: addBeam,
    addSplat: addSplat, triggerFlash: triggerFlash, addFloat: addFloat,
    stepJuice: stepJuice, drawSplats: drawSplats, drawAmbientSparkles: drawAmbientSparkles,
    drawFeverAura: drawFeverAura, drawJuice: drawJuice, applyShake: applyShake,
    canvasPt: canvasPt, attachJoystick: attachJoystick, getJoyVec: getJoyVec, drawJoystick: drawJoystick,
    heartsStr: heartsStr, openArcadeModal: openArcadeModal, setHud: setHud, setProgress: setProgress,
  };
})();

// ============================================================================================
// PART 2: 4 FULL-SCREEN KITCHEN / COOKING MAMA GAMES (360x460 + Next-Level Animations)
// ============================================================================================
(function () {
  if (typeof MINIGAMES === 'undefined' || !window.__ARCADE_HELPERS__) return;
  var H = window.__ARCADE_HELPERS__;
  var CW = H.CW, CH = H.CH, rand = H.rand, randi = H.randi, clamp = H.clamp, pick = H.pick;
  var pickBreeds = H.pickBreeds, drawPup = H.drawPup, drawEmoji = H.drawEmoji, rrect = H.rrect;
  var addBurst = H.addBurst, addConfetti = H.addConfetti, addRing = H.addRing, addSplat = H.addSplat;
  var triggerFlash = H.triggerFlash, addFloat = H.addFloat, stepJuice = H.stepJuice;
  var drawSplats = H.drawSplats, drawAmbientSparkles = H.drawAmbientSparkles;
  var drawFeverAura = H.drawFeverAura, drawJuice = H.drawJuice, applyShake = H.applyShake;
  var canvasPt = H.canvasPt, heartsStr = H.heartsStr, openArcadeModal = H.openArcadeModal, setHud = H.setHud, setProgress = H.setProgress;

  function segCircleHit(x1, y1, x2, y2, cx, cy, r) {
    var dx = x2 - x1, dy = y2 - y1, len2 = dx * dx + dy * dy;
    var t = len2 > 0.001 ? clamp(((cx - x1) * dx + (cy - y1) * dy) / len2, 0, 1) : 0;
    return Math.hypot(cx - (x1 + t * dx), cy - (y1 + t * dy)) <= r;
  }

  // ============================================================================================
  // 5. KITCHEN — 🔪 CHEF NINJA: SLICING FRENZY (360x460 · Wall Juice Splats + Katana Sparks!)
  // ============================================================================================
  var CHOP_CFG = {
    easy:   { goal: 16, time: 24, spawn: 0.72, bombP: 0.14, cash: 65,  hearts: 4,  rep: 0.12, shave: 950,  fine: 25,  failRep: -0.10, moodDrop: 8 },
    medium: { goal: 22, time: 25, spawn: 0.58, bombP: 0.18, cash: 110, hearts: 6,  rep: 0.18, shave: 1650, fine: 50,  failRep: -0.18, moodDrop: 12 },
    hard:   { goal: 28, time: 26, spawn: 0.48, bombP: 0.22, cash: 185, hearts: 9,  rep: 0.26, shave: 2800, fine: 85,  failRep: -0.26, moodDrop: 16 },
    expert: { goal: 35, time: 26, spawn: 0.40, bombP: 0.26, cash: 295, hearts: 15, rep: 0.38, shave: 4600, fine: 135, failRep: -0.36, moodDrop: 22 },
  };
  var NINJA_FOODS = [
    { ico: '🥕', col: '#ff7043' }, { ico: '🥩', col: '#ef5350' }, { ico: '🐟', col: '#4fc3f7' },
    { ico: '🎃', col: '#ffa726' }, { ico: '🍎', col: '#e53935' }, { ico: '🍗', col: '#d48b4b' },
  ];

  MINIGAMES.register('mama_chop', {
    icon: '🔪',
    title: 'Chef Ninja: Slicing Frenzy',
    warn: '👩‍🍳 Cooking Mama: Chef Ninja Slicing in {s}…',
    area: 'kitchen',
    customTimer: true,
    noTimer: true,
    start: function (diff, api) {
      var cfg = CHOP_CFG[diff.id];
      var a = {
        kind: 'mama_chop', diff: diff, cfg: cfg, cw: CW, ch: CH,
        score: 0, lives: 3, maxLives: 3, slowT: 0, spawnT: 0.22,
        items: [], halves: [], trail: [], slashing: false, lastPt: null, swipeHits: 0,
        parts: [], floats: [], rings: [], splats: [], confetti: [], shake: 0,
        timeLeft: 99, maxTime: 99, finished: false,
      };
      api.setActive(a);
      openArcadeModal(
        '🔪 Chef Ninja Slicing', api.diffPill(diff), '0 / ' + cfg.goal, '♾️ 3 Hearts',
        heartsStr(3, 3), '✨ Multi-Slice Bonus', '⭐ Gold = Slow-Mo',
        '<b>No timer!</b> Swipe through ' + cfg.goal + ' flying ingredients — dodge <b>💣 Bombs</b> &amp; <b>🐾 Paws</b>!'
      );
      var cv = document.getElementById('mgCanvas');
      if (cv) {
        cv.addEventListener('pointerdown', function (ev) {
          if (!a || a.finished) return;
          if (typeof initAudio === 'function') initAudio();
          a.slashing = true; a.swipeHits = 0;
          var p = canvasPt(cv, ev, CW, CH); a.lastPt = p;
          a.trail.push({ x: p.x, y: p.y, life: 0.24 });
          try { cv.setPointerCapture(ev.pointerId); } catch (e) {}
        });
        cv.addEventListener('pointermove', function (ev) {
          if (!a || a.finished || !a.slashing) return;
          var p = canvasPt(cv, ev, CW, CH);
          a.trail.push({ x: p.x, y: p.y, life: 0.24 });
          if (a.trail.length > 20) a.trail.shift();
          if (Math.random() < 0.35) addBurst(a, p.x, p.y, '#fff59d', 1);
          if (a.lastPt) {
            var x1 = a.lastPt.x, y1 = a.lastPt.y, x2 = p.x, y2 = p.y;
            for (var i = a.items.length - 1; i >= 0; i--) {
              var it = a.items[i]; if (it.sliced) continue;
              if (segCircleHit(x1, y1, x2, y2, it.x, it.y, it.r + 12)) {
                it.sliced = true;
                if (it.hazard) {
                  a.lives--; a.shake = 0.4; triggerFlash(a, '#ff5252', 0.4);
                  addRing(a, it.x, it.y, '#ff5252', 74, 5);
                  if (typeof sfx === 'function') sfx('error');
                  addBurst(a, it.x, it.y, '#ef5350', 16, '💥');
                  addFloat(a, it.x, it.y - 16, it.ico === '💣' ? '💥 BOOM! -1❤️' : '🐾 OUCH! -1❤️', '#ff7b72', true);
                  setHud(heartsStr(a.lives, a.maxLives), '⚠️ Watch out!', null, null);
                  if (a.lives <= 0) {
                    api.finish(false, {
                      headline: 'Kitchen Mishap!', detail: 'Sliced ' + a.score + ' / ' + cfg.goal + ' ingredients before hitting 3 hazards!',
                      fine: cfg.fine, fineLabel: 'Kitchen First-Aid', moodDrop: cfg.moodDrop, rep: cfg.failRep, failRepMsg: '🔪 Sliced hazards in Chef Ninja!',
                    });
                    return;
                  }
                } else {
                  a.swipeHits++;
                  var pts = (it.gold ? 3 : 1) + (a.swipeHits >= 2 ? 1 : 0);
                  a.score += pts;
                  addSplat(a, it.x, it.y, it.col, rand(16, 26));
                  addRing(a, it.x, it.y, it.gold ? '#ffeb3b' : '#ffffff', it.gold ? 72 : 44, 4);
                  if (it.gold) {
                    a.slowT = 3.5; triggerFlash(a, '#4fc3f7', 0.3); addConfetti(a, it.x, it.y, 18);
                    addFloat(a, it.x, it.y - 22, '⭐ SLOW-MO +3!', '#ffeb3b', true);
                  } else if (a.swipeHits >= 2) {
                    a.shake = 0.16; addConfetti(a, it.x, it.y, 12);
                    addFloat(a, it.x, it.y - 18, '⚡ x' + a.swipeHits + ' COMBO +' + pts + '!', '#ffeb3b', true);
                  } else {
                    addFloat(a, it.x, it.y - 14, '+1', '#7ef27a');
                  }
                  api.playNote(520 + Math.min(10, a.swipeHits) * 90, 0.08, 0.2);
                  addBurst(a, it.x, it.y, it.col, 12);
                  a.halves.push({ x: it.x - 8, y: it.y, vx: it.vx - 85, vy: it.vy - 45, rot: it.rot, vr: -8, ico: it.ico, side: -1, life: 1.0 });
                  a.halves.push({ x: it.x + 8, y: it.y, vx: it.vx + 85, vy: it.vy - 45, rot: it.rot, vr: 8, ico: it.ico, side: 1, life: 1.0 });
                  setHud(heartsStr(a.lives, a.maxLives), a.slowT > 0 ? '⭐ SLOW-MO!' : '🔪 Combo x' + a.swipeHits, '🍽️ Sliced ' + a.score, a.score + ' / ' + cfg.goal);
                  setProgress(a.score, cfg.goal);
                  if (a.score >= cfg.goal) {
                    addConfetti(a, CW / 2, CH / 2, 34);
                    api.finish(true, {
                      headline: 'Master Chef Ninja!', detail: 'Sliced ' + a.score + ' gourmet ingredients in mid-air!',
                      cash: cfg.cash, hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave, xp: 18 + cfg.hearts * 2, shortTag: 'Chef Ninja!',
                    });
                    return;
                  }
                }
              }
            }
          }
          a.lastPt = p;
        });
        function endSlash() { a.slashing = false; a.lastPt = null; a.swipeHits = 0; }
        cv.addEventListener('pointerup', endSlash);
        cv.addEventListener('pointercancel', endSlash);
      }
    },
    tick: function (a, dt, api) {
      var cfg = a.cfg;
      stepJuice(a, dt);
      a.slowT = Math.max(0, a.slowT - dt);
      var simDt = dt * (a.slowT > 0 ? 0.52 : 1.0);
      a.spawnT -= dt;
      if (a.spawnT <= 0) {
        a.spawnT = cfg.spawn * rand(0.76, 1.14);
        var burstN = Math.random() < 0.52 ? 2 : 1;
        for (var b = 0; b < burstN; b++) {
          var r = Math.random(), isHaz = r < cfg.bombP, isGold = !isHaz && r > 0.89, f = pick(NINJA_FOODS);
          var sx = rand(56, CW - 56);
          a.items.push({
            x: sx, y: CH + 26,
            vx: (CW / 2 - sx) * rand(0.4, 0.9) + rand(-40, 40),
            vy: -rand(455, 555),
            rot: rand(0, 6.28), vr: rand(-5, 5), r: 25,
            ico: isHaz ? (Math.random() < 0.6 ? '💣' : '🐾') : isGold ? '⭐' : f.ico,
            col: isHaz ? '#424242' : isGold ? '#ffeb3b' : f.col,
            hazard: isHaz, gold: isGold, sliced: false,
          });
        }
      }
      for (var i = a.items.length - 1; i >= 0; i--) {
        var it = a.items[i];
        it.vy += 450 * simDt; it.x += it.vx * simDt; it.y += it.vy * simDt; it.rot += it.vr * simDt;
        if (it.sliced || it.y > CH + 52) a.items.splice(i, 1);
      }
      for (var hi = a.halves.length - 1; hi >= 0; hi--) {
        var h = a.halves[hi];
        h.vy += 490 * simDt; h.x += h.vx * simDt; h.y += h.vy * simDt; h.rot += h.vr * simDt; h.life -= dt;
        if (h.life <= 0) a.halves.splice(hi, 1);
      }
      for (var ti = a.trail.length - 1; ti >= 0; ti--) { a.trail[ti].life -= dt; if (a.trail[ti].life <= 0) a.trail.splice(ti, 1); }

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var ctx = cv.getContext('2d'), t = a._animT || 0;
        ctx.save(); ctx.scale(2, 2); applyShake(ctx, a);
        var bg = ctx.createLinearGradient(0, 0, 0, CH);
        bg.addColorStop(0, a.slowT > 0 ? '#1a237e' : '#633c1b');
        bg.addColorStop(1, a.slowT > 0 ? '#0d133d' : '#331c0b');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, CW, CH);
        ctx.strokeStyle = 'rgba(255,220,160,0.09)'; ctx.lineWidth = 2;
        for (var y = 30; y < CH; y += 38) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(CW, y); ctx.stroke(); }
        drawSplats(ctx, a);
        drawAmbientSparkles(ctx, CW, CH, t, a.slowT > 0 ? 'rgba(129,212,250,0.45)' : 'rgba(255,235,170,0.22)');
        drawEmoji(ctx, '👩‍🍳', 38, 40, 38);
        ctx.fillStyle = 'rgba(255,244,210,0.85)'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'left';
        ctx.fillText(a.slowT > 0 ? '⭐ GOLDEN SLOW-MO ACTIVE!' : 'SLICE MID-AIR VEGGIES! DODGE 💣🐾', 64, 40);

        a.halves.forEach(function (h) {
          ctx.save(); ctx.globalAlpha = clamp(h.life * 1.4, 0, 1);
          ctx.translate(h.x, h.y); ctx.rotate(h.rot);
          ctx.beginPath();
          if (h.side < 0) ctx.rect(-28, -28, 28, 56); else ctx.rect(0, -28, 28, 56);
          ctx.clip();
          drawEmoji(ctx, h.ico, 0, 0, 42);
          ctx.restore();
        });
        a.items.forEach(function (it) {
          ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.rot);
          if (it.hazard) {
            ctx.fillStyle = 'rgba(244,67,54,0.4)'; ctx.beginPath(); ctx.arc(0, 0, it.r + 6 + Math.sin(t * 14) * 2, 0, Math.PI * 2); ctx.fill();
          } else if (it.gold) {
            ctx.fillStyle = 'rgba(255,235,59,0.48)'; ctx.beginPath(); ctx.arc(0, 0, it.r + 7 + Math.sin(t * 12) * 3, 0, Math.PI * 2); ctx.fill();
          }
          drawEmoji(ctx, it.ico, 0, 0, 44);
          ctx.restore();
        });
        if (a.trail.length > 1) {
          ctx.lineCap = 'round'; ctx.lineJoin = 'round';
          for (var k = 1; k < a.trail.length; k++) {
            var p0 = a.trail[k - 1], p1 = a.trail[k], w = (k / a.trail.length) * 10;
            ctx.strokeStyle = 'rgba(255,235,59,' + (p1.life * 3.8).toFixed(2) + ')'; ctx.lineWidth = w + 4;
            ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
            ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(2, w * 0.6);
            ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
          }
        }
        drawFeverAura(ctx, CW, CH, t, a.slowT > 0, 'rgba(79,195,247,0.55)');
        drawJuice(ctx, a, CW, CH);
        if (api.stage) api.stage.drawCanvasOverlay(ctx, a, CW, CH);
        ctx.restore();
      }
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Dinner Rush Missed!', detail: 'Sliced ' + a.score + ' / ' + cfg.goal + ' ingredients!',
          fine: cfg.fine, fineLabel: 'Takeout Kibble', moodDrop: cfg.moodDrop, rep: cfg.failRep, failRepMsg: '🔪 Chef Ninja timed out!',
        });
      }
    },
  });

  // ============================================================================================
  // 6. KITCHEN — 🥞 SKILLET TOSS & PLATE-CATCH (360x460 · Burner Flames, Steam & Bouncy Stack!)
  // ============================================================================================
  var FLIP_CFG = {
    easy:   { goal: 6,  pans: 3, time: 24, cookSpd: 34, plateSpd: 78,  cash: 65,  hearts: 4,  rep: 0.12, shave: 950,  fine: 25,  failRep: -0.10, poops: 2 },
    medium: { goal: 8,  pans: 3, time: 25, cookSpd: 42, plateSpd: 102, cash: 110, hearts: 6,  rep: 0.18, shave: 1650, fine: 50,  failRep: -0.18, poops: 3 },
    hard:   { goal: 10, pans: 4, time: 26, cookSpd: 50, plateSpd: 124, cash: 185, hearts: 9,  rep: 0.26, shave: 2800, fine: 85,  failRep: -0.26, poops: 4 },
    expert: { goal: 12, pans: 4, time: 26, cookSpd: 58, plateSpd: 148, cash: 295, hearts: 15, rep: 0.38, shave: 4600, fine: 135, failRep: -0.36, poops: 5 },
  };

  MINIGAMES.register('mama_flip', {
    icon: '🥞',
    title: 'Skillet Toss & Plate-Catch',
    warn: '👩‍🍳 Cooking Mama: Skillet Toss & Catch in {s}…',
    area: 'kitchen',
    start: function (diff, api) {
      var cfg = FLIP_CFG[diff.id];
      var skillets = [];
      var pad = cfg.pans === 4 ? 48 : 64, step = (CW - pad * 2) / Math.max(1, cfg.pans - 1);
      for (var i = 0; i < cfg.pans; i++) {
        skillets.push({ x: pad + i * step, y: CH - 102, r: cfg.pans === 4 ? 35 : 40, prog: i * 22, rate: rand(0.86, 1.16), lift: 0, shakeT: 0 });
      }
      var a = {
        kind: 'mama_flip', diff: diff, cfg: cfg, cw: CW, ch: CH,
        flipped: 0, lives: 3, maxLives: 3, puplist: pickBreeds(3),
        plateX: CW / 2, plateY: 124, plateDir: 1, plateW: 86, stackBounce: 0, pupHop: 0,
        skillets: skillets, flying: [], steam: [], drag: null, dragPlate: false,
        parts: [], floats: [], rings: [], confetti: [], shake: 0,
        timeLeft: cfg.time, maxTime: cfg.time, finished: false,
      };
      api.setActive(a);
      openArcadeModal(
        '🥞 Skillet Toss & Catch', api.diffPill(diff), '0 / ' + cfg.goal, cfg.time,
        heartsStr(3, 3), '🎯 Aim at Moving Plate!', '🔥 60%–86% Golden',
        '<b>⬆️ SWIPE UP &amp; AIM</b> on golden skillets to toss 360° pup-cakes onto Mama\'s sliding plate — or <b>slide the plate</b> to catch them!'
      );
      function launchCake(sk, vxBias) {
        if (!sk || a.finished) return;
        sk.lift = 1.0;
        if (sk.prog >= 60 && sk.prog <= 86) {
          var targetX = clamp(sk.x + vxBias * 1.4, 38, CW - 38);
          a.flying.push({ sx: sk.x, sy: sk.y - 12, ex: targetX, ey: a.plateY - 8, t: 0, dur: 0.72, good: true });
          addRing(a, sk.x, sk.y, '#ffeb3b', 46, 3.5);
          api.playNote(620, 0.1, 0.2);
          sk.prog = 0; sk.rate = rand(0.85, 1.18);
        } else {
          var wasHot = sk.prog > 86;
          sk.prog = 0; sk.shakeT = 0.4; a.shake = 0.22; triggerFlash(a, '#ff5252', 0.25);
          a.timeLeft = Math.max(0.2, a.timeLeft - 1.0);
          addFloat(a, sk.x, sk.y - 34, wasHot ? '🔥 BURNT! -1s' : '🥣 RAW! -1s', '#ff7b72', true);
          if (typeof sfx === 'function') sfx('error');
        }
      }
      var cv = document.getElementById('mgCanvas');
      if (cv) {
        cv.addEventListener('pointerdown', function (ev) {
          if (!a || a.finished) return;
          if (typeof initAudio === 'function') initAudio();
          var p = canvasPt(cv, ev, CW, CH);
          if (p.y < 210) { a.dragPlate = true; a.plateX = clamp(p.x, 48, CW - 48); }
          else {
            var best = null, bd = 62;
            a.skillets.forEach(function (sk) { var d = Math.hypot(p.x - sk.x, p.y - sk.y); if (d < bd) { bd = d; best = sk; } });
            if (best) a.drag = { sk: best, sx: p.x, sy: p.y, cx: p.x, cy: p.y, fired: false };
          }
          try { cv.setPointerCapture(ev.pointerId); } catch (e) {}
        });
        cv.addEventListener('pointermove', function (ev) {
          if (!a || a.finished) return;
          var p = canvasPt(cv, ev, CW, CH);
          if (a.dragPlate) { a.plateX = clamp(p.x, 48, CW - 48); return; }
          if (a.drag && !a.drag.fired) {
            a.drag.cx = p.x; a.drag.cy = p.y;
            if (p.y - a.drag.sy <= -24) { a.drag.fired = true; launchCake(a.drag.sk, p.x - a.drag.sx); }
          }
        });
        cv.addEventListener('pointerup', function (ev) {
          if (!a) return;
          if (a.drag && !a.drag.fired) { var p = canvasPt(cv, ev, CW, CH); if (p.y - a.drag.sy <= -18) launchCake(a.drag.sk, p.x - a.drag.sx); }
          a.drag = null; a.dragPlate = false;
        });
        cv.addEventListener('pointercancel', function () { a.drag = null; a.dragPlate = false; });
      }
    },
    tick: function (a, dt, api) {
      var cfg = a.cfg;
      stepJuice(a, dt);
      a.stackBounce = Math.max(0, a.stackBounce - dt * 4);
      a.pupHop = Math.max(0, a.pupHop - dt * 3);
      if (!a.dragPlate) {
        a.plateX += a.plateDir * cfg.plateSpd * dt;
        if (a.plateX > CW - 52) { a.plateX = CW - 52; a.plateDir = -1; }
        if (a.plateX < 52) { a.plateX = 52; a.plateDir = 1; }
      }
      a.skillets.forEach(function (sk) {
        sk.prog += cfg.cookSpd * sk.rate * dt; sk.lift = Math.max(0, sk.lift - dt * 4); sk.shakeT = Math.max(0, sk.shakeT - dt);
        if (sk.prog > 40 && Math.random() < dt * (sk.prog > 84 ? 10 : 4) && a.steam.length < 30) {
          a.steam.push({ x: sk.x + rand(-18, 18), y: sk.y - 10, vy: -rand(28, 56), r: rand(5, 11), dark: sk.prog > 84, life: 0.9 });
        }
        if (sk.prog >= 100) {
          sk.prog = 0; sk.rate = rand(0.85, 1.18); sk.shakeT = 0.45; a.shake = 0.25;
          a.timeLeft = Math.max(0.2, a.timeLeft - 1.5);
          addFloat(a, sk.x, sk.y - 34, '🔥 SMOKED! -1.5s', '#ff7b72', true);
          if (typeof sfx === 'function') sfx('error');
        }
      });
      for (var si = a.steam.length - 1; si >= 0; si--) {
        a.steam[si].y += a.steam[si].vy * dt; a.steam[si].r += dt * 7; a.steam[si].life -= dt;
        if (a.steam[si].life <= 0) a.steam.splice(si, 1);
      }
      for (var fi = a.flying.length - 1; fi >= 0; fi--) {
        var fl = a.flying[fi]; fl.t += dt;
        if (fl.t >= fl.dur) {
          if (Math.abs(fl.ex - a.plateX) <= a.plateW / 2 + 20) {
            a.flipped++; a.stackBounce = 1.0; a.pupHop = 1.0;
            api.playNote(680 + a.flipped * 45, 0.12, 0.22);
            addBurst(a, a.plateX, a.plateY - 10, '#ffeb3b', 14, '✨');
            addRing(a, a.plateX, a.plateY - 8, '#ffeb3b', 52, 4);
            addConfetti(a, a.plateX, a.plateY - 14, 12);
            addFloat(a, a.plateX, a.plateY - 32, '🥞 STACKED! ' + a.flipped + '/' + cfg.goal, '#7ef27a', true);
            setHud(heartsStr(a.lives, a.maxLives), '🥞 Stack: ' + a.flipped, '😋 Pups Happy!', a.flipped + ' / ' + cfg.goal);
            if (a.flipped >= cfg.goal) {
              api.finish(true, {
                headline: 'Master Flapjack Stack!', detail: 'Tossed & caught all ' + cfg.goal + ' golden pup-cakes!',
                cash: cfg.cash, hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave, xp: 18 + cfg.hearts * 2, shortTag: 'Flapjack Pro!',
              });
              return;
            }
          } else {
            a.lives--; a.shake = 0.32; triggerFlash(a, '#ff5252', 0.28);
            addFloat(a, fl.ex, a.plateY, '💨 MISSED PLATE! -1❤️', '#ff7b72', true);
            if (typeof sfx === 'function') sfx('error');
            setHud(heartsStr(a.lives, a.maxLives), 'Slide plate to catch!', null, null);
            if (a.lives <= 0) {
              api.finish(false, {
                headline: 'Dropped Too Many Cakes!', detail: 'Stacked ' + a.flipped + ' / ' + cfg.goal + ' pup-cakes!',
                fine: cfg.fine, fineLabel: 'Floor Mop', spawnPoops: cfg.poops, rep: cfg.failRep, failRepMsg: '🥞 Dropped pup-cakes!',
              });
              return;
            }
          }
          a.flying.splice(fi, 1);
        }
      }

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var ctx = cv.getContext('2d'), t = a._animT || 0;
        ctx.save(); ctx.scale(2, 2); applyShake(ctx, a);
        ctx.fillStyle = '#fff3e0'; ctx.fillRect(0, 0, CW, 178);
        ctx.fillStyle = '#546e7a'; ctx.fillRect(0, 178, CW, CH - 178);
        ctx.fillStyle = '#37474f'; ctx.fillRect(0, 174, CW, 7);

        var hopY = Math.sin(a.pupHop * Math.PI) * 14;
        a.puplist.forEach(function (pup, pi) {
          drawPup(ctx, pup, 76 + pi * 104, 58 - hopY + Math.sin(t * 4.5 + pi) * 3, 52, 'excited');
        });
        ctx.fillStyle = '#a1887f'; ctx.fillRect(10, a.plateY + 8, CW - 20, 10);

        ctx.save(); ctx.translate(a.plateX, a.plateY + 4);
        var bScX = 1 + Math.sin(a.stackBounce * Math.PI) * 0.16, bScY = 1 - Math.sin(a.stackBounce * Math.PI) * 0.14;
        ctx.scale(bScX, bScY);
        ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#90a4ae'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.ellipse(0, 0, a.plateW / 2, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        var stN = Math.min(8, a.flipped);
        for (var st = 0; st < stN; st++) {
          ctx.fillStyle = '#e69d35'; ctx.strokeStyle = '#8d5524'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.ellipse(0, -4 - st * 5.2, 26, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        ctx.restore();
        ctx.fillStyle = '#3e2723'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('◀ SLIDE PLATE ▶', a.plateX, a.plateY + 30);

        a.skillets.forEach(function (sk, si) {
          var gold = sk.prog >= 60 && sk.prog <= 86, hot = sk.prog > 86;
          var sx = sk.x + (sk.shakeT > 0 ? Math.sin(t * 50) * 5 : 0), sy = sk.y - sk.lift * 20;
          // Flickering stove flames beneath skillet
          for (var flm = 0; flm < 8; flm++) {
            var fa = (flm / 8) * Math.PI * 2 + t * 2;
            var fr = sk.r + 5 + Math.sin(t * 18 + flm + si) * 3;
            ctx.fillStyle = hot ? 'rgba(255,82,82,0.72)' : gold ? 'rgba(255,213,79,0.7)' : 'rgba(66,165,245,0.55)';
            ctx.beginPath(); ctx.arc(sk.x + Math.cos(fa) * fr, sk.y + 4 + Math.sin(fa) * fr, 5, 0, Math.PI * 2); ctx.fill();
          }
          ctx.fillStyle = '#263238'; ctx.fillRect(sx - 6, sy + sk.r - 4, 12, 28);
          ctx.fillStyle = '#37474f'; ctx.strokeStyle = gold ? '#ffeb3b' : hot ? '#ff5252' : '#1c2428'; ctx.lineWidth = gold || hot ? 3.5 : 2.2;
          ctx.beginPath(); ctx.arc(sx, sy, sk.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = hot ? '#5d2614' : gold ? '#e8a23c' : '#f7e5b7';
          ctx.beginPath(); ctx.arc(sx, sy, sk.r - 9, 0, Math.PI * 2); ctx.fill();
          drawEmoji(ctx, hot ? '🔥' : gold ? '🥞' : '🥣', sx, sy, gold ? 30 : 25);
          if (gold) {
            ctx.fillStyle = '#ffeb3b'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
            ctx.fillText('⬆️ FLIP!', sx, sy - sk.r - 14 - Math.abs(Math.sin(t * 11)) * 7);
          }
          var bw = sk.r * 1.9, bx = sk.x - bw / 2, by = sk.y + sk.r + 22;
          ctx.fillStyle = '#1c2428'; ctx.fillRect(bx, by, bw, 11);
          ctx.fillStyle = 'rgba(255,235,59,0.35)'; ctx.fillRect(bx + bw * 0.60, by, bw * 0.26, 11);
          ctx.fillStyle = hot ? '#ef5350' : gold ? '#4caf50' : '#ffb300';
          ctx.fillRect(bx + 1, by + 1, Math.min(1, sk.prog / 100) * (bw - 2), 9);
        });

        // Rising steam & smoke clouds
        a.steam.forEach(function (st) {
          ctx.fillStyle = st.dark ? 'rgba(60,60,60,' + (st.life * 0.5).toFixed(2) + ')' : 'rgba(255,255,255,' + (st.life * 0.35).toFixed(2) + ')';
          ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2); ctx.fill();
        });

        if (a.drag && !a.drag.fired) {
          ctx.strokeStyle = '#ffeb3b'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(a.drag.sx, a.drag.sy); ctx.lineTo(a.drag.cx, a.drag.cy); ctx.stroke();
        }
        a.flying.forEach(function (fl) {
          var p = fl.t / fl.dur, x = fl.sx + (fl.ex - fl.sx) * p;
          var y = fl.sy + (fl.ey - fl.sy) * p - Math.sin(p * Math.PI) * 130;
          ctx.save(); ctx.translate(x, y); ctx.rotate(p * Math.PI * 5);
          var sc = 1 + Math.sin(p * Math.PI) * 0.65; ctx.scale(sc, sc);
          drawEmoji(ctx, '🥞', 0, 0, 30);
          ctx.restore();
        });
        drawJuice(ctx, a, CW, CH);
        if (api.stage) api.stage.drawCanvasOverlay(ctx, a, CW, CH);
        ctx.restore();
      }
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Kitchen Timer Expired!', detail: 'Stacked ' + a.flipped + ' / ' + cfg.goal + ' golden pup-cakes!',
          fine: cfg.fine, fineLabel: 'Skillet Scrub', spawnPoops: cfg.poops, rep: cfg.failRep, failRepMsg: '🥞 Pup-cake orders fell behind!',
        });
      }
    },
  });

  // ============================================================================================
  // 7. KITCHEN — 🍲 MAMA'S MASTER STEW (360x460 · Swirling Whirlpool, Steam & 3-Phase Cooking!)
  // ============================================================================================
  var STEW_CFG = {
    easy:   { dishes: 2, holdReq: 2.6, time: 28, zoneW: 30, coolSpd: 26, cash: 65,  hearts: 4,  rep: 0.12, shave: 950,  fine: 25,  failRep: -0.10, moodDrop: 8 },
    medium: { dishes: 2, holdReq: 3.2, time: 28, zoneW: 24, coolSpd: 32, cash: 110, hearts: 6,  rep: 0.18, shave: 1650, fine: 50,  failRep: -0.18, moodDrop: 12 },
    hard:   { dishes: 3, holdReq: 3.2, time: 34, zoneW: 20, coolSpd: 36, cash: 185, hearts: 9,  rep: 0.26, shave: 2800, fine: 85,  failRep: -0.26, moodDrop: 16 },
    expert: { dishes: 3, holdReq: 3.6, time: 34, zoneW: 16, coolSpd: 42, cash: 295, hearts: 15, rep: 0.38, shave: 4600, fine: 135, failRep: -0.36, moodDrop: 22 },
  };
  var STEW_INGS = [
    { id: 'carrot', ico: '🥕', name: 'Carrot' }, { id: 'beef', ico: '🥩', name: 'Beef' },
    { id: 'salmon', ico: '🐟', name: 'Salmon' }, { id: 'pump', ico: '🎃', name: 'Pumpkin' },
  ];

  MINIGAMES.register('mama_stir', {
    icon: '🍲',
    title: 'Mama\'s Master Stew',
    warn: '👩‍🍳 Cooking Mama: Master Stew Simulator in {s}…',
    area: 'kitchen',
    start: function (diff, api) {
      var cfg = STEW_CFG[diff.id];
      var potX = 140, potY = 292, potR = 96;
      var a = {
        kind: 'mama_stir', diff: diff, cfg: cfg, cw: CW, ch: CH,
        potX: potX, potY: potY, potR: potR, dishIdx: 0, phase: 0,
        reqIngs: [], inPot: [], dragIng: null, bubbles: [],
        heat: 52, zoneC: 54, holdT: 0, phaseT: 0, ladleAng: 0, swirlVel: 0, stirring: false, lastAng: null, stirAcc: 0, noteCd: 0,
        rings: [], shaker: { x: 180, y: 120, active: false },
        parts: [], floats: [], ringsFx: [], confetti: [], shake: 0,
        timeLeft: cfg.time, maxTime: cfg.time, finished: false,
      };
      api.setActive(a);

      function setupDish() {
        a.phase = 0; a.inPot = []; a.dragIng = null; a.holdT = 0; a.heat = 52;
        var sh = STEW_INGS.slice().sort(function () { return Math.random() - 0.5; });
        a.reqIngs = [sh[0], sh[1]];
        a.rings = [
          { x: potX - 38, y: potY - 28, done: false },
          { x: potX + 38, y: potY - 14, done: false },
          { x: potX,      y: potY + 38, done: false },
        ];
        setHud('🍲 Dish ' + (a.dishIdx + 1) + '/' + cfg.dishes, 'Step 1: Drag ' + a.reqIngs[0].ico + ' & ' + a.reqIngs[1].ico + ' into pot!', '1️⃣ PREP', a.dishIdx + ' / ' + cfg.dishes);
      }
      openArcadeModal(
        '🍲 Mama\'s Master Stew', api.diffPill(diff), '0 / ' + cfg.dishes, cfg.time,
        '🍲 Dish 1/' + cfg.dishes, 'Step 1: Drop Ingredients!', '1️⃣ PREP',
        '<b>3-Phase Cooking!</b> 1️⃣ Drag veggies into pot → 2️⃣ <b>Swirl in circles</b> to simmer → 3️⃣ Drag 🧂 shaker over all 3 spice rings!'
      );
      setupDish();

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        cv.addEventListener('pointerdown', function (ev) {
          if (!a || a.finished) return;
          if (typeof initAudio === 'function') initAudio();
          var p = canvasPt(cv, ev, CW, CH);
          if (a.phase === 0) {
            for (var i = 0; i < STEW_INGS.length; i++) {
              var bx = 48 + i * 88, by = 64;
              if (Math.hypot(p.x - bx, p.y - by) <= 38) { a.dragIng = { ing: STEW_INGS[i], x: p.x, y: p.y }; break; }
            }
          } else if (a.phase === 1) {
            a.stirring = true; a.lastAng = Math.atan2(p.y - potY, p.x - potX); a.ladleAng = a.lastAng;
          } else if (a.phase === 2) {
            a.shaker.active = true; a.shaker.x = p.x; a.shaker.y = p.y;
          }
          try { cv.setPointerCapture(ev.pointerId); } catch (e) {}
        });
        cv.addEventListener('pointermove', function (ev) {
          if (!a || a.finished) return;
          var p = canvasPt(cv, ev, CW, CH);
          if (a.phase === 0 && a.dragIng) { a.dragIng.x = p.x; a.dragIng.y = p.y; }
          else if (a.phase === 1 && a.stirring) {
            if (Math.hypot(p.x - potX, p.y - potY) < 12) return;
            var ang = Math.atan2(p.y - potY, p.x - potX);
            if (a.lastAng !== null) {
              var da = ang - a.lastAng;
              while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
              var mag = Math.min(0.65, Math.abs(da));
              if (mag > 0.015) {
                a.ladleAng = ang; a.swirlVel = clamp(a.swirlVel * 0.65 + (da >= 0 ? 1 : -1) * mag * 15, -9, 9);
                a.heat = Math.min(98, a.heat + mag * 17); a.stirAcc += mag;
                if (a.stirAcc >= 1.3 && a.noteCd <= 0) { a.stirAcc = 0; a.noteCd = 0.22; api.playNote(460 + Math.round(a.heat * 3), 0.07, 0.16); }
              }
            }
            a.lastAng = ang;
          } else if (a.phase === 2 && a.shaker.active) {
            a.shaker.x = p.x; a.shaker.y = p.y;
            addBurst(a, p.x, p.y + 12, '#fff9c4', 2);
            var allDone = true;
            a.rings.forEach(function (rg) {
              if (!rg.done && Math.hypot(p.x - rg.x, p.y - rg.y) <= 28) {
                rg.done = true; api.playNote(720, 0.09, 0.2);
                addBurst(a, rg.x, rg.y, '#ffeb3b', 12, '✨'); addRing(a, rg.x, rg.y, '#ffeb3b', 42, 3.5);
              }
              if (!rg.done) allDone = false;
            });
            if (allDone) {
              a.dishIdx++; api.playNote(880, 0.16, 0.25);
              addConfetti(a, potX, potY, 22); triggerFlash(a, '#ffeb3b', 0.26);
              addFloat(a, potX, potY - 30, '🌟 GOURMET STEW!', '#ffeb3b', true);
              if (a.dishIdx >= cfg.dishes) {
                api.finish(true, {
                  headline: 'Michelin Star Puppy Stew!', detail: 'Prepped, swirled & seasoned all ' + cfg.dishes + ' stew courses!',
                  cash: cfg.cash, hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave, xp: 18 + cfg.hearts * 2, shortTag: 'Master Stew!',
                });
              } else setupDish();
            }
          }
        });
        function endPtr() {
          if (!a) return;
          if (a.phase === 0 && a.dragIng) {
            if (Math.hypot(a.dragIng.x - potX, a.dragIng.y - potY) <= potR + 16) {
              var matchIdx = a.reqIngs.findIndex(function (q) { return q.id === a.dragIng.ing.id; });
              if (matchIdx >= 0) {
                a.inPot.push({ ico: a.dragIng.ing.ico, r: rand(26, 60), a: rand(0, 6.28) });
                a.reqIngs.splice(matchIdx, 1);
                api.playNote(580 + a.inPot.length * 80, 0.1, 0.2);
                addBurst(a, potX, potY, '#ffb74d', 12); addRing(a, potX, potY, '#fff59d', 74, 4);
                addFloat(a, potX, potY - 22, 'SPLASH! +1', '#7ef27a', true);
                if (a.reqIngs.length === 0) {
                  a.phase = 1;
                  addFloat(a, potX, potY - 40, '↻ NOW SWIRL IN CIRCLES!', '#ffeb3b', true);
                  setHud(null, 'Step 2: Swirl ladle in circles!', '2️⃣ SIMMER', null);
                } else setHud(null, 'Drop ' + a.reqIngs[0].ico + ' ' + a.reqIngs[0].name + ' into pot!', null, null);
              } else {
                a.timeLeft = Math.max(0.2, a.timeLeft - 1.5); a.shake = 0.24; triggerFlash(a, '#ff5252', 0.25);
                addFloat(a, potX, potY - 20, '✗ WRONG INGREDIENT! -1.5s', '#ff7b72', true);
                if (typeof sfx === 'function') sfx('error');
              }
            }
            a.dragIng = null;
          }
          a.stirring = false; a.lastAng = null; a.shaker.active = false;
        }
        cv.addEventListener('pointerup', endPtr);
        cv.addEventListener('pointercancel', endPtr);
      }
    },
    tick: function (a, dt, api) {
      var cfg = a.cfg;
      stepJuice(a, dt);
      a.noteCd = Math.max(0, a.noteCd - dt);
      a.swirlVel *= Math.pow(0.08, dt);
      a.inPot.forEach(function (v) { v.a += (0.65 + a.swirlVel * 0.55) * dt; });
      if (Math.random() < dt * (3 + a.heat * 0.1) && a.bubbles.length < 28) {
        var br = rand(12, a.potR - 18), ba = rand(0, 6.28);
        a.bubbles.push({ x: a.potX + Math.cos(ba) * br, y: a.potY + Math.sin(ba) * br, r: rand(3, 8), life: 0.75 });
      }
      for (var bi = a.bubbles.length - 1; bi >= 0; bi--) {
        a.bubbles[bi].r += dt * 5; a.bubbles[bi].life -= dt;
        if (a.bubbles[bi].life <= 0) a.bubbles.splice(bi, 1);
      }

      var z0 = a.zoneC - cfg.zoneW / 2, z1 = a.zoneC + cfg.zoneW / 2, inZone = false;
      if (a.phase === 1) {
        a.phaseT += dt * 1.4; a.zoneC = 52 + Math.sin(a.phaseT) * 20;
        a.heat = Math.max(2, a.heat - cfg.coolSpd * dt);
        z0 = a.zoneC - cfg.zoneW / 2; z1 = a.zoneC + cfg.zoneW / 2;
        inZone = a.heat >= z0 && a.heat <= z1;
        if (inZone) a.holdT = Math.min(cfg.holdReq, a.holdT + dt);
        var pct = Math.min(100, Math.round((a.holdT / cfg.holdReq) * 100));
        setHud(null, inZone ? '✨ Golden Simmer! ' + pct + '%' : (a.heat < z0 ? '❄️ Swirl faster! ↻' : '🔥 Pause to cool!'), '2️⃣ ' + pct + '%', null);
        if (a.holdT >= cfg.holdReq) {
          a.phase = 2; api.playNote(740, 0.14, 0.22); addRing(a, a.potX, a.potY, '#ffeb3b', 98, 5);
          addFloat(a, a.potX, a.potY - 36, '🧂 DRAG OVER 3 SPICE RINGS!', '#ffeb3b', true);
          setHud(null, 'Step 3: Drag 🧂 over all 3 rings!', '3️⃣ SEASON', null);
        }
      }

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var ctx = cv.getContext('2d'), t = a._animT || 0;
        ctx.save(); ctx.scale(2, 2); applyShake(ctx, a);
        ctx.fillStyle = '#3d2c24'; ctx.fillRect(0, 0, CW, CH);
        ctx.fillStyle = '#6d4c41'; ctx.fillRect(0, 0, CW, 124);
        ctx.fillStyle = '#4e342e'; ctx.fillRect(0, 120, CW, 6);

        STEW_INGS.forEach(function (ing, idx) {
          var bx = 48 + idx * 88, by = 64;
          var needed = a.phase === 0 && a.reqIngs.some(function (q) { return q.id === ing.id; });
          ctx.fillStyle = needed ? '#fff59d' : '#d7ccc8';
          ctx.strokeStyle = needed ? '#ffeb3b' : '#5d4037'; ctx.lineWidth = needed ? 3.5 : 2;
          ctx.beginPath(); ctx.arc(bx, by, 30, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          drawEmoji(ctx, ing.ico, bx, by, 30);
          if (needed) {
            ctx.fillStyle = '#ffeb3b'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
            ctx.fillText('DRAG ⬇️', bx, 20 + Math.sin(t * 9) * 2);
          }
        });

        // Glowing stove ring & massive bubbling cauldron
        ctx.fillStyle = inZone ? 'rgba(255,213,79,0.65)' : 'rgba(255,87,34,0.38)';
        ctx.beginPath(); ctx.arc(a.potX, a.potY, a.potR + 14 + Math.sin(t * 10) * 3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#90a4ae'; ctx.strokeStyle = '#263238'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(a.potX, a.potY, a.potR + 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = a.phase === 0 ? '#795548' : a.phase === 2 ? '#e69d35' : (inZone ? '#f59e0b' : '#b45309');
        ctx.beginPath(); ctx.arc(a.potX, a.potY, a.potR - 3, 0, Math.PI * 2); ctx.fill();

        // Swirling broth whirlpool arcs
        ctx.strokeStyle = 'rgba(255,245,210,0.28)'; ctx.lineWidth = 3.5;
        for (var sw = 0; sw < 3; sw++) {
          var sa = a.ladleAng + sw * 2.1 + t * 1.8;
          ctx.beginPath(); ctx.arc(a.potX, a.potY, 26 + sw * 24, sa, sa + 1.9); ctx.stroke();
        }
        a.bubbles.forEach(function (b) {
          ctx.strokeStyle = 'rgba(255,248,220,' + clamp(b.life, 0, 1).toFixed(2) + ')'; ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.stroke();
        });
        a.inPot.forEach(function (v) {
          drawEmoji(ctx, v.ico, a.potX + Math.cos(v.a) * v.r, a.potY + Math.sin(v.a) * v.r, 26);
        });

        if (a.phase === 1) {
          ctx.strokeStyle = 'rgba(255,235,59,0.75)'; ctx.lineWidth = 2.5; ctx.setLineDash([7, 5]);
          ctx.beginPath(); ctx.arc(a.potX, a.potY, 62, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
          var lx = a.potX + Math.cos(a.ladleAng) * 58, ly = a.potY + Math.sin(a.ladleAng) * 58;
          ctx.strokeStyle = '#c98a4b'; ctx.lineWidth = 7; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + Math.cos(a.ladleAng) * 40, ly + Math.sin(a.ladleAng) * 40); ctx.stroke();
          ctx.fillStyle = '#d7a168'; ctx.strokeStyle = '#4e2e11'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(lx, ly, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        } else if (a.phase === 2) {
          a.rings.forEach(function (rg) {
            ctx.strokeStyle = rg.done ? '#66bb6a' : '#ffeb3b'; ctx.lineWidth = 3.5;
            ctx.beginPath(); ctx.arc(rg.x, rg.y, 20 + (rg.done ? 0 : Math.sin(t * 10) * 3), 0, Math.PI * 2); ctx.stroke();
            drawEmoji(ctx, rg.done ? '✅' : '🧂', rg.x, rg.y, 19);
          });
          if (a.shaker.active) drawEmoji(ctx, '🧂', a.shaker.x, a.shaker.y - 12, 30);
        }

        // Tall Right-Side Heat Thermometer
        var tx = 286, ty = 158, tw = 34, th = 236;
        ctx.fillStyle = '#261e1a'; ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 2.5;
        ctx.fillRect(tx, ty, tw, th); ctx.strokeRect(tx, ty, tw, th);
        var zy1 = ty + th - (clamp(z1, 0, 100) / 100) * th, zy0 = ty + th - (clamp(z0, 0, 100) / 100) * th;
        ctx.fillStyle = inZone ? 'rgba(255,235,59,0.75)' : 'rgba(255,213,79,0.38)';
        ctx.fillRect(tx + 2, zy1, tw - 4, Math.max(5, zy0 - zy1));
        var hy = ty + th - (a.heat / 100) * th;
        ctx.fillStyle = a.heat > z1 ? '#ef5350' : inZone ? '#66bb6a' : '#42a5f5';
        ctx.fillRect(tx + 6, hy, tw - 12, ty + th - hy);
        ctx.fillStyle = '#fff'; ctx.fillRect(tx - 4, hy - 3, tw + 8, 6);
        ctx.fillStyle = '#ffe082'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('HEAT', tx + tw / 2, ty + th + 16);

        if (a.dragIng) drawEmoji(ctx, a.dragIng.ing.ico, a.dragIng.x, a.dragIng.y, 40);
        drawFeverAura(ctx, CW, CH, t, inZone, 'rgba(255,235,59,0.45)');
        drawJuice(ctx, a, CW, CH);
        if (api.stage) api.stage.drawCanvasOverlay(ctx, a, CW, CH);
        ctx.restore();
      }
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Stew Overcooked!', detail: 'Finished ' + a.dishIdx + ' / ' + cfg.dishes + ' stew courses!',
          fine: cfg.fine, fineLabel: 'Pot Cleanup', moodDrop: cfg.moodDrop, rep: cfg.failRep, failRepMsg: '🍲 Master Stew timed out!',
        });
      }
    },
  });

  // ============================================================================================
  // 8. KITCHEN — 🏭 KIBBLE FACTORY OVERDRIVE (360x460 · Spinning Gears, Furnace Flames & Jams!)
  // ============================================================================================
  var SORT_CFG = {
    easy:   { goal: 12, time: 24, spd: 76,  spawn: 1.15, cash: 65,  hearts: 4,  rep: 0.12, shave: 950,  fine: 25,  failRep: -0.10, moodDrop: 8 },
    medium: { goal: 16, time: 25, spd: 94,  spawn: 0.96, cash: 110, hearts: 6,  rep: 0.18, shave: 1650, fine: 50,  failRep: -0.18, moodDrop: 12 },
    hard:   { goal: 20, time: 26, spd: 112, spawn: 0.82, cash: 185, hearts: 9,  rep: 0.26, shave: 2800, fine: 85,  failRep: -0.26, moodDrop: 16 },
    expert: { goal: 24, time: 26, spd: 128, spawn: 0.70, cash: 295, hearts: 15, rep: 0.38, shave: 4600, fine: 135, failRep: -0.36, moodDrop: 22 },
  };
  var SORT_GOOD = [{ ico: '🍖', n: 'Kibble' }, { ico: '🦴', n: 'Biscuit' }, { ico: '🥕', n: 'Carrot' }, { ico: '🐟', n: 'Salmon' }];
  var SORT_BAD  = [{ ico: '🍫', n: 'Choco' }, { ico: '🍇', n: 'Grapes' }, { ico: '🧅', n: 'Onion' }, { ico: '🧦', n: 'Sock' }];

  MINIGAMES.register('kibble_sort', {
    icon: '🏭',
    title: 'Kibble Factory Overdrive',
    warn: '🏭 Kitchen Factory: Kibble Overdrive in {s}…',
    area: 'kitchen',
    customTimer: true,
    noTimer: true,
    start: function (diff, api) {
      var cfg = SORT_CFG[diff.id];
      var a = {
        kind: 'kibble_sort', diff: diff, cfg: cfg, cw: CW, ch: CH,
        score: 0, lives: 3, maxLives: 3, beltOff: 0, slowT: 0,
        items: [], drag: null, spawnT: 0.2, jam: null, jamT: 5.2,
        parts: [], floats: [], rings: [], confetti: [], shake: 0,
        timeLeft: 99, maxTime: 99, finished: false,
      };
      api.setActive(a);
      function spawnItem() {
        var r = Math.random(), kind = r < 0.17 ? 'gold' : r < 0.58 ? 'safe' : 'bad';
        var src = kind === 'gold' ? { ico: '🥩', n: 'VIP Steak' } : (kind === 'safe' ? pick(SORT_GOOD) : pick(SORT_BAD));
        a.items.push({ x: Math.random() < 0.5 ? CW / 2 - 34 : CW / 2 + 34, y: -20, vx: 0, vy: 0, kind: kind, ico: src.ico, name: src.n, r: 26, flung: false });
      }
      spawnItem(); a._spawn = spawnItem;

      openArcadeModal(
        '🏭 Kibble Factory', api.diffPill(diff), '0 / ' + cfg.goal, '♾️ 3 Hearts',
        heartsStr(3, 3), '⬅️Safe · ⬇️VIP · Trash➡️', '🔧 Watch for Jams!',
        '<b>No timer!</b> Fling ' + cfg.goal + ' snacks into the right chutes without losing 3 hearts! Tap blinking <b>🔧</b> to clear jams!'
      );
      var cv = document.getElementById('mgCanvas');
      if (cv) {
        cv.addEventListener('pointerdown', function (ev) {
          if (!a || a.finished) return;
          if (typeof initAudio === 'function') initAudio();
          var p = canvasPt(cv, ev, CW, CH);
          if (a.jam && Math.hypot(p.x - a.jam.x, p.y - a.jam.y) <= 38) {
            a.jam = null; a.score++;
            api.playNote(780, 0.1, 0.22);
            addBurst(a, p.x, p.y, '#ffeb3b', 14, '🔧'); addRing(a, p.x, p.y, '#7ef27a', 56, 4);
            addFloat(a, p.x, p.y - 18, '🔧 UNJAMMED! +1', '#7ef27a', true);
            setHud(null, 'Belt Running!', null, a.score + ' / ' + cfg.goal);
            return;
          }
          var best = null, bd = 46;
          a.items.forEach(function (it) { if (it.flung) return; var d = Math.hypot(p.x - it.x, p.y - it.y); if (d < bd) { bd = d; best = it; } });
          if (best) a.drag = { it: best, lx: p.x, ly: p.y, vx: 0, vy: 0 };
          try { cv.setPointerCapture(ev.pointerId); } catch (e) {}
        });
        cv.addEventListener('pointermove', function (ev) {
          if (!a || !a.drag || a.finished) return;
          var p = canvasPt(cv, ev, CW, CH);
          a.drag.vx = (p.x - a.drag.lx) * 18; a.drag.vy = (p.y - a.drag.ly) * 18;
          a.drag.lx = p.x; a.drag.ly = p.y;
          a.drag.it.x = clamp(p.x, 20, CW - 20); a.drag.it.y = clamp(p.y, 20, CH - 20);
        });
        function releaseDrag() {
          if (!a || !a.drag) return;
          var it = a.drag.it;
          if (Math.hypot(a.drag.vx, a.drag.vy) > 90) { it.vx = clamp(a.drag.vx, -580, 580); it.vy = clamp(a.drag.vy, -580, 580); it.flung = true; }
          a.drag = null;
        }
        cv.addEventListener('pointerup', releaseDrag);
        cv.addEventListener('pointercancel', releaseDrag);
      }
    },
    tick: function (a, dt, api) {
      var cfg = a.cfg;
      stepJuice(a, dt);
      a.slowT = Math.max(0, a.slowT - dt);
      var spd = cfg.spd * (a.slowT > 0 ? 0.52 : 1) * (a.jam ? 1.38 : 1);
      a.beltOff = (a.beltOff + spd * dt) % 28;
      a.spawnT -= dt;
      if (a.spawnT <= 0 && a.items.length < 7) { a.spawnT = cfg.spawn * rand(0.84, 1.15); a._spawn(); }
      a.jamT -= dt;
      if (a.jamT <= 0 && !a.jam) { a.jam = { x: CW / 2, y: 185 }; a.jamT = 7.2; addFloat(a, CW / 2, 160, '⚠️ BELT JAM! TAP 🔧!', '#ffeb3b', true); }
      if (a.jam && Math.random() < dt * 8) addBurst(a, a.jam.x, a.jam.y, '#ff5252', 2);

      function judge(it, bin) {
        var ok = (bin === 'left' && it.kind === 'safe') || (bin === 'right' && it.kind === 'bad') || (bin === 'gold' && it.kind === 'gold');
        if (ok) {
          var pts = it.kind === 'gold' ? 2 : 1; a.score += pts;
          if (it.kind === 'gold') { a.slowT = 3.2; triggerFlash(a, '#ffeb3b', 0.25); addConfetti(a, it.x, it.y, 14); }
          api.playNote(600 + pts * 120, 0.1, 0.22);
          addBurst(a, it.x, it.y, it.kind === 'gold' ? '#ffeb3b' : '#7ef27a', 12);
          addRing(a, it.x, it.y, it.kind === 'gold' ? '#ffeb3b' : '#7ef27a', 48, 3.5);
          addFloat(a, it.x, it.y - 14, it.kind === 'gold' ? '⭐ VIP +2 SLOW-MO!' : '✓ +1', '#7ef27a', it.kind === 'gold');
          setHud(heartsStr(a.lives, a.maxLives), a.slowT > 0 ? '⭐ SLOW-MO!' : '⬅️Safe · ⬇️VIP · Trash➡️', null, a.score + ' / ' + cfg.goal);
          setProgress(a.score, cfg.goal);
          if (a.score >= cfg.goal) {
            addConfetti(a, CW / 2, CH / 2, 30);
            api.finish(true, {
              headline: 'Factory Foreman!', detail: 'Sorted ' + a.score + ' snacks on the high-speed dual belt!',
              cash: cfg.cash, hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave, xp: 18 + cfg.hearts * 2, shortTag: 'Factory Pro!',
            });
          }
        } else {
          a.lives--; a.shake = 0.3; triggerFlash(a, '#ff5252', 0.3);
          if (typeof sfx === 'function') sfx('error');
          addFloat(a, it.x, Math.min(CH - 28, it.y), '✗ WRONG CHUTE! -1❤️', '#ff7b72', true);
          setHud(heartsStr(a.lives, a.maxLives), null, null, null);
          if (a.lives <= 0) {
            api.finish(false, {
              headline: 'Conveyor Jammed!', detail: 'Sorted ' + a.score + ' / ' + cfg.goal + ' snacks before 3 errors!',
              fine: cfg.fine, fineLabel: 'Vet Check', moodDrop: cfg.moodDrop, rep: cfg.failRep, failRepMsg: '🏭 Wrong snacks entered chutes!',
            });
          }
        }
      }

      for (var i = a.items.length - 1; i >= 0; i--) {
        var it = a.items[i], isHeld = a.drag && a.drag.it === it;
        if (!isHeld) {
          if (it.flung) {
            it.x += it.vx * dt; it.y += it.vy * dt; it.vx *= Math.pow(0.25, dt); it.vy *= Math.pow(0.25, dt);
            if (Math.hypot(it.vx, it.vy) < 40) it.flung = false;
          } else it.y += spd * dt;
        }
        if (it.x < 82) { a.items.splice(i, 1); if (isHeld) a.drag = null; judge(it, 'left'); continue; }
        if (it.x > CW - 82) { a.items.splice(i, 1); if (isHeld) a.drag = null; judge(it, 'right'); continue; }
        if (it.y > CH - 64) { a.items.splice(i, 1); if (isHeld) a.drag = null; judge(it, it.kind === 'gold' ? 'gold' : 'missed'); }
      }

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var ctx = cv.getContext('2d'), t = a._animT || 0;
        ctx.save(); ctx.scale(2, 2); applyShake(ctx, a);
        ctx.fillStyle = '#e8f5e9'; ctx.fillRect(0, 0, 84, CH);
        ctx.fillStyle = '#ffebee'; ctx.fillRect(CW - 84, 0, 84, CH);
        ctx.fillStyle = '#37474f'; ctx.fillRect(84, 0, CW - 168, CH);
        ctx.fillStyle = '#fff8e1'; ctx.fillRect(86, CH - 68, CW - 172, 68);
        ctx.strokeStyle = '#ffca28'; ctx.lineWidth = 3.5; ctx.strokeRect(86, CH - 68, CW - 172, 66);

        // Spinning factory cogwheels along belt rails!
        [68, 200, 330].forEach(function (gy, gi) {
          [86, CW - 86].forEach(function (gx) {
            ctx.save(); ctx.translate(gx, gy); ctx.rotate(t * (a.slowT > 0 ? 1.5 : 3.6) * (gi % 2 ? -1 : 1));
            ctx.fillStyle = '#78909c'; ctx.strokeStyle = '#263238'; ctx.lineWidth = 1.5;
            for (var c = 0; c < 6; c++) { ctx.rotate(Math.PI / 3); ctx.fillRect(-3, -12, 6, 24); }
            ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.restore();
          });
        });

        ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 2.5;
        for (var sy = a.beltOff; sy < CH - 70; sy += 28) { ctx.beginPath(); ctx.moveTo(88, sy); ctx.lineTo(CW - 88, sy); ctx.stroke(); }
        ctx.strokeStyle = 'rgba(255,235,59,0.32)'; ctx.setLineDash([7, 7]);
        ctx.beginPath(); ctx.moveTo(CW / 2, 0); ctx.lineTo(CW / 2, CH - 70); ctx.stroke(); ctx.setLineDash([]);

        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#2e7d32'; ctx.font = 'bold 13px sans-serif'; ctx.fillText('⬅️ SAFE', 42, 40);
        drawEmoji(ctx, '🐶', 42, 204, 38); drawEmoji(ctx, '🥣', 42, 248, 28);
        ctx.fillStyle = '#c62828'; ctx.font = 'bold 13px sans-serif'; ctx.fillText('TRASH ➡️', CW - 42, 40);
        drawEmoji(ctx, '🗑️', CW - 42, 204, 38); drawEmoji(ctx, '🔥', CW - 42, 248 + Math.sin(t * 14) * 2, 28);
        ctx.fillStyle = '#e65100'; ctx.font = 'bold 12px sans-serif'; ctx.fillText('⬇️ VIP GOLD STEAKS ⭐', CW / 2, CH - 34);

        a.items.forEach(function (it) {
          var isHeld = a.drag && a.drag.it === it;
          ctx.save(); ctx.translate(it.x, it.y);
          if (isHeld) ctx.scale(1.22, 1.22);
          ctx.fillStyle = it.kind === 'gold' ? '#fff59d' : '#fffdf5';
          ctx.strokeStyle = it.kind === 'gold' ? '#ff9800' : '#3b2a20'; ctx.lineWidth = it.kind === 'gold' ? 3.5 : 2.2;
          ctx.beginPath(); ctx.arc(0, 0, it.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          drawEmoji(ctx, it.ico, 0, -4, 28);
          ctx.fillStyle = '#3b2a20'; ctx.font = 'bold 9.5px sans-serif'; ctx.fillText(it.name, 0, 16);
          ctx.restore();
        });

        if (a.jam) {
          var pulse = 1 + Math.sin(t * 15) * 0.16;
          ctx.save(); ctx.translate(a.jam.x, a.jam.y); ctx.scale(pulse, pulse);
          ctx.fillStyle = '#d32f2f'; ctx.strokeStyle = '#ffeb3b'; ctx.lineWidth = 3.5;
          ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          drawEmoji(ctx, '🔧', 0, 0, 28);
          ctx.restore();
        }
        drawFeverAura(ctx, CW, CH, t, a.slowT > 0, 'rgba(255,235,59,0.5)');
        drawJuice(ctx, a, CW, CH);
        if (api.stage) api.stage.drawCanvasOverlay(ctx, a, CW, CH);
        ctx.restore();
      }
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Shipment Incomplete!', detail: 'Sorted ' + a.score + ' / ' + cfg.goal + ' factory items!',
          fine: cfg.fine, fineLabel: 'Spoiled Stock', moodDrop: cfg.moodDrop, rep: cfg.failRep, failRepMsg: '🏭 Factory timed out!',
        });
      }
    },
  });
})();

// ============================================================================================
// PART 3: 4 FULL-SCREEN DAYCARE YARD ACTION GAMES (360x460 + Next-Level Animations)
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
  var attachJoystick = H.attachJoystick, getJoyVec = H.getJoyVec, drawJoystick = H.drawJoystick;
  var heartsStr = H.heartsStr, openArcadeModal = H.openArcadeModal, setHud = H.setHud, setProgress = H.setProgress;

  // ============================================================================================
  // 9. YARD — 🐕 SUPER HERDING ARENA (360x460 · Paw Dust Trails, Ball Spin & Goal Confetti!)
  // ============================================================================================
  var HERD_CFG = {
    easy:   { goal: 5,  squirrels: 1, muds: 2, time: 26, cash: 65,  hearts: 4,  rep: 0.12, shave: 950,  fine: 25,  failRep: -0.10 },
    medium: { goal: 7,  squirrels: 1, muds: 3, time: 28, cash: 110, hearts: 6,  rep: 0.18, shave: 1650, fine: 50,  failRep: -0.18 },
    hard:   { goal: 9,  squirrels: 2, muds: 3, time: 30, cash: 185, hearts: 9,  rep: 0.26, shave: 2800, fine: 85,  failRep: -0.26 },
    expert: { goal: 11, squirrels: 2, muds: 4, time: 30, cash: 295, hearts: 15, rep: 0.38, shave: 4600, fine: 135, failRep: -0.36 },
  };
  var HERD_TOYS = ['⚽', '🎾', '🦴', '🧸'];

  MINIGAMES.register('poop_sweep', {
    icon: '🐕',
    title: 'Super Herding Arena',
    warn: '🐕 Yard Sports: Super Herding Arena in {s}…',
    area: 'yard',
    start: function (diff, api) {
      var cfg = HERD_CFG[diff.id];
      var a = {
        kind: 'poop_sweep', diff: diff, cfg: cfg, cw: CW, ch: CH,
        pupArt: pickBreeds(1)[0],
        dog: { x: 58, y: CH / 2, vx: 0, vy: 0, r: 22, turbo: 0 },
        target: null, goalY: CH / 2, goalH: 138, goalDir: 1, goalFlash: 0,
        scored: 0, balls: [], squirrels: [], muds: [], boost: null, boostT: 3.2, dustT: 0,
        parts: [], floats: [], rings: [], confetti: [], shake: 0,
        timeLeft: cfg.time, maxTime: cfg.time, finished: false,
      };
      api.setActive(a);
      function spawnBall() {
        a.balls.push({ x: rand(92, 240), y: rand(52, CH - 52), vx: rand(-28, 28), vy: rand(-28, 28), r: 16, rot: 0, ico: pick(HERD_TOYS) });
      }
      for (var i = 0; i < 4; i++) spawnBall();
      for (var m = 0; m < cfg.muds; m++) a.muds.push({ x: rand(100, 248), y: rand(64, CH - 64), r: 22 });
      for (var s = 0; s < cfg.squirrels; s++) a.squirrels.push({ x: 268, y: 110 + s * 220, vy: 82 * (s % 2 ? -1 : 1), stun: 0 });
      a._spawnBall = spawnBall;

      openArcadeModal(
        '🐕 Super Herding Arena', api.diffPill(diff), '0 / ' + cfg.goal, cfg.time,
        '⚽ Goals: 0', '🐿️ Squirrels: ' + cfg.squirrels, '⚡ Grab Boosts!',
        '<b>Hold &amp; drag anywhere (Joy-Con!)</b> to steer your dog in 360°! Ram toys into the moving <b>🥅 GOAL</b> while stunning goalkeeper <b>🐿️ Squirrels</b>!'
      );
      attachJoystick(document.getElementById('mgCanvas'), a);
    },
    tick: function (a, dt, api) {
      var cfg = a.cfg, dog = a.dog;
      stepJuice(a, dt);
      dog.turbo = Math.max(0, dog.turbo - dt);
      a.goalFlash = Math.max(0, a.goalFlash - dt * 2.5);
      a.goalY += a.goalDir * 56 * dt;
      if (a.goalY > CH - a.goalH / 2 - 18) { a.goalY = CH - a.goalH / 2 - 18; a.goalDir = -1; }
      if (a.goalY < a.goalH / 2 + 18) { a.goalY = a.goalH / 2 + 18; a.goalDir = 1; }

      a.boostT -= dt;
      if (a.boostT <= 0 && !a.boost) { a.boost = { x: rand(76, 236), y: rand(56, CH - 56), r: 18 }; a.boostT = 6.8; }

      var inMud = a.muds.some(function (m) { return Math.hypot(dog.x - m.x, dog.y - m.y) < m.r + 8; });
      var maxSpd = (dog.turbo > 0 ? 355 : 260) * (inMud ? 0.52 : 1.0);
      var jv = getJoyVec(a);
      if (jv.mag > 0) {
        dog.vx = jv.x * maxSpd;
        dog.vy = jv.y * maxSpd;
      } else { dog.vx *= Math.pow(0.05, dt); dog.vy *= Math.pow(0.05, dt); }
      dog.x = clamp(dog.x + dog.vx * dt, 24, CW - 58);
      dog.y = clamp(dog.y + dog.vy * dt, 24, CH - 24);

      // Running dust trail behind sprinting dog!
      a.dustT -= dt;
      if (Math.hypot(dog.vx, dog.vy) > 95 && a.dustT <= 0) {
        a.dustT = 0.08;
        addBurst(a, dog.x, dog.y + 14, dog.turbo > 0 ? '#ffeb3b' : (inMud ? '#6d4c41' : '#dcedc8'), 2);
      }

      if (a.boost && Math.hypot(dog.x - a.boost.x, dog.y - a.boost.y) < dog.r + a.boost.r) {
        dog.turbo = 4.8; a.boost = null; triggerFlash(a, '#ffeb3b', 0.24);
        addRing(a, dog.x, dog.y, '#ffeb3b', 68, 5);
        api.playNote(820, 0.14, 0.24);
        addBurst(a, dog.x, dog.y, '#ffeb3b', 14, '⚡');
        addFloat(a, dog.x, dog.y - 26, '⚡ TURBO BOOST!', '#ffeb3b', true);
      }

      a.squirrels.forEach(function (sq) {
        if (sq.stun > 0) { sq.stun -= dt; return; }
        sq.y += sq.vy * dt;
        if (sq.y < 38 || sq.y > CH - 38) sq.vy = -sq.vy;
        if (Math.hypot(dog.x - sq.x, dog.y - sq.y) < dog.r + 18) {
          sq.stun = 2.8; a.shake = 0.14;
          api.playNote(620, 0.08, 0.18);
          addRing(a, sq.x, sq.y, '#ffeb3b', 42, 3.5);
          addFloat(a, sq.x, sq.y - 18, '💨 STUNNED!', '#ffeb3b', true);
          addBurst(a, sq.x, sq.y, '#ffe082', 9);
        }
      });

      for (var i = a.balls.length - 1; i >= 0; i--) {
        var b = a.balls[i];
        var dx2 = b.x - dog.x, dy2 = b.y - dog.y, dist = Math.hypot(dx2, dy2), minD = dog.r + b.r;
        if (dist < minD && dist > 0.01) {
          var nx = dx2 / dist, ny = dy2 / dist;
          b.x = dog.x + nx * (minD + 1); b.y = dog.y + ny * (minD + 1);
          var kick = (dog.turbo > 0 ? 330 : 240) + Math.hypot(dog.vx, dog.vy) * 0.45;
          b.vx = nx * kick; b.vy = ny * kick;
          addRing(a, b.x, b.y, '#ffffff', 30, 3);
          api.playNote(460, 0.06, 0.14);
        }
        a.squirrels.forEach(function (sq) {
          if (sq.stun > 0) return;
          if (Math.hypot(b.x - sq.x, b.y - sq.y) < b.r + 18) {
            b.vx = -230; b.vy = rand(-130, 130); addRing(a, sq.x, sq.y, '#ff8a65', 34, 3);
            addFloat(a, sq.x, sq.y - 18, '🐿️ BLOCKED!', '#ff8a65');
          }
        });
        b.x += b.vx * dt; b.y += b.vy * dt;
        b.rot += Math.hypot(b.vx, b.vy) * 0.04 * dt;
        b.vx *= Math.pow(0.28, dt); b.vy *= Math.pow(0.28, dt);

        var inGoalY = Math.abs(b.y - a.goalY) <= a.goalH / 2 - 4;
        if (b.x < 20) { b.x = 20; b.vx = Math.abs(b.vx) * 0.85; }
        if (b.y < 20) { b.y = 20; b.vy = Math.abs(b.vy) * 0.85; }
        if (b.y > CH - 20) { b.y = CH - 20; b.vy = -Math.abs(b.vy) * 0.85; }
        if (!inGoalY && b.x > CW - 58) { b.x = CW - 58; b.vx = -Math.abs(b.vx) * 0.85; }

        if (inGoalY && b.x > CW - 52) {
          a.scored++; a.shake = 0.24; a.goalFlash = 1.0; triggerFlash(a, '#7ef27a', 0.25);
          api.playNote(660 + a.scored * 45, 0.14, 0.24);
          addBurst(a, CW - 32, b.y, '#ffeb3b', 16, '⚽');
          addRing(a, CW - 32, b.y, '#ffeb3b', 74, 5);
          addConfetti(a, CW - 40, b.y, 18);
          addFloat(a, CW - 92, b.y - 14, '🥅 GOAL!! ' + a.scored + '/' + cfg.goal, '#7ef27a', true);
          a.balls.splice(i, 1); a._spawnBall();
          setHud('⚽ Goals: ' + a.scored, dog.turbo > 0 ? '⚡ TURBO!' : '🐿️ Bump to stun!', null, a.scored + ' / ' + cfg.goal);
          if (a.scored >= cfg.goal) {
            api.finish(true, {
              headline: 'MVP Herding Champion!', detail: 'Scored all ' + cfg.goal + ' stadium goals!',
              cash: cfg.cash, hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave, xp: 18 + cfg.hearts * 2, shortTag: 'Herding MVP!',
            });
            return;
          }
        }
      }

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var ctx = cv.getContext('2d'), t = a._animT || 0;
        ctx.save(); ctx.scale(2, 2); applyShake(ctx, a);
        for (var st = 0; st < CW; st += 30) {
          ctx.fillStyle = ((st / 30) % 2 === 0) ? '#63a84a' : '#579a40'; ctx.fillRect(st, 0, 30, CH);
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.48)'; ctx.lineWidth = 2.2;
        ctx.strokeRect(12, 12, CW - 66, CH - 24);
        ctx.beginPath(); ctx.moveTo((CW - 54) / 2, 12); ctx.lineTo((CW - 54) / 2, CH - 12); ctx.stroke();
        ctx.beginPath(); ctx.arc((CW - 54) / 2, CH / 2, 42, 0, Math.PI * 2); ctx.stroke();

        var gy0 = a.goalY - a.goalH / 2;
        ctx.fillStyle = a.goalFlash > 0 ? 'rgba(126,242,122,0.65)' : 'rgba(255,235,59,0.28)';
        ctx.fillRect(CW - 52, gy0, 44, a.goalH);
        ctx.strokeStyle = a.goalFlash > 0 ? '#ffffff' : '#ffeb3b'; ctx.lineWidth = 3.5;
        ctx.strokeRect(CW - 52, gy0, 44, a.goalH);
        drawEmoji(ctx, '🥅', CW - 28, a.goalY, 32);

        a.muds.forEach(function (m) {
          ctx.fillStyle = '#6d4c41'; ctx.beginPath(); ctx.ellipse(m.x, m.y, m.r, m.r * 0.72, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#8d6e63'; ctx.beginPath(); ctx.ellipse(m.x - 5, m.y - 4, m.r * 0.5, m.r * 0.35, 0, 0, Math.PI * 2); ctx.fill();
        });
        if (a.boost) {
          var bp = 1 + Math.sin(t * 11) * 0.16;
          ctx.save(); ctx.translate(a.boost.x, a.boost.y); ctx.scale(bp, bp);
          ctx.fillStyle = 'rgba(255,235,59,0.5)'; ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.fill();
          drawEmoji(ctx, '⚡', 0, 0, 26);
          ctx.restore();
        }
        a.balls.forEach(function (b) {
          ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(b.x, b.y + 13, 14, 6, 0, 0, Math.PI * 2); ctx.fill();
          ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.rot); drawEmoji(ctx, b.ico, 0, 0, 28); ctx.restore();
        });
        a.squirrels.forEach(function (sq) {
          ctx.save(); if (sq.stun > 0) ctx.globalAlpha = 0.55;
          drawEmoji(ctx, '🐿️', sq.x, sq.y, 30);
          if (sq.stun > 0) {
            drawEmoji(ctx, '⭐', sq.x + Math.cos(t * 9) * 14, sq.y - 16 + Math.sin(t * 9) * 5, 13);
            drawEmoji(ctx, '⭐', sq.x - Math.cos(t * 9) * 14, sq.y - 16 - Math.sin(t * 9) * 5, 13);
          }
          ctx.restore();
        });
        if (dog.turbo > 0) {
          ctx.fillStyle = 'rgba(255,235,59,0.45)';
          ctx.beginPath(); ctx.arc(dog.x, dog.y, dog.r + 9 + Math.sin(t * 16) * 3, 0, Math.PI * 2); ctx.fill();
        }
        drawPup(ctx, a.pupArt, dog.x, dog.y, 44, dog.turbo > 0 ? 'excited' : 'happy');
        drawFeverAura(ctx, CW, CH, t, dog.turbo > 0, 'rgba(255,235,59,0.5)');
        drawJuice(ctx, a, CW, CH);
        drawJoystick(ctx, a);
        if (api.stage) api.stage.drawCanvasOverlay(ctx, a, CW, CH);
        ctx.restore();
      }
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Final Whistle!', detail: 'Scored ' + a.scored + ' / ' + cfg.goal + ' goals!',
          fine: cfg.fine, fineLabel: 'Yard Cleanup', rep: cfg.failRep, failRepMsg: '🐕 Super Herding timed out!',
        });
      }
    },
  });

  // ============================================================================================
  // 10. YARD — 🧭 PAC-PUP MAZE CHASE (360x460 · Neon Arcade Labyrinth + Scared Ghost Aura!)
  // ============================================================================================
  var PAC_CFG = {
    easy:   { ghosts: 2, ghostSpd: 68,  time: 30, cash: 65,  hearts: 4,  rep: 0.12, shave: 950,  fine: 25,  failRep: -0.10 },
    medium: { ghosts: 2, ghostSpd: 82,  time: 30, cash: 110, hearts: 6,  rep: 0.18, shave: 1650, fine: 50,  failRep: -0.18 },
    hard:   { ghosts: 3, ghostSpd: 96,  time: 32, cash: 185, hearts: 9,  rep: 0.26, shave: 2800, fine: 85,  failRep: -0.26 },
    expert: { ghosts: 3, ghostSpd: 110, time: 32, cash: 295, hearts: 15, rep: 0.38, shave: 4600, fine: 135, failRep: -0.36 },
  };
  var PAC_MAP = [
    [0,0,0,0,1,0,1,0,0,0,0],
    [0,1,1,0,0,0,0,0,1,1,0],
    [0,1,0,0,1,0,1,0,0,1,0],
    [0,0,0,1,1,0,1,1,0,0,0],
    [1,0,0,0,0,0,0,0,0,0,1],
    [0,0,1,0,1,1,1,0,1,0,0],
    [0,1,1,0,0,0,0,0,1,1,0],
    [0,0,0,0,1,0,1,0,0,0,0],
    [0,1,0,1,1,0,1,1,0,1,0],
    [0,0,0,0,0,0,0,0,0,0,0],
    [1,1,0,0,0,0,0,0,0,1,1],
  ];

  MINIGAMES.register('leash_maze', {
    icon: '🧭',
    title: 'Pac-Pup Maze Chase',
    warn: '🧭 Yard Arcade: Pac-Pup Maze Chase in {s}…',
    area: 'yard',
    customTimer: true,
    noTimer: true,
    start: function (diff, api) {
      var cfg = PAC_CFG[diff.id];
      var COLS = 11, ROWS = 11, TS = 31, OX = (CW - COLS * TS) / 2, OY = 76;
      var pellets = [];
      for (var r = 0; r < ROWS; r++) {
        for (var c = 0; c < COLS; c++) {
          if (PAC_MAP[r][c] === 0 && !(r === 0 && c === 0) && !(r === 10 && c === 5)) {
            pellets.push({ x: OX + c * TS + TS / 2, y: OY + r * TS + TS / 2, eaten: false });
          }
        }
      }
      var keys = [
        { x: OX + 10 * TS + TS / 2, y: OY + 0 * TS + TS / 2, got: false },
        { x: OX + 0 * TS + TS / 2,  y: OY + 9 * TS + TS / 2, got: false },
      ];
      var powers = [
        { x: OX + 5 * TS + TS / 2,  y: OY + 1 * TS + TS / 2, got: false },
        { x: OX + 10 * TS + TS / 2, y: OY + 9 * TS + TS / 2, got: false },
      ];
      var ghosts = [], gSpawns = [[5, 4], [9, 4], [1, 4]];
      for (var g = 0; g < cfg.ghosts; g++) {
        ghosts.push({ x: OX + gSpawns[g][0] * TS + TS / 2, y: OY + gSpawns[g][1] * TS + TS / 2, vx: g % 2 ? -1 : 1, vy: 0 });
      }
      var pups = pickBreeds(2);
      var a = {
        kind: 'leash_maze', diff: diff, cfg: cfg, cw: CW, ch: CH,
        COLS: COLS, ROWS: ROWS, TS: TS, OX: OX, OY: OY,
        heroPup: pups[0], trappedPup: pups[1],
        dog: { x: OX + TS / 2, y: OY + TS / 2, r: 11, invuln: 0, trail: [] },
        goal: { x: OX + 5 * TS + TS / 2, y: OY + 10 * TS + TS / 2 },
        keys: keys, keysGot: 0, powers: powers, powerT: 0, pellets: pellets,
        ghosts: ghosts, lives: 3, maxLives: 3, steer: null,
        parts: [], floats: [], rings: [], confetti: [], shake: 0,
        timeLeft: 99, maxTime: 99, finished: false,
      };
      api.setActive(a);
      openArcadeModal(
        '🧭 Pac-Pup Maze Chase', api.diffPill(diff), '🔑 0/2', '♾️ 3 Hearts',
        heartsStr(3, 3), '🦴 Grab Power-Bones!', '🔓 Unlock Gate',
        '<b>No timer!</b> Use the <b>Virtual Joy-Con</b> (hold &amp; drag anywhere) to grab both <b>🔑 Keys</b> &amp; rescue the pup — eat <b>🦴 Power-Bones</b> to scare &amp; bonk <b>🦝 Raccoons</b>!'
      );
      attachJoystick(document.getElementById('mgCanvas'), a);
    },
    tick: function (a, dt, api) {
      var cfg = a.cfg, dog = a.dog;
      stepJuice(a, dt);
      a.powerT = Math.max(0, a.powerT - dt);
      dog.invuln = Math.max(0, dog.invuln - dt);

      function hitsWall(x, y, r) {
        var c0 = Math.floor((x - r - a.OX) / a.TS), c1 = Math.floor((x + r - a.OX) / a.TS);
        var r0 = Math.floor((y - r - a.OY) / a.TS), r1 = Math.floor((y + r - a.OY) / a.TS);
        for (var rr = r0; rr <= r1; rr++) {
          for (var cc = c0; cc <= c1; cc++) {
            if (rr < 0 || rr >= a.ROWS || cc < 0 || cc >= a.COLS) return true;
            if (PAC_MAP[rr][cc] === 1) return true;
          }
        }
        return false;
      }

      var jv = getJoyVec(a);
      if (jv.mag > 0) {
        var spd = (a.powerT > 0 ? 180 : 152) * dt;
        var mx = jv.x * spd, my = jv.y * spd;
        if (!hitsWall(dog.x + mx, dog.y, dog.r)) dog.x += mx;
        if (!hitsWall(dog.x, dog.y + my, dog.r)) dog.y += my;
        dog.trail.push({ x: dog.x, y: dog.y });
        if (dog.trail.length > 10) dog.trail.shift();
      }

      a.pellets.forEach(function (pl) { if (!pl.eaten && Math.hypot(dog.x - pl.x, dog.y - pl.y) < 14) pl.eaten = true; });
      a.powers.forEach(function (pw) {
        if (!pw.got && Math.hypot(dog.x - pw.x, dog.y - pw.y) < 18) {
          pw.got = true; a.powerT = 5.8; triggerFlash(a, '#4fc3f7', 0.28);
          addRing(a, pw.x, pw.y, '#ffeb3b', 72, 5);
          api.playNote(840, 0.14, 0.24);
          addBurst(a, pw.x, pw.y, '#ffeb3b', 14, '✨');
          addFloat(a, pw.x, pw.y - 16, '⚡ POWER BONE! CHASE 🦝!', '#ffeb3b', true);
          setHud(null, '⚡ CHASE RACCOONS!', null, null);
        }
      });
      a.keys.forEach(function (k) {
        if (!k.got && Math.hypot(dog.x - k.x, dog.y - k.y) < 19) {
          k.got = true; a.keysGot++; triggerFlash(a, '#ffeb3b', 0.24);
          addRing(a, k.x, k.y, '#ffeb3b', 64, 4.5);
          addConfetti(a, k.x, k.y, 14);
          api.playNote(740 + a.keysGot * 120, 0.14, 0.24);
          addFloat(a, k.x, k.y - 16, a.keysGot >= a.keys.length ? '🔓 GATE OPEN!' : '🔑 KEY!', '#ffeb3b', true);
          setHud(null, a.keysGot >= a.keys.length ? '🐶 Rescue the Pup!' : 'Grab 2nd Key!', null, '🔑 ' + a.keysGot + '/2');
          setProgress(a.keysGot, 3);
        }
      });

      a.ghosts.forEach(function (g) {
        var sp = (a.powerT > 0 ? cfg.ghostSpd * 0.65 : cfg.ghostSpd) * dt;
        var dirs = [[1,0],[-1,0],[0,1],[0,-1]];
        var nx = g.x + g.vx * sp, ny = g.y + g.vy * sp;
        if (hitsWall(nx, ny, 10) || Math.random() < dt * 1.4) {
          var valid = dirs.filter(function (dv) { return !hitsWall(g.x + dv[0] * 6, g.y + dv[1] * 6, 10); });
          if (valid.length) {
            valid.sort(function (d1, d2) {
              var dist1 = Math.hypot((g.x + d1[0] * 10) - dog.x, (g.y + d1[1] * 10) - dog.y);
              var dist2 = Math.hypot((g.x + d2[0] * 10) - dog.x, (g.y + d2[1] * 10) - dog.y);
              return a.powerT > 0 ? (dist2 - dist1) : (dist1 - dist2);
            });
            var chosen = Math.random() < 0.65 ? valid[0] : pick(valid);
            g.vx = chosen[0]; g.vy = chosen[1];
          }
        } else { g.x = nx; g.y = ny; }

        if (Math.hypot(dog.x - g.x, dog.y - g.y) < 20) {
          if (a.powerT > 0) {
            addRing(a, g.x, g.y, '#4fc3f7', 54, 4);
            g.x = a.OX + 5 * a.TS + a.TS / 2; g.y = a.OY + 4 * a.TS + a.TS / 2;
            a.timeLeft = Math.min(a.maxTime, a.timeLeft + 2.0); a.shake = 0.16;
            api.playNote(920, 0.14, 0.24); addBurst(a, dog.x, dog.y, '#4fc3f7', 14, '💥');
            addFloat(a, dog.x, dog.y - 18, '💥 BONKED! +2s', '#7ef27a', true);
          } else if (dog.invuln <= 0) {
            a.lives--; dog.invuln = 1.6; a.shake = 0.35; triggerFlash(a, '#ff5252', 0.35);
            dog.x = a.OX + a.TS / 2; dog.y = a.OY + a.TS / 2; dog.trail = [];
            if (typeof sfx === 'function') sfx('error');
            addFloat(a, dog.x + 30, dog.y, '🦝 CAUGHT! -1❤️', '#ff7b72', true);
            setHud(heartsStr(a.lives, a.maxLives), null, null, null);
            if (a.lives <= 0) {
              api.finish(false, {
                headline: 'Cornered by Raccoons!', detail: 'Lost all 3 hearts in Pac-Pup Maze Chase!',
                fine: cfg.fine, fineLabel: 'Search Party', rep: cfg.failRep, failRepMsg: '🧭 Raccoons blocked the maze rescue!',
              });
            }
          }
        }
      });

      if (!a.finished && a.keysGot >= a.keys.length && Math.hypot(dog.x - a.goal.x, dog.y - a.goal.y) < 24) {
        addConfetti(a, a.goal.x, a.goal.y, 32);
        api.finish(true, {
          headline: 'Pac-Pup Rescue Hero!', detail: 'Outsmarted the raccoons, unlocked the gate & rescued the trapped pup!',
          cash: cfg.cash, hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave, xp: 18 + cfg.hearts * 2, shortTag: 'Maze Hero!',
        });
        return;
      }

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var ctx = cv.getContext('2d'), t = a._animT || 0;
        ctx.save(); ctx.scale(2, 2); applyShake(ctx, a);
        ctx.fillStyle = '#111924'; ctx.fillRect(0, 0, CW, CH);
        drawAmbientSparkles(ctx, CW, CH, t, 'rgba(102,187,106,0.22)');

        // Top Arcade Marquee Banner inside full-screen maze
        ctx.fillStyle = '#1e2c3d'; rrect(ctx, 14, 14, CW - 28, 46, 11); ctx.fill();
        ctx.strokeStyle = a.powerT > 0 ? '#4fc3f7' : '#ffca28'; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = a.powerT > 0 ? '#4fc3f7' : '#ffeb3b'; ctx.font = 'bold 13px sans-serif';
        ctx.fillText(a.powerT > 0 ? '⚡ POWER BONE ACTIVE — CHASE 🦝!' : (a.keysGot >= 2 ? '🔓 GATE UNLOCKED — RESCUE THE PUP!' : '🔑 FIND BOTH KEYS TO UNLOCK GATE!'), CW / 2, 37);

        for (var r = 0; r < a.ROWS; r++) {
          for (var c = 0; c < a.COLS; c++) {
            var x = a.OX + c * a.TS, y = a.OY + r * a.TS;
            if (PAC_MAP[r][c] === 1) {
              rrect(ctx, x + 1.5, y + 1.5, a.TS - 3, a.TS - 3, 6);
              ctx.fillStyle = '#25642a'; ctx.fill();
              ctx.strokeStyle = '#66bb6a'; ctx.lineWidth = 1.8; ctx.stroke();
            } else {
              ctx.fillStyle = '#1c2833'; ctx.fillRect(x, y, a.TS, a.TS);
            }
          }
        }
        ctx.fillStyle = '#ffe082';
        a.pellets.forEach(function (pl) { if (!pl.eaten) { ctx.beginPath(); ctx.arc(pl.x, pl.y, 2.5, 0, Math.PI * 2); ctx.fill(); } });
        a.powers.forEach(function (pw) {
          if (pw.got) return;
          var sc = 1 + Math.sin(t * 10) * 0.18;
          ctx.save(); ctx.translate(pw.x, pw.y); ctx.scale(sc, sc);
          ctx.fillStyle = 'rgba(255,235,59,0.5)'; ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
          drawEmoji(ctx, '🦴', 0, 0, 18);
          ctx.restore();
        });
        a.keys.forEach(function (k) { if (!k.got) drawEmoji(ctx, '🔑', k.x, k.y + Math.sin(t * 8) * 3, 22); });

        var unlocked = a.keysGot >= a.keys.length;
        ctx.fillStyle = unlocked ? 'rgba(126,242,122,0.45)' : 'rgba(255,152,0,0.32)';
        ctx.beginPath(); ctx.arc(a.goal.x, a.goal.y, 16 + (unlocked ? Math.sin(t * 10) * 3 : 0), 0, Math.PI * 2); ctx.fill();
        drawPup(ctx, a.trappedPup, a.goal.x, a.goal.y, 26, unlocked ? 'excited' : 'neutral');
        if (!unlocked) drawEmoji(ctx, '🔒', a.goal.x + 11, a.goal.y + 9, 13);

        a.ghosts.forEach(function (g) {
          if (a.powerT > 0) {
            ctx.fillStyle = 'rgba(66,165,245,0.68)';
            ctx.beginPath(); ctx.arc(g.x, g.y, 13 + Math.sin(t * 14) * 2, 0, Math.PI * 2); ctx.fill();
            drawEmoji(ctx, '👻', g.x, g.y, 21);
          } else {
            ctx.fillStyle = 'rgba(244,67,54,0.28)'; ctx.beginPath(); ctx.arc(g.x, g.y, 13, 0, Math.PI * 2); ctx.fill();
            drawEmoji(ctx, '🦝', g.x, g.y, 22);
          }
        });

        // Glowing motion trail behind hero pup
        dog.trail.forEach(function (tp, idx) {
          ctx.fillStyle = (a.powerT > 0 ? 'rgba(255,235,59,' : 'rgba(129,212,250,') + ((idx + 1) / (dog.trail.length + 2) * 0.4).toFixed(2) + ')';
          ctx.beginPath(); ctx.arc(tp.x, tp.y, 6, 0, Math.PI * 2); ctx.fill();
        });
        ctx.save();
        if (dog.invuln > 0 && Math.floor(t * 14) % 2 === 0) ctx.globalAlpha = 0.45;
        if (a.powerT > 0) { ctx.fillStyle = 'rgba(255,235,59,0.5)'; ctx.beginPath(); ctx.arc(dog.x, dog.y, 17, 0, Math.PI * 2); ctx.fill(); }
        drawPup(ctx, a.heroPup, dog.x, dog.y, 26, 'excited');
        ctx.restore();

        drawFeverAura(ctx, CW, CH, t, a.powerT > 0, 'rgba(79,195,247,0.55)');
        drawJuice(ctx, a, CW, CH);
        drawJoystick(ctx, a);
        if (api.stage) api.stage.drawCanvasOverlay(ctx, a, CW, CH);
        ctx.restore();
      }
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Lost in the Maze!', detail: 'Found ' + a.keysGot + ' / 2 keys before sunset!',
          fine: cfg.fine, fineLabel: 'Flashlight Search', rep: cfg.failRep, failRepMsg: '🧭 Maze rescue timed out!',
        });
      }
    },
  });

  // ============================================================================================
  // 11. YARD — 🏃‍♂️ TURBO PUPPY DASH (360x460 · Wind Speed-Streaks + Magnet Lightning Beams!)
  // ============================================================================================
  var DASH_CFG = {
    easy:   { goal: 18, time: 24, spd: 245, spawn: 0.68, cash: 65,  hearts: 4,  rep: 0.12, shave: 950,  fine: 25,  failRep: -0.10, muddy: 1 },
    medium: { goal: 24, time: 25, spd: 285, spawn: 0.56, cash: 110, hearts: 6,  rep: 0.18, shave: 1650, fine: 50,  failRep: -0.18, muddy: 2 },
    hard:   { goal: 30, time: 26, spd: 325, spawn: 0.46, cash: 185, hearts: 9,  rep: 0.26, shave: 2800, fine: 85,  failRep: -0.26, muddy: 2 },
    expert: { goal: 36, time: 26, spd: 365, spawn: 0.38, cash: 295, hearts: 15, rep: 0.38, shave: 4600, fine: 135, failRep: -0.36, muddy: 3 },
  };
  var LANE_XS = [88, 180, 272];

  MINIGAMES.register('agility_hop', {
    icon: '🏃',
    title: 'Turbo Puppy Dash',
    warn: '🏃 Yard Runner: Turbo Puppy Dash in {s}…',
    area: 'yard',
    customTimer: true,
    noTimer: true,
    start: function (diff, api) {
      var cfg = DASH_CFG[diff.id];
      var a = {
        kind: 'agility_hop', diff: diff, cfg: cfg, cw: CW, ch: CH,
        pupArt: pickBreeds(1)[0],
        lane: 1, pupX: LANE_XS[1], pupY: CH - 72, jumpZ: 0, jumpVz: 0,
        lives: 3, maxLives: 3, score: 0, magT: 0, invuln: 0, roadOff: 0,
        objs: [], spawnT: 0.28, swipe: null,
        parts: [], floats: [], rings: [], beams: [], confetti: [], shake: 0,
        timeLeft: 99, maxTime: 99, finished: false,
      };
      api.setActive(a);
      openArcadeModal(
        '🏃 Turbo Puppy Dash', api.diffPill(diff), '0 / ' + cfg.goal, '♾️ 3 Hearts',
        heartsStr(3, 3), '◀️ Swipe Lanes ▶️', '⬆️ Tap/Swipe = Jump',
        '<b>No timer!</b> Swipe lanes &amp; leap hurdles to collect ' + cfg.goal + ' treats without crashing 3 times!'
      );
      function doJump() {
        if (a.jumpZ <= 1) {
          a.jumpVz = 335;
          api.playNote(560, 0.08, 0.18);
          addBurst(a, a.pupX, a.pupY + 14, '#d7ccc8', 7);
          addRing(a, a.pupX, a.pupY + 12, '#fff59d', 34, 3);
        }
      }
      var cv = document.getElementById('mgCanvas');
      if (cv) {
        cv.addEventListener('pointerdown', function (ev) {
          if (!a || a.finished) return;
          if (typeof initAudio === 'function') initAudio();
          var p = canvasPt(cv, ev, CW, CH); a.swipe = { sx: p.x, sy: p.y, moved: false };
          try { cv.setPointerCapture(ev.pointerId); } catch (e) {}
        });
        cv.addEventListener('pointermove', function (ev) {
          if (!a || a.finished || !a.swipe || a.swipe.moved) return;
          var p = canvasPt(cv, ev, CW, CH);
          var dx = p.x - a.swipe.sx, dy = p.y - a.swipe.sy;
          if (Math.abs(dx) > 22 && Math.abs(dx) >= Math.abs(dy)) {
            a.swipe.moved = true; a.lane = clamp(a.lane + (dx > 0 ? 1 : -1), 0, 2);
            api.playNote(420 + a.lane * 55, 0.05, 0.14);
          } else if (dy < -22) { a.swipe.moved = true; doJump(); }
        });
        cv.addEventListener('pointerup', function () { if (a && a.swipe && !a.swipe.moved) doJump(); if (a) a.swipe = null; });
        cv.addEventListener('pointercancel', function () { if (a) a.swipe = null; });
      }
    },
    tick: function (a, dt, api) {
      var cfg = a.cfg;
      stepJuice(a, dt);
      a.magT = Math.max(0, a.magT - dt);
      a.invuln = Math.max(0, a.invuln - dt);
      a.roadOff = (a.roadOff + cfg.spd * dt) % 44;
      a.pupX += (LANE_XS[a.lane] - a.pupX) * Math.min(1, dt * 16);
      if (a.jumpZ > 0 || a.jumpVz > 0) {
        a.jumpZ += a.jumpVz * dt; a.jumpVz -= 820 * dt;
        if (a.jumpZ <= 0) { a.jumpZ = 0; a.jumpVz = 0; }
      }

      a.spawnT -= dt;
      if (a.spawnT <= 0) {
        a.spawnT = cfg.spawn * rand(0.82, 1.15);
        var l1 = randi(0, 2), r = Math.random();
        if (r < 0.34) a.objs.push({ lane: l1, x: LANE_XS[l1], y: -24, kind: 'tree', ico: '🌲', jumpable: false });
        else if (r < 0.62) a.objs.push({ lane: l1, x: LANE_XS[l1], y: -24, kind: 'hurdle', ico: '🚧', jumpable: true });
        else if (r < 0.74) a.objs.push({ lane: l1, x: LANE_XS[l1], y: -24, kind: 'magnet', ico: '🧲' });
        var treatLane = (l1 + randi(1, 2)) % 3;
        a.objs.push({ lane: treatLane, x: LANE_XS[treatLane], y: -24, kind: 'treat', ico: '🦴' });
        a.objs.push({ lane: treatLane, x: LANE_XS[treatLane], y: -72, kind: 'treat', ico: '🍪' });
      }

      for (var i = a.objs.length - 1; i >= 0; i--) {
        var o = a.objs[i]; o.y += cfg.spd * dt;
        if (o.kind === 'treat' && a.magT > 0 && o.y > 110 && o.y < CH - 24) {
          o.x += (a.pupX - o.x) * Math.min(1, dt * 12);
          o.y += (a.pupY - o.y) * Math.min(1, dt * 7.5);
          if (Math.random() < 0.22) addBeam(a, a.pupX, a.pupY - a.jumpZ, o.x, o.y, '#ffeb3b', 4);
        }
        if (Math.hypot(o.x - a.pupX, o.y - a.pupY) < 28) {
          if (o.kind === 'treat') {
            a.score++; api.playNote(640 + (a.score % 6) * 55, 0.08, 0.18);
            addBurst(a, o.x, o.y, '#ffeb3b', 8); addRing(a, o.x, o.y, '#ffeb3b', 28, 3);
            a.objs.splice(i, 1);
            setHud(heartsStr(a.lives, a.maxLives), a.magT > 0 ? '🧲 MAGNET ON!' : '◀️ Swipe · Tap Jump', '🦴 ' + a.score, a.score + ' / ' + cfg.goal);
            setProgress(a.score, cfg.goal);
            if (a.score >= cfg.goal) {
              addConfetti(a, CW / 2, CH / 2, 30);
              api.finish(true, {
                headline: 'Turbo Dash Champion!', detail: 'Collected ' + a.score + ' treats dashing through the park!',
                cash: cfg.cash, hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave, xp: 18 + cfg.hearts * 2, shortTag: 'Turbo Dash!',
              });
              return;
            }
            continue;
          } else if (o.kind === 'magnet') {
            a.magT = 6.0; triggerFlash(a, '#ffeb3b', 0.25); addRing(a, a.pupX, a.pupY, '#ffeb3b', 72, 5);
            api.playNote(860, 0.14, 0.24); addFloat(a, a.pupX, a.pupY - 30, '🧲 TREAT MAGNET!', '#ffeb3b', true);
            a.objs.splice(i, 1); continue;
          } else {
            if (o.jumpable && a.jumpZ > 18) {
              a.score++; api.playNote(740, 0.09, 0.2);
              addRing(a, a.pupX, a.pupY, '#7ef27a', 44, 3.5);
              addFloat(a, a.pupX, a.pupY - 36, '✨ HURDLE +1!', '#7ef27a', true);
              a.objs.splice(i, 1); setHud(null, null, '🦴 ' + a.score, a.score + ' / ' + cfg.goal); continue;
            }
            if (a.invuln <= 0) {
              a.lives--; a.invuln = 1.3; a.shake = 0.34; triggerFlash(a, '#ff5252', 0.35);
              if (typeof sfx === 'function') sfx('error');
              addBurst(a, a.pupX, a.pupY, '#ef5350', 14, '💥');
              addFloat(a, a.pupX, a.pupY - 28, '💥 BONK! -1❤️', '#ff7b72', true);
              setHud(heartsStr(a.lives, a.maxLives), null, null, null);
              a.objs.splice(i, 1);
              if (a.lives <= 0) {
                api.finish(false, {
                  headline: 'Muddy Wipeout!', detail: 'Collected ' + a.score + ' / ' + cfg.goal + ' treats before 3 crashes!',
                  fine: cfg.fine, fineLabel: 'Bath Wash', muddyDogs: cfg.muddy, rep: cfg.failRep, failRepMsg: '🏃 Pup crashed on Turbo Dash!',
                });
                return;
              }
              continue;
            }
          }
        }
        if (o.y > CH + 38) a.objs.splice(i, 1);
      }

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var ctx = cv.getContext('2d'), t = a._animT || 0;
        ctx.save(); ctx.scale(2, 2); applyShake(ctx, a);
        ctx.fillStyle = '#558b2f'; ctx.fillRect(0, 0, CW, CH);
        ctx.fillStyle = '#d7a86e'; ctx.fillRect(42, 0, CW - 84, CH);
        ctx.fillStyle = '#c89b63'; ctx.fillRect(42, 0, 92, CH); ctx.fillRect(CW - 134, 0, 92, CH);
        ctx.strokeStyle = 'rgba(255,255,255,0.68)'; ctx.lineWidth = 3.2;
        for (var ry = a.roadOff - 44; ry < CH + 24; ry += 44) {
          ctx.beginPath(); ctx.moveTo(134, ry); ctx.lineTo(134, ry + 22); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(226, ry); ctx.lineTo(226, ry + 22); ctx.stroke();
          drawEmoji(ctx, '🌳', 21, ry + 12, 24); drawEmoji(ctx, '🌳', CW - 21, ry + 30, 24);
        }
        // High-speed wind streaks rushing down the track!
        ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1.6;
        for (var ws = 0; ws < 6; ws++) {
          var wx = 56 + ((ws * 53) % (CW - 112)), wy = ((t * 520 + ws * 83) % (CH + 60)) - 40;
          ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx, wy + 28); ctx.stroke();
        }

        a.objs.forEach(function (o) {
          if (o.kind === 'magnet') {
            ctx.fillStyle = 'rgba(255,235,59,0.45)'; ctx.beginPath(); ctx.arc(o.x, o.y, 19 + Math.sin(t * 12) * 3, 0, Math.PI * 2); ctx.fill();
          }
          drawEmoji(ctx, o.ico, o.x, o.y, o.kind === 'tree' ? 38 : o.kind === 'hurdle' ? 32 : 28);
        });

        var shSc = clamp(1 - a.jumpZ / 110, 0.42, 1), runBob = a.jumpZ <= 1 ? Math.abs(Math.sin(t * 18)) * 4 : 0;
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath(); ctx.ellipse(a.pupX, a.pupY + 18, 20 * shSc, 8 * shSc, 0, 0, Math.PI * 2); ctx.fill();
        ctx.save();
        if (a.invuln > 0 && Math.floor(t * 14) % 2 === 0) ctx.globalAlpha = 0.45;
        if (a.magT > 0) {
          ctx.strokeStyle = '#ffeb3b'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(a.pupX, a.pupY - a.jumpZ, 30 + Math.sin(t * 14) * 4, 0, Math.PI * 2); ctx.stroke();
        }
        drawPup(ctx, a.pupArt, a.pupX, a.pupY - a.jumpZ - runBob, 46 * (1 + a.jumpZ / 160), 'excited');
        ctx.restore();

        drawFeverAura(ctx, CW, CH, t, a.magT > 0, 'rgba(255,235,59,0.5)');
        drawJuice(ctx, a, CW, CH);
        if (api.stage) api.stage.drawCanvasOverlay(ctx, a, CW, CH);
        ctx.restore();
      }
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Finish Line Missed!', detail: 'Collected ' + a.score + ' / ' + cfg.goal + ' treats!',
          fine: cfg.fine, fineLabel: 'Track Entry', muddyDogs: cfg.muddy, rep: cfg.failRep, failRepMsg: '🏃 Turbo Dash timed out!',
        });
      }
    },
  });

  // ============================================================================================
  // 12. YARD — 🪢 STADIUM TUG CHAMPIONSHIP (360x340 · Crowd Wave, Dirt Clods & Lightning!)
  // ============================================================================================
  var TUG_CFG = {
    easy:   { rounds: 2, pull: 0.14, gain: 0.088, time: 20, cash: 65,  hearts: 4,  rep: 0.12, shave: 950,  fine: 25,  failRep: -0.10, muddy: 1 },
    medium: { rounds: 2, pull: 0.18, gain: 0.082, time: 22, cash: 110, hearts: 6,  rep: 0.18, shave: 1650, fine: 50,  failRep: -0.18, muddy: 2 },
    hard:   { rounds: 3, pull: 0.21, gain: 0.078, time: 26, cash: 185, hearts: 9,  rep: 0.26, shave: 2800, fine: 85,  failRep: -0.26, muddy: 2 },
    expert: { rounds: 3, pull: 0.25, gain: 0.075, time: 26, cash: 295, hearts: 15, rep: 0.38, shave: 4600, fine: 135, failRep: -0.36, muddy: 3 },
  };
  var TUG_BOSSES = [
    { name: 'Rookie Corgi', id: 'corgi', mult: 0.90 },
    { name: 'Power Husky',  id: 'husky', mult: 1.05 },
    { name: 'BOSS Bulldog', id: 'pug',   mult: 1.18 },
  ];

  MINIGAMES.register('tug_war', {
    icon: '🪢',
    title: 'Stadium Tug Championship',
    warn: '🪢 Yard Stadium: 3-Round Tug Championship in {s}…',
    area: 'yard',
    start: function (diff, api) {
      var cfg = TUG_CFG[diff.id];
      var TH = 340;
      var a = {
        kind: 'tug_war', diff: diff, cfg: cfg, cw: CW, ch: TH,
        round: 0, pos: 0.50, nextSide: 'L', lAnim: 0, rAnim: 0,
        charge: 0, slack: false, slackT: 3.4, roundT: 0,
        crowd: pickBreeds(5), heroPup: pickBreeds(1)[0],
        parts: [], floats: [], rings: [], beams: [], confetti: [], shake: 0,
        timeLeft: cfg.time, maxTime: cfg.time, finished: false,
      };
      api.setActive(a);
      var btnsHtml =
        '<div class="mg-sort-btns" style="margin-top:4px">' +
          '<button type="button" id="mgTugL" class="mg-sort-btn safe" style="padding:14px 6px!important;font-size:16px!important">🤛 LEFT HAND</button>' +
          '<button type="button" id="mgTugR" class="mg-sort-btn" style="padding:14px 6px!important;font-size:16px!important;background:linear-gradient(#f2b63d,#c97a16)!important">🤜 RIGHT HAND</button>' +
        '</div>';
      openArcadeModal(
        '🪢 Tug Championship', api.diffPill(diff), 'Round 1/' + cfg.rounds, cfg.time,
        '🏆 Rd 1/' + cfg.rounds, '🆚 ' + TUG_BOSSES[0].name, '⚡ Super: 0/6',
        '<b>Rapidly alternate LEFT ↔ RIGHT</b> to pull! 6 streak unleashes <b>⚡ SUPER HEAVE</b> — FREEZE during <b>⚠️ SLACK FAKEOUT</b>!',
        btnsHtml, TH
      );
      function updateGlow() {
        var bL = document.getElementById('mgTugL'), bR = document.getElementById('mgTugR');
        if (bL) bL.style.opacity = (!a.slack && a.nextSide === 'L') ? '1' : '0.48';
        if (bR) bR.style.opacity = (!a.slack && a.nextSide === 'R') ? '1' : '0.48';
      }
      a._updateGlow = updateGlow; updateGlow();

      function doPull(side) {
        if (!a || a.finished) return;
        if (typeof initAudio === 'function') initAudio();
        if (a.slack) {
          a.pos = Math.max(0.05, a.pos - 0.12); a.charge = 0; a.shake = 0.28; triggerFlash(a, '#ff5252', 0.3);
          addFloat(a, CW / 2, 118, '💨 SLIPPED ON SLACK!', '#ff7b72', true);
          if (typeof sfx === 'function') sfx('error');
          setHud(null, null, '⚡ Super: 0/6', null); return;
        }
        if (side !== a.nextSide) {
          addFloat(a, side === 'L' ? 92 : CW - 92, 130, 'ALTERNATE ↔!', '#ffd54f');
          if (typeof sfx === 'function') sfx('error'); return;
        }
        a.nextSide = side === 'L' ? 'R' : 'L';
        if (side === 'L') a.lAnim = 0.26; else a.rAnim = 0.26;
        // Kicking turf/dirt clods flying under paws!
        addBurst(a, CW - 48, 252, '#8d6e63', 5);
        a.charge++;
        if (a.charge >= 6) {
          a.charge = 0; a.shake = 0.3; triggerFlash(a, '#ffeb3b', 0.3);
          a.pos = Math.min(1, a.pos + cfg.gain * 2.4);
          api.playNote(820, 0.16, 0.25);
          addBeam(a, 50, 232, CW - 50, 232, '#ffeb3b', 16);
          addRing(a, 56 + a.pos * (CW - 112), 232, '#ffeb3b', 76, 5);
          addBurst(a, 56 + a.pos * (CW - 112), 232, '#ffeb3b', 16, '⚡');
          addFloat(a, CW / 2, 110, '⚡ SUPER HEAVE!!', '#ffeb3b', true);
        } else {
          a.pos = Math.min(1, a.pos + cfg.gain);
          api.playNote(440 + a.pos * 320, 0.07, 0.18);
          addFloat(a, side === 'L' ? 110 : CW - 110, 152, side === 'L' ? 'HEAVE!' : 'HO!', '#7ef27a');
        }
        setHud(null, null, '⚡ Super: ' + a.charge + '/6', null);
        updateGlow();

        if (a.pos >= 0.95) {
          a.round++;
          if (a.round >= cfg.rounds) {
            addConfetti(a, CW / 2, 140, 36);
            api.finish(true, {
              headline: 'Undisputed Tug Champion!', detail: 'Defeated all ' + cfg.rounds + ' stadium bosses!',
              cash: cfg.cash, hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave, xp: 18 + cfg.hearts * 2, shortTag: 'Tug Champ!',
            });
            return;
          }
          a.pos = 0.50; a.charge = 0; a.slack = false; a.slackT = 3.2; a.roundT = 0;
          var boss = TUG_BOSSES[a.round % TUG_BOSSES.length];
          api.playNote(780, 0.18, 0.25); triggerFlash(a, '#ffeb3b', 0.28);
          addConfetti(a, CW / 2, 140, 24);
          addFloat(a, CW / 2, 108, '🏆 ROUND ' + (a.round + 1) + ': ' + boss.name.toUpperCase() + '!', '#ffeb3b', true);
          setHud('🏆 Rd ' + (a.round + 1) + '/' + cfg.rounds, '🆚 ' + boss.name, '⚡ Super: 0/6', 'Round ' + (a.round + 1) + '/' + cfg.rounds);
          updateGlow();
        }
      }
      var bL = document.getElementById('mgTugL'), bR = document.getElementById('mgTugR'), cv = document.getElementById('mgCanvas');
      if (bL) bL.addEventListener('pointerdown', function () { doPull('L'); });
      if (bR) bR.addEventListener('pointerdown', function () { doPull('R'); });
      if (cv) cv.addEventListener('pointerdown', function (ev) { var p = canvasPt(cv, ev, CW, TH); doPull(p.x < CW / 2 ? 'L' : 'R'); });
    },
    tick: function (a, dt, api) {
      var cfg = a.cfg;
      stepJuice(a, dt);
      a.roundT += dt; var ramp = clamp(a.roundT / 0.85, 0, 1);
      a.lAnim = Math.max(0, a.lAnim - dt); a.rAnim = Math.max(0, a.rAnim - dt);
      a.slackT -= dt;
      if (a.slackT <= 0) { a.slack = !a.slack; a.slackT = a.slack ? 0.95 : rand(2.6, 3.8); if (a._updateGlow) a._updateGlow(); }
      var boss = TUG_BOSSES[a.round % TUG_BOSSES.length];
      if (!a.slack) a.pos = Math.max(0, a.pos - cfg.pull * boss.mult * ramp * dt);

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var ctx = cv.getContext('2d'), t = a._animT || 0;
        ctx.save(); ctx.scale(2, 2); applyShake(ctx, a);
        var sky = ctx.createLinearGradient(0, 0, 0, 152);
        sky.addColorStop(0, '#29b6f6'); sky.addColorStop(1, '#b3e5fc');
        ctx.fillStyle = sky; ctx.fillRect(0, 0, CW, 152);
        // Waving festive stadium pennants!
        var pCols = ['#ef5350', '#ffca28', '#66bb6a', '#42a5f5', '#ec407a'];
        for (var pf = 0; pf < 10; pf++) {
          var fx = pf * 38;
          ctx.fillStyle = pCols[pf % pCols.length];
          ctx.beginPath(); ctx.moveTo(fx, 0); ctx.lineTo(fx + 34, 0); ctx.lineTo(fx + 17 + Math.sin(t * 7 + pf) * 4, 22); ctx.closePath(); ctx.fill();
        }
        ctx.fillStyle = '#8d6e63'; ctx.fillRect(0, 142, CW, 16);
        var gr = ctx.createLinearGradient(0, 156, 0, a.ch);
        gr.addColorStop(0, '#66bb6a'); gr.addColorStop(1, '#2e7d32');
        ctx.fillStyle = gr; ctx.fillRect(0, 156, CW, a.ch - 156);

        // Cheering stadium crowd doing the wave!
        a.crowd.forEach(function (pup, pi) {
          drawPup(ctx, pup, 42 + pi * 69, 126 - Math.abs(Math.sin(t * 7.5 + pi * 0.9)) * 10, 38, 'excited');
        });

        ctx.fillStyle = '#5d4037'; ctx.beginPath(); ctx.ellipse(90, 244, 46, 18, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffeb3b'; ctx.lineWidth = 3.5; ctx.setLineDash([7, 5]);
        ctx.beginPath(); ctx.moveTo(CW - 56, 174); ctx.lineTo(CW - 56, a.ch - 26); ctx.stroke(); ctx.setLineDash([]);

        var knotX = 58 + a.pos * (CW - 116), ropeY = 232;
        ctx.strokeStyle = a.slack ? '#ffd54f' : '#c89b63'; ctx.lineWidth = 8; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(46, ropeY);
        ctx.quadraticCurveTo(CW / 2, a.slack ? ropeY + 28 : ropeY, CW - 46, ropeY); ctx.stroke();
        ctx.fillStyle = '#ef5350'; ctx.fillRect(knotX - 7, ropeY - 14, 14, 28);
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.2; ctx.strokeRect(knotX - 7, ropeY - 14, 14, 28);

        var pullOff = (a.lAnim > 0 || a.rAnim > 0) ? 9 : 0;
        drawPup(ctx, { id: boss.id, coat: 0, seed: 11 + a.round }, 44 - (a.slack ? 8 : 0), ropeY - 6, 56, 'excited');
        drawPup(ctx, a.heroPup, CW - 46 + pullOff, ropeY - 6, 56, 'excited');

        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        if (a.slack) {
          rrect(ctx, 44, 34, CW - 88, 32, 9); ctx.fillStyle = '#d32f2f'; ctx.fill();
          ctx.strokeStyle = '#ffeb3b'; ctx.lineWidth = 2.5; ctx.stroke();
          ctx.fillStyle = '#fff'; ctx.font = 'bold 13px sans-serif'; ctx.fillText('⚠️ SLACK FAKEOUT — HOLD STILL!', CW / 2, 50);
        } else {
          var cx = a.nextSide === 'L' ? 96 : CW - 96;
          rrect(ctx, cx - 64, 34, 128, 30, 9); ctx.fillStyle = '#ffeb3b'; ctx.fill();
          ctx.strokeStyle = '#3b2a20'; ctx.lineWidth = 2.5; ctx.stroke();
          ctx.fillStyle = '#3b2a20'; ctx.font = 'bold 13px sans-serif';
          ctx.fillText(a.nextSide === 'L' ? '🤛 TAP LEFT!' : 'TAP RIGHT! 🤜', cx, 49);
        }

        // Super Heave Charge Meter
        ctx.fillStyle = 'rgba(0,0,0,0.5)'; rrect(ctx, 76, a.ch - 26, CW - 152, 14, 7); ctx.fill();
        ctx.fillStyle = a.charge >= 5 ? '#ff5252' : '#ffeb3b';
        rrect(ctx, 78, a.ch - 24, ((CW - 156) * (a.charge / 6)), 10, 5); ctx.fill();

        drawFeverAura(ctx, CW, a.ch, t, a.charge >= 4, 'rgba(255,235,59,0.5)');
        drawJuice(ctx, a, CW, a.ch);
        if (api.stage) api.stage.drawCanvasOverlay(ctx, a, CW, a.ch);
        ctx.restore();
      }
      if (a.pos <= 0.04) {
        api.finish(false, {
          headline: 'Pulled into the Mud Pit!', detail: boss.name + ' yanked you into the mud on Round ' + (a.round + 1) + '!',
          fine: cfg.fine, fineLabel: 'Laundry Bill', muddyDogs: cfg.muddy, rep: cfg.failRep, failRepMsg: '🪢 Lost Tug-of-War!',
        });
        return;
      }
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Tug Time Expired!', detail: 'Won ' + a.round + ' / ' + cfg.rounds + ' rounds!',
          fine: cfg.fine, fineLabel: 'Entry Fee', muddyDogs: cfg.muddy, rep: cfg.failRep, failRepMsg: '🪢 Tug Championship timed out!',
        });
      }
    },
  });

  // Wire active pools to ONLY these 12 Full-Screen Flagship Games!
  var FLAGSHIP_POOLS = {
    kitchen:  ['mama_chop', 'mama_flip', 'mama_stir', 'kibble_sort'],
    dog_shop: ['shop_match3', 'shop_brick', 'shop_slingshot', 'bark_rhythm'],
    yard:     ['poop_sweep', 'leash_maze', 'agility_hop', 'tug_war'],
  };
  if (MINIGAMES.AREA_POOLS) {
    MINIGAMES.AREA_POOLS.kitchen  = FLAGSHIP_POOLS.kitchen.slice();
    MINIGAMES.AREA_POOLS.dog_shop = FLAGSHIP_POOLS.dog_shop.slice();
    MINIGAMES.AREA_POOLS.yard     = FLAGSHIP_POOLS.yard.slice();
  }
  if (Array.isArray(MINIGAMES.ALL_KINDS)) {
    MINIGAMES.ALL_KINDS.length = 0;
    FLAGSHIP_POOLS.kitchen.concat(FLAGSHIP_POOLS.dog_shop, FLAGSHIP_POOLS.yard).forEach(function (k) {
      MINIGAMES.ALL_KINDS.push(k);
    });
  }
})();
