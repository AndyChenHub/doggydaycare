'use strict';
/* ============================================================================================
   minigames.js — Randomly Timed Surprise Mini-Games for Paws & Play
   - Every 10 seconds during active post-tutorial play, 20% chance of a random mini-game
   - 5..4..3..2..1 countdown warning banner (pauses daycare simulation once modal opens)
   - Universal 4-tier difficulty system for EVERY game:
       Easy (55%) · Medium (25%) · Hard (15%) · Expert (5% baseline, scales up with wins)
   - Adapted failure consequences matched to each mini-game (fines, lost stars, lost hearts,
     yard poops, muddy pups, mood drops, impatient waiting owners)
   - 10 portrait iPhone-friendly mini-games:
       1.  audit         — 📊 Company Accounts Audit (math & order of operations)
       2.  find_dog      — 📸 Speed Photo Check (spot target dogs one at a time)
       3.  treat_catch   — 🍪 Treat Delivery Spill (reflex basket-catch arcade)
       4.  trick_memory  — 🎵 Talent Scout Audition (musical Simon-says sequence)
       5.  bubble_pop    — 🛁 Sudsy Bubble Blitz (speed-tap bubble & ducky popper)
       6.  kibble_sort   — 🍖 Safe Snack Inspector (fast safe vs toxic dog food sorter)
       7.  whack_mole    — 🐿️ Lawn Pest Patrol (3×3 whack-a-mole garden defense)
       8.  pair_match    — 🃏 Cubby Pair Match (timed breed portrait memory cards)
       9.  groom_timing  — ✂️ Show-Dog Salon Trim (sweeping needle precision gauge)
       10. order_rush    — 📞 Paw-Phone Booking Rush (fast care-kit order packing)
   ============================================================================================ */

var MINIGAMES = (function () {
  var ROLL_INTERVAL = 10.0; // check every 10s
  var ROLL_CHANCE = 0.20;   // 20% chance per 10s check

  var ALL_KINDS = [
    'audit', 'find_dog', 'treat_catch', 'trick_memory', 'bubble_pop',
    'kibble_sort', 'whack_mole', 'pair_match', 'groom_timing', 'order_rush',
  ];

  var DIFFICULTIES = [
    { id: 'easy',   label: 'Easy',   badge: '🟢 Easy',   weight: 35 },
    { id: 'medium', label: 'Medium', badge: '🟡 Medium', weight: 32 },
    { id: 'hard',   label: 'Hard',   badge: '🔴 Hard',   weight: 23 },
    { id: 'expert', label: 'Expert', badge: '🟣 Expert', weight: 10 },
  ];

  var DIFF_BY_ID = {};
  DIFFICULTIES.forEach(function (d) { DIFF_BY_ID[d.id] = d; });

  var KIND_META = {
    audit: {
      icon: '📊',
      title: 'Company Accounts Audit',
      warn: 'Random audit on company accounts in {s}…',
    },
    find_dog: {
      icon: '📸',
      title: 'Speed Photo Check',
      warn: 'Speed photo check! Spot the pups in {s}…',
    },
    treat_catch: {
      icon: '🍪',
      title: 'Treat Delivery Spill',
      warn: 'Treat box tipping over! Catch snacks in {s}…',
    },
    trick_memory: {
      icon: '🎵',
      title: 'Talent Scout Audition',
      warn: 'Puppy talent scout arrives in {s}…',
    },
    bubble_pop: {
      icon: '🛁',
      title: 'Sudsy Bubble Blitz',
      warn: 'Grooming tub bubble overflow in {s}…',
    },
    kibble_sort: {
      icon: '🍖',
      title: 'Safe Snack Inspector',
      warn: 'Mixed-up snack shipment! Sort safe food in {s}…',
    },
    whack_mole: {
      icon: '🐿️',
      title: 'Lawn Pest Patrol',
      warn: 'Gophers invading the yard! Defend lawn in {s}…',
    },
    pair_match: {
      icon: '🃏',
      title: 'Cubby Pair Match',
      warn: 'Puppy cubby tags scrambled! Match pairs in {s}…',
    },
    groom_timing: {
      icon: '✂️',
      title: 'Show-Dog Salon Trim',
      warn: 'VIP show dog needs an urgent trim in {s}…',
    },
    order_rush: {
      icon: '📞',
      title: 'Paw-Phone Booking Rush',
      warn: 'Phone lines ringing off the hook! Pack kits in {s}…',
    },
  };

  // Runtime state (never persisted in S)
  var rollTimer = ROLL_INTERVAL;
  var recentKinds = [];
  var pending = null; // { kind, diff, timeLeft, lastSec }
  var active = null;  // live minigame instance while UI.mode === 'minigame'

  function randRange(a, b) { return a + Math.random() * (b - a); }
  function randInt(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function pickOne(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }

  function playNote(freq, dur, vol) {
    if (active && !active.awaitingStart && !active.finished && typeof MG_STAGE !== 'undefined' && MG_STAGE && typeof MG_STAGE.onNote === 'function') {
      MG_STAGE.onNote(active, freq);
    }
    try {
      if (typeof AC === 'undefined' || !AC || typeof AU_S === 'undefined' || !AU_S) return;
      var t0 = AC.currentTime;
      var osc = AC.createOscillator();
      var g = AC.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.exponentialRampToValueAtTime(vol || 0.22, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + (dur || 0.22));
      osc.connect(g);
      g.connect(AU_S.bus && AU_S.bus.sfx ? AU_S.bus.sfx.dry : AC.destination);
      osc.start(t0);
      osc.stop(t0 + (dur || 0.22) + 0.03);
    } catch (e) {}
  }

  var MIN_HEAT = -1.5;
  var MAX_HEAT = 12;

  function getHeat() {
    var h = (typeof S !== 'undefined' && S && S.life && typeof S.life.mgHeat === 'number' && isFinite(S.life.mgHeat))
      ? S.life.mgHeat : 0;
    return Math.max(MIN_HEAT, Math.min(MAX_HEAT, h));
  }

  function setHeat(val) {
    var clamped = Math.max(MIN_HEAT, Math.min(MAX_HEAT, Math.round(val * 100) / 100));
    if (typeof S !== 'undefined' && S) {
      if (!S.life) S.life = {};
      S.life.mgHeat = clamped;
    }
    return clamped;
  }

  // Adaptive difficulty odds (normalized to 100%):
  // Baseline (heat = 0): 35% Easy / 32% Medium / 23% Hard / 10% Expert
  // Passing Easy (+0.75), Medium (+1.0), Hard (+1.75), or Expert (+2.0) increases Expert & Hard chances
  // Failing Expert (-3.5), Hard (-2.5), Medium (-1.5), or Easy (-1.0) decreases Expert & Hard chances
  function getDifficultyWeights() {
    var h = getHeat();
    var rawEasy   = Math.max(8, 35 - h * 3.2);
    var rawMedium = Math.max(15, 32 - Math.max(0, h - 3) * 1.0);
    var rawHard   = Math.max(14, 23 + h * 1.4);
    var rawExpert = Math.max(2.5, 10 + h * 2.8);
    var tot = rawEasy + rawMedium + rawHard + rawExpert;
    return {
      easy:   (rawEasy / tot) * 100,
      medium: (rawMedium / tot) * 100,
      hard:   (rawHard / tot) * 100,
      expert: (rawExpert / tot) * 100,
    };
  }

  function rollDifficulty(forcedId) {
    if (forcedId === 'extreme') forcedId = 'expert';
    if (forcedId && DIFF_BY_ID[forcedId]) return DIFF_BY_ID[forcedId];
    var w = getDifficultyWeights();
    var tot = w.easy + w.medium + w.hard + w.expert;
    var r = Math.random() * tot;
    if (r < w.easy) return DIFF_BY_ID.easy;
    if (r < w.easy + w.medium) return DIFF_BY_ID.medium;
    if (r < w.easy + w.medium + w.hard) return DIFF_BY_ID.hard;
    return DIFF_BY_ID.expert;
  }

  var localKindCounts = {};

  function getKindCountsMap() {
    if (typeof S !== 'undefined' && S) {
      if (!S.life) S.life = {};
      if (!S.life.mgCounts || typeof S.life.mgCounts !== 'object') S.life.mgCounts = {};
      return S.life.mgCounts;
    }
    return localKindCounts;
  }

  function getRecentKindsList() {
    if (typeof S !== 'undefined' && S) {
      if (!S.life) S.life = {};
      if (!Array.isArray(S.life.mgRecent)) S.life.mgRecent = recentKinds.slice();
      return S.life.mgRecent;
    }
    return recentKinds;
  }

  var AREA_POOLS = {
    kitchen: [
      'mama_chop', 'mama_stir', 'mama_flip', 'mama_knead', 'mama_frost', 'mama_taste',
      'kibble_sort', 'treat_balance', 'water_pour', 'treat_catch',
    ],
    dog_shop: [
      'breed_quiz', 'odd_pup', 'find_dog', 'collar_match', 'paw_scramble', 'pair_match',
      'groom_timing', 'belly_rub', 'mood_doctor', 'trick_memory', 'bark_rhythm',
      'order_rush', 'cash_change', 'audit',
    ],
    yard: [
      'whack_mole', 'poop_sweep', 'agility_hop', 'ball_bounce', 'tug_war', 'quick_draw',
      'leash_maze', 'crate_count', 'flea_zap', 'bubble_pop', 'toy_tower', 'gate_lock',
    ],
  };

  function getCurrentArea() {
    if (typeof playerArea === 'function' && typeof S !== 'undefined' && S && S.player) {
      return playerArea();
    }
    return null;
  }

  function getPoolForArea(area) {
    if (area && AREA_POOLS[area]) {
      var list = AREA_POOLS[area].filter(function (k) { return !!KIND_META[k]; });
      if (list.length > 0) return list;
    }
    return ALL_KINDS.slice();
  }

  function areaOfKind(kind) {
    if (!kind) return 'yard';
    for (var a in AREA_POOLS) {
      if (AREA_POOLS[a].indexOf(kind) >= 0) return a;
    }
    return 'yard';
  }

  // Weighted mini-game variety:
  // Once a type of mini-game is played, its likelihood drops sharply compared to unplayed/less-played
  // mini-games (plus a recency penalty), so players naturally cycle through all games while keeping it random.
  function getKindWeights(area) {
    var pool = getPoolForArea(area);
    var counts = getKindCountsMap();
    var rec = getRecentKindsList();
    var minC = Infinity;
    for (var i = 0; i < pool.length; i++) {
      var c = counts[pool[i]] || 0;
      if (c < minC) minC = c;
    }
    if (!isFinite(minC)) minC = 0;

    var weights = {};
    for (var j = 0; j < pool.length; j++) {
      var k = pool[j];
      var cnt = counts[k] || 0;
      var delta = Math.max(0, cnt - minC);
      var w = delta === 0 ? 100 : (10 / Math.pow(3.5, delta - 1));
      if (area === 'kitchen' && k.indexOf('mama_') === 0) {
        w *= 2.5;
      }
      var lastIdx = rec.lastIndexOf(k);
      if (lastIdx >= 0) {
        var age = rec.length - 1 - lastIdx;
        if (age === 0) w *= 0.04;
        else if (age < 5) w *= 0.15;
        else if (age < 12) w *= 0.35;
        else if (age < 22) w *= 0.65;
      }
      weights[k] = Math.max(0.05, w);
    }
    return weights;
  }

  function pickNextKind(forcedKind, forcedArea) {
    if (forcedKind && KIND_META[forcedKind]) return forcedKind;
    var area = forcedArea !== undefined ? forcedArea : getCurrentArea();
    var pool = getPoolForArea(area);
    var weights = getKindWeights(area);
    var tot = 0;
    for (var i = 0; i < pool.length; i++) tot += weights[pool[i]] || 0;
    if (!(tot > 0)) return pickOne(pool);
    var r = Math.random() * tot;
    var acc = 0;
    for (var j = 0; j < pool.length; j++) {
      var k = pool[j];
      acc += weights[k] || 0;
      if (r <= acc) return k;
    }
    return pool[pool.length - 1];
  }

  var EXTRA_GAMES = {};

  function rememberKind(k) {
    if (!k) return;
    var counts = getKindCountsMap();
    counts[k] = (counts[k] || 0) + 1;
    var rec = getRecentKindsList();
    rec.push(k);
    var maxHist = Math.max(10, ALL_KINDS.length - 1);
    while (rec.length > maxHist) rec.shift();
    if (rec !== recentKinds) {
      recentKinds = rec.slice();
    }
  }

  function diffPillHtml(diff) {
    return '<span class="mg-tier-pill ' + diff.id + '">' + diff.badge + '</span>';
  }

  // ---------------- Daycare Penalty Helpers (for failure consequences) ----------------
  function applySpawnPoops(count) {
    if (!S || !(count > 0) || !Array.isArray(S.poops)) return 0;
    var tiles = [];
    if (typeof MAP !== 'undefined' && MAP.yard && typeof dogWalkable === 'function' && typeof TILE !== 'undefined') {
      for (var ty = MAP.yard.y0; ty <= MAP.yard.y1; ty++) {
        for (var tx = MAP.yard.x0; tx <= MAP.yard.x1; tx++) {
          if (dogWalkable(tx, ty)) tiles.push([tx, ty]);
        }
      }
    }
    var placed = 0;
    var shuffled = shuffle(tiles);
    for (var i = 0; i < count && S.poops.length < 14; i++) {
      var px, py;
      if (shuffled.length) {
        var t = shuffled[i % shuffled.length];
        px = (t[0] + 0.5) * TILE + randRange(-8, 8);
        py = (t[1] + 0.5) * TILE + randRange(-8, 8);
      } else if (S.player) {
        px = S.player.x + randRange(-40, 40);
        py = S.player.y + randRange(-40, 40);
      } else {
        break;
      }
      var pid = typeof nid === 'function' ? nid() : Math.floor(Math.random() * 1e7);
      S.poops.push({ id: pid, x: px, y: py, age: 0, seed: Math.random() });
      if (typeof burst === 'function') burst(px, py, 'dust', 5);
      placed++;
    }
    return placed;
  }

  function applyMuddyDogs(count) {
    if (!S || !(count > 0) || !Array.isArray(S.dogs)) return 0;
    var cands = S.dogs.filter(function (d) {
      return d && d.checkedIn && d.state !== 'leaving' && d.state !== 'bath' && d.state !== 'kennel'
        && d.state !== 'leashed' && d.state !== 'npcLeashed' && (!d.need || d.need.type !== 'bath');
    });
    cands = shuffle(cands);
    var muddied = 0;
    for (var i = 0; i < Math.min(count, cands.length); i++) {
      var d = cands[i];
      d.need = { type: 'bath', t: 0, self: null };
      if (d.needs) d.needs.clean = 12;
      d.happy = Math.max(20, (d.happy == null ? 75 : d.happy) - 8);
      if (typeof burst === 'function') burst(d.x, d.y - 16, 'dust', 7);
      if (typeof float === 'function') float(d.x, d.y - 52, '🛁 Got muddy!', '#ffab91', 1.1);
      muddied++;
    }
    return muddied;
  }

  function applyMoodDrop(delta) {
    if (!S || !(delta > 0) || !Array.isArray(S.dogs)) return 0;
    var hit = 0;
    S.dogs.forEach(function (d) {
      if (!d || !d.checkedIn || d.state === 'leaving') return;
      d.happy = Math.max(15, (d.happy == null ? 75 : d.happy) - delta);
      hit++;
    });
    return hit;
  }

  function applyPatienceDrop(frac) {
    if (!S || !(frac > 0) || !Array.isArray(S.owners)) return 0;
    var hit = 0;
    S.owners.forEach(function (o) {
      if (!o || (o.state !== 'waitCheckin' && o.state !== 'waitPickup')) return;
      o.patience = Math.max(10, o.patience * (1 - frac));
      hit++;
    });
    return hit;
  }

  // ---------------- Math Audit Question Generator (Easy / Medium / Hard) ----------------
  function makeIntChoices(ans, traps) {
    var set = {};
    set[String(ans)] = true;
    var out = [ans];
    (traps || []).forEach(function (v) {
      if (out.length < 4 && isFinite(v) && Math.floor(v) === v && !set[String(v)]) {
        set[String(v)] = true;
        out.push(v);
      }
    });
    var spread = Math.max(4, Math.round(Math.abs(ans) * 0.16));
    var tries = 0;
    while (out.length < 4 && tries < 60) {
      tries++;
      var off = randInt(1, spread) * (Math.random() < 0.5 ? -1 : 1);
      var cand = ans + off;
      if (ans >= 0 && cand < 0) cand = Math.abs(cand) + 1;
      if (!set[String(cand)]) {
        set[String(cand)] = true;
        out.push(cand);
      }
    }
    return shuffle(out).map(function (v) { return { label: String(v), val: String(v), correct: v === ans }; });
  }

  function makeDecimalChoices(ans1Dec, traps) {
    var ansStr = ans1Dec.toFixed(1);
    var set = {};
    set[ansStr] = true;
    var out = [ansStr];
    (traps || []).forEach(function (v) {
      var s = Number(v).toFixed(1);
      if (out.length < 4 && !set[s] && Number(s) > 0) {
        set[s] = true;
        out.push(s);
      }
    });
    var deltas = [-0.8, -0.5, -0.3, 0.3, 0.5, 0.7, 1.1, -1.1, 0.4, -0.4];
    var shuffled = shuffle(deltas);
    for (var i = 0; i < shuffled.length && out.length < 4; i++) {
      var cand = Math.max(0.5, ans1Dec + shuffled[i]).toFixed(1);
      if (!set[cand]) { set[cand] = true; out.push(cand); }
    }
    return shuffle(out).map(function (s) { return { label: s, val: s, correct: s === ansStr }; });
  }

  function generateMathQuestion(diffId) {
    if (diffId === 'extreme') diffId = 'expert';
    var a, b, c, ans, expr, hint = '';

    if (diffId === 'easy') {
      var op = randInt(0, 3);
      if (op === 0) { // multiply like 7 x 12
        a = randInt(4, 12); b = randInt(4, 12); ans = a * b;
        expr = a + ' × ' + b;
        return { expr: expr, hint: hint, choices: makeIntChoices(ans, [ans + a, ans - b, a + b]) };
      } else if (op === 1) {
        a = randInt(3, 9); b = randInt(3, 8); c = randInt(5, 19); ans = a * b + c;
        expr = a + ' × ' + b + ' + ' + c;
        return { expr: expr, hint: 'Multiply before adding', choices: makeIntChoices(ans, [a * (b + c), ans + 4, ans - 3]) };
      } else if (op === 2) {
        a = randInt(28, 76); b = randInt(12, a - 6); ans = a - b;
        expr = a + ' − ' + b;
        return { expr: expr, hint: hint, choices: makeIntChoices(ans, [ans + 2, ans - 3, ans + 10]) };
      } else {
        b = randInt(4, 11); ans = randInt(4, 12); a = b * ans;
        expr = a + ' ÷ ' + b;
        return { expr: expr, hint: hint, choices: makeIntChoices(ans, [ans + 1, ans - 1, ans + 2]) };
      }
    }

    if (diffId === 'medium') {
      var mop = randInt(0, 4);
      if (mop === 0) {
        a = randInt(11, 19); b = randInt(3, 9); ans = a * b;
        expr = a + ' × ' + b;
        return { expr: expr, hint: hint, choices: makeIntChoices(ans, [ans + b, ans - a, ans + 10]) };
      } else if (mop === 1) {
        a = randInt(4, 9); b = randInt(4, 9); c = randInt(6, 25); ans = a * b + c;
        expr = a + ' × ' + b + ' + ' + c;
        return { expr: expr, hint: 'Multiply before adding', choices: makeIntChoices(ans, [a * (b + c), ans + 4, ans - 6]) };
      } else if (mop === 2) {
        b = randInt(6, 13); ans = randInt(6, 14); a = b * ans;
        expr = a + ' ÷ ' + b;
        return { expr: expr, hint: hint, choices: makeIntChoices(ans, [ans + 2, ans - 1, ans + 3]) };
      } else if (mop === 3) {
        a = randInt(62, 135); b = randInt(24, 58); ans = a - b;
        expr = a + ' − ' + b;
        return { expr: expr, hint: hint, choices: makeIntChoices(ans, [ans + 10, ans - 10, ans + 2]) };
      } else {
        var r = randInt(7, 14); c = randInt(4, 18); ans = r + c;
        expr = '√' + (r * r) + ' + ' + c;
        return { expr: expr, hint: hint, choices: makeIntChoices(ans, [r + c + 2, r + c - 1, r * 2 + c]) };
      }
    }

    if (diffId === 'expert') {
      var xop = randInt(0, 4);
      if (xop === 0) { // Multi-step square & division: (14² - 36) ÷ 8 + 7 × 3
        c = pickOne([4, 5, 6, 8]);
        var q = randInt(12, 24);
        a = randInt(11, 17);
        b = a * a - c * q;
        var d = randInt(3, 8), e = randInt(4, 9);
        ans = q + d * e;
        var bSign = b >= 0 ? (' − ' + b) : (' + ' + Math.abs(b));
        expr = '(' + a + '²' + bSign + ') ÷ ' + c + ' + ' + d + ' × ' + e;
        return { expr: expr, hint: 'Parentheses & powers first, then ÷ and ×', choices: makeIntChoices(ans, [ans + d, ans - e, (q + d) * e]) };
      } else if (xop === 1) { // Compound percentage + product: 35% of 280 + 6 × 7
        var xpct = pickOne([15, 25, 35, 45, 65, 75]);
        var xbase = pickOne([160, 200, 240, 280, 320, 360]);
        a = randInt(4, 9); b = randInt(5, 11);
        ans = Math.round(xbase * xpct / 100) + a * b;
        expr = xpct + '% of ' + xbase + ' + ' + a + ' × ' + b;
        return { expr: expr, hint: 'Find percentage & product before adding', choices: makeIntChoices(ans, [ans + 14, ans - 12, (Math.round(xbase * xpct / 100) + a) * b]) };
      } else if (xop === 2) { // Radical + square expression: √225 × 6 − 4²
        var xr = randInt(11, 18);
        a = randInt(4, 9);
        b = randInt(3, 8);
        ans = xr * a - b * b;
        expr = '√' + (xr * xr) + ' × ' + a + ' − ' + b + '²';
        return { expr: expr, hint: 'Evaluate √ and square before × and −', choices: makeIntChoices(ans, [xr * (a - b * b), ans + b, ans - a]) };
      } else if (xop === 3) { // Non-perfect square root with multiplier: √340 ≈ 18.4
        var xrads = [210, 260, 290, 340, 380, 420, 460, 520];
        var xrad = pickOne(xrads);
        var xexact = Math.round(Math.sqrt(xrad) * 10) / 10;
        expr = '√' + xrad;
        return {
          expr: expr,
          hint: 'Estimate square root to 1 decimal place',
          choices: makeDecimalChoices(xexact, [xexact + 0.4, xexact - 0.4, xexact + 0.9]),
        };
      } else { // Double product difference: 17 × 14 − 13 × 9
        a = randInt(13, 19); b = randInt(11, 16);
        c = randInt(8, 14); var d2 = randInt(6, 12);
        ans = a * b - c * d2;
        expr = a + ' × ' + b + ' − ' + c + ' × ' + d2;
        return { expr: expr, hint: 'Compute both products before subtracting', choices: makeIntChoices(ans, [ans + 10, ans - 10, ans + c]) };
      }
    }

    // HARD tier: PEMDAS like 100 - 2 x 4, non-perfect square roots like √125, squares & percentages!
    var hop = randInt(0, 4);
    if (hop === 0) { // Order of operations like 100 - 2 x 4 or 200 - 7 x 13
      a = pickOne([100, 120, 150, 180, 200, 240]);
      b = randInt(2, 11); c = randInt(4, 12);
      ans = a - b * c;
      expr = a + ' − ' + b + ' × ' + c;
      return { expr: expr, hint: 'Order of operations (× before −)', choices: makeIntChoices(ans, [(a - b) * c, ans + b, ans - c]) };
    } else if (hop === 1) { // Non-perfect square root like √125 ≈ 11.2
      var rads = [50, 75, 80, 90, 110, 125, 135, 150, 180, 200, 240, 300];
      var rad = pickOne(rads);
      var exact = Math.round(Math.sqrt(rad) * 10) / 10;
      expr = '√' + rad;
      return {
        expr: expr,
        hint: 'Round to 1 decimal place',
        choices: makeDecimalChoices(exact, [exact + 0.6, exact - 0.5, Math.round((rad / 10) * 10) / 10]),
      };
    } else if (hop === 2) { // Square minus product: 13² - 8 × 7
      a = randInt(10, 16); b = randInt(4, 9); c = randInt(5, 9);
      ans = a * a - b * c;
      expr = a + '² − ' + b + ' × ' + c;
      return { expr: expr, hint: 'Square & multiply before subtracting', choices: makeIntChoices(ans, [a * a - b + c, ans + 12, ans - 8]) };
    } else if (hop === 3) { // Parentheses divide
      c = randInt(4, 9);
      ans = randInt(8, 17);
      var sum = c * ans;
      a = randInt(14, sum - 10); b = sum - a;
      expr = '(' + a + ' + ' + b + ') ÷ ' + c;
      return { expr: expr, hint: hint, choices: makeIntChoices(ans, [Math.round(a + b / c), ans + 2, ans - 2]) };
    } else { // Percentage: 15% of 240
      var pct = pickOne([15, 25, 35, 40, 60]);
      var base = pickOne([120, 160, 180, 200, 240, 280, 320]);
      ans = Math.round(base * pct / 100);
      expr = pct + '% of ' + base;
      return { expr: expr, hint: hint, choices: makeIntChoices(ans, [ans + 12, ans - 6, Math.round(base * (pct + 5) / 100)]) };
    }
  }

  function buildAuditQuestions(diffId, count) {
    var qs = [], seen = {}, tries = 0;
    while (qs.length < count && tries < 80) {
      tries++;
      var q = generateMathQuestion(diffId);
      if (!seen[q.expr]) { seen[q.expr] = true; qs.push(q); }
    }
    return qs;
  }

  // ---------------- Countdown Warning Banner ----------------
  function hideBanner() {
    var el = document.getElementById('mgBanner');
    if (el) { el.hidden = true; el.innerHTML = ''; }
  }

  function renderBanner() {
    var el = document.getElementById('mgBanner');
    if (!el || !pending) { hideBanner(); return; }
    var meta = KIND_META[pending.kind];
    var sec = Math.max(1, Math.ceil(pending.timeLeft));
    var pill = pending.diff ? (' ' + diffPillHtml(pending.diff)) : '';
    el.hidden = false;
    el.innerHTML =
      '<div class="mg-warn-inner">' +
        '<span class="mg-warn-ico">' + meta.icon + '</span>' +
        '<div class="mg-warn-txt"><b>' + esc(meta.warn.replace('{s}', String(sec))) + '</b>' + pill + '</div>' +
        '<span class="mg-warn-num">' + sec + '</span>' +
        '<button type="button" id="mgStartNowBtn" class="mg-warn-go">Go!</button>' +
      '</div>';
    var btn = document.getElementById('mgStartNowBtn');
    if (btn) {
      btn.onclick = function () {
        if (typeof initAudio === 'function') initAudio();
        if (pending) {
          var k = pending.kind, d = pending.diff;
          pending = null;
          hideBanner();
          launch(k, d ? d.id : null);
        }
      };
    }
  }

  function startCountdown(forcedKind, forcedDiffId) {
    if (active || pending) return false;
    var kind = pickNextKind(forcedKind);
    var diff = rollDifficulty(forcedDiffId);
    pending = { kind: kind, diff: diff, timeLeft: 5.0, lastSec: 6 };
    renderBanner();
    if (typeof sfx === 'function') sfx('bell');
    return true;
  }

  // ---------------- Reward & Adapted Failure Finalizer ----------------
  function finishMinigame(won, info) {
    if (!active || active.finished) return;
    active.finished = true;
    var mg = active;
    var prevHeat = getHeat();
    var newHeat = prevHeat;
    var diffId = mg.diff ? mg.diff.id : 'easy';
    if (S) {
      if (!S.life) S.life = {};
      S.life.mgPlayed = (S.life.mgPlayed || 0) + 1;
      if (won) S.life.mgWon = (S.life.mgWon || 0) + 1;
      if (won) {
        if (diffId === 'easy') newHeat = setHeat(prevHeat + 0.75);
        else if (diffId === 'medium') newHeat = setHeat(prevHeat + 1.0);
        else if (diffId === 'hard') newHeat = setHeat(prevHeat + 1.75);
        else newHeat = setHeat(prevHeat + 2.0);
      } else {
        if (diffId === 'expert') newHeat = setHeat(prevHeat - 3.5);
        else if (diffId === 'hard') newHeat = setHeat(prevHeat - 2.5);
        else if (diffId === 'medium') newHeat = setHeat(prevHeat - 1.5);
        else newHeat = setHeat(prevHeat - 1.0);
      }
    }

    var cash = info.cash || 0;
    var hearts = info.hearts || 0;
    var rep = info.rep || 0;
    var shave = info.shave || 0;

    // Failure consequences adapted to each game
    var fine = info.fine || 0;
    var actualFine = 0;
    var actualHeartsLost = 0;
    var poopsAdded = 0;
    var dogsMuddied = 0;
    var dogsMoodHit = 0;
    var ownersHit = 0;

    if (S) {
      if (won) {
        if (cash > 0) {
          S.cash += cash;
          if (S.stats) S.stats.earned = (S.stats.earned || 0) + cash;
          if (S.life) S.life.earned = (S.life.earned || 0) + cash;
        }
        if (hearts > 0 && typeof gainHearts === 'function') gainHearts(hearts, S.player.x, S.player.y - 60);
        if (rep > 0 && typeof boostRep === 'function') boostRep(rep, S.player.x, S.player.y - 80);
        if (shave > 0 && typeof shaveActiveTimers === 'function') shaveActiveTimers(shave, info.shortTag || 'Mini-Game!', S.player.x, S.player.y - 40);
        if (typeof gainXP === 'function') gainXP(info.xp || 14);
        if (typeof confetti === 'function') confetti(S.player.x, S.player.y - 40, 46);
        if (typeof sfx === 'function') sfx('level');
      } else {
        if (info.spawnPoops > 0) poopsAdded = applySpawnPoops(info.spawnPoops);
        if (info.muddyDogs > 0) {
          dogsMuddied = applyMuddyDogs(info.muddyDogs);
          // If no yard dogs were eligible to get muddy, convert unapplied mud into extra cleanup cost
          if (dogsMuddied < info.muddyDogs) fine += (info.muddyDogs - dogsMuddied) * 12;
        }
        if (info.moodDrop > 0) dogsMoodHit = applyMoodDrop(info.moodDrop);
        if (info.patienceDrop > 0) ownersHit = applyPatienceDrop(info.patienceDrop);
        if (info.loseHearts > 0) {
          actualHeartsLost = Math.min(Math.floor(S.hearts || 0), info.loseHearts);
          S.hearts = Math.max(0, (S.hearts || 0) - actualHeartsLost);
        }
        if (fine > 0) {
          actualFine = Math.min(Math.floor(S.cash || 0), fine);
          S.cash = Math.max(0, S.cash - actualFine);
          if (S.stats) S.stats.spent = (S.stats.spent || 0) + actualFine;
        }
        if (rep < 0 && typeof dropRep === 'function') {
          dropRep(Math.abs(rep), info.failRepMsg || (KIND_META[mg.kind].icon + ' ' + KIND_META[mg.kind].title + ' failed!'), S.player.x, S.player.y - 60);
        }
        if (typeof FX !== 'undefined') FX.shake = Math.max(FX.shake || 0, 0.3);
        if (typeof sfx === 'function') sfx('error');
      }
      if (typeof MP !== 'undefined' && MP.recordAction) {
        MP.recordAction('minigame', {
          item: mg.kind,
          name: info.headline || KIND_META[mg.kind].title,
          icon: KIND_META[mg.kind].icon,
          earned: won ? cash : 0,
          cost: actualFine,
          shave: won ? shave : 0,
          perfect: !!won,
        });
      }
      if (typeof saveGame === 'function') saveGame();
    }

    var rewardsHtml = '';
    if (won) {
      var chips = [];
      if (cash > 0) chips.push('<span class="mg-rew good">+' + fmtMoney(cash) + '</span>');
      if (hearts > 0) chips.push('<span class="mg-rew heart">+' + hearts + '💛</span>');
      if (rep > 0) chips.push('<span class="mg-rew star">+' + rep.toFixed(2) + '★</span>');
      if (shave > 0 && typeof activeBuildCount === 'function' && activeBuildCount() > 0) {
        chips.push('<span class="mg-rew time">⏱ -' + fmtDur(shave) + '</span>');
      }
      rewardsHtml = '<div class="mg-rew-row">' + chips.join('') + '</div>';
    } else {
      var fChips = [];
      if (actualFine > 0) fChips.push('<span class="mg-rew bad">-' + fmtMoney(actualFine) + ' ' + esc(info.fineLabel || 'Fine') + '</span>');
      if (rep < 0) fChips.push('<span class="mg-rew bad">' + rep.toFixed(2) + '★</span>');
      if (actualHeartsLost > 0) fChips.push('<span class="mg-rew bad">-' + actualHeartsLost + '💛</span>');
      if (poopsAdded > 0) fChips.push('<span class="mg-rew bad">+' + poopsAdded + '💩 Yard Mess</span>');
      if (dogsMuddied > 0) fChips.push('<span class="mg-rew bad">' + dogsMuddied + '🛁 Muddy Pup' + (dogsMuddied > 1 ? 's' : '') + '</span>');
      if (dogsMoodHit > 0 && info.moodDrop > 0) fChips.push('<span class="mg-rew bad">-' + info.moodDrop + '😿 Pup Mood</span>');
      if (ownersHit > 0) fChips.push('<span class="mg-rew bad">⏱️ Queue Impatient</span>');
      if (fChips.length) rewardsHtml = '<div class="mg-rew-row">' + fChips.join('') + '</div>';
    }

    var wNow = getDifficultyWeights();
    var oddsSummary = Math.round(wNow.easy) + '% Easy · ' + Math.round(wNow.medium) + '% Med · ' +
      Math.round(wNow.hard) + '% Hard · ' + Math.round(wNow.expert) + '% Expert';
    var heatNoteHtml = '';
    if (newHeat > prevHeat) {
      heatNoteHtml = '<div class="mg-heat up">🔥 Expert chance up! Next odds: ' + oddsSummary + '</div>';
    } else if (newHeat < prevHeat) {
      heatNoteHtml = '<div class="mg-heat cool">🧊 Expert chance lowered! Next odds: ' + oddsSummary + '</div>';
    }

    var card = document.querySelector('#modal .card');
    if (card) {
      card.innerHTML =
        '<div class="mg-res">' +
          '<div class="mg-res-ico">' + (won ? '🏆' : KIND_META[mg.kind].icon) + '</div>' +
          '<div class="mg-res-pill">' + diffPillHtml(mg.diff) + '</div>' +
          '<h2>' + esc(info.headline || (won ? 'Challenge Complete!' : 'Challenge Failed!')) + '</h2>' +
          '<p>' + esc(info.detail || '') + '</p>' +
          rewardsHtml +
          heatNoteHtml +
          '<div class="row"><button id="mgDoneBtn" class="primary big">Back to Daycare</button></div>' +
        '</div>';
      var doneBtn = document.getElementById('mgDoneBtn');
      if (doneBtn) {
        doneBtn.onclick = function () {
          if (typeof sfx === 'function') sfx('click');
          active = null;
          rollTimer = ROLL_INTERVAL;
          if (typeof closeModal === 'function') closeModal();
        };
      }
    } else {
      active = null;
      rollTimer = ROLL_INTERVAL;
    }
  }

  // ============================================================================================
  // 1. COMPANY ACCOUNTS AUDIT (Math & Order of Operations)
  // ============================================================================================
  var AUDIT_CFG = {
    easy:   { count: 5, time: 22, wrongPen: 2.5, cash: 50,  hearts: 3,  rep: 0.10, shave: 900,  fine: 30,  failRep: -0.08, loseHearts: 0 },
    medium: { count: 6, time: 26, wrongPen: 3.0, cash: 90,  hearts: 5,  rep: 0.15, shave: 1500, fine: 60,  failRep: -0.15, loseHearts: 1 },
    hard:   { count: 7, time: 33, wrongPen: 3.5, cash: 175, hearts: 9,  rep: 0.24, shave: 3000, fine: 105, failRep: -0.24, loseHearts: 2 },
    expert: { count: 8, time: 35, wrongPen: 4.0, cash: 280, hearts: 14, rep: 0.35, shave: 4500, fine: 160, failRep: -0.35, loseHearts: 4 },
  };

  function startAudit(diff) {
    var cfg = AUDIT_CFG[diff.id];
    var questions = buildAuditQuestions(diff.id, cfg.count);
    active = {
      kind: 'audit',
      diff: diff,
      cfg: cfg,
      questions: questions,
      idx: 0,
      wrong: 0,
      timeLeft: cfg.time,
      maxTime: cfg.time,
      finished: false,
    };

    openModal(
      '<div class="mg-head">' +
        '<span>📊 Company Audit</span>' +
        diffPillHtml(diff) +
        '<span class="mg-timer" id="mgTimer">' + cfg.time.toFixed(1) + 's</span>' +
      '</div>' +
      '<div class="mg-tbar"><div id="mgTbarFill" style="width:100%"></div></div>' +
      '<div class="mg-dots" id="mgDots"></div>' +
      '<div class="mg-math-box" id="mgMathBox">' +
        '<div class="mg-math-q" id="mgMathExpr"></div>' +
        '<div class="mg-math-hint" id="mgMathHint"></div>' +
      '</div>' +
      '<div class="mg-choices" id="mgChoices"></div>' +
      '<p class="mg-sub">Balance all ' + cfg.count + ' books before time runs out! Wrong tap: −' + cfg.wrongPen.toFixed(1) + 's. Fail = tax fine &amp; ★ loss.</p>',
      'minigame', 'mg-card'
    );
    renderAuditQuestion();
  }

  function renderAuditQuestion() {
    if (!active || active.kind !== 'audit' || active.finished) return;
    var q = active.questions[active.idx];
    var dots = document.getElementById('mgDots');
    if (dots) {
      var dh = '';
      for (var i = 0; i < active.questions.length; i++) {
        dh += '<i class="' + (i < active.idx ? 'done' : i === active.idx ? 'now' : '') + '"></i>';
      }
      dots.innerHTML = dh + '<span>Q' + (active.idx + 1) + ' / ' + active.questions.length + '</span>';
    }
    var exprEl = document.getElementById('mgMathExpr');
    var hintEl = document.getElementById('mgMathHint');
    var chEl = document.getElementById('mgChoices');
    if (exprEl) exprEl.textContent = q.expr + ' = ?';
    if (hintEl) hintEl.textContent = q.hint || 'Tap the right answer';
    if (chEl) {
      chEl.innerHTML = q.choices.map(function (ch, idx) {
        return '<button type="button" class="wood mg-ch-btn" data-mgi="' + idx + '">' + esc(ch.label) + '</button>';
      }).join('');
      chEl.querySelectorAll('[data-mgi]').forEach(function (btn) {
        btn.onclick = function () {
          if (!active || active.finished) return;
          if (typeof initAudio === 'function') initAudio();
          var ci = +btn.getAttribute('data-mgi');
          var picked = q.choices[ci];
          if (picked && picked.correct) {
            btn.classList.add('right');
            playNote(660 + active.idx * 75, 0.14, 0.22);
            active.idx++;
            if (active.idx >= active.questions.length) {
              var c = active.cfg;
              finishMinigame(true, {
                headline: active.diff.label + ' Audit Passed!',
                detail: 'All ' + c.count + ' books balanced with ' + active.timeLeft.toFixed(1) + 's left!' + (active.wrong === 0 ? ' Spotless record!' : ''),
                cash: c.cash + (active.wrong === 0 ? 15 : 0),
                hearts: c.hearts,
                rep: c.rep,
                shave: c.shave,
                xp: 12 + c.hearts * 2,
                shortTag: 'Audit Pass!',
              });
            } else {
              setTimeout(renderAuditQuestion, 130);
            }
          } else {
            btn.classList.add('wrong');
            btn.disabled = true;
            active.wrong++;
            active.timeLeft = Math.max(0.2, active.timeLeft - active.cfg.wrongPen);
            if (typeof sfx === 'function') sfx('error');
            var box = document.getElementById('mgMathBox');
            if (box) { box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake'); }
          }
        };
      });
    }
  }

  // ============================================================================================
  // 2. SPEED PHOTO CHECK (Spot Target Dogs One at a Time)
  // ============================================================================================
  var FIND_CFG = {
    easy:   { crowd: 12, targets: 4, perDogSec: 7.5,  cash: 55,  hearts: 3,  rep: 0.10, shave: 900,  fine: 20,  failRep: -0.12, loseHearts: 1 },
    medium: { crowd: 15, targets: 5, perDogSec: 6.2,  cash: 95,  hearts: 5,  rep: 0.15, shave: 1500, fine: 40,  failRep: -0.20, loseHearts: 2 },
    hard:   { crowd: 16, targets: 6, perDogSec: 5.0,  cash: 165, hearts: 8,  rep: 0.22, shave: 2700, fine: 70,  failRep: -0.30, loseHearts: 3 },
    expert: { crowd: 16, targets: 7, perDogSec: 4.0,  cash: 265, hearts: 13, rep: 0.34, shave: 4200, fine: 115, failRep: -0.40, loseHearts: 4 },
  };

  function startFindDog(diff) {
    var cfg = FIND_CFG[diff.id];
    var allBreeds = (typeof BREEDS !== 'undefined' && BREEDS.length) ? BREEDS : [{ id: 'golden', name: 'Golden Retriever', coats: [{ name: 'Golden' }] }];
    var chosen = shuffle(allBreeds).slice(0, Math.min(cfg.crowd, allBreeds.length));
    var CW = 336, CH = 264;

    var slots = [];
    for (var r = 0; r < 4; r++) {
      for (var c = 0; c < 4; c++) {
        slots.push({ cx: 42 + c * 84 + randRange(-10, 10), cy: 42 + r * 60 + randRange(-6, 6) });
      }
    }
    slots = shuffle(slots);

    var dogs = chosen.map(function (b, i) {
      var coatCount = (b.coats && b.coats.length) ? b.coats.length : 1;
      var coat = randInt(0, coatCount - 1);
      var coatName = (b.coats && b.coats[coat] && b.coats[coat].name) ? b.coats[coat].name : '';
      return {
        id: i, breed: b.id, breedName: b.name, coat: coat, coatName: coatName,
        x: slots[i].cx, y: slots[i].cy, r: 25, found: false,
        seed: randInt(1, 9999), mood: pickOne(['happy', 'happy', 'excited', 'neutral']),
      };
    });

    var targets = shuffle(dogs.map(function (d) { return d.id; })).slice(0, Math.min(cfg.targets, dogs.length));
    var bushes = [];
    for (var bi = 0; bi < 7; bi++) bushes.push({ x: randRange(18, CW - 18), y: randRange(24, CH - 16), rx: randRange(14, 24), ry: randRange(9, 14), col: pickOne(['#4e8d3d', '#5d9f48', '#447c36']) });
    var flowers = [];
    for (var fl = 0; fl < 18; fl++) flowers.push({ x: randRange(10, CW - 10), y: randRange(14, CH - 10), col: pickOne(['#ffe066', '#ff8fb1', '#ffffff', '#b3e5fc']) });

    active = {
      kind: 'find_dog', diff: diff, cfg: cfg, cw: CW, ch: CH,
      dogs: dogs, targets: targets, tIdx: 0,
      timeLeft: cfg.perDogSec, maxTime: cfg.perDogSec,
      foundCount: 0, fx: [], bushes: bushes, flowers: flowers, finished: false,
    };

    openModal(
      '<div class="mg-head">' +
        '<span>📸 Photo Check</span>' +
        diffPillHtml(diff) +
        '<span class="mg-timer" id="mgTimer">' + cfg.perDogSec.toFixed(1) + 's</span>' +
      '</div>' +
      '<div class="mg-tbar"><div id="mgTbarFill" style="width:100%"></div></div>' +
      '<div class="mg-target-bar" id="mgFindTarget"></div>' +
      '<div class="mg-photo-wrap"><canvas id="mgCanvas" width="' + (CW * 2) + '" height="' + (CH * 2) + '" style="width:' + CW + 'px;height:' + CH + 'px"></canvas></div>' +
      '<p class="mg-sub">Spot each dog in ' + cfg.perDogSec.toFixed(1) + 's! Wrong tap: −1.5s. Fail = refund &amp; ★ drop.</p>',
      'minigame', 'mg-card'
    );

    renderFindTarget();
    drawFindPhoto();

    var cv = document.getElementById('mgCanvas');
    if (cv) {
      cv.addEventListener('pointerdown', function (ev) {
        if (!active || active.kind !== 'find_dog' || active.finished) return;
        if (typeof initAudio === 'function') initAudio();
        var rect = cv.getBoundingClientRect();
        var px = (ev.clientX - rect.left) * (active.cw / rect.width);
        var py = (ev.clientY - rect.top) * (active.ch / rect.height);
        var best = null, bd = 34;
        for (var i = 0; i < active.dogs.length; i++) {
          var dg = active.dogs[i];
          var d = Math.hypot(px - dg.x, py - dg.y);
          if (d < bd) { bd = d; best = dg; }
        }
        if (!best) return;

        var wantId = active.targets[active.tIdx];
        if (best.id === wantId) {
          best.found = true;
          active.foundCount++;
          active.fx.push({ x: best.x, y: best.y - 14, text: '✓ Found!', col: '#7ef27a', life: 0.9 });
          playNote(740 + active.tIdx * 80, 0.16, 0.24);
          active.tIdx++;
          if (active.tIdx >= active.targets.length) {
            drawFindPhoto();
            var c = active.cfg;
            setTimeout(function () {
              finishMinigame(true, {
                headline: 'Eagle-Eyed Keeper!',
                detail: 'Spotted all ' + active.targets.length + ' dogs in the daycare group photo!',
                cash: c.cash, hearts: c.hearts, rep: c.rep, shave: c.shave, xp: 14 + c.hearts * 2,
                shortTag: 'Photo Check!',
              });
            }, 200);
          } else {
            active.timeLeft = active.cfg.perDogSec;
            renderFindTarget();
            drawFindPhoto();
          }
        } else if (!best.found) {
          active.timeLeft = Math.max(0.2, active.timeLeft - 1.5);
          active.fx.push({ x: best.x, y: best.y - 12, text: '✗ -1.5s', col: '#ff7b72', life: 0.75 });
          if (typeof sfx === 'function') sfx('error');
          drawFindPhoto();
        }
      });
    }
  }

  function renderFindTarget() {
    if (!active || active.kind !== 'find_dog') return;
    var el = document.getElementById('mgFindTarget');
    if (!el) return;
    var dg = active.dogs[active.targets[active.tIdx]];
    if (!dg) return;
    var imgUrl = typeof dogPortraitURL === 'function'
      ? dogPortraitURL(dg.breed, dg.coat, 96, { bg: 'badge', mood: dg.mood, seed: dg.seed })
      : '';
    el.innerHTML =
      (imgUrl ? '<img src="' + imgUrl + '" alt="">' : '<span class="mg-fb-ico">🐶</span>') +
      '<div class="mg-target-txt">' +
        '<small>FIND DOG ' + (active.tIdx + 1) + ' OF ' + active.targets.length + '</small>' +
        '<b>' + esc(dg.breedName) + '</b>' +
        (dg.coatName ? '<span>' + esc(dg.coatName) + ' coat</span>' : '') +
      '</div>';
  }

  function drawFindPhoto() {
    if (!active || active.kind !== 'find_dog') return;
    var cv = document.getElementById('mgCanvas');
    if (!cv) return;
    var c = cv.getContext('2d');
    var cw = active.cw, ch = active.ch, t = active._animT || 0;
    c.save(); c.scale(2, 2);

    var grd = c.createLinearGradient(0, 0, 0, ch);
    grd.addColorStop(0, '#78be5a'); grd.addColorStop(0.22, '#6cb250'); grd.addColorStop(1, '#589c42');
    c.fillStyle = grd; c.fillRect(0, 0, cw, ch);

    c.fillStyle = '#a8743f'; c.fillRect(0, 4, cw, 10);
    c.fillStyle = '#c9935a';
    for (var fx = 4; fx < cw; fx += 18) {
      c.fillRect(fx, 0, 12, 18);
      c.strokeStyle = '#4a3426'; c.lineWidth = 1; c.strokeRect(fx, 0, 12, 18);
    }

    (active.bushes || []).forEach(function (b, bi) {
      var sw = Math.sin(t * 2.5 + bi) * 1.4;
      c.fillStyle = b.col; c.beginPath(); c.ellipse(b.x + sw, b.y, b.rx, b.ry, 0, 0, Math.PI * 2); c.fill();
    });
    (active.flowers || []).forEach(function (f, fi) {
      var bob = Math.sin(t * 4 + fi) * 0.9;
      c.fillStyle = f.col; c.beginPath(); c.arc(f.x, f.y + bob, 2.5, 0, Math.PI * 2); c.fill();
    });

    var sorted = active.dogs.slice().sort(function (a, b) { return a.y - b.y; });
    sorted.forEach(function (dg) {
      var phase = t * 4.2 + dg.id * 1.37;
      var bobY = Math.sin(phase) * 2.2;
      var tilt = Math.cos(phase * 0.8) * 0.055;
      c.fillStyle = 'rgba(30, 20, 10, 0.22)';
      c.beginPath(); c.ellipse(dg.x, dg.y + 18, 17 - bobY * 0.4, 7, 0, 0, Math.PI * 2); c.fill();
      var sz = 46;
      c.save();
      c.translate(dg.x, dg.y + bobY);
      c.rotate(tilt);
      if (typeof drawDogPortrait === 'function') {
        try { drawDogPortrait(c, dg.breed, dg.coat, -sz / 2, -sz / 2 - 2, sz, { mood: dg.mood, seed: dg.seed }); }
        catch (e) { c.font = '26px sans-serif'; c.textAlign = 'center'; c.fillText('🐶', 0, 8); }
      } else {
        c.font = '26px sans-serif'; c.textAlign = 'center'; c.fillText('🐶', 0, 8);
      }
      c.restore();
      if (dg.found) {
        c.strokeStyle = '#7ef27a'; c.lineWidth = 2.5;
        c.beginPath(); c.arc(dg.x, dg.y + bobY, 22, 0, Math.PI * 2); c.stroke();
        c.fillStyle = '#3f8f37'; c.beginPath(); c.arc(dg.x + 15, dg.y - 15 + bobY, 8, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#fff'; c.font = 'bold 11px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('✓', dg.x + 15, dg.y - 14.5 + bobY);
      }
    });

    // Fluttering yard butterflies & camera viewfinder overlay
    for (var bfi = 0; bfi < 3; bfi++) {
      var bx = ((t * (28 + bfi * 11) + bfi * 110) % (cw + 24)) - 12;
      var by = 36 + bfi * 68 + Math.sin(t * 6 + bfi * 2) * 10;
      c.font = '13px sans-serif'; c.textAlign = 'center';
      c.fillText(bfi % 2 ? '🦋' : '🐝', bx, by);
    }
    c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 2;
    var vf = 10, vl = 16;
    c.beginPath();
    c.moveTo(vf, vf + vl); c.lineTo(vf, vf); c.lineTo(vf + vl, vf);
    c.moveTo(cw - vf - vl, vf); c.lineTo(cw - vf, vf); c.lineTo(cw - vf, vf + vl);
    c.moveTo(vf, ch - vf - vl); c.lineTo(vf, ch - vf); c.lineTo(vf + vl, ch - vf);
    c.moveTo(cw - vf - vl, ch - vf); c.lineTo(cw - vf, ch - vf); c.lineTo(cw - vf, ch - vf - vl);
    c.stroke();
    if (Math.sin(t * 5) > -0.2) {
      c.fillStyle = '#ff3b30'; c.beginPath(); c.arc(cw - 44, 18, 3.8, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#fff'; c.font = 'bold 9px sans-serif'; c.textAlign = 'left'; c.fillText('REC', cw - 37, 21);
    }

    (active.fx || []).forEach(function (p) {
      c.save(); c.globalAlpha = Math.max(0, Math.min(1, p.life * 1.4));
      c.font = 'bold 13px sans-serif'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = '#2a1a10';
      c.strokeText(p.text, p.x, p.y); c.fillStyle = p.col; c.fillText(p.text, p.x, p.y);
      c.restore();
    });
    if (typeof MG_STAGE !== 'undefined') MG_STAGE.drawCanvasOverlay(c, active, cw, ch);
    c.restore();
  }

  // ============================================================================================
  // 3. TREAT DELIVERY SPILL (15s Reflex Basket Catch)
  // ============================================================================================
  var TREAT_CFG = {
    easy:   { goal: 16, basketW: 58, spawnA: 0.34, spawnB: 0.50, junk: 0.26, spdMul: 1.08, cash: 50,  hearts: 3,  rep: 0.09, shave: 900,  fine: 25,  poops: 1, moodDrop: 6,  failRep: 0 },
    medium: { goal: 22, basketW: 52, spawnA: 0.27, spawnB: 0.41, junk: 0.33, spdMul: 1.28, cash: 90,  hearts: 5,  rep: 0.14, shave: 1500, fine: 45,  poops: 2, moodDrop: 12, failRep: -0.06 },
    hard:   { goal: 28, basketW: 45, spawnA: 0.21, spawnB: 0.33, junk: 0.40, spdMul: 1.50, cash: 155, hearts: 8,  rep: 0.20, shave: 2400, fine: 75,  poops: 3, moodDrop: 18, failRep: -0.12 },
    expert: { goal: 34, basketW: 40, spawnA: 0.16, spawnB: 0.27, junk: 0.46, spdMul: 1.72, cash: 255, hearts: 13, rep: 0.32, shave: 3900, fine: 120, poops: 4, moodDrop: 24, failRep: -0.22 },
  };

  function startTreatCatch(diff) {
    var cfg = TREAT_CFG[diff.id];
    var CW = 330, CH = 256;
    active = {
      kind: 'treat_catch', diff: diff, cfg: cfg, cw: CW, ch: CH,
      basketX: CW / 2, basketW: cfg.basketW, score: 0, goal: cfg.goal,
      bonusHearts: 0, timeLeft: 15.0, maxTime: 15.0, spawnT: 0.18,
      items: [], fx: [], dragging: false, finished: false,
    };

    openModal(
      '<div class="mg-head">' +
        '<span>🍪 Treat Spill</span>' +
        diffPillHtml(diff) +
        '<span class="mg-score" id="mgScore">0 / ' + cfg.goal + '</span>' +
        '<span class="mg-timer" id="mgTimer">15.0s</span>' +
      '</div>' +
      '<div class="mg-tbar"><div id="mgTbarFill" style="width:100%"></div></div>' +
      '<div class="mg-photo-wrap"><canvas id="mgCanvas" width="' + (CW * 2) + '" height="' + (CH * 2) + '" style="width:' + CW + 'px;height:' + CH + 'px;touch-action:none"></canvas></div>' +
      '<p class="mg-sub">Slide to catch ' + cfg.goal + '+ treats (🦴🍪🥩💛) &amp; dodge 🥾🧦! Fail = restock cost &amp; yard mess.</p>',
      'minigame', 'mg-card'
    );

    var cv = document.getElementById('mgCanvas');
    if (cv) {
      var moveBasket = function (ev) {
        if (!active || active.kind !== 'treat_catch' || active.finished) return;
        var rect = cv.getBoundingClientRect();
        var px = (ev.clientX - rect.left) * (active.cw / rect.width);
        active.basketX = Math.max(active.basketW / 2 + 4, Math.min(active.cw - active.basketW / 2 - 4, px));
      };
      cv.addEventListener('pointerdown', function (ev) {
        if (typeof initAudio === 'function') initAudio();
        if (active) active.dragging = true;
        moveBasket(ev);
      });
      cv.addEventListener('pointermove', function (ev) { if (active && active.dragging) moveBasket(ev); });
      cv.addEventListener('pointerup', function () { if (active) active.dragging = false; });
      cv.addEventListener('pointercancel', function () { if (active) active.dragging = false; });
    }
    drawTreatCatch();
  }

  function updateTreatCatch(dt) {
    var a = active, cfg = a.cfg;
    a.spawnT -= dt;
    if (a.spawnT <= 0) {
      a.spawnT = randRange(cfg.spawnA, cfg.spawnB);
      var roll = Math.random();
      var spec;
      if (roll < cfg.junk * 0.65) spec = { ico: '🥾', pts: -2, bad: true, spd: randRange(130, 172) * cfg.spdMul };
      else if (roll < cfg.junk) spec = { ico: '🧦', pts: -2, bad: true, spd: randRange(125, 165) * cfg.spdMul };
      else if (roll < cfg.junk + 0.12) spec = { ico: '💛', pts: 2, heart: true, spd: randRange(145, 188) * cfg.spdMul };
      else if (roll < cfg.junk + 0.34) spec = { ico: '🥩', pts: 2, spd: randRange(135, 178) * cfg.spdMul };
      else if (roll < cfg.junk + 0.66) spec = { ico: '🍪', pts: 1, spd: randRange(115, 152) * cfg.spdMul };
      else spec = { ico: '🦴', pts: 1, spd: randRange(115, 152) * cfg.spdMul };
      a.items.push({ x: randRange(24, a.cw - 24), y: -16, ico: spec.ico, pts: spec.pts, bad: !!spec.bad, heart: !!spec.heart, spd: spec.spd, rot: randRange(-0.3, 0.3) });
    }

    var by = a.ch - 32;
    for (var i = a.items.length - 1; i >= 0; i--) {
      var it = a.items[i];
      it.y += it.spd * dt;
      if (Math.abs(it.y - by) < 22 && Math.abs(it.x - a.basketX) < a.basketW * 0.56) {
        a.items.splice(i, 1);
        a.score = Math.max(0, a.score + it.pts);
        if (it.heart) a.bonusHearts++;
        a.fx.push({ x: it.x, y: by - 18, text: it.bad ? 'Yuck! -2' : ('+' + it.pts + (it.heart ? '💛' : '')), col: it.bad ? '#ff7b72' : '#ffe066', life: 0.7 });
        if (it.bad) { if (typeof sfx === 'function') sfx('error'); }
        else playNote(it.heart ? 880 : (it.pts > 1 ? 660 : 540), 0.11, 0.18);
        var sc = document.getElementById('mgScore');
        if (sc) sc.textContent = a.score + ' / ' + a.goal;
        continue;
      }
      if (it.y > a.ch + 24) a.items.splice(i, 1);
    }

    for (var j = a.fx.length - 1; j >= 0; j--) {
      a.fx[j].y -= 28 * dt;
      a.fx[j].life -= dt;
      if (a.fx[j].life <= 0) a.fx.splice(j, 1);
    }
    drawTreatCatch();
  }

  function drawTreatCatch() {
    var a = active, cv = document.getElementById('mgCanvas');
    if (!a || !cv) return;
    var c = cv.getContext('2d'), t = a._animT || 0;
    c.save(); c.scale(2, 2);

    var g = c.createLinearGradient(0, 0, 0, a.ch);
    g.addColorStop(0, '#fff4d6'); g.addColorStop(0.75, '#f5e1b8'); g.addColorStop(1, '#d8b67b');
    c.fillStyle = g; c.fillRect(0, 0, a.cw, a.ch);
    c.fillStyle = 'rgba(122, 78, 42, 0.12)'; c.fillRect(0, 58, a.cw, 6); c.fillRect(0, 134, a.cw, 6);

    // Striped bakery awning & Chef Pup tossing treats at the top
    for (var sx = 0; sx < a.cw; sx += 24) {
      c.fillStyle = (sx / 24) % 2 === 0 ? '#e05246' : '#fff8eb';
      c.fillRect(sx, 0, 24, 14);
      c.beginPath(); c.arc(sx + 12, 14, 12, 0, Math.PI); c.fill();
    }
    var chefX = a.cw / 2 + Math.sin(t * 2.4) * (a.cw * 0.34);
    c.font = '20px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('👩🏻‍🍳', chefX, 18);

    a.items.forEach(function (it) {
      c.save(); c.translate(it.x, it.y); c.rotate(it.rot + t * (it.bad ? -2.2 : 2.6));
      c.font = '24px sans-serif'; c.fillText(it.ico, 0, 0);
      c.restore();
    });

    var bx = a.basketX - a.basketW / 2, by = a.ch - 40;
    var bounce = (a._actionPulse || 0) * 5;
    // Happy puppy riding inside the basket catching treats
    c.font = '24px sans-serif';
    c.fillText((a._reactBad > 0) ? '😖' : '🐶', a.basketX, by - 8 - bounce);
    c.fillStyle = '#c48342'; c.strokeStyle = '#3b2a20'; c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(bx, by - bounce * 0.5); c.lineTo(bx + a.basketW, by - bounce * 0.5);
    c.lineTo(bx + a.basketW - 9, by + 26); c.lineTo(bx + 9, by + 26);
    c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#e3a862'; c.fillRect(bx - 3, by - 5 - bounce * 0.5, a.basketW + 6, 8); c.strokeRect(bx - 3, by - 5 - bounce * 0.5, a.basketW + 6, 8);
    c.font = '13px sans-serif'; c.fillText('🐾', a.basketX, by + 13);

    a.fx.forEach(function (f) {
      c.save(); c.globalAlpha = Math.max(0, Math.min(1, f.life * 1.5));
      c.font = 'bold 13px sans-serif'; c.lineWidth = 3; c.strokeStyle = '#2a1a10';
      c.strokeText(f.text, f.x, f.y); c.fillStyle = f.col; c.fillText(f.text, f.x, f.y);
      c.restore();
    });
    if (typeof MG_STAGE !== 'undefined') MG_STAGE.drawCanvasOverlay(c, a, a.cw, a.ch);
    c.restore();
  }

  // ============================================================================================
  // 4. TALENT SCOUT AUDITION (Musical Puppy Trick Memory)
  // ============================================================================================
  var ALL_TRICKS = [
    { id: 0, icon: '🐾', name: 'Sit',       col: '#e8796c', freq: 440 },
    { id: 1, icon: '🔄', name: 'Roll Over', col: '#f2c14e', freq: 523.25 },
    { id: 2, icon: '🗣️', name: 'Speak',     col: '#42b8a8', freq: 659.25 },
    { id: 3, icon: '🦴', name: 'Jump',      col: '#78c85e', freq: 783.99 },
    { id: 4, icon: '🌀', name: 'Spin',      col: '#9c7ce8', freq: 880 },
    { id: 5, icon: '🤝', name: 'Shake',     col: '#ef9348', freq: 987.77 },
  ];

  var TRICK_CFG = {
    easy:   { pads: 4, lens: [3, 4, 5],    showStep: 0.48, inputSec: 10.5, cash: 55,  hearts: 3,  rep: 0.11, shave: 900,  fine: 0,  failRep: -0.12, loseHearts: 1 },
    medium: { pads: 6, lens: [4, 5, 6],    showStep: 0.40, inputSec: 9.5,  cash: 100, hearts: 6,  rep: 0.16, shave: 1800, fine: 25, failRep: -0.20, loseHearts: 2 },
    hard:   { pads: 6, lens: [4, 5, 6, 7], showStep: 0.33, inputSec: 8.5,  cash: 175, hearts: 9,  rep: 0.25, shave: 3000, fine: 50, failRep: -0.32, loseHearts: 3 },
    expert: { pads: 6, lens: [5, 6, 7, 8], showStep: 0.27, inputSec: 8.0,  cash: 280, hearts: 14, rep: 0.36, shave: 4500, fine: 90, failRep: -0.42, loseHearts: 4 },
  };

  function startTrickMemory(diff) {
    var cfg = TRICK_CFG[diff.id];
    var maxLen = cfg.lens[cfg.lens.length - 1];
    var seq = [];
    for (var i = 0; i < maxLen; i++) seq.push(randInt(0, cfg.pads - 1));
    var tricks = ALL_TRICKS.slice(0, cfg.pads);

    active = {
      kind: 'trick_memory', diff: diff, cfg: cfg, tricks: tricks,
      seq: seq, round: 0, roundLens: cfg.lens,
      phase: 'show', showStep: 0, showT: 0.45,
      litPad: -1, litT: 0, inputIdx: 0,
      timeLeft: cfg.inputSec, maxTime: cfg.inputSec, finished: false,
    };

    openModal(
      '<div class="mg-head">' +
        '<span>🎵 Talent Audition</span>' +
        diffPillHtml(diff) +
        '<span class="mg-score" id="mgScore">R1 / ' + cfg.lens.length + '</span>' +
        '<span class="mg-timer" id="mgTimer">' + cfg.inputSec.toFixed(1) + 's</span>' +
      '</div>' +
      '<div class="mg-tbar"><div id="mgTbarFill" style="width:100%"></div></div>' +
      '<div class="mg-trick-status" id="mgTrickStat">👀 Watch the scout\'s trick routine…</div>' +
      '<div class="mg-trick-grid' + (cfg.pads > 4 ? ' six' : '') + '" id="mgTrickGrid">' +
        tricks.map(function (tr) {
          return '<button type="button" class="mg-trick-pad" data-tpad="' + tr.id + '" style="--pcol:' + tr.col + '">' +
            '<span class="tico">' + tr.icon + '</span><b>' + tr.name + '</b></button>';
        }).join('') +
      '</div>' +
      '<p class="mg-sub">Repeat all ' + cfg.lens.length + ' trick routines in order! Fail = bad press &amp; ★ loss.</p>',
      'minigame', 'mg-card'
    );

    var grid = document.getElementById('mgTrickGrid');
    if (grid) {
      grid.querySelectorAll('[data-tpad]').forEach(function (btn) {
        btn.onclick = function () {
          if (!active || active.kind !== 'trick_memory' || active.finished || active.phase !== 'input') return;
          if (typeof initAudio === 'function') initAudio();
          var pid = +btn.getAttribute('data-tpad');
          flashTrickPad(pid, 0.22);
          if (pid === active.seq[active.inputIdx]) {
            active.inputIdx++;
            if (active.inputIdx >= active.roundLens[active.round]) {
              active.round++;
              if (active.round >= active.roundLens.length) {
                var c = active.cfg;
                finishMinigame(true, {
                  headline: 'Standing Ovation!',
                  detail: 'Your pups nailed all ' + c.lens.length + ' trick routines for the Talent Scout!',
                  cash: c.cash, hearts: c.hearts, rep: c.rep, shave: c.shave, xp: 14 + c.hearts * 2,
                  shortTag: 'Talent Show!',
                });
              } else {
                active.phase = 'show'; active.showStep = 0; active.showT = 0.65;
                active.inputIdx = 0; active.timeLeft = active.cfg.inputSec;
                var sc = document.getElementById('mgScore');
                if (sc) sc.textContent = 'R' + (active.round + 1) + ' / ' + active.roundLens.length;
                var st = document.getElementById('mgTrickStat');
                if (st) st.textContent = '✨ Nice! Watch Round ' + (active.round + 1) + '…';
              }
            }
          } else {
            var c2 = active.cfg;
            finishMinigame(false, {
              headline: 'Stage Fright!',
              detail: 'Wrong trick on Round ' + (active.round + 1) + ' — the Talent Scout wrote a harsh Bark Weekly blurb!',
              fine: c2.fine, fineLabel: 'Entry Fee',
              rep: c2.failRep, loseHearts: c2.loseHearts,
              failRepMsg: '🎵 Talent Scout audition flopped!',
            });
          }
        };
      });
    }
  }

  function flashTrickPad(pid, dur) {
    if (!active) return;
    active.litPad = pid;
    active.litT = dur || 0.30;
    if (ALL_TRICKS[pid]) playNote(ALL_TRICKS[pid].freq, dur || 0.24, 0.24);
    var grid = document.getElementById('mgTrickGrid');
    if (grid) {
      grid.querySelectorAll('[data-tpad]').forEach(function (b) {
        b.classList.toggle('lit', +b.getAttribute('data-tpad') === pid);
      });
    }
  }

  function updateTrickMemory(dt) {
    var a = active;
    if (a.litT > 0) {
      a.litT -= dt;
      if (a.litT <= 0) {
        a.litPad = -1;
        var grid = document.getElementById('mgTrickGrid');
        if (grid) grid.querySelectorAll('.lit').forEach(function (b) { b.classList.remove('lit'); });
      }
    }
    if (a.phase === 'show') {
      a.showT -= dt;
      if (a.showT <= 0) {
        var len = a.roundLens[a.round];
        if (a.showStep < len) {
          flashTrickPad(a.seq[a.showStep], Math.max(0.24, a.cfg.showStep * 0.65));
          a.showStep++;
          a.showT = a.cfg.showStep;
        } else {
          a.phase = 'input'; a.inputIdx = 0; a.timeLeft = a.cfg.inputSec;
          var st = document.getElementById('mgTrickStat');
          if (st) st.textContent = '🐾 Your turn! Tap ' + len + ' tricks in order!';
        }
      }
    }
  }

  // ============================================================================================
  // 5. SUDSY BUBBLE BLITZ (14s Speed Tap Popper)
  // ============================================================================================
  var BUBBLE_CFG = {
    easy:   { goal: 17, spawnA: 0.26, spawnB: 0.40, badP: 0.20, spdMul: 1.05, rMin: 19, rMax: 26, cash: 50,  hearts: 3,  rep: 0.10, shave: 900,  fine: 20,  muddy: 1, failRep: -0.06 },
    medium: { goal: 23, spawnA: 0.20, spawnB: 0.33, badP: 0.27, spdMul: 1.26, rMin: 17, rMax: 23, cash: 90,  hearts: 5,  rep: 0.14, shave: 1500, fine: 40,  muddy: 2, failRep: -0.12 },
    hard:   { goal: 29, spawnA: 0.16, spawnB: 0.27, badP: 0.34, spdMul: 1.48, rMin: 15, rMax: 21, cash: 155, hearts: 8,  rep: 0.20, shave: 2400, fine: 70,  muddy: 3, failRep: -0.20 },
    expert: { goal: 35, spawnA: 0.13, spawnB: 0.22, badP: 0.40, spdMul: 1.68, rMin: 14, rMax: 19, cash: 255, hearts: 13, rep: 0.32, shave: 3900, fine: 115, muddy: 4, failRep: -0.30 },
  };

  function startBubblePop(diff) {
    var cfg = BUBBLE_CFG[diff.id];
    var CW = 330, CH = 256;
    active = {
      kind: 'bubble_pop', diff: diff, cfg: cfg, cw: CW, ch: CH,
      score: 0, goal: cfg.goal, timeLeft: 14.0, maxTime: 14.0,
      spawnT: 0.08, bubbles: [], fx: [], finished: false,
    };

    openModal(
      '<div class="mg-head">' +
        '<span>🛁 Bubble Blitz</span>' +
        diffPillHtml(diff) +
        '<span class="mg-score" id="mgScore">0 / ' + cfg.goal + '</span>' +
        '<span class="mg-timer" id="mgTimer">14.0s</span>' +
      '</div>' +
      '<div class="mg-tbar"><div id="mgTbarFill" style="width:100%"></div></div>' +
      '<div class="mg-photo-wrap"><canvas id="mgCanvas" width="' + (CW * 2) + '" height="' + (CH * 2) + '" style="width:' + CW + 'px;height:' + CH + 'px;touch-action:none"></canvas></div>' +
      '<p class="mg-sub">Pop ' + cfg.goal + '+ soap bubbles &amp; 🦆 duckies! Avoid 🌶️ pepper! Fail = tub flood &amp; muddy pups.</p>',
      'minigame', 'mg-card'
    );

    var cv = document.getElementById('mgCanvas');
    if (cv) {
      cv.addEventListener('pointerdown', function (ev) {
        if (!active || active.kind !== 'bubble_pop' || active.finished) return;
        if (typeof initAudio === 'function') initAudio();
        var rect = cv.getBoundingClientRect();
        var px = (ev.clientX - rect.left) * (active.cw / rect.width);
        var py = (ev.clientY - rect.top) * (active.ch / rect.height);
        for (var i = active.bubbles.length - 1; i >= 0; i--) {
          var b = active.bubbles[i];
          if (Math.hypot(px - b.x, py - b.y) <= b.r + 10) {
            active.bubbles.splice(i, 1);
            active.score = Math.max(0, active.score + b.pts);
            active.fx.push({ x: b.x, y: b.y, text: b.bad ? 'Achoo! -2' : ('+' + b.pts), col: b.bad ? '#ff7b72' : '#ffe066', life: 0.65 });
            if (b.bad) { if (typeof sfx === 'function') sfx('error'); }
            else playNote(b.pts > 1 ? 840 : 620, 0.09, 0.18);
            var sc = document.getElementById('mgScore');
            if (sc) sc.textContent = active.score + ' / ' + active.goal;
            break;
          }
        }
      });
    }
    drawBubblePop();
  }

  function updateBubblePop(dt) {
    var a = active, cfg = a.cfg;
    a.spawnT -= dt;
    if (a.spawnT <= 0 && a.bubbles.length < 16) {
      a.spawnT = randRange(cfg.spawnA, cfg.spawnB);
      var roll = Math.random();
      var bad = roll < cfg.badP;
      var duck = !bad && roll < cfg.badP + 0.18;
      var r = duck ? Math.max(19, cfg.rMin) : bad ? Math.max(18, cfg.rMin) : randRange(cfg.rMin, cfg.rMax);
      a.bubbles.push({
        x: randRange(r + 8, a.cw - r - 8), y: a.ch + r, r: r,
        vy: (duck ? randRange(82, 110) : randRange(58, 90)) * cfg.spdMul,
        wob: Math.random() * 6.28, pts: bad ? -2 : duck ? 2 : 1, bad: bad, duck: duck,
      });
    }
    for (var i = a.bubbles.length - 1; i >= 0; i--) {
      var b = a.bubbles[i];
      b.y -= b.vy * dt; b.wob += dt * 3; b.x += Math.sin(b.wob) * 18 * dt;
      if (b.y < -b.r - 8) a.bubbles.splice(i, 1);
    }
    for (var j = a.fx.length - 1; j >= 0; j--) {
      a.fx[j].y -= 24 * dt; a.fx[j].life -= dt;
      if (a.fx[j].life <= 0) a.fx.splice(j, 1);
    }
    drawBubblePop();
  }

  function drawBubblePop() {
    var a = active, cv = document.getElementById('mgCanvas');
    if (!a || !cv) return;
    var c = cv.getContext('2d'), t = a._animT || 0;
    c.save(); c.scale(2, 2);

    var g = c.createLinearGradient(0, 0, 0, a.ch);
    g.addColorStop(0, '#c8eeff'); g.addColorStop(1, '#79c7eb');
    c.fillStyle = g; c.fillRect(0, 0, a.cw, a.ch);
    c.strokeStyle = 'rgba(255,255,255,0.28)'; c.lineWidth = 1;
    for (var tx = 0; tx < a.cw; tx += 36) { c.beginPath(); c.moveTo(tx, 0); c.lineTo(tx, a.ch); c.stroke(); }
    for (var ty = 0; ty < a.ch; ty += 36) { c.beginPath(); c.moveTo(0, ty); c.lineTo(a.cw, ty); c.stroke(); }

    // Sloshing bubble-bath tub & bathing pup at the bottom
    c.fillStyle = 'rgba(255,255,255,0.45)';
    for (var fx = 10; fx < a.cw; fx += 22) {
      var fy = a.ch - 10 + Math.sin(t * 3.5 + fx * 0.08) * 3;
      c.beginPath(); c.arc(fx, fy, 13, 0, Math.PI * 2); c.fill();
    }
    c.fillStyle = '#ffffff';
    c.font = '24px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('🐶', 34, a.ch - 18 + Math.sin(t * 4) * 2);
    c.font = '15px sans-serif'; c.fillText('🚿', a.cw - 26, 22);

    a.bubbles.forEach(function (b) {
      c.save();
      var sx = 1 + Math.sin(b.wob * 2) * 0.05, sy = 1 - Math.sin(b.wob * 2) * 0.05;
      c.translate(b.x, b.y); c.scale(sx, sy);
      c.fillStyle = b.bad ? 'rgba(255, 130, 120, 0.58)' : b.duck ? 'rgba(255, 232, 130, 0.68)' : 'rgba(255, 255, 255, 0.55)';
      c.strokeStyle = b.bad ? '#c2483c' : b.duck ? '#d48b1c' : '#ffffff';
      c.lineWidth = 2; c.beginPath(); c.arc(0, 0, b.r, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.85)';
      c.beginPath(); c.arc(-b.r * 0.32, -b.r * 0.32, b.r * 0.22, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#ffffff';
      if (b.bad || b.duck) { c.font = '19px sans-serif'; c.fillText(b.bad ? '🌶️' : '🦆', 0, 1); }
      c.restore();
    });

    a.fx.forEach(function (f) {
      c.save(); c.globalAlpha = Math.max(0, Math.min(1, f.life * 1.5));
      c.font = 'bold 13px sans-serif'; c.lineWidth = 3; c.strokeStyle = '#2a1a10';
      c.strokeText(f.text, f.x, f.y); c.fillStyle = f.col; c.fillText(f.text, f.x, f.y);
      c.restore();
    });
    if (typeof MG_STAGE !== 'undefined') MG_STAGE.drawCanvasOverlay(c, a, a.cw, a.ch);
    c.restore();
  }

  // ============================================================================================
  // 6. SAFE SNACK INSPECTOR (Fast Safe vs Toxic Dog Food Sorter)
  // ============================================================================================
  var SNACK_ITEMS = [
    { ico: '🍖', name: 'Kibble Bowl',   safe: true,  tip: 'Balanced dog meal' },
    { ico: '🦴', name: 'Dog Biscuit',   safe: true,  tip: 'Crunchy pup treat' },
    { ico: '🥕', name: 'Baby Carrots',  safe: true,  tip: 'Great for teeth!' },
    { ico: '🍎', name: 'Apple Slices',  safe: true,  tip: 'Seedless & crisp' },
    { ico: '🐟', name: 'Cooked Salmon', safe: true,  tip: 'Shiny coat omega-3' },
    { ico: '🎃', name: 'Plain Pumpkin', safe: true,  tip: 'Gentle on tummies' },
    { ico: '🫐', name: 'Blueberries',   safe: true,  tip: 'Pup-safe antioxidants' },
    { ico: '🍗', name: 'Plain Chicken', safe: true,  tip: 'Lean protein snack' },
    { ico: '🍫', name: 'Chocolate Bar', safe: false, tip: 'Toxic to dogs!' },
    { ico: '🍇', name: 'Grapes',        safe: false, tip: 'Harmful to kidneys!' },
    { ico: '🧅', name: 'Red Onion',     safe: false, tip: 'Unsafe for pups!' },
    { ico: '🥑', name: 'Avocado Pit',   safe: false, tip: 'Keep out of bowls!' },
    { ico: '☕', name: 'Espresso Cup',  safe: false, tip: 'No caffeine for dogs!' },
    { ico: '🍬', name: 'Mint Gum',      safe: false, tip: 'Xylitol is toxic!' },
    { ico: '🧄', name: 'Garlic Clove',  safe: false, tip: 'Unsafe for dogs!' },
    { ico: '🧦', name: 'Muddy Sock',    safe: false, tip: 'Definitely not food!' },
  ];

  var SORT_CFG = {
    easy:   { goal: 10, time: 18.0, beltSpd: 44, spawnEvery: 1.45, wrongPen: 2.0, cash: 50,  hearts: 3,  rep: 0.10, shave: 900,  fine: 30,  moodDrop: 10, failRep: -0.08 },
    medium: { goal: 14, time: 18.0, beltSpd: 58, spawnEvery: 1.15, wrongPen: 2.5, cash: 90,  hearts: 5,  rep: 0.15, shave: 1500, fine: 55,  moodDrop: 16, failRep: -0.14 },
    hard:   { goal: 18, time: 17.5, beltSpd: 72, spawnEvery: 0.92, wrongPen: 3.0, cash: 160, hearts: 8,  rep: 0.22, shave: 2700, fine: 90,  moodDrop: 22, failRep: -0.22 },
    expert: { goal: 22, time: 17.0, beltSpd: 88, spawnEvery: 0.74, wrongPen: 3.5, cash: 260, hearts: 13, rep: 0.34, shave: 4200, fine: 140, moodDrop: 28, failRep: -0.32 },
  };

  function startKibbleSort(diff) {
    var cfg = SORT_CFG[diff.id];
    var CW = 336, CH = 204;
    active = {
      kind: 'kibble_sort', diff: diff, cfg: cfg, cw: CW, ch: CH,
      idx: 0, wrong: 0, beltY: 0, spawnT: 0.1, items: [], dragItem: null, dragStartX: 0,
      leftChomp: 0, rightChomp: 0, fx: [], tipText: 'Drag or swipe snacks LEFT (🐶 Safe) or RIGHT (🗑️ Trash)!',
      timeLeft: cfg.time, maxTime: cfg.time, finished: false,
    };

    openModal(
      '<div class="mg-head">' +
        '<span>🍖 Conveyor Sort</span>' +
        diffPillHtml(diff) +
        '<span class="mg-score" id="mgScore">0 / ' + cfg.goal + '</span>' +
        '<span class="mg-timer" id="mgTimer">' + cfg.time.toFixed(1) + 's</span>' +
      '</div>' +
      '<div class="mg-tbar"><div id="mgTbarFill" style="width:100%"></div></div>' +
      '<div class="mg-trick-status" id="mgSortTip">⬅️ Swipe SAFE snacks left · Swipe TOXIC snacks right ➡️</div>' +
      '<div class="mg-photo-wrap"><canvas id="mgCanvas" width="' + (CW * 2) + '" height="' + (CH * 2) + '" style="width:' + CW + 'px;height:' + CH + 'px;touch-action:none"></canvas></div>' +
      '<p class="mg-sub">Grab &amp; fling ' + cfg.goal + ' conveyor items into the right chute before they drop off! Wrong bin: −' + cfg.wrongPen.toFixed(1) + 's.</p>',
      'minigame', 'mg-card'
    );

    function scoreSort(item, chooseSafe) {
      if (!active || active.finished) return;
      var iIdx = active.items.indexOf(item);
      if (iIdx >= 0) active.items.splice(iIdx, 1);
      if (chooseSafe) active.leftChomp = 0.45;
      else active.rightChomp = 0.45;
      var tipEl = document.getElementById('mgSortTip');
      if (item.safe === chooseSafe) {
        active.idx++;
        playNote(chooseSafe ? 720 : 600, 0.11, 0.22);
        active.fx.push({ x: chooseSafe ? 48 : active.cw - 48, y: item.y, text: chooseSafe ? 'Yum! ✓' : 'Tossed! ✓', col: '#7ef27a', life: 0.7 });
        if (tipEl) tipEl.textContent = '✨ ' + item.name + ' — ' + item.tip;
        var sc = document.getElementById('mgScore');
        if (sc) sc.textContent = active.idx + ' / ' + active.cfg.goal;
        if (active.idx >= active.cfg.goal) {
          var c = active.cfg;
          finishMinigame(true, {
            headline: 'Conveyor Master!',
            detail: 'Swiped all ' + c.goal + ' snacks into the right bins with ' + active.timeLeft.toFixed(1) + 's to spare!',
            cash: c.cash + (active.wrong === 0 ? 15 : 0),
            hearts: c.hearts, rep: c.rep, shave: c.shave, xp: 14 + c.hearts * 2,
            shortTag: 'Safe Kitchen!',
          });
        }
      } else {
        active.wrong++;
        active.timeLeft = Math.max(0.2, active.timeLeft - active.cfg.wrongPen);
        if (typeof sfx === 'function') sfx('error');
        active.fx.push({ x: chooseSafe ? 48 : active.cw - 48, y: item.y, text: '✗ −' + active.cfg.wrongPen.toFixed(1) + 's', col: '#ff7b72', life: 0.8 });
        if (tipEl) tipEl.textContent = '⚠️ ' + item.name + ': ' + item.tip;
      }
    }

    var cv = document.getElementById('mgCanvas');
    if (cv) {
      var getPt = function (ev) {
        var r = cv.getBoundingClientRect();
        return { x: (ev.clientX - r.left) * (active.cw / r.width), y: (ev.clientY - r.top) * (active.ch / r.height) };
      };
      cv.addEventListener('pointerdown', function (ev) {
        if (!active || active.kind !== 'kibble_sort' || active.finished) return;
        if (typeof initAudio === 'function') initAudio();
        var pt = getPt(ev);
        var best = null, bd = 48;
        for (var i = active.items.length - 1; i >= 0; i--) {
          var it = active.items[i];
          var d = Math.hypot(pt.x - it.x, pt.y - it.y);
          if (d < bd) { bd = d; best = it; }
        }
        if (!best && active.items.length) best = active.items[0];
        if (best) {
          active.dragItem = best;
          active.dragStartX = pt.x;
          best.grabbed = true;
          var tipEl = document.getElementById('mgSortTip');
          if (tipEl) tipEl.textContent = best.ico + ' ' + best.name + ' — Drag LEFT (Safe) or RIGHT (Trash)!';
        }
      });
      cv.addEventListener('pointermove', function (ev) {
        if (!active || active.kind !== 'kibble_sort' || active.finished || !active.dragItem) return;
        var pt = getPt(ev);
        active.dragItem.x = Math.max(24, Math.min(active.cw - 24, pt.x));
        active.dragItem.y = Math.max(24, Math.min(active.ch - 24, pt.y));
        if (active.dragItem.x <= 84) {
          var itL = active.dragItem; active.dragItem = null;
          scoreSort(itL, true);
        } else if (active.dragItem.x >= active.cw - 84) {
          var itR = active.dragItem; active.dragItem = null;
          scoreSort(itR, false);
        }
      });
      var endDrag = function (ev) {
        if (!active || active.kind !== 'kibble_sort' || !active.dragItem) return;
        var it = active.dragItem;
        active.dragItem = null;
        it.grabbed = false;
        var pt = getPt(ev);
        var dx = pt.x - active.dragStartX;
        if (dx < -34) scoreSort(it, true);
        else if (dx > 34) scoreSort(it, false);
        else it.x = active.cw / 2;
      };
      cv.addEventListener('pointerup', endDrag);
      cv.addEventListener('pointercancel', endDrag);
    }
    drawKibbleSort();
  }

  function updateKibbleSort(dt) {
    var a = active, cfg = a.cfg;
    a.beltY = (a.beltY + cfg.beltSpd * dt) % 24;
    if (a.leftChomp > 0) a.leftChomp = Math.max(0, a.leftChomp - dt);
    if (a.rightChomp > 0) a.rightChomp = Math.max(0, a.rightChomp - dt);
    a.spawnT -= dt;
    if (a.spawnT <= 0 && a.items.length < 4) {
      a.spawnT = cfg.spawnEvery * randRange(0.82, 1.15);
      var spec = pickOne(SNACK_ITEMS);
      a.items.push({
        ico: spec.ico, name: spec.name, safe: spec.safe, tip: spec.tip,
        x: a.cw / 2 + randRange(-14, 14), y: -16, grabbed: false,
      });
    }
    for (var i = a.items.length - 1; i >= 0; i--) {
      var it = a.items[i];
      if (!it.grabbed) {
        it.y += cfg.beltSpd * dt;
        if (it.y > a.ch + 16) {
          a.items.splice(i, 1);
          a.timeLeft = Math.max(0.2, a.timeLeft - 1.5);
          a.fx.push({ x: a.cw / 2, y: a.ch - 20, text: 'Missed! −1.5s', col: '#ff7b72', life: 0.7 });
          if (typeof sfx === 'function') sfx('error');
        }
      }
    }
    for (var j = a.fx.length - 1; j >= 0; j--) {
      a.fx[j].y -= 24 * dt; a.fx[j].life -= dt;
      if (a.fx[j].life <= 0) a.fx.splice(j, 1);
    }
    drawKibbleSort();
  }

  function drawKibbleSort() {
    var a = active, cv = document.getElementById('mgCanvas');
    if (!a || !cv) return;
    var c = cv.getContext('2d'), t = a._animT || 0;
    c.save(); c.scale(2, 2);

    // Left SAFE zone (green), Center Conveyor Belt, Right TRASH zone (red)
    c.fillStyle = a.leftChomp > 0 ? '#78d464' : '#dff5d8';
    c.fillRect(0, 0, 88, a.ch);
    c.fillStyle = a.rightChomp > 0 ? '#f06a5e' : '#ffe3df';
    c.fillRect(a.cw - 88, 0, 88, a.ch);

    // Animated conveyor belt down center
    c.fillStyle = '#3c434d';
    c.fillRect(88, 0, a.cw - 176, a.ch);
    c.strokeStyle = '#5f6978'; c.lineWidth = 3;
    for (var by = a.beltY - 24; by < a.ch; by += 24) {
      c.beginPath(); c.moveTo(92, by); c.lineTo(a.cw - 92, by); c.stroke();
    }
    c.strokeStyle = '#242930'; c.lineWidth = 3;
    c.strokeRect(88, 0, a.cw - 176, a.ch);

    // Side zone characters & directional arrows
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#266322'; c.font = 'bold 12px sans-serif';
    c.fillText('⬅️ SAFE', 44, 24);
    c.fillStyle = '#ffffff'; c.font = '32px sans-serif';
    c.fillText('🐶', 44, a.ch / 2 - (a.leftChomp > 0 ? 6 : Math.sin(t * 5) * 2));
    c.font = '22px sans-serif'; c.fillText('🥣', 44, a.ch / 2 + 28);

    c.fillStyle = '#a82920'; c.font = 'bold 12px sans-serif';
    c.fillText('TRASH ➡️', a.cw - 44, 24);
    c.fillStyle = '#ffffff'; c.font = '32px sans-serif';
    c.fillText('🗑️', a.cw - 44, a.ch / 2 - (a.rightChomp > 0 ? 6 : 0));
    c.font = '18px sans-serif'; c.fillText('🚫', a.cw - 44, a.ch / 2 + 28);

    // Items riding on the conveyor belt
    a.items.forEach(function (it) {
      c.save();
      c.translate(it.x, it.y);
      var sc = it.grabbed ? 1.18 : 1.0;
      c.scale(sc, sc);
      c.fillStyle = it.grabbed ? '#fff4b8' : '#fffdf5';
      c.strokeStyle = it.grabbed ? '#f29d38' : '#3b2a20';
      c.lineWidth = it.grabbed ? 2.8 : 2;
      c.beginPath(); c.arc(0, 0, 22, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = '#ffffff'; c.font = '24px sans-serif'; c.fillText(it.ico, 0, -2);
      c.fillStyle = '#3b2a20'; c.font = 'bold 8.5px sans-serif';
      c.fillText(it.name.split(' ')[0], 0, 16);
      c.restore();
    });

    a.fx.forEach(function (f) {
      c.save(); c.globalAlpha = Math.max(0, Math.min(1, f.life * 1.5));
      c.font = 'bold 13px sans-serif'; c.lineWidth = 3; c.strokeStyle = '#2a1a10';
      c.strokeText(f.text, f.x, f.y); c.fillStyle = f.col; c.fillText(f.text, f.x, f.y);
      c.restore();
    });
    if (typeof MG_STAGE !== 'undefined') MG_STAGE.drawCanvasOverlay(c, a, a.cw, a.ch);
    c.restore();
  }

  // ============================================================================================
  // 7. LAWN PEST PATROL (3×3 Whack-a-Mole Garden Defense)
  // ============================================================================================
  var WHACK_CFG = {
    easy:   { goal: 14, stay: 0.96, spawnEvery: 0.54, decoyP: 0.22, cash: 50,  hearts: 3,  rep: 0.10, shave: 900,  fine: 25,  poops: 1, muddy: 1, failRep: 0 },
    medium: { goal: 19, stay: 0.76, spawnEvery: 0.41, decoyP: 0.30, cash: 90,  hearts: 5,  rep: 0.15, shave: 1500, fine: 50,  poops: 2, muddy: 1, failRep: -0.08 },
    hard:   { goal: 25, stay: 0.58, spawnEvery: 0.31, decoyP: 0.37, cash: 160, hearts: 8,  rep: 0.22, shave: 2700, fine: 80,  poops: 3, muddy: 2, failRep: -0.15 },
    expert: { goal: 30, stay: 0.47, spawnEvery: 0.24, decoyP: 0.43, cash: 260, hearts: 13, rep: 0.34, shave: 4200, fine: 125, poops: 4, muddy: 3, failRep: -0.25 },
  };

  function startWhackMole(diff) {
    var cfg = WHACK_CFG[diff.id];
    var holes = [];
    for (var i = 0; i < 9; i++) holes.push({ occupant: null, t: 0, hit: false });

    active = {
      kind: 'whack_mole', diff: diff, cfg: cfg, holes: holes,
      score: 0, goal: cfg.goal, timeLeft: 15.0, maxTime: 15.0,
      spawnT: 0.12, finished: false,
    };

    openModal(
      '<div class="mg-head">' +
        '<span>🐿️ Lawn Patrol</span>' +
        diffPillHtml(diff) +
        '<span class="mg-score" id="mgScore">0 / ' + cfg.goal + '</span>' +
        '<span class="mg-timer" id="mgTimer">15.0s</span>' +
      '</div>' +
      '<div class="mg-tbar"><div id="mgTbarFill" style="width:100%"></div></div>' +
      '<div class="mg-mole-grid" id="mgMoleGrid">' +
        holes.map(function (_, idx) {
          return '<button type="button" class="mg-mole-hole" data-mh="' + idx + '"><span class="mh-pop"></span></button>';
        }).join('') +
      '</div>' +
      '<p class="mg-sub">Shoo ' + cfg.goal + '+ garden pests (🐿️🦡 &amp; 🦝=+2)! Don\'t bonk peeking 🐶 pups (−2)! Fail = lawn repair &amp; mud.</p>',
      'minigame', 'mg-card'
    );

    var grid = document.getElementById('mgMoleGrid');
    if (grid) {
      grid.querySelectorAll('[data-mh]').forEach(function (btn) {
        btn.addEventListener('pointerdown', function () {
          if (!active || active.kind !== 'whack_mole' || active.finished) return;
          if (typeof initAudio === 'function') initAudio();
          var hi = +btn.getAttribute('data-mh');
          var h = active.holes[hi];
          if (!h || !h.occupant || h.hit) return;
          h.hit = true;
          var pts = h.occupant.pts;
          active.score = Math.max(0, active.score + pts);
          if (pts < 0) {
            if (typeof sfx === 'function') sfx('error');
            btn.classList.add('bad-hit');
          } else {
            playNote(pts > 1 ? 860 : 620, 0.09, 0.20);
            btn.classList.add('good-hit');
          }
          h.t = Math.min(h.t, 0.16);
          var sc = document.getElementById('mgScore');
          if (sc) sc.textContent = active.score + ' / ' + active.goal;
          renderWhackGrid();
        });
      });
    }
    renderWhackGrid();
  }

  function updateWhackMole(dt) {
    var a = active, cfg = a.cfg, dirty = false;
    for (var i = 0; i < a.holes.length; i++) {
      var h = a.holes[i];
      if (h.occupant) {
        h.t -= dt;
        if (h.t <= 0) { h.occupant = null; h.hit = false; dirty = true; }
      }
    }
    a.spawnT -= dt;
    if (a.spawnT <= 0) {
      a.spawnT = cfg.spawnEvery * randRange(0.78, 1.18);
      var empties = [];
      for (var ei = 0; ei < a.holes.length; ei++) if (!a.holes[ei].occupant) empties.push(ei);
      if (empties.length) {
        var idx = pickOne(empties);
        var r = Math.random();
        var occ = r < cfg.decoyP ? { ico: '🐶', pts: -2, decoy: true }
          : r < cfg.decoyP + 0.16 ? { ico: '🦝', pts: 2, bonus: true }
          : { ico: pickOne(['🐿️', '🦡']), pts: 1 };
        a.holes[idx].occupant = occ;
        a.holes[idx].t = cfg.stay * (occ.bonus ? 0.85 : randRange(0.88, 1.12));
        a.holes[idx].hit = false;
        dirty = true;
      }
    }
    if (dirty) renderWhackGrid();
  }

  function renderWhackGrid() {
    if (!active || active.kind !== 'whack_mole') return;
    var grid = document.getElementById('mgMoleGrid');
    if (!grid) return;
    grid.querySelectorAll('[data-mh]').forEach(function (btn) {
      var h = active.holes[+btn.getAttribute('data-mh')];
      var pop = btn.querySelector('.mh-pop');
      if (!h.occupant) {
        btn.classList.remove('up', 'decoy', 'bonus', 'good-hit', 'bad-hit');
        if (pop) pop.textContent = '';
      } else {
        btn.classList.add('up');
        btn.classList.toggle('decoy', !!h.occupant.decoy);
        btn.classList.toggle('bonus', !!h.occupant.bonus);
        if (pop) pop.textContent = h.hit ? (h.occupant.pts < 0 ? '😢' : '💨') : h.occupant.ico;
      }
    });
  }

  // ============================================================================================
  // 8. CUBBY PAIR MATCH (Timed Breed Portrait Memory Cards)
  // ============================================================================================
  var PAIR_CFG = {
    easy:   { cols: 4, pairs: 4, time: 15.0, cash: 55,  hearts: 3,  rep: 0.10, shave: 900,  fine: 20,  failRep: -0.10, loseHearts: 1 },
    medium: { cols: 4, pairs: 6, time: 21.0, cash: 95,  hearts: 5,  rep: 0.16, shave: 1800, fine: 45,  failRep: -0.18, loseHearts: 2 },
    hard:   { cols: 4, pairs: 8, time: 26.0, cash: 170, hearts: 9,  rep: 0.24, shave: 3000, fine: 80,  failRep: -0.26, loseHearts: 3 },
    expert: { cols: 4, pairs: 8, time: 21.0, cash: 275, hearts: 14, rep: 0.35, shave: 4500, fine: 125, failRep: -0.36, loseHearts: 4 },
  };

  function startPairMatch(diff) {
    var cfg = PAIR_CFG[diff.id];
    var allBreeds = (typeof BREEDS !== 'undefined' && BREEDS.length) ? BREEDS : [
      { id: 'golden', name: 'Golden', coats: [{}] }, { id: 'corgi', name: 'Corgi', coats: [{}] },
      { id: 'husky', name: 'Husky', coats: [{}] }, { id: 'pug', name: 'Pug', coats: [{}] },
      { id: 'beagle', name: 'Beagle', coats: [{}] }, { id: 'poodle', name: 'Poodle', coats: [{}] },
      { id: 'shiba', name: 'Shiba', coats: [{}] }, { id: 'dalmatian', name: 'Dalmatian', coats: [{}] },
    ];
    var emojis = ['🐶', '🐕', '🦮', '🐩', '🐾', '🦴', '🧸', '🎀'];
    var picked = shuffle(allBreeds).slice(0, cfg.pairs);
    var deck = [];
    picked.forEach(function (b, idx) {
      var coat = (b.coats && b.coats.length) ? randInt(0, b.coats.length - 1) : 0;
      var img = typeof dogPortraitURL === 'function' ? dogPortraitURL(b.id, coat, 84, { bg: 'badge', mood: 'happy', seed: idx + 11 }) : '';
      var base = { pairId: idx, img: img, emoji: emojis[idx % emojis.length], label: b.name || 'Pup' };
      deck.push(Object.assign({ flipped: false, matched: false }, base));
      deck.push(Object.assign({ flipped: false, matched: false }, base));
    });
    deck = shuffle(deck);

    active = {
      kind: 'pair_match', diff: diff, cfg: cfg, deck: deck,
      open: [], mismatchT: 0, matchedPairs: 0,
      timeLeft: cfg.time, maxTime: cfg.time, finished: false,
    };

    openModal(
      '<div class="mg-head">' +
        '<span>🃏 Cubby Match</span>' +
        diffPillHtml(diff) +
        '<span class="mg-score" id="mgScore">0 / ' + cfg.pairs + '</span>' +
        '<span class="mg-timer" id="mgTimer">' + cfg.time.toFixed(1) + 's</span>' +
      '</div>' +
      '<div class="mg-tbar"><div id="mgTbarFill" style="width:100%"></div></div>' +
      '<div class="mg-pair-grid cols-' + cfg.cols + (cfg.pairs >= 8 ? ' compact' : '') + '" id="mgPairGrid"></div>' +
      '<p class="mg-sub">Flip cards to match all ' + cfg.pairs + ' puppy cubby pairs! Fail = refund &amp; ★ drop.</p>',
      'minigame', 'mg-card'
    );

    renderPairGrid();
  }

  function renderPairGrid() {
    if (!active || active.kind !== 'pair_match') return;
    var grid = document.getElementById('mgPairGrid');
    if (!grid) return;
    grid.innerHTML = active.deck.map(function (c, idx) {
      var show = c.flipped || c.matched;
      var face = show
        ? (c.img ? '<img src="' + c.img + '" alt="">' : '<span class="mg-pair-em">' + c.emoji + '</span>')
        : '<span class="mg-pair-back">🐾</span>';
      return '<button type="button" class="mg-pair-card' + (show ? ' open' : '') + (c.matched ? ' matched' : '') + '" data-pi="' + idx + '">' + face + '</button>';
    }).join('');

    grid.querySelectorAll('[data-pi]').forEach(function (btn) {
      btn.onclick = function () {
        if (!active || active.kind !== 'pair_match' || active.finished) return;
        if (typeof initAudio === 'function') initAudio();
        // If two mismatched cards are waiting to flip back, close them right away so fast tapping stays snappy!
        if (active.mismatchT > 0 && active.open.length === 2) {
          active.deck[active.open[0]].flipped = false;
          active.deck[active.open[1]].flipped = false;
          active.open = [];
          active.mismatchT = 0;
        }
        var idx = +btn.getAttribute('data-pi');
        var card = active.deck[idx];
        if (!card || card.flipped || card.matched) return;
        card.flipped = true;
        active.open.push(idx);
        playNote(520 + active.open.length * 90, 0.08, 0.16);

        if (active.open.length === 2) {
          var a = active.deck[active.open[0]], b = active.deck[active.open[1]];
          if (a.pairId === b.pairId) {
            a.matched = b.matched = true;
            active.open = [];
            active.matchedPairs++;
            playNote(760 + active.matchedPairs * 35, 0.14, 0.22);
            var sc = document.getElementById('mgScore');
            if (sc) sc.textContent = active.matchedPairs + ' / ' + active.cfg.pairs;
            renderPairGrid();
            if (active.matchedPairs >= active.cfg.pairs) {
              var c = active.cfg;
              setTimeout(function () {
                finishMinigame(true, {
                  headline: 'Cubbies Organized!',
                  detail: 'Matched all ' + c.pairs + ' puppy pairs with ' + active.timeLeft.toFixed(1) + 's left!',
                  cash: c.cash, hearts: c.hearts, rep: c.rep, shave: c.shave, xp: 14 + c.hearts * 2,
                  shortTag: 'Pair Match!',
                });
              }, 180);
            }
            return;
          } else {
            active.mismatchT = 0.55;
            if (typeof sfx === 'function') sfx('error');
          }
        }
        renderPairGrid();
      };
    });
  }

  function updatePairMatch(dt) {
    var a = active;
    if (a.mismatchT > 0) {
      a.mismatchT -= dt;
      if (a.mismatchT <= 0 && a.open.length === 2) {
        a.deck[a.open[0]].flipped = false;
        a.deck[a.open[1]].flipped = false;
        a.open = [];
        renderPairGrid();
      }
    }
  }

  // ============================================================================================
  // 9. SHOW-DOG SALON TRIM (Precision Sweeping Needle Gauge)
  // ============================================================================================
  var GROOM_CFG = {
    easy:   { goal: 5, time: 16.0, zoneW: 0.20, spd: 1.15, missPen: 2.0, cash: 55,  hearts: 3,  rep: 0.11, shave: 900,  fine: 25,  failRep: -0.12, loseHearts: 0 },
    medium: { goal: 6, time: 16.0, zoneW: 0.14, spd: 1.52, missPen: 2.5, cash: 95,  hearts: 5,  rep: 0.16, shave: 1500, fine: 50,  failRep: -0.22, loseHearts: 1 },
    hard:   { goal: 7, time: 16.0, zoneW: 0.10, spd: 1.88, missPen: 3.0, cash: 165, hearts: 9,  rep: 0.24, shave: 2700, fine: 85,  failRep: -0.32, loseHearts: 2 },
    expert: { goal: 8, time: 15.5, zoneW: 0.075, spd: 2.22, missPen: 3.5, cash: 270, hearts: 14, rep: 0.35, shave: 4200, fine: 135, failRep: -0.42, loseHearts: 3 },
  };

  function placeGroomZone(a) {
    var w = a.cfg.zoneW;
    a.zoneStart = randRange(0.08, 0.92 - w);
    a.zoneEnd = a.zoneStart + w;
  }

  function startGroomTiming(diff) {
    var cfg = GROOM_CFG[diff.id];
    var allBreeds = (typeof BREEDS !== 'undefined' && BREEDS.length) ? BREEDS : [{ id: 'poodle', name: 'Poodle', coats: [{}] }];
    var b = pickOne(allBreeds);
    var coat = (b.coats && b.coats.length) ? randInt(0, b.coats.length - 1) : 0;
    var img = typeof dogPortraitURL === 'function' ? dogPortraitURL(b.id, coat, 108, { bg: 'badge', mood: 'excited', seed: randInt(1, 999) }) : '';

    active = {
      kind: 'groom_timing', diff: diff, cfg: cfg,
      breedName: b.name || 'Show Pup', img: img,
      snips: 0, goal: cfg.goal, misses: 0,
      pos: 0.05, dir: 1, zoneStart: 0.35, zoneEnd: 0.35 + cfg.zoneW,
      feedback: 'Tap SNIP when the marker enters the green zone!',
      timeLeft: cfg.time, maxTime: cfg.time, finished: false,
    };
    placeGroomZone(active);

    openModal(
      '<div class="mg-head">' +
        '<span>✂️ Salon Trim</span>' +
        diffPillHtml(diff) +
        '<span class="mg-score" id="mgScore">0 / ' + cfg.goal + '</span>' +
        '<span class="mg-timer" id="mgTimer">' + cfg.time.toFixed(1) + 's</span>' +
      '</div>' +
      '<div class="mg-tbar"><div id="mgTbarFill" style="width:100%"></div></div>' +
      '<div class="mg-groom-stage" id="mgGroomStage">' +
        (img ? '<img src="' + img + '" alt="">' : '<div class="mg-groom-fb">🐩</div>') +
        '<div class="mg-groom-name">VIP ' + esc(active.breedName) + '</div>' +
        '<div class="mg-groom-msg" id="mgGroomMsg">' + esc(active.feedback) + '</div>' +
      '</div>' +
      '<div class="mg-gauge" id="mgGauge">' +
        '<div class="mg-gauge-zone" id="mgGaugeZone"></div>' +
        '<div class="mg-gauge-needle" id="mgGaugeNeedle"></div>' +
      '</div>' +
      '<button type="button" id="mgSnipBtn" class="primary big mg-snip-btn">✂️ SNIP!</button>' +
      '<p class="mg-sub">Land ' + cfg.goal + ' clean snips! Miss: −' + cfg.missPen.toFixed(1) + 's. Fail = refund &amp; bad salon review.</p>',
      'minigame', 'mg-card'
    );

    renderGroomGauge();

    var btn = document.getElementById('mgSnipBtn');
    if (btn) {
      btn.addEventListener('pointerdown', function () {
        if (!active || active.kind !== 'groom_timing' || active.finished) return;
        if (typeof initAudio === 'function') initAudio();
        var hit = active.pos >= active.zoneStart - 0.015 && active.pos <= active.zoneEnd + 0.015;
        var msg = document.getElementById('mgGroomMsg');
        var stage = document.getElementById('mgGroomStage');
        if (hit) {
          active.snips++;
          playNote(680 + active.snips * 70, 0.14, 0.24);
          var sc = document.getElementById('mgScore');
          if (sc) sc.textContent = active.snips + ' / ' + active.goal;
          if (msg) msg.textContent = '✨ Clean trim! (' + active.snips + '/' + active.goal + ')';
          if (active.snips >= active.goal) {
            var c = active.cfg;
            finishMinigame(true, {
              headline: 'Best in Show!',
              detail: 'Gave the VIP ' + active.breedName + ' a flawless salon cut with ' + active.timeLeft.toFixed(1) + 's left!',
              cash: c.cash + (active.misses === 0 ? 15 : 0),
              hearts: c.hearts, rep: c.rep, shave: c.shave, xp: 14 + c.hearts * 2,
              shortTag: 'Salon Trim!',
            });
          } else {
            placeGroomZone(active);
            renderGroomGauge();
          }
        } else {
          active.misses++;
          active.timeLeft = Math.max(0.2, active.timeLeft - active.cfg.missPen);
          if (typeof sfx === 'function') sfx('error');
          if (msg) msg.textContent = '😬 Snagged a tuft! −' + active.cfg.missPen.toFixed(1) + 's';
          if (stage) { stage.classList.remove('shake'); void stage.offsetWidth; stage.classList.add('shake'); }
        }
      });
    }
  }

  function updateGroomTiming(dt) {
    var a = active;
    var jitter = (a.diff.id === 'hard' || a.diff.id === 'expert') ? (1 + Math.sin(a.timeLeft * 5.6) * (a.diff.id === 'expert' ? 0.24 : 0.18)) : 1;
    a.pos += a.dir * a.cfg.spd * jitter * dt;
    if (a.pos >= 0.98) { a.pos = 0.98; a.dir = -1; }
    else if (a.pos <= 0.02) { a.pos = 0.02; a.dir = 1; }
    renderGroomGauge();
  }

  function renderGroomGauge() {
    if (!active || active.kind !== 'groom_timing') return;
    var z = document.getElementById('mgGaugeZone');
    var n = document.getElementById('mgGaugeNeedle');
    if (z) {
      z.style.left = (active.zoneStart * 100).toFixed(1) + '%';
      z.style.width = ((active.zoneEnd - active.zoneStart) * 100).toFixed(1) + '%';
    }
    if (n) {
      n.style.left = (active.pos * 100).toFixed(1) + '%';
    }
  }

  // ============================================================================================
  // 10. PAW-PHONE BOOKING RUSH (Fast Care-Kit Order Packing)
  // ============================================================================================
  var CARE_KIT_ITEMS = [
    { id: 'food',    ico: '🍖', name: 'Kibble' },
    { id: 'treat',   ico: '🍪', name: 'Treat' },
    { id: 'ball',    ico: '🎾', name: 'Ball' },
    { id: 'soap',    ico: '🛁', name: 'Shampoo' },
    { id: 'brush',   ico: '🪮', name: 'Brush' },
    { id: 'blanket', ico: '🛏️', name: 'Blanket' },
  ];

  var ORDER_CFG = {
    easy:   { orders: 4, itemsPer: 3, time: 16.5, wrongPen: 2.0, cash: 55,  hearts: 3,  rep: 0.10, shave: 900,  fine: 25,  failRep: -0.10, patienceDrop: 0.20, loseHearts: 0 },
    medium: { orders: 5, itemsPer: 3, time: 18.5, wrongPen: 2.5, cash: 95,  hearts: 5,  rep: 0.15, shave: 1500, fine: 50,  failRep: -0.18, patienceDrop: 0.30, loseHearts: 1 },
    hard:   { orders: 6, itemsPer: 4, time: 21.0, wrongPen: 3.0, cash: 165, hearts: 8,  rep: 0.22, shave: 2700, fine: 85,  failRep: -0.26, patienceDrop: 0.40, loseHearts: 2 },
    expert: { orders: 7, itemsPer: 5, time: 22.0, wrongPen: 3.5, cash: 270, hearts: 13, rep: 0.34, shave: 4200, fine: 135, failRep: -0.36, patienceDrop: 0.50, loseHearts: 3 },
  };

  function makeOrderTickets(count, itemsPer) {
    var callers = ['Bella\'s Mom', 'Max\'s Dad', 'Luna\'s Owner', 'Charlie\'s Family', 'Milo\'s Dad', 'Daisy\'s Mom'];
    var out = [];
    for (var i = 0; i < count; i++) {
      var list = shuffle(CARE_KIT_ITEMS).slice(0, itemsPer);
      out.push({ caller: callers[i % callers.length], items: list });
    }
    return out;
  }

  function startOrderRush(diff) {
    var cfg = ORDER_CFG[diff.id];
    var tickets = makeOrderTickets(cfg.orders, cfg.itemsPer);
    active = {
      kind: 'order_rush', diff: diff, cfg: cfg, tickets: tickets,
      tIdx: 0, stepIdx: 0, wrong: 0,
      timeLeft: cfg.time, maxTime: cfg.time, finished: false,
    };

    openModal(
      '<div class="mg-head">' +
        '<span>📞 Booking Rush</span>' +
        diffPillHtml(diff) +
        '<span class="mg-score" id="mgScore">0 / ' + cfg.orders + '</span>' +
        '<span class="mg-timer" id="mgTimer">' + cfg.time.toFixed(1) + 's</span>' +
      '</div>' +
      '<div class="mg-tbar"><div id="mgTbarFill" style="width:100%"></div></div>' +
      '<div class="mg-order-box" id="mgOrderBox">' +
        '<div class="mg-order-who" id="mgOrderWho"></div>' +
        '<div class="mg-order-seq" id="mgOrderSeq"></div>' +
      '</div>' +
      '<div class="mg-order-grid" id="mgOrderGrid">' +
        CARE_KIT_ITEMS.map(function (it) {
          return '<button type="button" class="wood mg-kit-btn" data-kit="' + it.id + '"><span>' + it.ico + '</span><b>' + it.name + '</b></button>';
        }).join('') +
      '</div>' +
      '<p class="mg-sub">Tap each requested care item in order! Wrong tap: −' + cfg.wrongPen.toFixed(1) + 's. Fail = lost bookings &amp; impatient queue.</p>',
      'minigame', 'mg-card'
    );

    renderOrderTicket();

    var grid = document.getElementById('mgOrderGrid');
    if (grid) {
      grid.querySelectorAll('[data-kit]').forEach(function (btn) {
        btn.onclick = function () {
          if (!active || active.kind !== 'order_rush' || active.finished) return;
          if (typeof initAudio === 'function') initAudio();
          var kitId = btn.getAttribute('data-kit');
          var ticket = active.tickets[active.tIdx];
          var want = ticket && ticket.items[active.stepIdx];
          if (want && want.id === kitId) {
            playNote(620 + active.stepIdx * 85, 0.11, 0.20);
            active.stepIdx++;
            if (active.stepIdx >= ticket.items.length) {
              active.tIdx++;
              active.stepIdx = 0;
              var sc = document.getElementById('mgScore');
              if (sc) sc.textContent = active.tIdx + ' / ' + active.cfg.orders;
              if (active.tIdx >= active.tickets.length) {
                var c = active.cfg;
                finishMinigame(true, {
                  headline: 'Front Desk Pro!',
                  detail: 'Packed all ' + c.orders + ' VIP welcome kits with ' + active.timeLeft.toFixed(1) + 's left!',
                  cash: c.cash + (active.wrong === 0 ? 15 : 0),
                  hearts: c.hearts, rep: c.rep, shave: c.shave, xp: 14 + c.hearts * 2,
                  shortTag: 'Booking Pro!',
                });
                return;
              }
            }
            renderOrderTicket();
          } else {
            active.wrong++;
            active.timeLeft = Math.max(0.2, active.timeLeft - active.cfg.wrongPen);
            if (typeof sfx === 'function') sfx('error');
            var box = document.getElementById('mgOrderBox');
            if (box) { box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake'); }
          }
        };
      });
    }
  }

  function renderOrderTicket() {
    if (!active || active.kind !== 'order_rush') return;
    var ticket = active.tickets[active.tIdx];
    if (!ticket) return;
    var who = document.getElementById('mgOrderWho');
    var seq = document.getElementById('mgOrderSeq');
    if (who) who.textContent = '📞 ' + ticket.caller + ' (Order ' + (active.tIdx + 1) + '/' + active.tickets.length + ')';
    if (seq) {
      seq.innerHTML = ticket.items.map(function (it, idx) {
        var cls = idx < active.stepIdx ? 'done' : idx === active.stepIdx ? 'now' : '';
        return '<div class="mg-order-chip ' + cls + '"><span>' + it.ico + '</span><small>' + it.name + '</small></div>';
      }).join('<span class="mg-order-arr">→</span>');
    }
  }

  // ============================================================================================
  // MARIO PARTY LIVE ARCADE STAGE & ANIMATION ENGINE (MG_STAGE)
  // - Mounts a 60 FPS animated stage banner (#mgStageCanvas) for all 26 non-canvas mini-games
  // - Renders Mario Party arcade overlays, particles & combo popups on all 10 #mgCanvas games
  // - Adds "START!" arcade splash, combo streak badges, character reactions & particle physics
  // ============================================================================================
  var GOOD_WORDS = ['NICE!', 'GREAT!', 'SUPER!', 'AWESOME!', 'PERFECT!', 'FEVER!'];

  var MG_STAGE = {
    init: function (a) {
      if (!a) return;
      a._animT = 0;
      a._combo = 0;
      a._actionPulse = 0;
      a._reactGood = 0;
      a._reactBad = 0;
      a._shake = 0;
      a._lastTimeLeft = a.timeLeft;
      a._lastErrCount = (a.wrong || 0) + (a.misses || 0) + (a.hits || 0) + (a.drops || 0);
      a._parts = [];
      a._popups = [];
      a._flyItems = [];
    },
    mount: function (a) {
      if (!a) return;
      this.init(a);
      var playEl = document.getElementById('mgPlayArea') || document.querySelector('#modal .card');
      if (!playEl || typeof document.createElement !== 'function') return;
      var hasMainCv = !!document.getElementById('mgCanvas');
      if (!hasMainCv && !document.getElementById('mgStageCanvas')) {
        var wrap = document.createElement('div');
        wrap.className = 'mg-stage-wrap';
        wrap.id = 'mgStageWrap';
        wrap.innerHTML =
          '<canvas id="mgStageCanvas" width="672" height="164" style="width:336px;height:82px"></canvas>' +
          '<div class="mg-combo-pill" id="mgComboPill" hidden>🔥 x2</div>';
        var tbar = playEl.querySelector ? playEl.querySelector('.mg-tbar') : null;
        if (tbar && tbar.parentNode === playEl && playEl.insertBefore) {
          playEl.insertBefore(wrap, tbar.nextSibling);
        } else if (playEl.insertBefore && playEl.firstChild) {
          playEl.insertBefore(wrap, playEl.firstChild);
        } else if (playEl.appendChild) {
          playEl.appendChild(wrap);
        }
        var scv = document.getElementById('mgStageCanvas');
        if (scv && scv.addEventListener) {
          scv.addEventListener('pointerdown', function () {
            var actBtn = document.getElementById('mgChopBtn') || document.getElementById('mgStirBtn') ||
              document.getElementById('mgTugBtn') || document.getElementById('mgSnipBtn') ||
              document.getElementById('mgDrawPad');
            if (actBtn) {
              if (typeof actBtn.click === 'function') actBtn.click();
              try { actBtn.dispatchEvent(new Event('pointerdown')); } catch (e) {}
            }
          });
        }
      } else if (hasMainCv && !document.getElementById('mgComboPill')) {
        var pWrap = playEl.querySelector ? playEl.querySelector('.mg-photo-wrap') : null;
        if (pWrap && pWrap.appendChild) {
          var cp = document.createElement('div');
          cp.className = 'mg-combo-pill';
          cp.id = 'mgComboPill';
          cp.hidden = true;
          pWrap.appendChild(cp);
        }
      }
      this.drawStage(a);
    },
    showStartSplash: function () {
      var card = document.querySelector('#modal .card');
      if (!card || typeof document.createElement !== 'function' || !card.appendChild) return;
      var old = document.getElementById('mgPartySplash');
      if (old && old.parentNode) old.parentNode.removeChild(old);
      var sp = document.createElement('div');
      sp.id = 'mgPartySplash';
      sp.className = 'mg-party-splash';
      sp.innerHTML = '<span>START!</span>';
      card.appendChild(sp);
      setTimeout(function () { if (sp && sp.parentNode) sp.parentNode.removeChild(sp); }, 650);
    },
    spawnBurst: function (a, x, y, good, customIco) {
      if (!a || !a._parts) return;
      var icons = customIco ? [customIco, '✨', '⭐'] : (good ? ['⭐', '✨', '💛', '🐾'] : ['💥', '💢', '⚠️']);
      var count = good ? 9 : 7;
      for (var i = 0; i < count; i++) {
        var ang = (Math.PI * 2 * i) / count + randRange(-0.25, 0.25);
        var spd = randRange(48, 125);
        a._parts.push({
          x: x, y: y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - randRange(25, 65),
          ico: pickOne(icons),
          life: randRange(0.45, 0.78),
          maxLife: 0.78,
          rot: randRange(-0.5, 0.5),
          vrot: randRange(-5, 5),
          sz: randRange(12, 18),
        });
      }
      if (a._parts.length > 56) a._parts.splice(0, a._parts.length - 56);
    },
    onNote: function (a, freq) {
      if (!a || a.awaitingStart || a.finished) return;
      if (a.phase === 'show') {
        a._actionPulse = 0.7;
        return;
      }
      a._combo = (a._combo || 0) + 1;
      a._actionPulse = 1.0;
      a._reactGood = 0.55;
      var cw = a.cw || 336, ch = a.ch || 82;
      var px = randRange(cw * 0.26, cw * 0.74), py = randRange(ch * 0.28, ch * 0.62);
      var customIco = a.kind === 'mama_chop' ? '🥕' : a.kind === 'mama_flip' ? '🥞' : a.kind === 'mama_frost' ? '🧁' : a.kind === 'groom_timing' ? '✂️' : a.kind === 'cash_change' ? '💵' : null;
      this.spawnBurst(a, px, py, true, customIco);
      if (a.kind === 'mama_flip' || a.kind === 'mama_chop' || a.kind === 'order_rush' || a.kind === 'kibble_sort') {
        a._flyItems.push({ x: cw * 0.42, y: ch * 0.68, vx: randRange(70, 120), vy: -randRange(110, 155), rot: 0, life: 0.65, ico: customIco || '⭐' });
      }
      var word = GOOD_WORDS[Math.min(GOOD_WORDS.length - 1, Math.floor((a._combo - 1) / 2))];
      if (a._combo >= 2) word += ' x' + a._combo;
      a._popups.push({ x: px, y: py, text: word, col: a._combo >= 4 ? '#ffeb3b' : '#7ef27a', life: 0.68 });
      if (a._popups.length > 8) a._popups.shift();
      this.updateComboPill(a);
    },
    onError: function (a) {
      if (!a || a.awaitingStart || a.finished) return;
      a._combo = 0;
      a._reactBad = 0.65;
      a._shake = 0.36;
      var cw = a.cw || 336, ch = a.ch || 82;
      this.spawnBurst(a, cw * 0.5, ch * 0.5, false);
      a._popups.push({ x: cw * 0.5, y: ch * 0.45, text: 'OUCH!', col: '#ff7b72', life: 0.72 });
      this.updateComboPill(a);
    },
    updateComboPill: function (a) {
      var pill = document.getElementById('mgComboPill');
      if (!pill) return;
      if (a && a._combo >= 2) {
        pill.hidden = false;
        pill.textContent = (a._combo >= 5 ? '🌟 FEVER x' : '🔥 COMBO x') + a._combo;
      } else {
        pill.hidden = true;
      }
    },
    tick: function (a, dt) {
      if (!a || a.awaitingStart || a.finished) return;
      if (a._animT == null) this.init(a);
      a._animT += dt;
      a._actionPulse = Math.max(0, (a._actionPulse || 0) - dt * 3.2);
      a._reactGood = Math.max(0, (a._reactGood || 0) - dt);
      a._reactBad = Math.max(0, (a._reactBad || 0) - dt);
      a._shake = Math.max(0, (a._shake || 0) - dt);

      var errNow = (a.wrong || 0) + (a.misses || 0) + (a.hits || 0) + (a.drops || 0);
      var timeDrop = (a._lastTimeLeft != null) ? (a._lastTimeLeft - a.timeLeft) : 0;
      if (errNow > (a._lastErrCount || 0) || (timeDrop > dt + 0.45 && timeDrop < 6.0)) {
        this.onError(a);
      }
      a._lastErrCount = errNow;
      a._lastTimeLeft = a.timeLeft;

      for (var i = a._parts.length - 1; i >= 0; i--) {
        var p = a._parts[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 210 * dt;
        p.rot += p.vrot * dt;
        p.life -= dt;
        if (p.life <= 0) a._parts.splice(i, 1);
      }
      for (var fi = a._flyItems.length - 1; fi >= 0; fi--) {
        var fl = a._flyItems[fi];
        fl.x += fl.vx * dt;
        fl.y += fl.vy * dt;
        fl.vy += 290 * dt;
        fl.rot += 9 * dt;
        fl.life -= dt;
        if (fl.life <= 0) a._flyItems.splice(fi, 1);
      }
      for (var j = a._popups.length - 1; j >= 0; j--) {
        var pop = a._popups[j];
        pop.y -= 28 * dt;
        pop.life -= dt;
        if (pop.life <= 0) a._popups.splice(j, 1);
      }
      this.drawStage(a);
    },
    drawCanvasOverlay: function (c, a, cw, ch) {
      if (!c || !a) return;
      var t = a._animT || 0;
      // Mario Party festive stadium bunting lights along top corners
      for (var bi = 0; bi < 8; bi++) {
        var bx = 14 + bi * ((cw - 28) / 7);
        var lit = Math.sin(t * 7 + bi * 0.9) > 0;
        c.fillStyle = lit ? '#ffe066' : 'rgba(255,255,255,0.45)';
        c.beginPath(); c.arc(bx, 6, lit ? 3.2 : 2.3, 0, Math.PI * 2); c.fill();
      }
      // Particles
      c.fillStyle = '#ffffff';
      (a._parts || []).forEach(function (p) {
        c.save();
        c.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
        c.translate(p.x, p.y);
        c.rotate(p.rot);
        c.font = Math.round(p.sz) + 'px sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(p.ico, 0, 0);
        c.restore();
      });
      // Floating arcade callouts
      (a._popups || []).forEach(function (pop) {
        c.save();
        var al = Math.max(0, Math.min(1, pop.life * 1.8));
        var sc = 1 + (1 - Math.min(1, pop.life * 1.6)) * 0.18;
        c.globalAlpha = al;
        c.translate(pop.x, pop.y);
        c.scale(sc, sc);
        c.font = '900 13px sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.lineWidth = 3.5; c.strokeStyle = '#2a1a10';
        c.strokeText(pop.text, 0, 0);
        c.fillStyle = pop.col;
        c.fillText(pop.text, 0, 0);
        c.restore();
      });
    },
    drawStage: function (a) {
      var cv = document.getElementById('mgStageCanvas');
      if (!cv || !a) return;
      var c = cv.getContext('2d');
      if (!c) return;
      var w = 336, h = 82, t = a._animT || 0;
      var area = areaOfKind(a.kind);
      c.save();
      c.scale(2, 2);
      if (a._shake > 0) {
        c.translate(Math.sin(t * 55) * 3.5, Math.cos(t * 48) * 2.5);
      }

      // 1. Dynamic Area Background (Kitchen / Dog Shop / Yard Stadium)
      var bg = c.createLinearGradient(0, 0, 0, h);
      if (area === 'kitchen') {
        bg.addColorStop(0, '#fff0d8'); bg.addColorStop(0.68, '#f8d9b4'); bg.addColorStop(1, '#c98a55');
        c.fillStyle = bg; c.fillRect(0, 0, w, h);
        c.strokeStyle = 'rgba(180,115,65,0.22)'; c.lineWidth = 1;
        for (var kx = 0; kx < w; kx += 22) { c.beginPath(); c.moveTo(kx, 0); c.lineTo(kx, h - 22); c.stroke(); }
        for (var ky = 0; ky < h - 20; ky += 18) { c.beginPath(); c.moveTo(0, ky); c.lineTo(w, ky); c.stroke(); }
        c.fillStyle = '#a86b3c'; c.fillRect(0, h - 22, w, 22);
        c.fillStyle = '#e6b88a'; c.fillRect(0, h - 22, w, 4);
      } else if (area === 'dog_shop') {
        bg.addColorStop(0, '#2b1e3d'); bg.addColorStop(0.7, '#452c5c'); bg.addColorStop(1, '#7c4d3a');
        c.fillStyle = bg; c.fillRect(0, 0, w, h);
        // Sweeping Mario-Party stage spotlight cones
        for (var si = 0; si < 3; si++) {
          var sx = 55 + si * 112 + Math.sin(t * 2.2 + si * 2.1) * 28;
          c.fillStyle = si === 1 ? 'rgba(255,230,110,0.14)' : 'rgba(120,220,255,0.12)';
          c.beginPath(); c.moveTo(55 + si * 112, 0); c.lineTo(sx - 34, h); c.lineTo(sx + 34, h); c.closePath(); c.fill();
        }
        c.fillStyle = '#9c6438'; c.fillRect(0, h - 18, w, 18);
        c.fillStyle = '#f2c14e'; c.fillRect(0, h - 18, w, 3);
      } else {
        bg.addColorStop(0, '#7ec8ff'); bg.addColorStop(0.62, '#c7ecff'); bg.addColorStop(0.63, '#6dbb4e'); bg.addColorStop(1, '#4c9236');
        c.fillStyle = bg; c.fillRect(0, 0, w, h);
        // Moving clouds & stadium bunting
        for (var ci = 0; ci < 3; ci++) {
          var cx = ((t * (14 + ci * 5) + ci * 120) % (w + 40)) - 20;
          c.fillStyle = 'rgba(255,255,255,0.78)';
          c.beginPath(); c.ellipse(cx, 16 + ci * 7, 16, 7, 0, 0, Math.PI * 2); c.fill();
        }
        // Cheering crowd pups along fence
        c.fillStyle = '#b57c46'; c.fillRect(0, 44, w, 6);
        for (var pi = 0; pi < 5; pi++) {
          var px2 = 28 + pi * 68;
          var py2 = 41 - Math.abs(Math.sin(t * 5.5 + pi * 1.3)) * (a._combo >= 2 ? 7 : 3);
          c.font = '15px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText(pi % 2 ? '🐶' : '🐕', px2, py2);
        }
      }

      // 2. Game-Specific 60 FPS Animated Stage Scene
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = '#ffffff';
      var pulse = a._actionPulse || 0;
      var k = a.kind;
      var mamaMood = a._reactBad > 0 ? '🔥' : (a._reactGood > 0 || a._combo >= 2) ? '✨' : '🎵';

      if (k.indexOf('mama_') === 0) {
        // Animated Cooking Mama Chef Character on Left
        var my = 46 - Math.abs(Math.sin(t * 5)) * 3 - pulse * 5;
        c.fillStyle = 'rgba(0,0,0,0.18)'; c.beginPath(); c.ellipse(46, 68, 16, 5, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#ffffff';
        c.font = '31px sans-serif'; c.fillText('👩‍🍳', 46, my);
        c.font = '13px sans-serif'; c.fillText(mamaMood, 66, my - 13);

        if (k === 'mama_chop') {
          // Butcher block, bouncing veggie, swinging cleaver & flying diced slices
          c.fillStyle = '#d7a15c'; c.strokeStyle = '#4a301c'; c.lineWidth = 2;
          c.fillRect(112, 50, 112, 16); c.strokeRect(112, 50, 112, 16);
          var vegIco = a.hazard ? '🐾' : (['🥕', '🎃', '🍠', '🍎'][(a.vegIdx || 0) % 4]);
          c.font = '26px sans-serif';
          c.fillText(vegIco, 168, 40 - pulse * 4);
          c.save();
          c.translate(192, 26);
          c.rotate(-0.6 + pulse * 1.15);
          c.font = '25px sans-serif'; c.fillText('🔪', 0, 0);
          c.restore();
          c.font = '24px sans-serif'; c.fillText('🥗', 274, 48 - pulse * 3);
        } else if (k === 'mama_stir') {
          // Flaming burner, bubbling pot, swirling spoon & aroma waves
          for (var fli = 0; fli < 4; fli++) {
            c.font = '13px sans-serif';
            c.fillText('🔥', 142 + fli * 16, 65 - Math.sin(t * 12 + fli) * 2);
          }
          c.fillStyle = '#b85d38'; c.strokeStyle = '#3b2316'; c.lineWidth = 2;
          c.fillRect(134, 30, 68, 30); c.strokeRect(134, 30, 68, 30);
          var spoonX = 168 + Math.cos(t * 6.5) * 18, spoonY = 24 + Math.sin(t * 6.5) * 4;
          c.font = '22px sans-serif'; c.fillText('🥄', spoonX, spoonY);
          c.font = '14px sans-serif';
          c.fillText('♨️', 154 + Math.sin(t * 4) * 6, 15);
          c.fillText('✨', 268, 42 - Math.sin(t * 5) * 4);
        } else if (k === 'mama_flip') {
          // Skillets over flames + somersaulting 3D pancakes arcing into stack!
          var pans = (a.skillets && a.skillets.length) ? a.skillets : [{ prog: 50 }, { prog: 70 }, { prog: 30 }];
          for (var pni = 0; pni < Math.min(4, pans.length); pni++) {
            var px3 = 108 + pni * 48, pr = pans[pni].prog || 0;
            var gold = pr >= 62 && pr <= 84;
            c.fillStyle = '#373737'; c.fillRect(px3 - 15, 52, 30, 8);
            c.font = '18px sans-serif';
            c.fillText(pr > 84 ? '🔥' : gold ? '🥞' : '🥣', px3, 44 - (gold ? Math.abs(Math.sin(t * 9 + pni)) * 6 : 0));
          }
          c.font = '24px sans-serif'; c.fillText('🍽️', 298, 52);
        } else if (k === 'mama_knead') {
          // Stretchy pastry dough, rolling pin & flour puffs
          var stretchX = 36 + Math.sin(t * 7) * 6 + pulse * 10;
          var stretchY = 12 - Math.sin(t * 7) * 2;
          c.fillStyle = '#f5d08a'; c.strokeStyle = '#8c5e2a'; c.lineWidth = 1.8;
          c.beginPath(); c.ellipse(172, 54, stretchX, Math.max(6, stretchY), 0, 0, Math.PI * 2); c.fill(); c.stroke();
          c.font = '22px sans-serif';
          c.fillText('🥖', 172 + Math.sin(t * 8) * 18, 38);
          c.fillText('🦴', 278, 48 - pulse * 6);
        } else if (k === 'mama_frost') {
          // Spinning bakery turntable, piping nozzle & gourmet pup-cup
          c.fillStyle = '#e091b9'; c.beginPath(); c.ellipse(172, 62, 34, 8, 0, 0, Math.PI * 2); c.fill();
          c.font = '28px sans-serif'; c.fillText('🧁', 172, 43 - pulse * 5);
          c.font = '20px sans-serif'; c.fillText('🍦', 172 + Math.sin(t * 5) * 12, 19);
          c.font = '25px sans-serif'; c.fillText('🐶', 278, 48 - Math.abs(Math.sin(t * 6)) * 5);
        } else {
          // mama_taste: Cauldron with flying demonstration ingredients
          c.font = '34px sans-serif'; c.fillText('🍲', 172, 47);
          var ings = ['🥩', '🥕', '🐟', '🎃'];
          var showIco = (a.litId != null && a.litId >= 0) ? ings[a.litId % 4] : ings[Math.floor(t * 2) % 4];
          c.font = '24px sans-serif';
          c.fillText(showIco, 172 + Math.sin(t * 5) * 22, 22 - pulse * 6);
          c.fillText('🐶', 280, 48 - Math.abs(Math.sin(t * 5)) * 4);
        }
      } else if (k === 'tug_war') {
        // Live Tug-of-War Stadium with Mud Pit, Bulldog vs Player & Rope Flag
        var pos = a.pos != null ? a.pos : 0.45;
        c.fillStyle = '#5c3a21'; c.beginPath(); c.ellipse(w * 0.36, 62, 36, 10, 0, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#d7a86e'; c.lineWidth = 4;
        c.beginPath(); c.moveTo(42, 48); c.lineTo(w - 42, 48); c.stroke();
        var kx = 65 + pos * (w - 130);
        c.font = '20px sans-serif'; c.fillText('🚩', kx, 42);
        c.font = '29px sans-serif';
        c.fillText('🐕', 48 + Math.sin(t * 11) * 3, 46);
        c.fillText('🧑🏻‍🌾', w - 50 + pulse * 4, 46);
      } else if (k === 'water_pour') {
        // Pouring Chrome Faucet, Waterfall Stream & Thirsty Pup
        c.fillStyle = '#8fa3b0'; c.fillRect(142, 6, 30, 10); c.fillRect(162, 12, 10, 12);
        if (a.pouring) {
          c.fillStyle = 'rgba(75,185,255,0.78)';
          c.fillRect(163, 24, 8, 38);
        }
        c.fillStyle = '#ffffff';
        c.font = '26px sans-serif';
        c.fillText('🥣', 167, 60);
        c.fillText('🐕', 248, 48 - Math.abs(Math.sin(t * 6)) * 4);
        c.fillText('💧', 92, 38 + Math.sin(t * 5) * 4);
      } else if (k === 'quick_draw') {
        // Mario Party Frisbee Showdown
        var isGo = a.phase === 'go';
        c.font = '28px sans-serif';
        c.fillText('🧑🏻‍🌾', 48, 48);
        if (isGo) {
          var fx2 = 85 + ((t * 280) % 175);
          c.font = '24px sans-serif'; c.fillText('🥏', fx2, 30 + Math.sin(t * 16) * 5);
        } else {
          c.font = '16px sans-serif'; c.fillText('💨', 110 + ((t * 45) % 120), 56);
        }
        c.font = '29px sans-serif';
        c.fillText('🐕', 280, isGo ? (34 - Math.abs(Math.sin(t * 12)) * 10) : 50);
      } else if (k === 'whack_mole') {
        // Garden mounds, popping gophers & swinging toy hammer
        for (var mi = 0; mi < 3; mi++) {
          var mx = 86 + mi * 82;
          var my2 = 46 - Math.abs(Math.sin(t * 4.5 + mi * 2)) * 12;
          c.font = '22px sans-serif'; c.fillText(mi === 1 ? '🦝' : '🐿️', mx, my2);
          c.fillStyle = '#6b472b'; c.beginPath(); c.ellipse(mx, 58, 22, 7, 0, 0, Math.PI * 2); c.fill();
        }
        c.save(); c.translate(215, 28); c.rotate(-0.4 + pulse * 1.1);
        c.font = '26px sans-serif'; c.fillText('🔨', 0, 0); c.restore();
      } else if (k === 'groom_timing') {
        // Rotating VIP Salon Poodle & Snapping Shears
        c.font = '30px sans-serif'; c.fillText('🐩', 168, 46 - pulse * 5);
        c.save(); c.translate(205, 32); c.rotate(Math.sin(t * 8) * 0.25 - pulse * 0.6);
        c.font = '25px sans-serif'; c.fillText('✂️', 0, 0); c.restore();
        c.font = '20px sans-serif'; c.fillText('🎀', 124, 38 + Math.sin(t * 4) * 3);
      } else if (k === 'kibble_sort') {
        // Factory Conveyor Belt with Safe Pup Bowl on Left & Trash Compactor on Right
        c.fillStyle = '#4a4a52'; c.fillRect(88, 52, 160, 10);
        var curSnack = (a.queue && a.queue[a.idx]) ? a.queue[a.idx].ico : '🍖';
        c.font = '25px sans-serif';
        c.fillText('🐶', 48, 48 - pulse * 5);
        c.fillText(curSnack, 168 + Math.sin(t * 6) * 14, 38);
        c.fillText('🗑️', 288, 48);
      } else if (k === 'trick_memory') {
        // Concert Stage with Dancing Pups & Spotlights
        var tricks = ['🐾', '🔄', '🗣️', '🦴', '🌀', '🤝'];
        for (var ti = 0; ti < 4; ti++) {
          var tx2 = 66 + ti * 68;
          var isLit = a.litPad === ti;
          var ty2 = 48 - (isLit ? 12 : Math.abs(Math.sin(t * 5 + ti)) * 4);
          c.font = (isLit ? '28px' : '22px') + ' sans-serif';
          c.fillText(ti % 2 ? '🐩' : '🐶', tx2, ty2);
          c.font = '14px sans-serif'; c.fillText(tricks[ti], tx2, 22);
        }
      } else if (k === 'treat_balance') {
        // Animated Brass Balance Scale
        c.fillStyle = '#d4a13e'; c.fillRect(164, 32, 8, 32); c.fillRect(142, 62, 52, 6);
        var tilt = Math.sin(t * 3) * 0.14 * (1 - pulse);
        c.save(); c.translate(168, 34); c.rotate(tilt);
        c.strokeStyle = '#ffd54f'; c.lineWidth = 3;
        c.beginPath(); c.moveTo(-56, 0); c.lineTo(56, 0); c.stroke();
        c.font = '20px sans-serif'; c.fillText('⚖️', 0, -8);
        c.fillText('🥣', -54, 16); c.fillText('🍖', 54, 16);
        c.restore();
      } else if (k === 'gate_lock') {
        // Spinning Vault Door & Security Dog Guard
        c.save(); c.translate(168, 42); c.rotate(t * (a.phase === 'show' ? 1.5 : 0.4) + pulse);
        c.font = '32px sans-serif'; c.fillText('⚙️', 0, 0); c.restore();
        c.font = '24px sans-serif'; c.fillText(a.phase === 'show' ? '🔓' : '🔐', 112, 44);
        c.fillText('🐕‍🦺', 228, 46 - pulse * 4);
      } else if (k === 'mood_doctor') {
        // Vet Clinic with Scrolling Green ECG Heartbeat & Patient Pup
        c.strokeStyle = '#69f0ae'; c.lineWidth = 2;
        c.beginPath();
        for (var ex = 30; ex < 140; ex += 4) {
          var ey = 38 + Math.sin((ex + t * 90) * 0.18) * ((ex % 28 === 0) ? 14 : 3);
          if (ex === 30) c.moveTo(ex, ey); else c.lineTo(ex, ey);
        }
        c.stroke();
        c.font = '29px sans-serif'; c.fillText('🐶', 194, 46 - pulse * 6);
        c.font = '24px sans-serif'; c.fillText('🩺', 252, 42);
      } else if (k === 'audit') {
        // Accountant Shiba in spectacles stamping ledgers with flying gold coins
        c.font = '28px sans-serif'; c.fillText('🐕', 62, 46 - pulse * 5);
        c.font = '18px sans-serif'; c.fillText('👓', 62, 40 - pulse * 5);
        c.font = '26px sans-serif'; c.fillText('📒', 152, 48);
        c.save(); c.translate(185, 32); c.rotate(-0.3 + pulse * 0.8);
        c.font = '24px sans-serif'; c.fillText('✅', 0, 0); c.restore();
        c.font = '24px sans-serif'; c.fillText('💰', 268, 46 - Math.abs(Math.sin(t * 6)) * 5);
      } else if (k === 'order_rush') {
        // Ringing phone desk + sliding cardboard care-kit box on conveyor
        c.fillStyle = '#5c4033'; c.fillRect(88, 54, 165, 8);
        c.font = '23px sans-serif';
        c.fillText('📞', 48 + Math.sin(t * 22) * 2.5, 44);
        var boxX = 135 + ((t * 45) % 80);
        c.font = '26px sans-serif'; c.fillText('📦', boxX, 43 - pulse * 6);
        c.font = '25px sans-serif'; c.fillText('🚚', 284, 46);
      } else if (k === 'cash_change') {
        // Brass cash register drawer popping open & fluttering dollar bills
        c.font = '28px sans-serif'; c.fillText('📠', 82, 46 - pulse * 4);
        for (var bi2 = 0; bi2 < 3; bi2++) {
          var bx2 = 130 + ((t * 60 + bi2 * 36) % 108);
          c.font = '20px sans-serif'; c.fillText('💵', bx2, 38 + Math.sin(t * 8 + bi2) * 6);
        }
        c.font = '28px sans-serif'; c.fillText('🧑🏽‍🦱', 274, 46 - Math.abs(Math.sin(t * 5)) * 4);
      } else if (k === 'breed_quiz') {
        // TV Game Show Studio ("WHO'S THAT PUP?!") with marquee lights & host pup
        c.font = '27px sans-serif'; c.fillText('🐕', 56, 46 - Math.abs(Math.sin(t * 6)) * 4);
        c.font = '18px sans-serif'; c.fillText('🎤', 78, 48);
        c.strokeStyle = '#ffd54f'; c.lineWidth = 2.5;
        c.strokeRect(142, 16, 52, 46);
        c.font = '26px sans-serif'; c.fillText('🐶', 168, 40 - pulse * 5);
        c.font = '24px sans-serif'; c.fillText('🏆', 274, 46 - pulse * 6);
      } else if (k === 'odd_pup') {
        // Detective Pup sweeping a glowing searchlight beam across a lineup
        c.font = '28px sans-serif'; c.fillText('🐕‍🦺', 54, 48);
        var beamX = 185 + Math.sin(t * 3.8) * 65;
        c.fillStyle = 'rgba(255,245,150,0.28)';
        c.beginPath(); c.moveTo(72, 42); c.lineTo(beamX - 24, 62); c.lineTo(beamX + 24, 62); c.closePath(); c.fill();
        c.fillStyle = '#ffffff';
        for (var oi = 0; oi < 3; oi++) {
          c.font = '22px sans-serif';
          c.fillText(oi === 1 ? '🦊' : '🐶', 135 + oi * 52, 46 - Math.abs(Math.sin(t * 5 + oi)) * 4);
        }
      } else if (k === 'collar_match') {
        // Neon Fashion Runway with Strutting Models & Disco Lights
        var cols = ['#ff5252', '#448aff', '#69f0ae', '#ffd740'];
        for (var ci2 = 0; ci2 < 4; ci2++) {
          c.fillStyle = cols[ci2];
          c.beginPath(); c.arc(92 + ci2 * 50, 22 + Math.sin(t * 7 + ci2) * 4, 6, 0, Math.PI * 2); c.fill();
        }
        c.font = '28px sans-serif';
        c.fillText('🐩', 124 + Math.sin(t * 3) * 18, 48 - pulse * 5);
        c.fillText('🎀', 168, 42 - pulse * 7);
        c.fillText('🐕', 214 - Math.sin(t * 3) * 18, 48 - pulse * 5);
      } else if (k === 'paw_scramble') {
        // Golden Dog-Tag Engraving Anvil with Striking Hammer & Sparks
        c.fillStyle = '#ffd54f'; c.strokeStyle = '#8c5e2a'; c.lineWidth = 2;
        c.beginPath(); c.arc(168, 46, 18, 0, Math.PI * 2); c.fill(); c.stroke();
        c.font = '18px sans-serif'; c.fillText('🐾', 168, 47);
        c.save(); c.translate(204, 28); c.rotate(-0.4 + pulse * 1.0);
        c.font = '24px sans-serif'; c.fillText('🔨', 0, 0); c.restore();
        c.font = '26px sans-serif'; c.fillText('🐶', 74, 48 - pulse * 4);
      } else if (k === 'poop_sweep') {
        // Turbo Broom Brigade across Tulip Lawn
        var sweeperX = 70 + ((t * 55) % 190);
        c.font = '26px sans-serif'; c.fillText('🧹', sweeperX, 46 - Math.abs(Math.sin(t * 10)) * 4);
        c.font = '18px sans-serif'; c.fillText('✨', sweeperX - 24, 48);
        c.fillText('🌷', 42, 52); c.fillText('🌷', 294, 52);
      } else if (k === 'leash_maze') {
        // Hedge Maze Vista with Running Keeper & Calling Pup
        for (var hi = 0; hi < 4; hi++) {
          c.font = '22px sans-serif'; c.fillText('🌿', 105 + hi * 38, 48 + (hi % 2 ? -6 : 6));
        }
        c.font = '26px sans-serif';
        c.fillText('🧑🏻‍🌾', 56 + pulse * 8, 48);
        c.fillText('🐶', 280, 46 - Math.abs(Math.sin(t * 7)) * 6);
      } else {
        // pair_match: Sliding Wooden Cubby Doors with Peeking Pups
        for (var pmi = 0; pmi < 3; pmi++) {
          var pmx = 84 + pmi * 84;
          c.fillStyle = '#c48342'; c.strokeStyle = '#3b2a20'; c.lineWidth = 2;
          c.fillRect(pmx - 20, 24, 40, 38); c.strokeRect(pmx - 20, 24, 40, 38);
          c.font = '23px sans-serif';
          c.fillText(pmi === 1 ? '🐩' : '🐶', pmx, 44 - Math.abs(Math.sin(t * 5 + pmi)) * 4 - pulse * 4);
        }
      }

      // 3. Flying Projectiles, Particles & Mario-Party Floating Callouts
      c.fillStyle = '#ffffff';
      (a._flyItems || []).forEach(function (fl) {
        c.save(); c.translate(fl.x, fl.y); c.rotate(fl.rot);
        c.font = '20px sans-serif'; c.fillText(fl.ico, 0, 0); c.restore();
      });
      this.drawCanvasOverlay(c, a, w, h);
      c.restore();
    },
  };
  var MG_API = {
    setActive: function (obj) { active = obj; },
    getActive: function () { return active; },
    finish: finishMinigame,
    diffPill: diffPillHtml,
    playNote: playNote,
    randRange: randRange,
    randInt: randInt,
    pickOne: pickOne,
    shuffle: shuffle,
    updateTimerBar: updateTimerBar,
    stage: MG_STAGE,
  };

  function register(id, spec) {
    if (!id || !spec || typeof spec.start !== 'function') return;
    if (ALL_KINDS.indexOf(id) < 0) ALL_KINDS.push(id);
    KIND_META[id] = {
      icon: spec.icon || '🎮',
      title: spec.title || id,
      warn: spec.warn || (spec.title + ' in {s}…'),
    };
    EXTRA_GAMES[id] = spec;
  }

  function buildInstructionsInfo(kind, diff, cfg) {
    var c = cfg || {};
    var dId = diff ? diff.id : 'easy';
    switch (kind) {
      case 'audit':
        return {
          goal: 'Balance all ' + (c.count || 4) + ' account books within ' + (c.time || 25) + 's.',
          steps: [
            'Solve each math equation and tap the matching answer button.',
            'Remember order of operations: parentheses, powers & roots (√) first, then × and ÷ before + and −.',
            'Each wrong tap deducts ' + (c.wrongPen || 2).toFixed(1) + 's from the timer!',
          ],
        };
      case 'find_dog':
        return {
          goal: 'Spot ' + (c.targets || 3) + ' target pups in the group photo (' + (c.perDogSec || 10).toFixed(1) + 's per pup).',
          steps: [
            'Check the target dog\'s portrait, breed name, and coat color at the top.',
            'Find and tap that exact pup in the crowded yard photo below.',
            'Tapping the wrong pup costs −1.5s, while finding the right pup resets the timer for the next dog!',
          ],
        };
      case 'treat_catch':
        return {
          goal: 'Catch ' + (c.goal || 13) + '+ points of treats in 15.0s.',
          steps: [
            'Touch and slide your finger left or right across the canvas to move the treat basket.',
            'Catch falling biscuits (🦴 🍪 = +1), steaks (🥩 = +2), and bonus hearts (💛 = +2).',
            'Dodge muddy boots and smelly socks (🥾 🧦 = −2 pts)!',
          ],
        };
      case 'trick_memory':
        return {
          goal: 'Repeat all ' + ((c.lens && c.lens.length) || 3) + ' musical puppy trick routines in order.',
          steps: [
            'Watch and listen closely while the Talent Scout lights up a sequence of trick pads.',
            'When it\'s your turn, tap the exact same trick pads in the exact same order.',
            'One wrong tap ends the audition immediately — stay focused!',
          ],
        };
      case 'bubble_pop':
        return {
          goal: 'Score ' + (c.goal || 13) + '+ bubble points in 14.0s.',
          steps: [
            'Tap floating soap bubbles (+1 pt) and golden rubber duckies (🦆 = +2 pts) before they float away.',
            'Do NOT tap red pepper bubbles (🌶️ = −2 pts)!',
          ],
        };
      case 'mp_booksquirm':
        return {
          goal: 'Survive ' + (c.goal || 6) + ' giant descending storybook pages without getting squished 3 times (No Timer!).',
          steps: [
            'Use the Floating Virtual Joy-Con (touch anywhere as your center & drag left/right/up/down) to steer your pup.',
            'Dash inside one of the glowing cutout holes BEFORE the giant falling page slams shut!',
          ],
        };
      case 'mp_camera_shy':
        return {
          goal: 'Snap ' + (c.goal || 8) + ' photo points before using all ' + (c.film || 12) + ' film shots (No Timer!).',
          steps: [
            'Drag the DSLR camera viewfinder over peeking pups in the studio, then RELEASE to snap the shutter!',
            'Golden sparkle poses score +2 pts! Avoid snapping photobombing cats (🐱)!',
          ],
        };
      case 'mp_sizzling_stakes':
        return {
          goal: 'Sear all 6 sides of ' + (c.steaks || 2) + ' gourmet steak cubes without charring 3 sides (No Timer!).',
          steps: [
            'Watch the sizzle gauge at the bottom as the current face sears on the cast-iron skillet.',
            'SWIPE any direction when it hits ✨ GOLDEN (72%–96%) to flip the 3D steak cube onto its next raw side!',
          ],
        };
      case 'mp_fast_food':
        return {
          goal: 'Slide & serve ' + (c.goal || 8) + ' hungry cafe pups without 3 mistakes or walk-outs (No Timer!).',
          steps: [
            'Check the dish in each waiting pup\'s order bubble (🍔, 🌭, 🍟, 🥤).',
            'DRAG the matching dish from the bottom kitchen bar straight up that pup\'s lane to slide the tray to them!',
          ],
        };
      case 'mp_bumper_balls':
        return {
          goal: 'Knock every rival pup off the island across ' + (c.rounds || 2) + ' rounds without splashing 3 times (No Timer!).',
          steps: [
            'Use the Floating Virtual Joy-Con (hold & drag from your touch point) to roll your Bumper Ball and ram rivals with BOING! physics.',
            'Push every rival over the glowing red island edge into the pool to clear each round!',
          ],
        };
      case 'mp_hot_rope':
        return {
          goal: 'Leap cleanly over ' + (c.goal || 12) + ' blazing fire-leash swings without getting singed 3 times (No Timer!).',
          steps: [
            'TAP anywhere right before the blazing fire leash sweeps under your pup\'s paws!',
            'Stay sharp for sneaky ⚠️ Slow Feints and 🔥 Blazing Fast speed-ups!',
          ],
        };
      case 'mp_wanted':
        return {
          goal: 'Spot all ' + (c.goal || 6) + ' WANTED pups hidden in the bustling theater crowd without 3 misses (No Timer!).',
          steps: [
            'Check the WANTED poster pinned at the top to see which exact dog breed you\'re hunting.',
            'Scan the moving & spotlight-lit crowd below and TAP the matching pup!',
          ],
        };
      case 'mp_hexagon_heat':
        return {
          goal: 'Survive ' + (c.goal || 6) + ' collapsing hexagon waves — or knock every rival pup into the pool (No Timer!).',
          steps: [
            'Watch the Host Pup\'s color flag at the top, then use the Floating Virtual Joy-Con to race onto that safe hexagon!',
            'Ram rival pups (BOING!) off the safe tile right before the other 6 hexagons sink!',
          ],
        };
      case 'mp_explosive_pass':
        return {
          goal: 'Be the Last Pup Standing across ' + (c.rounds || 1) + ' Explosive Exchange round(s) without getting blasted 3 times (No Timer!).',
          steps: [
            'Use the Floating Virtual Joy-Con to chase down rivals and RAM them to pass the sizzling 💣 Toy-Bomb!',
            'Grab ⚡ Speed Boost orbs and dodge rivals when they hold the bomb until 💥 KABOOM knocks them out!',
          ],
        };
      case 'mp_shy_guy_says':
        return {
          goal: 'Match ' + (c.goal || 8) + ' Captain Pup flag commands without 3 mistakes (No Timer!).',
          steps: [
            'Watch whether Captain Pup raises the 🔴 LEFT or 🔵 RIGHT flag, then tap the matching button when MATCH NOW! flashes.',
            'Don\'t tap early during sneaky FAKE-OUTS or you\'ll walk the plank!',
          ],
        };
      case 'mp_knockout_brawl':
        return {
          goal: 'Launch ' + (c.goal || 3) + ' rival pups off the shrinking rooftop ring without 3 ring-outs (No Timer!).',
          steps: [
            'Use the Floating Virtual Joy-Con to steer and tap the bottom-right ⚡ BONK! button to dash-smash opponents!',
            'Hits build rivals\' Smash % (0% → 150%) so they fly farther on impact — grab 🦴 Mega-Bones for giant knockback!',
          ],
        };
      case 'mp_spike_dodge':
        return {
          goal: 'Survive ' + (c.goal || 5) + ' neon Laser & Saw waves — or outlast every rival pup (No Timer!).',
          steps: [
            'Use the Floating Virtual Joy-Con to weave around the spinning 🔥 Flame Laser, ⚠️ Floor Spikes & rolling tennis boulders!',
            'Shove rival pups right into hazards for instant K.O.s!',
          ],
        };
      case 'shop_match3':
        return {
          goal: 'Score ' + (c.goal || 320) + '+ points within ' + (c.moves || 16) + ' swaps on the 6×6 Match-3 board (No Timer!).',
          steps: [
            'Touch and DRAG any tile into an adjacent neighbor to swap and match 3 or more!',
            'Trigger gravity cascade chains (x2, x3, x4!) and match 4+ for an explosive ⚡ Cross-Laser Bone!',
          ],
        };
      case 'shop_brick':
        return {
          goal: 'Smash ' + (c.goal || 18) + ' treat piñata crates without losing all 3 Tennis Balls (No Timer!).',
          steps: [
            'Slide your finger left & right to bounce Tennis Balls off your Dog-Bone Paddle.',
            'Hit TNT Crates (💣) for chain blasts and catch falling 🔥 Multi-Ball & 📏 Wide Paddle power-ups!',
          ],
        };
      case 'shop_slingshot':
        return {
          goal: 'Feed every hungry pup across ' + (c.stages || 3) + ' stages using ' + (c.ammo || 12) + ' biscuits (No Timer!).',
          steps: [
            'Take your time aiming — pull back on the slingshot and release to fire bouncing biscuits!',
            'Smash wooden crates and bank shots off pink rubber bumpers (BOING!) to reach pups on moving shelves!',
          ],
        };
      case 'bark_rhythm':
        return {
          goal: 'Score ' + (c.goal || 18) + ' points on the 4-lane Paw-Hero concert stage in ' + (c.time || 23) + 's.',
          steps: [
            'Tap each of the 4 neon highway lanes right as falling notes cross the glowing bottom bar.',
            'Hit PERFECT (+2) timing and build a 6+ combo streak to unleash ⭐ 2× STAR FEVER!',
          ],
        };
      case 'mama_chop':
        return {
          goal: 'Mid-air slice ' + (c.goal || 16) + ' flying ingredients without hitting 3 hazards (No Timer!).',
          steps: [
            'Swipe your finger straight through flying veggies, steaks & salmon to split them in half mid-air!',
            'Multi-slice combos score bonus pts, ⭐ Stars trigger Slow-Mo — avoid 💣 Bombs & 🐾 Paws!',
          ],
        };
      case 'mama_flip':
        return {
          goal: 'Toss & catch ' + (c.goal || 6) + ' golden pup-cakes on Mama\'s moving plate in ' + (c.time || 24) + 's.',
          steps: [
            'SWIPE UP (and angle left/right) on any skillet when it turns 🥞 GOLDEN (60%–86%) to launch a 360° flip!',
            'Drag Mama\'s sliding serving plate at the top to catch falling pup-cakes mid-air!',
          ],
        };
      case 'mama_stir':
        return {
          goal: 'Cook ' + (c.dishes || 2) + ' full 3-phase gourmet stews in ' + (c.time || 28) + 's.',
          steps: [
            '1️⃣ PREP: Drag the glowing requested ingredients from the top bowls into the bubbling pot.',
            '2️⃣ SIMMER: Swirl your finger in circles (↻) inside the pot to hold heat in the drifting golden band!',
            '3️⃣ SEASON: Drag the 🧂 spice shaker across all 3 glowing rings on the stew to finish!',
          ],
        };
      case 'kibble_sort':
        return {
          goal: 'Sort ' + (c.goal || 12) + ' factory snacks into the right chutes without 3 errors (No Timer!).',
          steps: [
            'Grab & fling snacks off the dual conveyor belts: ⬅️ SAFE left, 🗑️ TOXIC right, ⬇️ VIP GOLD STEAKS down (+2 + Slow-Mo!).',
            'Tap the blinking red 🔧 Wrench to clear belt jams for a bonus point!',
          ],
        };
      case 'poop_sweep':
        return {
          goal: 'Score ' + (c.goal || 5) + ' arena goals past the squirrel goalkeepers in ' + (c.time || 26) + 's.',
          steps: [
            'Use the Floating Virtual Joy-Con (hold & drag from your touch point) to steer your dog and ram bouncy toys into the moving 🥅 GOAL!',
            'Grab ⚡ Turbo Boosts, dodge slowing 🟤 Mud, and bump 🐿️ Squirrels to stun them!',
          ],
        };
      case 'leash_maze':
        return {
          goal: 'Grab both 🔑 Keys and rescue the trapped pup without losing 3 Hearts (No Timer!).',
          steps: [
            'Use the Floating Virtual Joy-Con (hold & drag from your touch point) to steer smoothly through the hedge labyrinth!',
            'Gobble 🦴 Power-Bones to turn 🦝 Raccoons scared blue so YOU can bonk them, then unlock the bottom gate!',
          ],
        };
      case 'agility_hop':
        return {
          goal: 'Dash through 3 lanes and collect ' + (c.goal || 18) + ' treats without crashing 3 times (No Timer!).',
          steps: [
            'Swipe LEFT / RIGHT to switch lanes and dodge tall 🌲 Trees!',
            'TAP or SWIPE UP to leap over 🚧 Hurdles (+1), and grab 🧲 Magnets to vacuum treats across all 3 lanes!',
          ],
        };
      case 'tug_war':
        return {
          goal: 'Win all ' + (c.rounds || 2) + ' stadium boss rounds in hand-over-hand Tug-of-War within ' + (c.time || 20) + 's.',
          steps: [
            'Rapidly ALTERNATE tapping LEFT HAND (🤛) and RIGHT HAND (🤜) to pull!',
            'Every 6 alternating pulls unleashes a massive ⚡ SUPER HEAVE — FREEZE during ⚠️ SLACK FAKEOUT!',
          ],
        };
      case 'whack_mole':
        return {
          goal: 'Score ' + (c.goal || 10) + '+ pest points in 15.0s.',
          steps: [
            'Tap garden pests (🐿️ 🦡 = +1 pt, 🦝 = +2 pts) as soon as they pop up from the 9 lawn holes.',
            'Watch out! Do NOT bonk friendly peeking pups (🐶 = −2 pts)!',
          ],
        };
      case 'pair_match':
        return {
          goal: 'Match all ' + (c.pairs || 3) + ' puppy cubby pairs within ' + (c.time || 16).toFixed(1) + 's.',
          steps: [
            'Tap any two face-down cubby cards to flip them and reveal their dog portraits.',
            'Memorize card positions and match every pair before the timer runs out!',
          ],
        };
      case 'groom_timing':
        return {
          goal: 'Land ' + (c.goal || 4) + ' precision salon snips within ' + (c.time || 18).toFixed(1) + 's.',
          steps: [
            'Watch the dark needle sweep back and forth across the grooming gauge.',
            'Tap ✂️ SNIP! right when the needle is inside the green target zone.',
            'Missing the green zone snags a tuft and costs −' + (c.missPen || 1.5).toFixed(1) + 's!',
          ],
        };
      case 'order_rush':
        return {
          goal: 'Pack ' + (c.orders || 3) + ' caller care kits (' + (c.itemsPer || 2) + ' items each) in ' + (c.time || 18).toFixed(1) + 's.',
          steps: [
            'Read the caller\'s requested item sequence from left to right (→).',
            'Tap the matching supply buttons below in that exact order to pack each kit.',
            'A wrong tap deducts ' + (c.wrongPen || 1.5).toFixed(1) + 's!',
          ],
        };
      case 'breed_quiz':
        return {
          goal: 'Identify ' + (c.goal || 4) + ' dog breeds within ' + (c.time || 22) + 's.',
          steps: [
            'Look at the dog portrait displayed in the quiz card.',
            'Tap the matching breed name from the 4 options below (−' + (c.pen || 1.5).toFixed(1) + 's for a wrong guess).',
          ],
        };
      case 'cash_change':
        return {
          goal: 'Count exact change for ' + (c.goal || 3) + ' customers in ' + (c.time || 24) + 's.',
          steps: [
            'Subtract the Bill amount from the Paid amount shown at the top.',
            'Tap +$1, +$5, +$10, and +$20 to build the exact change (use ↩️ Clear if you go over).',
            'Tap 💵 Give Change when your total matches the exact change owed!',
          ],
        };
      case 'odd_pup':
        return {
          goal: 'Spot the odd pup out across ' + (c.rounds || 3) + ' lineups in ' + (c.time || 16) + 's.',
          steps: [
            'Scan the grid of dog portraits carefully.',
            'Tap the ONE pup that has a different breed or coat color (−1.5s for a wrong tap).',
          ],
        };
      case 'tug_war':
        return {
          goal: 'Heave the rope knot all the way to your side within ' + (c.time || 13) + 's.',
          steps: [
            'Rapidly ALTERNATE tapping LEFT HAND (🤛) and RIGHT HAND (🤜) (or alternate left/right sides of the rope canvas) to pull hand-over-hand!',
            'WATCH OUT! When the Bulldog flashes ⚠️ SLACK FAKEOUT, HOLD STILL — pulling during slack makes you slip backward!',
          ],
        };
      case 'water_pour':
        return {
          goal: 'Fill ' + (c.goal || 3) + ' water bowls to the green line in ' + (c.time || 18) + 's.',
          steps: [
            'Press and HOLD the 💧 HOLD TO POUR button to fill the cup with water.',
            'Release your finger right when the water level reaches the green target band!',
            'Releasing too early or overflowing costs −1.5s.',
          ],
        };
      case 'agility_hop':
        return {
          goal: 'Clear ' + (c.goal || 5) + ' hurdles within ' + (c.time || 15) + 's.',
          steps: [
            'Tap the canvas or 🐾 JUMP! to make your pup leap over incoming hurdles (🚧) and logs (🪵).',
            'Hitting 3 obstacles causes a muddy wipeout!',
          ],
        };
      case 'collar_match':
        return {
          goal: 'Match ' + (c.goal || 6) + ' collar ink colors in ' + (c.time || 18) + 's.',
          steps: [
            'Look at the colored word in the center box and focus on its INK COLOR (ignore what the word spells!).',
            'Tap the collar button that matches the ink color (−' + (c.pen || 1.5).toFixed(1) + 's for a wrong tap).',
          ],
        };
      case 'paw_scramble':
        return {
          goal: 'Unscramble ' + (c.goal || 3) + ' puppy collar name tags in ' + (c.time || 22) + 's.',
          steps: [
            'Tap the scrambled letter tiles in order to spell each puppy\'s name.',
            'Wrong letter taps deduct 1.5s from the clock!',
          ],
        };
      case 'belly_rub':
        return {
          goal: 'Find and scratch ' + (c.goal || 2) + ' ticklish belly sweet spots in ' + (c.time || 16) + 's.',
          steps: [
            'Touch and drag your finger around the puppy\'s tummy canvas.',
            'Follow the Hot / Cold meter (❄️ Cold → 🌤️ Warm → 🥵 Very Warm → 🔥 SWEET SPOT!).',
            'Hold your finger on the sweet spot until the pink heart ring fills to 100%!',
          ],
        };
      case 'ball_bounce':
        return {
          goal: 'Keep the tennis ball airborne for ' + (c.goal || 8) + ' volleys in ' + (c.time || 14) + 's.',
          steps: [
            'Tap directly on the falling tennis ball (🎾) to kick it back up into the air.',
            'Don\'t let the ball drop to the grass 3 times!',
          ],
        };
      case 'poop_sweep':
        return {
          goal: 'Steer your dog to herd ' + (c.waves || 3) + ' waves of ' + (c.perWave || 4) + ' yard items into the right-side basket in ' + (c.time || 22) + 's.',
          steps: [
            'Touch and DRAG anywhere on the yard canvas to steer your herding pup (🐶) in 360°!',
            'Physically bump and push every toy & mess (🎾 🦴 🧸 💩) into the glowing right-side 🧺 GOAL pen.',
            'Dodge the flower patches (🌷) — trampling flowers costs −1.5s!',
          ],
        };
      case 'bark_rhythm':
        return {
          goal: 'Hit ' + (c.goal || 8) + ' falling rhythm notes on beat in ' + (c.time || 16) + 's.',
          steps: [
            'Watch notes fall down the 3 colored lanes (🐾, 🦴, 🎵).',
            'Tap the matching lane button at the bottom right as each note crosses the glowing yellow bar!',
          ],
        };
      case 'crate_count':
        return {
          goal: 'Complete ' + (c.rounds || 3) + ' accurate roll-call headcounts in ' + (c.time || 22) + 's.',
          steps: [
            (dId === 'hard' || dId === 'expert' || c.filterCol)
              ? 'Read the banner: count ONLY pups wearing RED collars running in the yard!'
              : 'Count ALL pups running around inside the fenced yard!',
            'Tap the matching headcount number below (−2.0s for a wrong count).',
          ],
        };
      case 'leash_maze':
        return {
          goal: 'Steer your rescue dog through the hedge maze, push crates & unlock the gate within ' + (c.time || 22) + 's.',
          steps: [
            'Touch and DRAG anywhere on the maze canvas to steer your rescue dog (🐕) smoothly around walls.',
            'Physically PUSH wooden crates (📦) out of your way and collect every Golden Key (🔑) to unlock the gate (🔒 → 🔓)!',
            'Reach the trapped pup (🐶) to complete the rescue!',
          ],
        };
      case 'flea_zap':
        return {
          goal: 'Spritz ' + (c.goal || 8) + ' hopping fleas within ' + (c.time || 14) + 's.',
          steps: [
            'Tap the fast-hopping fleas (🦟) directly on the coat canvas to zap them with lavender spray.',
          ],
        };
      case 'treat_balance':
        return {
          goal: 'Weigh ' + (c.goal || 3) + ' custom kibble orders to the exact ounce in ' + (c.time || 22) + 's.',
          steps: [
            'Check the target Order weight in ounces (oz) at the top.',
            'Tap the numbered scoop buttons (🥣 oz) to add or remove them until the Scale matches the Order!',
          ],
        };
      case 'gate_lock':
        return {
          goal: 'Memorize and enter ' + (c.rounds || 2) + ' security PINs (' + (c.digits || 4) + ' digits each) in ' + (c.time || 16) + 's.',
          steps: [
            'Memorize the ' + (c.digits || 4) + '-digit PIN while it flashes on the display.',
            'Once it hides, punch the digits in order on the keypad (−2.0s and re-flash on mistake).',
          ],
        };
      case 'toy_tower':
        return {
          goal: 'Stack ' + (c.goal || 5) + ' supply crates neatly within ' + (c.time || 18) + 's.',
          steps: [
            'Watch the crate slide left and right above the tower.',
            'Tap the canvas or 📦 DROP BOX! when it lines up over the stack below.',
            'Any overhanging edge is trimmed off, making the next crate narrower!',
          ],
        };
      case 'mood_doctor':
        return {
          goal: 'Treat ' + (c.goal || 5) + ' checkup pups in ' + (c.time || 18) + 's.',
          steps: [
            'Read the puppy\'s symptom in the center card (e.g. Panting, Muddy, Sleepy, Shivering, Hungry, Zoomies).',
            'Tap the matching remedy button below (−' + (c.pen || 1.5).toFixed(1) + 's for the wrong remedy).',
          ],
        };
      case 'quick_draw':
        return {
          goal: 'Catch ' + (c.goal || 3) + ' Golden Frisbees within the ' + (c.winSec || 0.78).toFixed(2) + 's reaction window.',
          steps: [
            'Wait while the big pad is 🔴 RED — do NOT tap early or it\'s an instant False Start!',
            'The instant the pad turns 🥏 GREEN ("CATCH NOW!!"), tap it as fast as you can!',
          ],
        };
      case 'mama_chop':
        return {
          goal: 'Quick-dice ' + (c.goal || 14) + ' veggie slices with dual knives in ' + (c.time || 15) + 's.',
          steps: [
            'Rapidly ALTERNATE tapping LEFT CUT (🔪) and RIGHT CUT (🔪) (or alternate left & right halves of the cutting board) to dice veggies at top speed!',
            'STOP immediately when a curious 🐾 Puppy Paw reaches onto the board (−' + (c.pen || 1.8).toFixed(1) + 's)!',
          ],
        };
      case 'mama_stir':
        return {
          goal: 'Swirl the bubbling puppy stew in the golden simmer band for ' + (c.holdReq || 5.2).toFixed(1) + 's.',
          steps: [
            'Touch and DRAG your finger in CIRCLES (↻) inside the stockpot to spin the wooden ladle and heat the stew.',
            'Pause stirring if it gets too hot — hold the heat marker inside the drifting golden simmer band until Simmer hits 100%!',
          ],
        };
      case 'mama_flip':
        return {
          goal: 'Swipe-toss ' + (c.goal || 6) + ' golden skillet pup-cakes onto Mama\'s plate in ' + (c.time || 16) + 's.',
          steps: [
            'Watch each sizzling skillet cook from 0% to 100% on the stovetop.',
            'SWIPE UP (⬆️) on any skillet when it turns 🥞 GOLDEN (62%–84%) to flip the pup-cake 360° onto Mama\'s plate!',
            'Flipping raw batter costs −1.0s; letting a pan hit 100% burns it (−1.5s)!',
          ],
        };
      case 'mama_knead':
        return {
          goal: 'Roll and stamp ' + (c.batches || 4) + ' pastry sheets of dog biscuits in ' + (c.time || 16) + 's.',
          steps: [
            'SWIPE across the biscuit dough (⬆️ ⬇️ ⬅️ ➡️) with the rolling pin following Mama\'s arrow sequence.',
            'Finish each sheet by TAPPING the dough to stamp the 🦴 Bone Cutter (−' + (c.pen || 2.0).toFixed(1) + 's for a wrong swipe)!',
          ],
        };
      case 'mama_frost':
        return {
          goal: 'Pipe & decorate ' + (c.orders || 3) + ' custom gourmet Pup-Cups in ' + (c.time || 18) + 's.',
          steps: [
            'Check Mama\'s 3-step Order Ticket (Base → Swirl → Topper) and pick the matching Base.',
            'Choose the matching Piping Bag, then DRAG your finger across all 4 glowing swirl dots on the cupcake to pipe the frosting!',
            'Finish each Pup-Cup by tapping the matching Topper!',
          ],
        };
      case 'mama_taste':
        return {
          goal: 'Repeat all ' + ((c.lens && c.lens.length) || 2) + ' courses of Mama\'s secret stew recipe.',
          steps: [
            'Watch closely as Mama drops ingredients (🥩 Beef, 🥕 Carrot, 🐟 Salmon, 🎃 Pumpkin) into the pot.',
            'When it\'s your turn, tap the exact same ingredients in the exact same order!',
          ],
        };
      default:
        return {
          goal: 'Complete the mini-game challenge before time runs out!',
          steps: ['Follow the on-screen prompt and tap Play when you are ready.'],
        };
    }
  }

  function areaBadgeHtml(kind) {
    var a = areaOfKind(kind);
    if (a === 'kitchen') return '<span class="mg-area-pill kitchen">🍳 Kitchen · Cooking Mama</span>';
    if (a === 'dog_shop') return '<span class="mg-area-pill dog_shop">🛍️ Dog Shop</span>';
    return '<span class="mg-area-pill yard">🌿 Daycare Yard</span>';
  }

  function beginActiveMinigame() {
    if (!active || !active.awaitingStart) return false;
    if (typeof initAudio === 'function') initAudio();
    active.awaitingStart = false;
    var introEl = document.getElementById('mgIntro');
    var playEl = document.getElementById('mgPlayArea');
    if (introEl) {
      introEl.hidden = true;
      introEl.style.display = 'none';
    }
    if (playEl) {
      playEl.hidden = false;
      playEl.style.display = 'flex';
    }
    if (typeof window.__fitArcadeCanvas === 'function') {
      window.__fitArcadeCanvas();
      requestAnimationFrame(window.__fitArcadeCanvas);
    }
    if (typeof MG_STAGE !== 'undefined' && MG_STAGE) {
      MG_STAGE.mount(active);
      MG_STAGE.showStartSplash();
    }
    playNote(660, 0.12, 0.22);
    if (!EXTRA_GAMES[active.kind]) {
      if (active.kind === 'find_dog') drawFindPhoto();
      else if (active.kind === 'treat_catch') drawTreatCatch();
      else if (active.kind === 'bubble_pop') drawBubblePop();
      else if (active.kind === 'kibble_sort') drawKibbleSort();
      else if (active.kind === 'whack_mole') renderWhackGrid();
      else if (active.kind === 'groom_timing') renderGroomGauge();
    }
    return true;
  }

  function attachIntroScreen() {
    if (!active) return;
    var card = document.querySelector('#modal .card');
    if (!card) return;
    active.awaitingStart = true;
    var meta = KIND_META[active.kind] || { icon: '🎮', title: 'Mini-Game' };
    var diff = active.diff || DIFF_BY_ID.easy;
    var c = active.cfg || {};
    var info = buildInstructionsInfo(active.kind, diff, c);

    var rewChips = [];
    if (c.cash > 0) rewChips.push('<span class="mg-rew good">+' + fmtMoney(c.cash) + '</span>');
    if (c.hearts > 0) rewChips.push('<span class="mg-rew heart">+' + c.hearts + '💛</span>');
    if (c.rep > 0) rewChips.push('<span class="mg-rew star">+' + c.rep.toFixed(2) + '★</span>');
    if (c.shave > 0) rewChips.push('<span class="mg-rew time">⏱ -' + fmtDur(c.shave) + '</span>');

    var stepsHtml = (info.steps || []).map(function (st) {
      return '<li>' + esc(st) + '</li>';
    }).join('');

    var isUntimed = !!(EXTRA_GAMES[active.kind] && EXTRA_GAMES[active.kind].noTimer);
    var introHtml =
      '<div class="mg-res-ico">' + meta.icon + '</div>' +
      '<div class="mg-res-pill">' + areaBadgeHtml(active.kind) + ' ' + diffPillHtml(diff) + '</div>' +
      '<h2>' + esc(meta.title) + '</h2>' +
      '<div class="mg-howto-box">' +
        '<div class="mg-howto-goal">🎯 <b>Goal:</b> ' + esc(info.goal) + '</div>' +
        '<ul class="mg-howto-list">' + stepsHtml + '</ul>' +
      '</div>' +
      (rewChips.length ? '<div class="mg-howto-rew"><small>🏆 Win Rewards:</small><div class="mg-rew-row">' + rewChips.join('') + '</div></div>' : '') +
      '<div class="mg-mandatory-note">' + (isUntimed ? '♾️ No timer — play at your own pace until you win or lose!' : '⏱ Timer is paused — hit Play when you\'re ready!') + '</div>' +
      '<div class="row"><button type="button" id="mgPlayBtn" class="primary big mg-play-btn">▶ Play</button></div>';

    if (typeof document.createElement === 'function' && typeof card.appendChild === 'function' && card.firstChild !== undefined) {
      var playArea = document.createElement('div');
      playArea.id = 'mgPlayArea';
      playArea.className = 'mg-play-area';
      playArea.hidden = true;
      playArea.style.display = 'none';
      while (card.firstChild) {
        playArea.appendChild(card.firstChild);
      }
      var introDiv = document.createElement('div');
      introDiv.id = 'mgIntro';
      introDiv.className = 'mg-intro';
      introDiv.innerHTML = introHtml;
      card.appendChild(introDiv);
      card.appendChild(playArea);
    }

    var playBtn = document.getElementById('mgPlayBtn');
    if (playBtn) {
      playBtn.onclick = function () {
        beginActiveMinigame();
      };
    }
  }

  function launch(kind, forcedDiffId, skipIntro, forcedArea) {
    if (active) return false;
    pending = null;
    hideBanner();
    var k = kind && KIND_META[kind] ? kind : pickNextKind(null, forcedArea);
    var diff = rollDifficulty(forcedDiffId);
    rememberKind(k);

    if (EXTRA_GAMES[k]) EXTRA_GAMES[k].start(diff, MG_API);
    else if (k === 'audit') startAudit(diff);
    else if (k === 'find_dog') startFindDog(diff);
    else if (k === 'treat_catch') startTreatCatch(diff);
    else if (k === 'trick_memory') startTrickMemory(diff);
    else if (k === 'bubble_pop') startBubblePop(diff);
    else if (k === 'kibble_sort') startKibbleSort(diff);
    else if (k === 'whack_mole') startWhackMole(diff);
    else if (k === 'pair_match') startPairMatch(diff);
    else if (k === 'groom_timing') startGroomTiming(diff);
    else startOrderRush(diff);

    if (!skipIntro && active) {
      attachIntroScreen();
    }
    if (active && typeof MG_STAGE !== 'undefined' && MG_STAGE) {
      MG_STAGE.mount(active);
      if (skipIntro) MG_STAGE.showStartSplash();
    }
    return true;
  }

  function triggerNow(forcedKind, forcedArea, forcedDiffId) {
    if (active) return false;
    return launch(forcedKind || null, forcedDiffId || null, false, forcedArea);
  }

  function updateTimerBar() {
    if (!active) return;
    var tEl = document.getElementById('mgTimer');
    var fEl = document.getElementById('mgTbarFill');
    if (tEl) {
      tEl.textContent = Math.max(0, active.timeLeft).toFixed(1) + 's';
      tEl.classList.toggle('low', active.timeLeft <= 4.0);
    }
    if (fEl) {
      var pct = Math.max(0, Math.min(100, (active.timeLeft / active.maxTime) * 100));
      fEl.style.width = pct.toFixed(1) + '%';
      fEl.classList.toggle('low', active.timeLeft <= 4.0);
    }
  }

  function tick(dt) {
    // 1. Active minigame modal loop (runs while daycare world is paused in UI.mode === 'minigame')
    if (active) {
      if (active.finished) return;
      if (typeof UI !== 'undefined' && UI.mode !== 'minigame') {
        active = null;
        return;
      }
      if (active.awaitingStart) return;

      if (typeof MG_STAGE !== 'undefined' && MG_STAGE) {
        MG_STAGE.tick(active, dt);
      }

      if (EXTRA_GAMES[active.kind]) {
        var ext = EXTRA_GAMES[active.kind];
        if (!ext.customTimer) {
          active.timeLeft -= dt;
          updateTimerBar();
        }
        if (typeof ext.tick === 'function') ext.tick(active, dt, MG_API);
        return;
      }

      if (active.kind === 'trick_memory') {
        updateTrickMemory(dt);
        if (active.phase === 'input') {
          active.timeLeft -= dt;
          updateTimerBar();
          if (active.timeLeft <= 0) {
            var tc = active.cfg;
            finishMinigame(false, {
              headline: 'Audition Timed Out!',
              detail: 'The Talent Scout walked out mid-routine and panned the show!',
              fine: tc.fine, fineLabel: 'Entry Fee',
              rep: tc.failRep, loseHearts: tc.loseHearts,
              failRepMsg: '🎵 Talent Scout audition timed out!',
            });
          }
        }
        return;
      }

      active.timeLeft -= dt;
      updateTimerBar();

      if (active.kind === 'find_dog') {
        for (var i = active.fx.length - 1; i >= 0; i--) {
          active.fx[i].y -= 20 * dt;
          active.fx[i].life -= dt;
          if (active.fx[i].life <= 0) active.fx.splice(i, 1);
        }
        drawFindPhoto();
        if (active.timeLeft <= 0) {
          var fc = active.cfg;
          finishMinigame(false, {
            headline: 'Photo Check Missed!',
            detail: 'Only spotted ' + active.foundCount + ' / ' + active.targets.length + ' pups — upset owners demanded a refund!',
            fine: fc.fine, fineLabel: 'Refund',
            rep: fc.failRep, loseHearts: fc.loseHearts,
            failRepMsg: '📸 Mixed-up daycare report photo!',
          });
        }
      } else if (active.kind === 'audit') {
        if (active.timeLeft <= 0) {
          var ac = active.cfg;
          finishMinigame(false, {
            headline: 'Audit Failed!',
            detail: 'Completed ' + active.idx + ' / ' + active.questions.length + ' checks on the ' + active.diff.label + ' audit — tax penalty issued!',
            fine: ac.fine, fineLabel: 'Tax Fine',
            rep: ac.failRep, loseHearts: ac.loseHearts,
            failRepMsg: '📊 Company accounts audit failed!',
          });
        }
      } else if (active.kind === 'treat_catch') {
        updateTreatCatch(dt);
        if (active.timeLeft <= 0) {
          var trc = active.cfg;
          if (active.score >= active.goal) {
            var extra = Math.max(0, active.score - active.goal) * 3;
            finishMinigame(true, {
              headline: 'Snack Delivery Saved!',
              detail: 'Caught ' + active.score + ' gourmet treats before they hit the floor!',
              cash: trc.cash + extra, hearts: trc.hearts + active.bonusHearts,
              rep: trc.rep, shave: trc.shave, xp: 14 + trc.hearts * 2, shortTag: 'Treat Rush!',
            });
          } else {
            finishMinigame(false, {
              headline: 'Treat Spill Disaster!',
              detail: 'Caught ' + active.score + ' / ' + active.goal + ' treats — wasted stock & messy yard tummies!',
              fine: trc.fine, fineLabel: 'Restock',
              spawnPoops: trc.poops, moodDrop: trc.moodDrop, rep: trc.failRep,
              failRepMsg: '🍪 Spilled treat delivery ruined snack time!',
            });
          }
        }
      } else if (active.kind === 'bubble_pop') {
        updateBubblePop(dt);
        if (active.timeLeft <= 0) {
          var bc = active.cfg;
          if (active.score >= active.goal) {
            var bExtra = Math.max(0, active.score - active.goal) * 2;
            finishMinigame(true, {
              headline: 'Grooming Room Rescued!',
              detail: 'Popped ' + active.score + ' soap bubbles & duckies in time!',
              cash: bc.cash + bExtra, hearts: bc.hearts,
              rep: bc.rep, shave: bc.shave, xp: 14 + bc.hearts * 2, shortTag: 'Bubble Blitz!',
            });
          } else {
            finishMinigame(false, {
              headline: 'Tub Overflowed!',
              detail: 'Popped ' + active.score + ' / ' + active.goal + ' bubbles — sudsy water flooded the yard & got pups muddy!',
              fine: bc.fine, fineLabel: 'Cleanup',
              muddyDogs: bc.muddy, rep: bc.failRep,
              failRepMsg: '🛁 Grooming tub overflowed into the yard!',
            });
          }
        }
      } else if (active.kind === 'kibble_sort') {
        updateKibbleSort(dt);
        if (active.timeLeft <= 0) {
          var sc = active.cfg;
          finishMinigame(false, {
            headline: 'Spoiled Snack Mix-Up!',
            detail: 'Only sorted ' + active.idx + ' / ' + sc.goal + ' items — vet check & spoiled food cost you!',
            fine: sc.fine, fineLabel: 'Vet Bill',
            moodDrop: sc.moodDrop, rep: sc.failRep,
            failRepMsg: '🍖 Bad snacks slipped into lunch!',
          });
        }
      } else if (active.kind === 'whack_mole') {
        updateWhackMole(dt);
        if (active.timeLeft <= 0) {
          var wc = active.cfg;
          if (active.score >= active.goal) {
            var wExtra = Math.max(0, active.score - active.goal) * 3;
            finishMinigame(true, {
              headline: 'Lawn Protected!',
              detail: 'Shooed ' + active.score + ' mischievous garden pests away from the yard!',
              cash: wc.cash + wExtra, hearts: wc.hearts,
              rep: wc.rep, shave: wc.shave, xp: 14 + wc.hearts * 2, shortTag: 'Lawn Patrol!',
            });
          } else {
            finishMinigame(false, {
              headline: 'Gophers Wrecked the Lawn!',
              detail: 'Scored ' + active.score + ' / ' + active.goal + ' — pests dug holes and got pups muddy!',
              fine: wc.fine, fineLabel: 'Lawn Repair',
              spawnPoops: wc.poops, muddyDogs: wc.muddy, rep: wc.failRep,
              failRepMsg: '🐿️ Gophers tore up the daycare lawn!',
            });
          }
        }
      } else if (active.kind === 'pair_match') {
        updatePairMatch(dt);
        if (active.timeLeft <= 0) {
          var pc = active.cfg;
          finishMinigame(false, {
            headline: 'Cubby Mix-Up!',
            detail: 'Matched ' + active.matchedPairs + ' / ' + pc.pairs + ' pairs — owners were unhappy with scrambled cubbies!',
            fine: pc.fine, fineLabel: 'Refund',
            rep: pc.failRep, loseHearts: pc.loseHearts,
            failRepMsg: '🃏 Scrambled daycare cubbies upset owners!',
          });
        }
      } else if (active.kind === 'groom_timing') {
        updateGroomTiming(dt);
        if (active.timeLeft <= 0) {
          var gc = active.cfg;
          finishMinigame(false, {
            headline: 'Bad Haircut!',
            detail: 'Landed ' + active.snips + ' / ' + gc.goal + ' trims — the VIP ' + active.breedName + '\'s owner demanded a refund & left a bad review!',
            fine: gc.fine, fineLabel: 'Salon Refund',
            rep: gc.failRep, loseHearts: gc.loseHearts,
            failRepMsg: '✂️ Crooked show-dog trim hurt your star rating!',
          });
        }
      } else if (active.kind === 'order_rush') {
        if (active.timeLeft <= 0) {
          var oc = active.cfg;
          finishMinigame(false, {
            headline: 'Missed Phone Bookings!',
            detail: 'Packed ' + active.tIdx + ' / ' + oc.orders + ' kits — missed callers & the front queue grew impatient!',
            fine: oc.fine, fineLabel: 'Lost Booking',
            rep: oc.failRep, patienceDrop: oc.patienceDrop, loseHearts: oc.loseHearts,
            failRepMsg: '📞 Missed bookings backed up the front desk!',
          });
        }
      }
      return;
    }

    // 2. Only roll / count down during active post-tutorial play
    if (typeof S === 'undefined' || !S || !S.tutorialDone || (typeof UI !== 'undefined' && (UI.inTitle || UI.mode !== 'play'))) {
      if (pending && typeof S !== 'undefined' && S && S.closing) {
        pending = null;
        hideBanner();
      }
      return;
    }
    if (S.closing) {
      if (pending) { pending = null; hideBanner(); }
      return;
    }

    // 3. Active 5..4..3..2..1 countdown warning
    if (pending) {
      pending.timeLeft -= dt;
      var curSec = Math.max(0, Math.ceil(pending.timeLeft));
      if (curSec !== pending.lastSec && curSec > 0) {
        pending.lastSec = curSec;
        renderBanner();
        playNote(curSec === 1 ? 880 : 520 + (5 - curSec) * 45, 0.09, 0.16);
      }
      if (pending.timeLeft <= 0) {
        var k2 = pending.kind, d2 = pending.diff;
        pending = null;
        hideBanner();
        launch(k2, d2 ? d2.id : null);
      }
      return;
    }

    // 4. Every 10 seconds during active play, 20% chance to trigger a random minigame!
    if (!S.repEvent) {
      rollTimer -= dt;
      while (rollTimer <= 0) {
        rollTimer += ROLL_INTERVAL;
        if (Math.random() < ROLL_CHANCE) {
          startCountdown();
          break;
        }
      }
    }
  }

  function reset() {
    pending = null;
    active = null;
    hideBanner();
    rollTimer = ROLL_INTERVAL;
  }

  return {
    tick: tick,
    reset: reset,
    register: register,
    startCountdown: startCountdown,
    launch: launch,
    triggerNow: triggerNow,
    beginActive: beginActiveMinigame,
    getInstructions: buildInstructionsInfo,
    rollDifficulty: rollDifficulty,
    getDifficultyWeights: getDifficultyWeights,
    getKindWeights: getKindWeights,
    pickNextKind: pickNextKind,
    getPoolForArea: getPoolForArea,
    areaOfKind: areaOfKind,
    AREA_POOLS: AREA_POOLS,
    KIND_META: KIND_META,
    generateMathQuestion: generateMathQuestion,
    buildAuditQuestions: buildAuditQuestions,
    DIFFICULTIES: DIFFICULTIES,
    ALL_KINDS: ALL_KINDS,
    ROLL_INTERVAL: ROLL_INTERVAL,
    ROLL_CHANCE: ROLL_CHANCE,
    get isActive() { return !!active; },
    getActive: function () { return active; },
    get isAwaitingStart() { return !!(active && active.awaitingStart); },
    get isPending() { return !!pending; },
    get activeKind() { return active ? active.kind : null; },
    get activeDiff() { return active && active.diff ? active.diff.id : null; },
    get rollTimer() { return rollTimer; },
    get heat() { return getHeat(); },
  };
})();
