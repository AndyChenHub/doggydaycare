'use strict';
/* ============================================================================================
   minigames_extra.js — 20 Additional Portrait Mini-Games for Paws & Play (Total: 30 Games!)
   Registers cleanly into MINIGAMES.register(...) — every game supports Easy / Medium / Hard
   adaptive difficulty scaling and game-adapted failure consequences.
   ============================================================================================ */
(function () {
  if (typeof MINIGAMES === 'undefined' || typeof MINIGAMES.register !== 'function') return;

  function safeBreeds() {
    if (typeof BREEDS !== 'undefined' && BREEDS.length >= 6) return BREEDS;
    return [
      { id: 'golden', name: 'Golden Retriever', coats: [{ name: 'Golden' }, { name: 'Cream' }] },
      { id: 'corgi', name: 'Welsh Corgi', coats: [{ name: 'Red' }, { name: 'Tri' }] },
      { id: 'husky', name: 'Siberian Husky', coats: [{ name: 'Grey' }, { name: 'Black' }] },
      { id: 'pug', name: 'Pug', coats: [{ name: 'Fawn' }, { name: 'Black' }] },
      { id: 'beagle', name: 'Beagle', coats: [{ name: 'Tri' }, { name: 'Lemon' }] },
      { id: 'poodle', name: 'Poodle', coats: [{ name: 'Apricot' }, { name: 'White' }] },
      { id: 'shiba', name: 'Shiba Inu', coats: [{ name: 'Red' }, { name: 'Black' }] },
      { id: 'dalmatian', name: 'Dalmatian', coats: [{ name: 'Spotted' }] },
    ];
  }

  function shakeEl(id) {
    var el = document.getElementById(id);
    if (el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
  }

  function portraitImg(breedId, coat, size, seed) {
    if (typeof dogPortraitURL === 'function') {
      try { return dogPortraitURL(breedId, coat || 0, size || 96, { bg: 'badge', mood: 'happy', seed: seed || 17 }); }
      catch (e) {}
    }
    return '';
  }

  // ============================================================================================
  // 11. BREED FLASH QUIZ (Portrait Breed Recognition Trivia)
  // ============================================================================================
  var BREED_QUIZ_CFG = {
    easy:   { goal: 5,  time: 18, pen: 2.0, cash: 50,  hearts: 3,  rep: 0.10, shave: 900,  fine: 20,  failRep: -0.10, loseHearts: 1 },
    medium: { goal: 7,  time: 20, pen: 2.5, cash: 95,  hearts: 5,  rep: 0.16, shave: 1500, fine: 45,  failRep: -0.18, loseHearts: 2 },
    hard:   { goal: 9,  time: 20, pen: 3.0, cash: 170, hearts: 8,  rep: 0.24, shave: 2700, fine: 80,  failRep: -0.26, loseHearts: 3 },
    expert: { goal: 11, time: 19, pen: 3.5, cash: 270, hearts: 13, rep: 0.34, shave: 4200, fine: 125, failRep: -0.36, loseHearts: 4 },
  };

  MINIGAMES.register('breed_quiz', {
    icon: '📖',
    title: 'Breed Flash Quiz',
    warn: 'Breed inspector pop quiz in {s}…',
    start: function (diff, api) {
      var cfg = BREED_QUIZ_CFG[diff.id], list = safeBreeds();
      var targets = api.shuffle(list).slice(0, Math.min(cfg.goal, list.length));
      while (targets.length < cfg.goal) targets.push(api.pickOne(list));
      var qs = targets.map(function (b) {
        var coat = (b.coats && b.coats.length) ? api.randInt(0, b.coats.length - 1) : 0;
        var wrongs = api.shuffle(list.filter(function (x) { return x.id !== b.id; })).slice(0, 3);
        var opts = api.shuffle([b].concat(wrongs)).map(function (x) { return { name: x.name, correct: x.id === b.id }; });
        return { breed: b, coat: coat, img: portraitImg(b.id, coat, 108, api.randInt(1, 999)), opts: opts };
      });
      var a = { kind: 'breed_quiz', diff: diff, cfg: cfg, qs: qs, idx: 0, wrong: 0, timeLeft: cfg.time, maxTime: cfg.time, finished: false };
      api.setActive(a);
      openModal(
        '<div class="mg-head"><span>📖 Breed Quiz</span>' + api.diffPill(diff) +
          '<span class="mg-score" id="mgScore">0 / ' + cfg.goal + '</span>' +
          '<span class="mg-timer" id="mgTimer">' + cfg.time.toFixed(1) + 's</span></div>' +
        '<div class="mg-tbar"><div id="mgTbarFill" style="width:100%"></div></div>' +
        '<div class="mg-quiz-box" id="mgQuizBox"></div>' +
        '<div class="mg-choices mg-choices-sm" id="mgChoices"></div>' +
        '<p class="mg-sub">Name all ' + cfg.goal + ' dog breeds! Wrong tap: −' + cfg.pen.toFixed(1) + 's. Fail = refund &amp; ★ loss.</p>',
        'minigame', 'mg-card'
      );
      function renderQ() {
        var cur = api.getActive();
        if (!cur || cur.kind !== 'breed_quiz' || cur.finished) return;
        var q = cur.qs[cur.idx];
        var box = document.getElementById('mgQuizBox');
        if (box) box.innerHTML = (q.img ? '<img src="' + q.img + '" alt="">' : '<div class="mg-groom-fb">🐶</div>') + '<div class="mg-quiz-cap">Who\'s this good pup?</div>';
        var ch = document.getElementById('mgChoices');
        if (ch) {
          ch.innerHTML = q.opts.map(function (o, i) { return '<button type="button" class="wood mg-ch-btn sm" data-qi="' + i + '">' + esc(o.name) + '</button>'; }).join('');
          ch.querySelectorAll('[data-qi]').forEach(function (btn) {
            btn.onclick = function () {
              if (!cur || cur.finished) return;
              if (typeof initAudio === 'function') initAudio();
              var opt = q.opts[+btn.getAttribute('data-qi')];
              if (opt && opt.correct) {
                btn.classList.add('right');
                api.playNote(640 + cur.idx * 55, 0.12, 0.2);
                cur.idx++;
                var sc = document.getElementById('mgScore');
                if (sc) sc.textContent = cur.idx + ' / ' + cur.cfg.goal;
                if (cur.idx >= cur.qs.length) {
                  api.finish(true, {
                    headline: 'Breed Encyclopedia!',
                    detail: 'Identified all ' + cur.cfg.goal + ' breeds with ' + cur.timeLeft.toFixed(1) + 's left!',
                    cash: cur.cfg.cash + (cur.wrong === 0 ? 15 : 0), hearts: cur.cfg.hearts, rep: cur.cfg.rep, shave: cur.cfg.shave,
                    xp: 14 + cur.cfg.hearts * 2, shortTag: 'Breed Quiz!',
                  });
                } else setTimeout(renderQ, 120);
              } else {
                btn.classList.add('wrong'); btn.disabled = true;
                cur.wrong++; cur.timeLeft = Math.max(0.2, cur.timeLeft - cur.cfg.pen);
                if (typeof sfx === 'function') sfx('error');
                shakeEl('mgQuizBox');
              }
            };
          });
        }
      }
      renderQ();
    },
    tick: function (a, dt, api) {
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Mixed Up the Breeds!',
          detail: 'Named ' + a.idx + ' / ' + a.cfg.goal + ' pups — owners questioned your breed knowledge!',
          fine: a.cfg.fine, fineLabel: 'Refund', rep: a.cfg.failRep, loseHearts: a.cfg.loseHearts,
          failRepMsg: '📖 Breed inspector quiz failed!',
        });
      }
    },
  });

  // ============================================================================================
  // 12. REGISTER CHANGE RUSH (Exact Cashier Change Counter)
  // ============================================================================================
  var CHANGE_CFG = {
    easy:   { goal: 4, time: 20, maxPaid: 50,  cash: 55,  hearts: 3,  rep: 0.10, shave: 900,  fine: 30,  failRep: -0.08, patDrop: 0.20 },
    medium: { goal: 5, time: 22, maxPaid: 50,  cash: 95,  hearts: 5,  rep: 0.15, shave: 1500, fine: 60,  failRep: -0.14, patDrop: 0.30 },
    hard:   { goal: 6, time: 23, maxPaid: 100, cash: 170, hearts: 8,  rep: 0.22, shave: 2700, fine: 100, failRep: -0.22, patDrop: 0.40 },
    expert: { goal: 7, time: 22, maxPaid: 100, cash: 270, hearts: 13, rep: 0.34, shave: 4200, fine: 150, failRep: -0.32, patDrop: 0.50 },
  };

  MINIGAMES.register('cash_change', {
    icon: '💵',
    title: 'Register Change Rush',
    warn: 'Cashier checkout rush in {s}…',
    start: function (diff, api) {
      var cfg = CHANGE_CFG[diff.id];
      var orders = [];
      for (var i = 0; i < cfg.goal; i++) {
        var paid = cfg.maxPaid === 20 ? 20 : cfg.maxPaid === 50 ? api.pickOne([20, 50]) : api.pickOne([50, 100]);
        var bill = api.randInt(Math.max(4, Math.floor(paid * 0.22)), paid - 2);
        orders.push({ bill: bill, paid: paid, need: paid - bill });
      }
      var a = { kind: 'cash_change', diff: diff, cfg: cfg, orders: orders, idx: 0, cur: 0, wrong: 0, timeLeft: cfg.time, maxTime: cfg.time, finished: false };
      api.setActive(a);
      openModal(
        '<div class="mg-head"><span>💵 Change Rush</span>' + api.diffPill(diff) +
          '<span class="mg-score" id="mgScore">0 / ' + cfg.goal + '</span>' +
          '<span class="mg-timer" id="mgTimer">' + cfg.time.toFixed(1) + 's</span></div>' +
        '<div class="mg-tbar"><div id="mgTbarFill" style="width:100%"></div></div>' +
        '<div class="mg-cash-box" id="mgCashBox"></div>' +
        '<div class="mg-cash-bills" id="mgCashBills">' +
          '<button type="button" class="wood mg-bill-btn" data-add="1">+$1</button>' +
          '<button type="button" class="wood mg-bill-btn" data-add="5">+$5</button>' +
          '<button type="button" class="wood mg-bill-btn" data-add="10">+$10</button>' +
          '<button type="button" class="wood mg-bill-btn" data-add="20">+$20</button>' +
        '</div>' +
        '<div class="mg-sort-btns">' +
          '<button type="button" id="mgCashClear" class="mg-sort-btn bad">↩️ Clear</button>' +
          '<button type="button" id="mgCashGive" class="mg-sort-btn safe">💵 Give Change</button>' +
        '</div>' +
        '<p class="mg-sub">Count exact change for ' + cfg.goal + ' customers! Fail = short register &amp; impatient queue.</p>',
        'minigame', 'mg-card'
      );
      function renderBill() {
        var cur = api.getActive();
        if (!cur || cur.finished) return;
        var o = cur.orders[cur.idx];
        var box = document.getElementById('mgCashBox');
        if (box) {
          box.innerHTML =
            '<div class="mg-cash-row"><span>Bill: <b>$' + o.bill + '</b></span><span>Paid: <b>$' + o.paid + '</b></span></div>' +
            '<div class="mg-cash-given">Your Change: <b id="mgCashCur">$' + cur.cur + '</b></div>';
        }
      }
      renderBill();
      var bWrap = document.getElementById('mgCashBills');
      if (bWrap) {
        bWrap.querySelectorAll('[data-add]').forEach(function (btn) {
          btn.onclick = function () {
            if (!a || a.finished) return;
            if (typeof initAudio === 'function') initAudio();
            a.cur += +btn.getAttribute('data-add');
            api.playNote(520 + Math.min(300, a.cur * 4), 0.08, 0.16);
            var el = document.getElementById('mgCashCur');
            if (el) el.textContent = '$' + a.cur;
          };
        });
      }
      var clr = document.getElementById('mgCashClear');
      if (clr) clr.onclick = function () { if (!a || a.finished) return; a.cur = 0; var el = document.getElementById('mgCashCur'); if (el) el.textContent = '$0'; };
      var give = document.getElementById('mgCashGive');
      if (give) give.onclick = function () {
        if (!a || a.finished) return;
        if (typeof initAudio === 'function') initAudio();
        var o = a.orders[a.idx];
        if (a.cur === o.need) {
          api.playNote(780 + a.idx * 60, 0.14, 0.22);
          a.idx++; a.cur = 0;
          var sc = document.getElementById('mgScore');
          if (sc) sc.textContent = a.idx + ' / ' + a.cfg.goal;
          if (a.idx >= a.orders.length) {
            api.finish(true, {
              headline: 'Register Balanced!',
              detail: 'Counted exact change for all ' + a.cfg.goal + ' customers!',
              cash: a.cfg.cash + (a.wrong === 0 ? 15 : 0), hearts: a.cfg.hearts, rep: a.cfg.rep, shave: a.cfg.shave,
              xp: 14 + a.cfg.hearts * 2, shortTag: 'Fast Cashier!',
            });
          } else renderBill();
        } else {
          a.wrong++; a.cur = 0; a.timeLeft = Math.max(0.2, a.timeLeft - 2.0);
          if (typeof sfx === 'function') sfx('error');
          shakeEl('mgCashBox'); renderBill();
        }
      };
    },
    tick: function (a, dt, api) {
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Register Short!',
          detail: 'Served ' + a.idx + ' / ' + a.cfg.goal + ' checkouts — till came up short & the queue grew restless!',
          fine: a.cfg.fine, fineLabel: 'Short Till', rep: a.cfg.failRep, patienceDrop: a.cfg.patDrop,
          failRepMsg: '💵 Front register checkout fell behind!',
        });
      }
    },
  });

  // ============================================================================================
  // 13. SPOT THE ODD PUP (Visual Odd-One-Out Grid)
  // ============================================================================================
  var ODD_CFG = {
    easy:   { rounds: 4, cols: 4, cells: 12, time: 14, cash: 55,  hearts: 3,  rep: 0.10, shave: 900,  fine: 20,  failRep: -0.10, loseHearts: 1 },
    medium: { rounds: 5, cols: 4, cells: 16, time: 15, cash: 95,  hearts: 5,  rep: 0.16, shave: 1500, fine: 40,  failRep: -0.18, loseHearts: 2 },
    hard:   { rounds: 6, cols: 4, cells: 16, time: 16, cash: 165, hearts: 8,  rep: 0.24, shave: 2700, fine: 70,  failRep: -0.28, loseHearts: 3 },
    expert: { rounds: 7, cols: 4, cells: 16, time: 15, cash: 265, hearts: 13, rep: 0.34, shave: 4200, fine: 115, failRep: -0.38, loseHearts: 4 },
  };

  MINIGAMES.register('odd_pup', {
    icon: '🔍',
    title: 'Spot the Odd Pup',
    warn: 'Sneaky look-alike pup in {s}…',
    start: function (diff, api) {
      var cfg = ODD_CFG[diff.id];
      var a = { kind: 'odd_pup', diff: diff, cfg: cfg, round: 0, oddIdx: 0, timeLeft: cfg.time, maxTime: cfg.time, finished: false };
      api.setActive(a);
      openModal(
        '<div class="mg-head"><span>🔍 Odd Pup Out</span>' + api.diffPill(diff) +
          '<span class="mg-score" id="mgScore">0 / ' + cfg.rounds + '</span>' +
          '<span class="mg-timer" id="mgTimer">' + cfg.time.toFixed(1) + 's</span></div>' +
        '<div class="mg-tbar"><div id="mgTbarFill" style="width:100%"></div></div>' +
        '<div class="mg-pair-grid cols-' + cfg.cols + (cfg.cells >= 16 ? ' compact' : '') + '" id="mgOddGrid"></div>' +
        '<p class="mg-sub">Tap the ONE pup that looks different! Wrong tap: −1.5s. Fail = refund &amp; ★ drop.</p>',
        'minigame', 'mg-card'
      );
      function renderRound() {
        var cur = api.getActive();
        if (!cur || cur.finished) return;
        var bs = api.shuffle(safeBreeds());
        var mainB = bs[0], oddB = bs[1];
        var mainCoat = 0, oddCoat = 0;
        if ((diff.id === 'medium' || diff.id === 'hard' || diff.id === 'expert') && mainB.coats && mainB.coats.length > 1) {
          oddB = mainB;
          oddCoat = 1;
        }
        var mainImg = portraitImg(mainB.id, mainCoat, 80, 11 + cur.round);
        var oddImg = portraitImg(oddB.id, oddCoat, 80, 55 + cur.round);
        cur.oddIdx = api.randInt(0, cur.cfg.cells - 1);
        var grid = document.getElementById('mgOddGrid');
        if (!grid) return;
        var html = '';
        for (var i = 0; i < cur.cfg.cells; i++) {
          var isOdd = i === cur.oddIdx;
          var img = isOdd ? oddImg : mainImg;
          var face = img ? '<img src="' + img + '" alt="">' : '<span class="mg-pair-em">' + (isOdd ? '🦊' : '🐶') + '</span>';
          html += '<button type="button" class="mg-pair-card open" data-oi="' + i + '">' + face + '</button>';
        }
        grid.innerHTML = html;
        grid.querySelectorAll('[data-oi]').forEach(function (btn) {
          btn.onclick = function () {
            if (!cur || cur.finished) return;
            if (typeof initAudio === 'function') initAudio();
            if (+btn.getAttribute('data-oi') === cur.oddIdx) {
              api.playNote(720 + cur.round * 70, 0.12, 0.2);
              cur.round++;
              var sc = document.getElementById('mgScore');
              if (sc) sc.textContent = cur.round + ' / ' + cur.cfg.rounds;
              if (cur.round >= cur.cfg.rounds) {
                api.finish(true, {
                  headline: 'Sharp Spotter!',
                  detail: 'Spotted the odd pup in all ' + cur.cfg.rounds + ' lineups!',
                  cash: cur.cfg.cash, hearts: cur.cfg.hearts, rep: cur.cfg.rep, shave: cur.cfg.shave,
                  xp: 14 + cur.cfg.hearts * 2, shortTag: 'Odd Pup!',
                });
              } else renderRound();
            } else {
              cur.timeLeft = Math.max(0.2, cur.timeLeft - 1.5);
              if (typeof sfx === 'function') sfx('error');
              shakeEl('mgOddGrid');
            }
          };
        });
      }
      renderRound();
    },
    tick: function (a, dt, api) {
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Look-Alike Mix-Up!',
          detail: 'Cleared ' + a.round + ' / ' + a.cfg.rounds + ' lineups — twins got mixed up at pickup!',
          fine: a.cfg.fine, fineLabel: 'Refund', rep: a.cfg.failRep, loseHearts: a.cfg.loseHearts,
          failRepMsg: '🔍 Mixed up look-alike dogs!',
        });
      }
    },
  });

  // ============================================================================================
  // 14. TUG-OF-WAR SHOWDOWN (Dual-Hand Alternating L/R Rope Heave + Slack Fakeout!)
  // ============================================================================================
  var TUG_CFG = {
    easy:   { time: 13, pullBack: 0.25, tapGain: 0.072, fakeEvery: 4.5, cash: 50,  hearts: 3,  rep: 0.10, shave: 900,  fine: 20,  muddy: 1, moodDrop: 6 },
    medium: { time: 13, pullBack: 0.34, tapGain: 0.065, fakeEvery: 3.6, cash: 90,  hearts: 5,  rep: 0.15, shave: 1500, fine: 35,  muddy: 2, moodDrop: 10 },
    hard:   { time: 13, pullBack: 0.43, tapGain: 0.058, fakeEvery: 2.9, cash: 160, hearts: 8,  rep: 0.22, shave: 2400, fine: 60,  muddy: 3, moodDrop: 15 },
    expert: { time: 13, pullBack: 0.51, tapGain: 0.052, fakeEvery: 2.4, cash: 260, hearts: 13, rep: 0.32, shave: 3900, fine: 100, muddy: 4, moodDrop: 22 },
  };

  MINIGAMES.register('tug_war', {
    icon: '🪢',
    title: 'Tug-of-War Showdown',
    warn: 'Alternating L/R Tug-of-War showdown in {s}…',
    start: function (diff, api) {
      var cfg = TUG_CFG[diff.id], CW = 336, CH = 166;
      var a = {
        kind: 'tug_war', diff: diff, cfg: cfg, cw: CW, ch: CH,
        pos: 0.50, taps: 0, nextSide: 'L', lAnim: 0, rAnim: 0,
        slack: false, slackT: cfg.fakeEvery, fx: [],
        timeLeft: cfg.time, maxTime: cfg.time, finished: false,
      };
      api.setActive(a);
      openModal(
        '<div class="mg-head"><span>🪢 Tug-of-War</span>' + api.diffPill(diff) +
          '<span class="mg-timer" id="mgTimer">' + cfg.time.toFixed(1) + 's</span></div>' +
        '<div class="mg-tbar"><div id="mgTbarFill" style="width:100%"></div></div>' +
        '<div class="mg-photo-wrap"><canvas id="mgCanvas" width="' + (CW * 2) + '" height="' + (CH * 2) + '" style="width:' + CW + 'px;height:' + CH + 'px;touch-action:none"></canvas></div>' +
        '<div class="mg-sort-btns">' +
          '<button type="button" id="mgTugL" class="mg-sort-btn safe">🤛 LEFT HAND</button>' +
          '<button type="button" id="mgTugR" class="mg-sort-btn" style="background:linear-gradient(#f2b63d,#c97a16)!important">🤜 RIGHT HAND</button>' +
        '</div>' +
        '<p class="mg-sub">Alternate tapping LEFT ↔ RIGHT fast to pull hand-over-hand! STOP when the pup fakes SLACK (⚠️)!</p>',
        'minigame', 'mg-card'
      );
      function updateBtnGlow() {
        var bL = document.getElementById('mgTugL'), bR = document.getElementById('mgTugR');
        if (bL) bL.style.opacity = (!a.slack && a.nextSide === 'L') ? '1' : '0.58';
        if (bR) bR.style.opacity = (!a.slack && a.nextSide === 'R') ? '1' : '0.58';
      }
      a._updateBtnGlow = updateBtnGlow;
      updateBtnGlow();
      function doPull(side) {
        if (!a || a.finished) return;
        if (typeof initAudio === 'function') initAudio();
        if (a.slack) {
          a.pos = Math.max(0.05, a.pos - 0.11);
          a.fx.push({ x: a.cw * 0.5, y: 54, text: '💨 SLIPPED!', col: '#ff7b72', life: 0.7 });
          if (typeof sfx === 'function') sfx('error');
          return;
        }
        if (side !== a.nextSide) {
          a.fx.push({ x: side === 'L' ? 88 : a.cw - 88, y: 66, text: 'ALTERNATE ↔!', col: '#ffd54f', life: 0.5 });
          if (typeof sfx === 'function') sfx('error');
          return;
        }
        a.taps++;
        a.nextSide = side === 'L' ? 'R' : 'L';
        if (side === 'L') a.lAnim = 0.28; else a.rAnim = 0.28;
        a.pos = Math.min(1, a.pos + a.cfg.tapGain);
        api.playNote(430 + a.pos * 360, 0.07, 0.18);
        a.fx.push({ x: side === 'L' ? 110 : a.cw - 110, y: 80, text: side === 'L' ? 'HEAVE!' : 'HO!', col: '#7ef27a', life: 0.5 });
        updateBtnGlow();
        if (a.pos >= 0.96) {
          api.finish(true, {
            headline: 'Tug-of-War Champ!',
            detail: 'Out-tugged the champion pup with ' + a.taps + ' hand-over-hand pulls!',
            cash: a.cfg.cash, hearts: a.cfg.hearts, rep: a.cfg.rep, shave: a.cfg.shave,
            xp: 15 + a.cfg.hearts * 2, shortTag: 'Tug Champ!',
          });
        }
      }
      var bL = document.getElementById('mgTugL'), bR = document.getElementById('mgTugR'), cv = document.getElementById('mgCanvas');
      if (bL) bL.addEventListener('pointerdown', function () { doPull('L'); });
      if (bR) bR.addEventListener('pointerdown', function () { doPull('R'); });
      if (cv) cv.addEventListener('pointerdown', function (ev) {
        var r = cv.getBoundingClientRect();
        var px = (ev.clientX - r.left) * (a.cw / r.width);
        doPull(px < a.cw / 2 ? 'L' : 'R');
      });
    },
    tick: function (a, dt, api) {
      var elapsed = Math.max(0, a.maxTime - a.timeLeft);
      var ramp = Math.min(1, elapsed / 0.85);
      if (a.lAnim > 0) a.lAnim = Math.max(0, a.lAnim - dt);
      if (a.rAnim > 0) a.rAnim = Math.max(0, a.rAnim - dt);
      a.slackT -= dt;
      if (a.slackT <= 0) {
        a.slack = !a.slack;
        a.slackT = a.slack ? 0.95 : a.cfg.fakeEvery * api.randRange(0.75, 1.2);
        if (a._updateBtnGlow) a._updateBtnGlow();
      }
      if (!a.slack) {
        var surge = (1 + Math.sin(a.timeLeft * 4.5) * 0.16) * ramp;
        a.pos = Math.max(0, a.pos - a.cfg.pullBack * surge * dt);
      }
      for (var j = a.fx.length - 1; j >= 0; j--) { a.fx[j].y -= 24 * dt; a.fx[j].life -= dt; if (a.fx[j].life <= 0) a.fx.splice(j, 1); }

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var c = cv.getContext('2d'), t = a._animT || 0;
        c.save(); c.scale(2, 2);
        var sky = c.createLinearGradient(0, 0, 0, a.ch);
        sky.addColorStop(0, '#78c8ff'); sky.addColorStop(0.46, '#d6f0ff'); sky.addColorStop(0.47, '#6dbb4e'); sky.addColorStop(1, '#4c9236');
        c.fillStyle = sky; c.fillRect(0, 0, a.cw, a.ch);
        // Cheering crowd along fence
        c.fillStyle = '#b57c46'; c.fillRect(0, 74, a.cw, 6);
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffffff';
        for (var ci = 0; ci < 6; ci++) {
          c.font = '16px sans-serif';
          c.fillText(ci % 2 ? '🐶' : '🐩', 32 + ci * 54, 68 - Math.abs(Math.sin(t * 6 + ci)) * 4);
        }
        // Mud pit & win line
        c.fillStyle = '#5c3a21'; c.beginPath(); c.ellipse(98, 128, 42, 14, 0, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#ffeb3b'; c.lineWidth = 2.5; c.setLineDash([4, 4]);
        c.beginPath(); c.moveTo(a.cw - 44, 86); c.lineTo(a.cw - 44, a.ch - 8); c.stroke(); c.setLineDash([]);
        // Rope
        var kx = 54 + a.pos * (a.cw - 108);
        c.strokeStyle = a.slack ? '#9e8a74' : '#e0aa64'; c.lineWidth = 5;
        c.beginPath(); c.moveTo(42, 114); c.quadraticCurveTo(a.cw / 2, a.slack ? 132 : 114, a.cw - 42, 114); c.stroke();
        c.fillStyle = '#ffffff';
        c.font = '22px sans-serif'; c.fillText('🚩', kx, (a.slack ? 120 : 104) + Math.sin(t * 14) * 2);
        // Bulldog left vs Player & Pup right
        c.font = '34px sans-serif';
        c.fillText(a.slack ? '😏' : '🐕', 42 - Math.sin(t * 12) * 3, 110);
        c.fillText('🧑‍🌾', a.cw - 42 + (a.lAnim + a.rAnim) * 14, 108);
        c.font = '24px sans-serif';
        c.fillText('🐶', a.cw - 72 + (a.lAnim + a.rAnim) * 10, 118);

        // Next-hand prompt banner at top
        if (a.slack) {
          c.fillStyle = 'rgba(217,56,46,0.9)'; c.fillRect(58, 14, a.cw - 116, 26);
          c.fillStyle = '#fff'; c.font = 'bold 12px sans-serif';
          c.fillText('⚠️ SLACK FAKEOUT! HOLD STILL!', a.cw / 2, 27);
        } else {
          var gx = a.nextSide === 'L' ? 84 : a.cw - 84;
          c.fillStyle = 'rgba(255,224,70,0.92)'; c.fillRect(gx - 48, 14, 96, 24);
          c.strokeStyle = '#3b2a20'; c.lineWidth = 2; c.strokeRect(gx - 48, 14, 96, 24);
          c.fillStyle = '#3b2a20'; c.font = 'bold 11.5px sans-serif';
          c.fillText(a.nextSide === 'L' ? '🤛 TAP LEFT!' : 'TAP RIGHT! 🤜', gx, 26);
        }

        a.fx.forEach(function (f) {
          c.save(); c.globalAlpha = Math.max(0, Math.min(1, f.life * 1.5));
          c.font = 'bold 13px sans-serif'; c.lineWidth = 3; c.strokeStyle = '#2a1a10';
          c.strokeText(f.text, f.x, f.y); c.fillStyle = f.col; c.fillText(f.text, f.x, f.y);
          c.restore();
        });
        if (api.stage) api.stage.drawCanvasOverlay(c, a, a.cw, a.ch);
        c.restore();
      }
      if (a.pos <= 0.03 || a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Dragged in the Mud!',
          detail: 'The champion pup won tug-of-war and splashed mud everywhere!',
          fine: a.cfg.fine, fineLabel: 'Laundry', muddyDogs: a.cfg.muddy, moodDrop: a.cfg.moodDrop,
          failRepMsg: '🪢 Muddy tug-of-war wipeout!',
        });
      }
    },
  });

  // ============================================================================================
  // 15. HYDRATION POUR GAUGE (Hold-and-Release Water Fill)
  // ============================================================================================
  var POUR_CFG = {
    easy:   { goal: 4, time: 16, zoneW: 0.17, rate: 0.72, cash: 50,  hearts: 3,  rep: 0.10, shave: 900,  fine: 20,  muddy: 1, failRep: -0.06 },
    medium: { goal: 5, time: 18, zoneW: 0.12, rate: 0.95, cash: 95,  hearts: 5,  rep: 0.15, shave: 1500, fine: 40,  muddy: 2, failRep: -0.12 },
    hard:   { goal: 6, time: 19, zoneW: 0.085, rate: 1.18, cash: 165, hearts: 8,  rep: 0.22, shave: 2700, fine: 70,  muddy: 3, failRep: -0.20 },
    expert: { goal: 7, time: 18, zoneW: 0.065, rate: 1.42, cash: 265, hearts: 13, rep: 0.34, shave: 4200, fine: 115, muddy: 4, failRep: -0.30 },
  };

  MINIGAMES.register('water_pour', {
    icon: '💧',
    title: 'Hydration Pour Gauge',
    warn: 'Thirsty pack needs water bowls in {s}…',
    start: function (diff, api) {
      var cfg = POUR_CFG[diff.id];
      var a = { kind: 'water_pour', diff: diff, cfg: cfg, done: 0, fill: 0, pouring: false, z0: 0.55, z1: 0.55 + cfg.zoneW, timeLeft: cfg.time, maxTime: cfg.time, finished: false };
      function nextZone() { a.fill = 0; a.z0 = api.randRange(0.35, 0.88 - cfg.zoneW); a.z1 = a.z0 + cfg.zoneW; }
      nextZone();
      api.setActive(a);
      openModal(
        '<div class="mg-head"><span>💧 Water Pour</span>' + api.diffPill(diff) +
          '<span class="mg-score" id="mgScore">0 / ' + cfg.goal + '</span>' +
          '<span class="mg-timer" id="mgTimer">' + cfg.time.toFixed(1) + 's</span></div>' +
        '<div class="mg-tbar"><div id="mgTbarFill" style="width:100%"></div></div>' +
        '<div class="mg-pour-wrap">' +
          '<div class="mg-pour-cup" id="mgPourCup">' +
            '<div class="mg-pour-zone" id="mgPourZone"></div>' +
            '<div class="mg-pour-water" id="mgPourWater" style="height:0%"></div>' +
          '</div>' +
          '<div class="mg-pour-msg" id="mgPourMsg">Hold POUR and release inside the green band!</div>' +
        '</div>' +
        '<button type="button" id="mgPourBtn" class="primary big mg-snip-btn">💧 HOLD TO POUR</button>' +
        '<p class="mg-sub">Fill ' + cfg.goal + ' water bowls cleanly! Overflow or miss: −1.5s. Fail = wet floor &amp; muddy pups.</p>',
        'minigame', 'mg-card'
      );
      function renderCup() {
        var z = document.getElementById('mgPourZone'), w = document.getElementById('mgPourWater');
        if (z) { z.style.bottom = (a.z0 * 100).toFixed(1) + '%'; z.style.height = ((a.z1 - a.z0) * 100).toFixed(1) + '%'; }
        if (w) w.style.height = Math.min(100, a.fill * 100).toFixed(1) + '%';
      }
      renderCup();
      var btn = document.getElementById('mgPourBtn');
      function finishPour() {
        if (!a || a.finished || !a.pouring) return;
        a.pouring = false;
        var msg = document.getElementById('mgPourMsg');
        if (a.fill >= a.z0 - 0.02 && a.fill <= a.z1 + 0.02) {
          a.done++;
          api.playNote(680 + a.done * 65, 0.14, 0.22);
          var sc = document.getElementById('mgScore');
          if (sc) sc.textContent = a.done + ' / ' + a.cfg.goal;
          if (msg) msg.textContent = '✨ Perfect pour!';
          if (a.done >= a.cfg.goal) {
            api.finish(true, {
              headline: 'Hydration Hero!',
              detail: 'Filled all ' + a.cfg.goal + ' bowls without spilling a drop!',
              cash: a.cfg.cash, hearts: a.cfg.hearts, rep: a.cfg.rep, shave: a.cfg.shave,
              xp: 14 + a.cfg.hearts * 2, shortTag: 'Water Pour!',
            });
          } else { nextZone(); renderCup(); }
        } else {
          a.timeLeft = Math.max(0.2, a.timeLeft - 1.5);
          if (typeof sfx === 'function') sfx('error');
          if (msg) msg.textContent = a.fill > a.z1 ? '💦 Overflowed! −1.5s' : '💧 Too shallow! −1.5s';
          shakeEl('mgPourCup'); a.fill = 0; renderCup();
        }
      }
      if (btn) {
        btn.addEventListener('pointerdown', function () { if (!a || a.finished) return; if (typeof initAudio === 'function') initAudio(); a.pouring = true; });
        btn.addEventListener('pointerup', finishPour);
        btn.addEventListener('pointerleave', finishPour);
        btn.addEventListener('pointercancel', finishPour);
      }
      a._renderCup = renderCup;
      a._finishPour = finishPour;
    },
    tick: function (a, dt, api) {
      if (a.pouring) {
        a.fill += a.cfg.rate * dt;
        if (a._renderCup) a._renderCup();
        if (a.fill >= 1.0) a._finishPour();
      }
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Water Everywhere!',
          detail: 'Only filled ' + a.done + ' / ' + a.cfg.goal + ' bowls — puddles turned the yard muddy!',
          fine: a.cfg.fine, fineLabel: 'Mop-Up', muddyDogs: a.cfg.muddy, rep: a.cfg.failRep,
          failRepMsg: '💧 Water station spilled across the yard!',
        });
      }
    },
  });

  // ============================================================================================
  // 16. AGILITY HURDLE DASH (Canvas Side-Scrolling Jumper)
  // ============================================================================================
  var AGIL_CFG = {
    easy:   { goal: 7,  time: 15, spd: 178, gapA: 1.20, gapB: 1.65, cash: 55,  hearts: 3,  rep: 0.10, shave: 900,  muddy: 1, moodDrop: 8,  failRep: -0.08 },
    medium: { goal: 10, time: 16, spd: 215, gapA: 0.95, gapB: 1.35, cash: 95,  hearts: 5,  rep: 0.16, shave: 1500, muddy: 2, moodDrop: 14, failRep: -0.14 },
    hard:   { goal: 13, time: 17, spd: 252, gapA: 0.75, gapB: 1.08, cash: 165, hearts: 8,  rep: 0.24, shave: 2700, muddy: 3, moodDrop: 20, failRep: -0.22 },
    expert: { goal: 16, time: 18, spd: 288, gapA: 0.62, gapB: 0.90, cash: 265, hearts: 13, rep: 0.34, shave: 4200, muddy: 4, moodDrop: 26, failRep: -0.32 },
  };

  MINIGAMES.register('agility_hop', {
    icon: '🚧',
    title: 'Agility Hurdle Dash',
    warn: 'Agility course time trial in {s}…',
    start: function (diff, api) {
      var cfg = AGIL_CFG[diff.id], CW = 330, CH = 210;
      var a = {
        kind: 'agility_hop', diff: diff, cfg: cfg, cw: CW, ch: CH,
        py: 0, vy: 0, cleared: 0, hits: 0, obs: [], spawnT: 0.7,
        timeLeft: cfg.time, maxTime: cfg.time, finished: false,
      };
      api.setActive(a);
      openModal(
        '<div class="mg-head"><span>🚧 Agility Dash</span>' + api.diffPill(diff) +
          '<span class="mg-score" id="mgScore">0 / ' + cfg.goal + '</span>' +
          '<span class="mg-timer" id="mgTimer">' + cfg.time.toFixed(1) + 's</span></div>' +
        '<div class="mg-tbar"><div id="mgTbarFill" style="width:100%"></div></div>' +
        '<div class="mg-photo-wrap"><canvas id="mgCanvas" width="' + (CW * 2) + '" height="' + (CH * 2) + '" style="width:' + CW + 'px;height:' + CH + 'px;touch-action:none"></canvas></div>' +
        '<button type="button" id="mgJumpBtn" class="primary big mg-snip-btn">🐾 JUMP!</button>' +
        '<p class="mg-sub">Tap canvas or JUMP to clear ' + cfg.goal + ' hurdles (3 hits = wipeout)!</p>',
        'minigame', 'mg-card'
      );
      function doJump() {
        if (!a || a.finished) return;
        if (typeof initAudio === 'function') initAudio();
        if (a.py <= 2) { a.vy = 395; api.playNote(620, 0.1, 0.18); }
      }
      var cv = document.getElementById('mgCanvas'), jb = document.getElementById('mgJumpBtn');
      if (cv) cv.addEventListener('pointerdown', doJump);
      if (jb) jb.addEventListener('pointerdown', doJump);
    },
    tick: function (a, dt, api) {
      a.vy -= 1180 * dt;
      a.py += a.vy * dt;
      if (a.py < 0) { a.py = 0; a.vy = 0; }
      a.spawnT -= dt;
      if (a.spawnT <= 0) {
        a.spawnT = api.randRange(a.cfg.gapA, a.cfg.gapB);
        a.obs.push({ x: a.cw + 20, w: 22, h: 30, scored: false, hit: false, ico: Math.random() < 0.7 ? '🚧' : '🪵' });
      }
      var dogX = 64;
      for (var i = a.obs.length - 1; i >= 0; i--) {
        var o = a.obs[i];
        o.x -= a.cfg.spd * dt;
        if (!o.hit && Math.abs(o.x - dogX) < 18 && a.py < 24) {
          o.hit = true; a.hits++;
          if (typeof sfx === 'function') sfx('error');
          if (a.hits >= 3) {
            api.finish(false, {
              headline: 'Agility Wipeout!',
              detail: 'Knocked over 3 hurdles and slid into the mud!',
              muddyDogs: a.cfg.muddy, moodDrop: a.cfg.moodDrop, rep: a.cfg.failRep,
              failRepMsg: '🚧 Agility demo ended in a muddy tumble!',
            });
            return;
          }
        }
        if (!o.scored && !o.hit && o.x < dogX - 20) {
          o.scored = true; a.cleared++;
          api.playNote(760, 0.08, 0.16);
          var sc = document.getElementById('mgScore');
          if (sc) sc.textContent = a.cleared + ' / ' + a.cfg.goal;
          if (a.cleared >= a.cfg.goal) {
            api.finish(true, {
              headline: 'Agility Superstar!',
              detail: 'Cleared all ' + a.cfg.goal + ' hurdles like a champion!',
              cash: a.cfg.cash, hearts: a.cfg.hearts, rep: a.cfg.rep, shave: a.cfg.shave,
              xp: 15 + a.cfg.hearts * 2, shortTag: 'Agility Star!',
            });
            return;
          }
        }
        if (o.x < -30) a.obs.splice(i, 1);
      }
      // Draw canvas
      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var c = cv.getContext('2d'), gy = a.ch - 38, t = a._animT || 0;
        c.save(); c.scale(2, 2);
        var sky = c.createLinearGradient(0, 0, 0, gy);
        sky.addColorStop(0, '#78c8ff'); sky.addColorStop(1, '#e8f7ff');
        c.fillStyle = sky; c.fillRect(0, 0, a.cw, gy);
        // Parallax scrolling clouds & cheering stadium crowd
        c.fillStyle = 'rgba(255,255,255,0.75)';
        for (var cl = 0; cl < 3; cl++) {
          var cx = ((a.cw - ((t * 25 + cl * 115) % (a.cw + 60))) - 30);
          c.beginPath(); c.ellipse(cx, 26 + cl * 14, 22, 9, 0, 0, Math.PI * 2); c.fill();
        }
        // Scrolling white picket fence & cheering crowd dogs
        c.fillStyle = '#c9935a'; c.fillRect(0, gy - 16, a.cw, 4);
        var fOff = (t * a.cfg.spd * 0.45) % 24;
        for (var fx = -fOff; fx < a.cw; fx += 24) {
          c.fillStyle = '#fff8eb'; c.fillRect(fx, gy - 24, 8, 24);
        }
        c.fillStyle = '#6ab550'; c.fillRect(0, gy, a.cw, a.ch - gy);
        c.fillStyle = '#4e8f3a'; c.fillRect(0, gy, a.cw, 4);
        // Scrolling grass stripes
        var gOff = (t * a.cfg.spd) % 36;
        c.fillStyle = 'rgba(255,255,255,0.12)';
        for (var gx = -gOff; gx < a.cw; gx += 36) c.fillRect(gx, gy + 4, 18, a.ch - gy - 4);
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillStyle = '#ffffff';
        // Lives
        c.font = '14px sans-serif'; c.fillText('❤️'.repeat(Math.max(0, 3 - a.hits)) + '🖤'.repeat(a.hits), 46, 18);
        // Obstacles
        a.obs.forEach(function (ob) { c.font = '26px sans-serif'; c.fillText(ob.ico, ob.x, gy - 12); });
        // Running & leaping pup with animated tilt & dust puffs
        c.fillStyle = 'rgba(30,20,10,0.22)'; c.beginPath(); c.ellipse(dogX, gy + 3, Math.max(7, 16 - a.py * 0.12), 5, 0, 0, Math.PI * 2); c.fill();
        if (a.py <= 2) {
          c.fillStyle = 'rgba(255,255,255,0.5)';
          c.beginPath(); c.arc(dogX - 16 - (t * 60 % 12), gy - 2, 4, 0, Math.PI * 2); c.fill();
        }
        c.fillStyle = '#ffffff';
        c.save();
        c.translate(dogX, gy - 15 - a.py + (a.py <= 2 ? Math.sin(t * 18) * 2 : 0));
        c.rotate(a.py > 2 ? Math.max(-0.35, Math.min(0.35, -a.vy * 0.0009)) : Math.sin(t * 18) * 0.08);
        c.font = '30px sans-serif'; c.fillText('🐕', 0, 0);
        c.restore();
        if (api.stage) api.stage.drawCanvasOverlay(c, a, a.cw, a.ch);
        c.restore();
      }
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Course Timed Out!',
          detail: 'Cleared ' + a.cleared + ' / ' + a.cfg.goal + ' hurdles before the whistle blew!',
          muddyDogs: a.cfg.muddy, moodDrop: a.cfg.moodDrop, rep: a.cfg.failRep,
          failRepMsg: '🚧 Agility time trial came up short!',
        });
      }
    },
  });

  // ============================================================================================
  // 17. COLLAR STROOP BLITZ (Ink Color vs Word Brain-Teaser)
  // ============================================================================================
  var STROOP_COLS = [
    { id: 'red',    name: 'RED',    hex: '#d9483b' },
    { id: 'blue',   name: 'BLUE',   hex: '#3178d6' },
    { id: 'green',  name: 'GREEN',  hex: '#379c47' },
    { id: 'yellow', name: 'YELLOW', hex: '#d49a14' },
  ];
  var STROOP_CFG = {
    easy:   { goal: 8,  time: 15,   pen: 2.0, cash: 50,  hearts: 3,  rep: 0.10, shave: 900,  fine: 25,  failRep: -0.10, loseHearts: 1 },
    medium: { goal: 11, time: 15,   pen: 2.5, cash: 95,  hearts: 5,  rep: 0.16, shave: 1500, fine: 50,  failRep: -0.18, loseHearts: 2 },
    hard:   { goal: 14, time: 14.5, pen: 3.0, cash: 170, hearts: 8,  rep: 0.24, shave: 2700, fine: 85,  failRep: -0.28, loseHearts: 3 },
    expert: { goal: 18, time: 14,   pen: 3.5, cash: 270, hearts: 13, rep: 0.34, shave: 4200, fine: 135, failRep: -0.38, loseHearts: 4 },
  };

  MINIGAMES.register('collar_match', {
    icon: '🎀',
    title: 'Collar Color Blitz',
    warn: 'Collar color mix-up test in {s}…',
    start: function (diff, api) {
      var cfg = STROOP_CFG[diff.id];
      var a = { kind: 'collar_match', diff: diff, cfg: cfg, done: 0, want: null, wrong: 0, timeLeft: cfg.time, maxTime: cfg.time, finished: false };
      api.setActive(a);
      openModal(
        '<div class="mg-head"><span>🎀 Collar Blitz</span>' + api.diffPill(diff) +
          '<span class="mg-score" id="mgScore">0 / ' + cfg.goal + '</span>' +
          '<span class="mg-timer" id="mgTimer">' + cfg.time.toFixed(1) + 's</span></div>' +
        '<div class="mg-tbar"><div id="mgTbarFill" style="width:100%"></div></div>' +
        '<div class="mg-math-box" id="mgStroopBox">' +
          '<div class="mg-math-hint">Tap the <b>INK COLOR</b> (ignore the word!):</div>' +
          '<div class="mg-stroop-word" id="mgStroopWord"></div>' +
        '</div>' +
        '<div class="mg-choices" id="mgStroopBtns">' +
          STROOP_COLS.map(function (c) {
            return '<button type="button" class="mg-collar-btn" data-scol="' + c.id + '" style="--ccol:' + c.hex + '">🎀 ' + c.name + '</button>';
          }).join('') +
        '</div>' +
        '<p class="mg-sub">Match ' + cfg.goal + ' collar ink colors! Wrong tap: −' + cfg.pen.toFixed(1) + 's. Fail = refund &amp; ★ drop.</p>',
        'minigame', 'mg-card'
      );
      function nextWord() {
        var ink = api.pickOne(STROOP_COLS);
        var others = STROOP_COLS.filter(function (x) { return x.id !== ink.id; });
        var word = (diff.id === 'easy' && Math.random() < 0.3) ? ink : api.pickOne(others);
        a.want = ink.id;
        var wEl = document.getElementById('mgStroopWord');
        if (wEl) { wEl.textContent = word.name; wEl.style.color = ink.hex; }
      }
      nextWord();
      var wrap = document.getElementById('mgStroopBtns');
      if (wrap) {
        wrap.querySelectorAll('[data-scol]').forEach(function (btn) {
          btn.onclick = function () {
            if (!a || a.finished) return;
            if (typeof initAudio === 'function') initAudio();
            if (btn.getAttribute('data-scol') === a.want) {
              a.done++; api.playNote(620 + a.done * 35, 0.1, 0.2);
              var sc = document.getElementById('mgScore');
              if (sc) sc.textContent = a.done + ' / ' + a.cfg.goal;
              if (a.done >= a.cfg.goal) {
                api.finish(true, {
                  headline: 'Collar Color Master!',
                  detail: 'Matched all ' + a.cfg.goal + ' tricky collar colors without falling for the trap!',
                  cash: a.cfg.cash + (a.wrong === 0 ? 15 : 0), hearts: a.cfg.hearts, rep: a.cfg.rep, shave: a.cfg.shave,
                  xp: 14 + a.cfg.hearts * 2, shortTag: 'Collar Blitz!',
                });
              } else nextWord();
            } else {
              a.wrong++; a.timeLeft = Math.max(0.2, a.timeLeft - a.cfg.pen);
              if (typeof sfx === 'function') sfx('error');
              shakeEl('mgStroopBox');
            }
          };
        });
      }
    },
    tick: function (a, dt, api) {
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Collars Swapped!',
          detail: 'Matched ' + a.done + ' / ' + a.cfg.goal + ' collars — dogs went home with the wrong tags!',
          fine: a.cfg.fine, fineLabel: 'Refund', rep: a.cfg.failRep, loseHearts: a.cfg.loseHearts,
          failRepMsg: '🎀 Collar color mix-up at pickup!',
        });
      }
    },
  });

  // ============================================================================================
  // 18. PUPPY NAME UNSCRAMBLE (Tap-Letter Word Puzzle)
  // ============================================================================================
  var SCRAMBLE_WORDS = {
    easy:   ['DAISY', 'BELLA', 'ROCKY', 'MOCHI', 'SUNNY', 'BUDDY', 'TEDDY', 'OLIVE', 'PENNY', 'SCOUT'],
    medium: ['BISCUIT', 'CHARLIE', 'PEANUTS', 'WAFFLES', 'NOODLES', 'MUFFINS', 'POPCORN', 'PRETZEL', 'PANCAKE'],
    hard:   ['CINNAMON', 'DUMPLING', 'SNOWBALL', 'BLUEBERRY', 'BUTTERCUP', 'PISTACHIO', 'CROISSANT'],
    expert: ['MARSHMALLOW', 'GINGERBREAD', 'HUCKLEBERRY', 'SNICKERDOODLE', 'BUTTERSCOTCH', 'PUMPKINSPICE'],
  };
  var SCRAMBLE_CFG = {
    easy:   { goal: 4, time: 19, cash: 55,  hearts: 3,  rep: 0.10, shave: 900,  fine: 20,  failRep: -0.08, patDrop: 0.20 },
    medium: { goal: 5, time: 22, cash: 95,  hearts: 5,  rep: 0.16, shave: 1500, fine: 45,  failRep: -0.15, patDrop: 0.30 },
    hard:   { goal: 5, time: 23, cash: 170, hearts: 8,  rep: 0.24, shave: 2700, fine: 75,  failRep: -0.24, patDrop: 0.40 },
    expert: { goal: 6, time: 24, cash: 270, hearts: 13, rep: 0.34, shave: 4200, fine: 120, failRep: -0.34, patDrop: 0.50 },
  };

  MINIGAMES.register('paw_scramble', {
    icon: '🔤',
    title: 'Puppy Name Unscramble',
    warn: 'Collar name tags scrambled in {s}…',
    start: function (diff, api) {
      var cfg = SCRAMBLE_CFG[diff.id];
      var words = api.shuffle(SCRAMBLE_WORDS[diff.id]).slice(0, cfg.goal);
      var a = { kind: 'paw_scramble', diff: diff, cfg: cfg, words: words, idx: 0, letters: [], typed: '', timeLeft: cfg.time, maxTime: cfg.time, finished: false };
      api.setActive(a);
      openModal(
        '<div class="mg-head"><span>🔤 Name Scramble</span>' + api.diffPill(diff) +
          '<span class="mg-score" id="mgScore">0 / ' + cfg.goal + '</span>' +
          '<span class="mg-timer" id="mgTimer">' + cfg.time.toFixed(1) + 's</span></div>' +
        '<div class="mg-tbar"><div id="mgTbarFill" style="width:100%"></div></div>' +
        '<div class="mg-math-box" id="mgScrBox">' +
          '<div class="mg-math-hint">Unscramble the puppy\'s name tag:</div>' +
          '<div class="mg-scr-word" id="mgScrSlots"></div>' +
        '</div>' +
        '<div class="mg-scr-tiles" id="mgScrTiles"></div>' +
        '<p class="mg-sub">Tap letters in order to spell ' + cfg.goal + ' puppy names! Fail = lost tag fee &amp; queue delay.</p>',
        'minigame', 'mg-card'
      );
      function loadWord() {
        var w = a.words[a.idx];
        var arr = w.split('');
        var sh = api.shuffle(arr);
        if (sh.join('') === w && arr.length > 1) { var t = sh[0]; sh[0] = sh[1]; sh[1] = t; }
        a.letters = sh.map(function (ch, i) { return { ch: ch, used: false, id: i }; });
        a.typed = '';
        renderScr();
      }
      function renderScr() {
        var w = a.words[a.idx];
        var slots = document.getElementById('mgScrSlots');
        if (slots) {
          var s = '';
          for (var i = 0; i < w.length; i++) s += '<span class="mg-scr-slot' + (i < a.typed.length ? ' filled' : '') + '">' + (a.typed[i] || '_') + '</span>';
          slots.innerHTML = s;
        }
        var tiles = document.getElementById('mgScrTiles');
        if (tiles) {
          tiles.innerHTML = a.letters.map(function (lt) {
            return '<button type="button" class="wood mg-scr-tile' + (lt.used ? ' used' : '') + '" data-lt="' + lt.id + '"' + (lt.used ? ' disabled' : '') + '>' + lt.ch + '</button>';
          }).join('');
          tiles.querySelectorAll('[data-lt]').forEach(function (btn) {
            btn.onclick = function () {
              if (!a || a.finished) return;
              if (typeof initAudio === 'function') initAudio();
              var lt = a.letters[+btn.getAttribute('data-lt')];
              if (!lt || lt.used) return;
              var wantChar = a.words[a.idx][a.typed.length];
              if (lt.ch === wantChar) {
                lt.used = true; a.typed += lt.ch;
                api.playNote(580 + a.typed.length * 60, 0.09, 0.18);
                if (a.typed === a.words[a.idx]) {
                  a.idx++;
                  var sc = document.getElementById('mgScore');
                  if (sc) sc.textContent = a.idx + ' / ' + a.cfg.goal;
                  if (a.idx >= a.words.length) {
                    api.finish(true, {
                      headline: 'Name Tag Pro!',
                      detail: 'Unscrambled all ' + a.cfg.goal + ' puppy name tags in time!',
                      cash: a.cfg.cash, hearts: a.cfg.hearts, rep: a.cfg.rep, shave: a.cfg.shave,
                      xp: 14 + a.cfg.hearts * 2, shortTag: 'Name Tags!',
                    });
                    return;
                  }
                  loadWord(); return;
                }
                renderScr();
              } else {
                a.timeLeft = Math.max(0.2, a.timeLeft - 1.5);
                if (typeof sfx === 'function') sfx('error');
                shakeEl('mgScrBox');
              }
            };
          });
        }
      }
      loadWord();
    },
    tick: function (a, dt, api) {
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Scrambled Tags!',
          detail: 'Fixed ' + a.idx + ' / ' + a.cfg.goal + ' name tags — had to buy replacements!',
          fine: a.cfg.fine, fineLabel: 'New Tags', rep: a.cfg.failRep, patienceDrop: a.cfg.patDrop,
          failRepMsg: '🔤 Scrambled collar tags slowed down pickup!',
        });
      }
    },
  });

  // ============================================================================================
  // 19. SWEET-SPOT BELLY RUB (Hot-or-Cold Tummy Search Canvas)
  // ============================================================================================
  var BELLY_CFG = {
    easy:   { goal: 3, time: 15, rad: 28, holdSec: 0.90, cash: 55,  hearts: 3,  rep: 0.10, shave: 900,  moodDrop: 10, loseHearts: 1, failRep: -0.08 },
    medium: { goal: 4, time: 17, rad: 21, holdSec: 1.00, cash: 95,  hearts: 5,  rep: 0.16, shave: 1500, moodDrop: 18, loseHearts: 2, failRep: -0.14 },
    hard:   { goal: 5, time: 18, rad: 16, holdSec: 1.10, cash: 165, hearts: 8,  rep: 0.24, shave: 2700, moodDrop: 25, loseHearts: 3, failRep: -0.22 },
    expert: { goal: 6, time: 18, rad: 13, holdSec: 1.20, cash: 265, hearts: 13, rep: 0.34, shave: 4200, moodDrop: 32, loseHearts: 4, failRep: -0.32 },
  };

  MINIGAMES.register('belly_rub', {
    icon: '🖐️',
    title: 'Sweet-Spot Belly Rub',
    warn: 'Ticklish pup wants belly rubs in {s}…',
    start: function (diff, api) {
      var cfg = BELLY_CFG[diff.id], CW = 320, CH = 200;
      var a = {
        kind: 'belly_rub', diff: diff, cfg: cfg, cw: CW, ch: CH,
        done: 0, sx: 160, sy: 100, px: -99, py: -99, down: false, prog: 0,
        timeLeft: cfg.time, maxTime: cfg.time, finished: false,
      };
      function placeSpot() { a.sx = api.randRange(64, CW - 64); a.sy = api.randRange(46, CH - 46); a.prog = 0; }
      placeSpot();
      api.setActive(a);
      openModal(
        '<div class="mg-head"><span>🖐️ Belly Rub</span>' + api.diffPill(diff) +
          '<span class="mg-score" id="mgScore">0 / ' + cfg.goal + '</span>' +
          '<span class="mg-timer" id="mgTimer">' + cfg.time.toFixed(1) + 's</span></div>' +
        '<div class="mg-tbar"><div id="mgTbarFill" style="width:100%"></div></div>' +
        '<div class="mg-trick-status" id="mgBellyTemp">🖐️ Drag over the belly to find the sweet spot!</div>' +
        '<div class="mg-photo-wrap"><canvas id="mgCanvas" width="' + (CW * 2) + '" height="' + (CH * 2) + '" style="width:' + CW + 'px;height:' + CH + 'px;touch-action:none"></canvas></div>' +
        '<p class="mg-sub">Follow the Hot/Cold meter &amp; hold on the ticklish spot to fill the heart meter!</p>',
        'minigame', 'mg-card'
      );
      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var upd = function (ev) {
          var r = cv.getBoundingClientRect();
          a.px = (ev.clientX - r.left) * (a.cw / r.width);
          a.py = (ev.clientY - r.top) * (a.ch / r.height);
        };
        cv.addEventListener('pointerdown', function (ev) { if (typeof initAudio === 'function') initAudio(); a.down = true; upd(ev); });
        cv.addEventListener('pointermove', function (ev) { if (a.down) upd(ev); });
        cv.addEventListener('pointerup', function () { a.down = false; });
        cv.addEventListener('pointercancel', function () { a.down = false; });
      }
      a._placeSpot = placeSpot;
    },
    tick: function (a, dt, api) {
      var temp = document.getElementById('mgBellyTemp');
      var d = a.down ? Math.hypot(a.px - a.sx, a.py - a.sy) : 999;
      if (a.down) {
        if (d <= a.cfg.rad) {
          a.prog += dt / a.cfg.holdSec;
          if (temp) temp.textContent = '🔥 SWEET SPOT! Keep scratching! (' + Math.min(100, Math.round(a.prog * 100)) + '%)';
          if (Math.random() < dt * 8) api.playNote(740 + a.prog * 180, 0.06, 0.14);
          if (a.prog >= 1) {
            a.done++;
            api.playNote(880, 0.16, 0.24);
            var sc = document.getElementById('mgScore');
            if (sc) sc.textContent = a.done + ' / ' + a.cfg.goal;
            if (a.done >= a.cfg.goal) {
              api.finish(true, {
                headline: 'Ultimate Belly Scratcher!',
                detail: 'Found all ' + a.cfg.goal + ' ticklish sweet spots — leg kicking with joy!',
                cash: a.cfg.cash, hearts: a.cfg.hearts, rep: a.cfg.rep, shave: a.cfg.shave,
                xp: 14 + a.cfg.hearts * 2, shortTag: 'Belly Rubs!',
              });
              return;
            }
            a._placeSpot();
          }
        } else if (d <= a.cfg.rad * 2.1) {
          if (temp) temp.textContent = '🥵 VERY WARM! Almost right there…';
        } else if (d <= a.cfg.rad * 3.6) {
          if (temp) temp.textContent = '🌤️ Getting warmer…';
        } else {
          if (temp) temp.textContent = '❄️ Cold — try another area of the belly!';
        }
      }
      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var c = cv.getContext('2d'), t = a._animT || 0;
        var breathe = 1 + Math.sin(t * 3.8) * 0.025;
        var inSweet = a.down && d <= a.cfg.rad;
        c.save(); c.scale(2, 2);
        c.fillStyle = '#f6dfbe'; c.fillRect(0, 0, a.cw, a.ch);
        // Wagging tail at bottom & happy puppy head at top
        var wagSpeed = inSweet ? 22 : (a.down && d <= a.cfg.rad * 2.1) ? 12 : 5;
        c.font = '26px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(inSweet ? '🐶' : '🐕', a.cw / 2, 18);
        if (inSweet) { c.font = '14px sans-serif'; c.fillText('💕', a.cw / 2 + 24, 14 + Math.sin(t * 10) * 3); }
        // Breathing fluffy tummy oval
        c.save(); c.translate(a.cw / 2, a.ch / 2 + 4); c.scale(breathe, 2 - breathe);
        c.fillStyle = '#e2b278'; c.beginPath(); c.ellipse(0, 0, 128, 72, 0, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#3b2a20'; c.lineWidth = 2.5; c.stroke();
        c.fillStyle = '#f7d8b0'; c.beginPath(); c.ellipse(0, 4, 98, 52, 0, 0, Math.PI * 2); c.fill();
        c.restore();
        // Wiggling paws on edges (kick fast when scratching the sweet spot!)
        var kick = Math.sin(t * wagSpeed) * (inSweet ? 7 : 2.5);
        c.font = '24px sans-serif';
        c.fillText('🐾', 38, 42 + kick); c.fillText('🐾', a.cw - 38, 42 - kick);
        c.fillText('🐾', 42, a.ch - 36 - kick); c.fillText('🐾', a.cw - 42, a.ch - 36 + kick);
        if (a.down) {
          var glowCol = inSweet ? 'rgba(255,105,135,0.48)' : d <= a.cfg.rad * 2.1 ? 'rgba(255,180,70,0.38)' : 'rgba(120,190,255,0.28)';
          c.fillStyle = glowCol; c.beginPath(); c.arc(a.px, a.py, 26 + Math.sin(t * 12) * 3, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#ffffff';
          c.font = '22px sans-serif'; c.fillText(inSweet ? '💖' : '🖐️', a.px + Math.sin(t * 18) * 3, a.py);
        }
        // Progress ring if scratching sweet spot
        if (a.prog > 0) {
          c.strokeStyle = '#ff5e8e'; c.lineWidth = 5;
          c.beginPath(); c.arc(a.sx, a.sy, a.cfg.rad, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, a.prog)); c.stroke();
        }
        if (api.stage) api.stage.drawCanvasOverlay(c, a, a.cw, a.ch);
        c.restore();
      }
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Unimpressed Belly!',
          detail: 'Only found ' + a.done + ' / ' + a.cfg.goal + ' sweet spots — the pups pouted!',
          moodDrop: a.cfg.moodDrop, loseHearts: a.cfg.loseHearts, rep: a.cfg.failRep,
          failRepMsg: '🖐️ Missed the belly-rub sweet spot!',
        });
      }
    },
  });

  // ============================================================================================
  // 20. TENNIS BALL KEEP-UP (Canvas Gravity Volley Juggler)
  // ============================================================================================
  var BOUNCE_CFG = {
    easy:   { goal: 11, time: 14, grav: 540, kick: 365, rad: 24, cash: 55,  hearts: 3,  rep: 0.10, shave: 900,  fine: 20,  moodDrop: 8 },
    medium: { goal: 15, time: 15, grav: 680, kick: 415, rad: 21, cash: 95,  hearts: 5,  rep: 0.15, shave: 1500, fine: 40,  moodDrop: 14 },
    hard:   { goal: 20, time: 16, grav: 820, kick: 460, rad: 18, cash: 165, hearts: 8,  rep: 0.22, shave: 2700, fine: 65,  moodDrop: 20 },
    expert: { goal: 25, time: 17, grav: 960, kick: 505, rad: 16, cash: 265, hearts: 13, rep: 0.34, shave: 4200, fine: 105, moodDrop: 26 },
  };

  MINIGAMES.register('ball_bounce', {
    icon: '🎾',
    title: 'Tennis Ball Keep-Up',
    warn: 'Tennis ball keep-up challenge in {s}…',
    start: function (diff, api) {
      var cfg = BOUNCE_CFG[diff.id], CW = 320, CH = 240;
      var a = {
        kind: 'ball_bounce', diff: diff, cfg: cfg, cw: CW, ch: CH,
        bx: CW / 2, by: 70, vx: api.randRange(-70, 70), vy: -80,
        bounces: 0, drops: 0, timeLeft: cfg.time, maxTime: cfg.time, finished: false,
      };
      api.setActive(a);
      openModal(
        '<div class="mg-head"><span>🎾 Ball Keep-Up</span>' + api.diffPill(diff) +
          '<span class="mg-score" id="mgScore">0 / ' + cfg.goal + '</span>' +
          '<span class="mg-timer" id="mgTimer">' + cfg.time.toFixed(1) + 's</span></div>' +
        '<div class="mg-tbar"><div id="mgTbarFill" style="width:100%"></div></div>' +
        '<div class="mg-photo-wrap"><canvas id="mgCanvas" width="' + (CW * 2) + '" height="' + (CH * 2) + '" style="width:' + CW + 'px;height:' + CH + 'px;touch-action:none"></canvas></div>' +
        '<p class="mg-sub">Tap the tennis ball ' + cfg.goal + ' times to keep it airborne (3 drops = game over)!</p>',
        'minigame', 'mg-card'
      );
      var cv = document.getElementById('mgCanvas');
      if (cv) {
        cv.addEventListener('pointerdown', function (ev) {
          if (!a || a.finished) return;
          if (typeof initAudio === 'function') initAudio();
          var r = cv.getBoundingClientRect();
          var px = (ev.clientX - r.left) * (a.cw / r.width), py = (ev.clientY - r.top) * (a.ch / r.height);
          if (Math.hypot(px - a.bx, py - a.by) <= a.cfg.rad + 22) {
            a.vy = -a.cfg.kick;
            a.vx = Math.max(-160, Math.min(160, (a.bx - px) * 4.5 + api.randRange(-40, 40)));
            a.bounces++;
            api.playNote(520 + Math.min(360, a.bounces * 22), 0.09, 0.2);
            var sc = document.getElementById('mgScore');
            if (sc) sc.textContent = a.bounces + ' / ' + a.cfg.goal;
            if (a.bounces >= a.cfg.goal) {
              api.finish(true, {
                headline: 'Keep-Up Legend!',
                detail: 'Juggled the tennis ball ' + a.bounces + ' times without losing it!',
                cash: a.cfg.cash, hearts: a.cfg.hearts, rep: a.cfg.rep, shave: a.cfg.shave,
                xp: 14 + a.cfg.hearts * 2, shortTag: 'Keep-Up!',
              });
            }
          }
        });
      }
    },
    tick: function (a, dt, api) {
      a.vy += a.cfg.grav * dt;
      a.bx += a.vx * dt; a.by += a.vy * dt;
      if (a.bx < a.cfg.rad) { a.bx = a.cfg.rad; a.vx = Math.abs(a.vx) * 0.9; }
      if (a.bx > a.cw - a.cfg.rad) { a.bx = a.cw - a.cfg.rad; a.vx = -Math.abs(a.vx) * 0.9; }
      if (a.by < a.cfg.rad) { a.by = a.cfg.rad; a.vy = Math.abs(a.vy) * 0.5; }
      if (a.by > a.ch - 26) {
        a.drops++;
        if (typeof sfx === 'function') sfx('error');
        if (a.drops >= 3) {
          api.finish(false, {
            headline: 'Ball Over the Fence!',
            detail: 'Dropped the ball 3 times — had to replace the chewed tennis balls!',
            fine: a.cfg.fine, fineLabel: 'New Balls', moodDrop: a.cfg.moodDrop,
            failRepMsg: '🎾 Tennis balls lost over the fence!',
          });
          return;
        }
        a.by = 65; a.bx = a.cw / 2; a.vy = -120; a.vx = api.randRange(-60, 60);
      }
      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var c = cv.getContext('2d'), t = a._animT || 0;
        c.save(); c.scale(2, 2);
        var g = c.createLinearGradient(0, 0, 0, a.ch);
        g.addColorStop(0, '#a8e0ff'); g.addColorStop(0.82, '#eef8ff'); g.addColorStop(0.83, '#68b24c'); g.addColorStop(1, '#50943a');
        c.fillStyle = g; c.fillRect(0, 0, a.cw, a.ch);
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = '14px sans-serif'; c.fillText('❤️'.repeat(Math.max(0, 3 - a.drops)) + '🖤'.repeat(a.drops), 46, 18);
        // Animated pup tracking the ball at the bottom and jumping to headbutt it!
        var pupX = Math.max(28, Math.min(a.cw - 28, a.bx));
        var pupJump = (a._actionPulse || 0) * 14;
        c.fillStyle = 'rgba(30,20,10,0.18)'; c.beginPath(); c.ellipse(pupX, a.ch - 14, Math.max(8, 18 - (a.ch - a.by) * 0.04), 5, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#ffffff';
        c.font = '26px sans-serif'; c.fillText('🐶', pupX, a.ch - 26 - pupJump);
        // Motion trail & spinning tennis ball
        c.fillStyle = 'rgba(200,245,90,0.28)';
        c.beginPath(); c.arc(a.bx - a.vx * 0.03, a.by - a.vy * 0.03, a.cfg.rad * 0.65, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#ffffff';
        c.save(); c.translate(a.bx, a.by); c.rotate(t * 7);
        c.font = Math.round(a.cfg.rad * 1.45) + 'px sans-serif'; c.fillText('🎾', 0, 0);
        c.restore();
        if (api.stage) api.stage.drawCanvasOverlay(c, a, a.cw, a.ch);
        c.restore();
      }
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Time Up on Keep-Up!',
          detail: 'Got ' + a.bounces + ' / ' + a.cfg.goal + ' volleys before the buzzer!',
          fine: a.cfg.fine, fineLabel: 'New Balls', moodDrop: a.cfg.moodDrop,
          failRepMsg: '🎾 Tennis ball keep-up timed out!',
        });
      }
    },
  });
})();

(function () {
  if (typeof MINIGAMES === 'undefined' || typeof MINIGAMES.register !== 'function') return;

  function shakeEl(id) {
    var el = document.getElementById(id);
    if (el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
  }

  // ============================================================================================
  // 21. YARD PUP HERDING & CLEANUP (Control a Dog Physically Pushing Pieces Into the Goal Pen!)
  // ============================================================================================
  var SWEEP_CFG = {
    easy:   { pieces: 5,  flowers: 3, time: 18, cash: 50,  hearts: 3,  rep: 0.10, shave: 900,  poops: 2, fine: 20,  failRep: -0.06 },
    medium: { pieces: 7,  flowers: 4, time: 19, cash: 95,  hearts: 5,  rep: 0.15, shave: 1500, poops: 3, fine: 40,  failRep: -0.12 },
    hard:   { pieces: 9,  flowers: 5, time: 20, cash: 165, hearts: 8,  rep: 0.22, shave: 2700, poops: 4, fine: 70,  failRep: -0.20 },
    expert: { pieces: 11, flowers: 6, time: 20, cash: 265, hearts: 13, rep: 0.34, shave: 4200, poops: 5, fine: 115, failRep: -0.30 },
  };

  MINIGAMES.register('poop_sweep', {
    icon: '🐶',
    title: 'Pup Toy Herding',
    warn: 'Herd scattered yard toys into the pen in {s}…',
    start: function (diff, api) {
      var cfg = SWEEP_CFG[diff.id], CW = 336, CH = 206;
      var goalX = CW - 58, goalY = 30, goalW = 50, goalH = CH - 60;
      var pieces = [], flowers = [];
      var pieceIcos = ['🎾', '🦴', '🧸', '💩', '🥎'];
      for (var i = 0; i < cfg.pieces; i++) {
        pieces.push({
          x: api.randRange(68, goalX - 38),
          y: api.randRange(32, CH - 32),
          vx: 0, vy: 0, r: 12,
          ico: pieceIcos[i % pieceIcos.length],
        });
      }
      for (var f = 0; f < cfg.flowers; f++) {
        flowers.push({
          x: api.randRange(96, goalX - 42),
          y: api.randRange(34, CH - 34),
          r: 13, cd: 0,
        });
      }
      var a = {
        kind: 'poop_sweep', diff: diff, cfg: cfg, cw: CW, ch: CH,
        goal: { x: goalX, y: goalY, w: goalW, h: goalH },
        dog: { x: 34, y: CH / 2, vx: 0, vy: 0, r: 14, face: 1 },
        target: null, dragging: false,
        pieces: pieces, flowers: flowers, scored: 0, fx: [],
        timeLeft: cfg.time, maxTime: cfg.time, finished: false,
      };
      api.setActive(a);
      openModal(
        '<div class="mg-head"><span>🐶 Toy Herding</span>' + api.diffPill(diff) +
          '<span class="mg-score" id="mgScore">0 / ' + cfg.pieces + '</span>' +
          '<span class="mg-timer" id="mgTimer">' + cfg.time.toFixed(1) + 's</span></div>' +
        '<div class="mg-tbar"><div id="mgTbarFill" style="width:100%"></div></div>' +
        '<div class="mg-photo-wrap"><canvas id="mgCanvas" width="' + (CW * 2) + '" height="' + (CH * 2) + '" style="width:' + CW + 'px;height:' + CH + 'px;touch-action:none"></canvas></div>' +
        '<p class="mg-sub">Touch &amp; drag to steer your 🐶 pup! Push all ' + cfg.pieces + ' pieces into the right 🧺 GOAL pen &amp; dodge 🌷 flowers (−1.5s)!</p>',
        'minigame', 'mg-card'
      );
      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var setTgt = function (ev) {
          var r = cv.getBoundingClientRect();
          a.target = { x: (ev.clientX - r.left) * (a.cw / r.width), y: (ev.clientY - r.top) * (a.ch / r.height) };
        };
        cv.addEventListener('pointerdown', function (ev) {
          if (typeof initAudio === 'function') initAudio();
          a.dragging = true; setTgt(ev);
        });
        cv.addEventListener('pointermove', function (ev) { if (a.dragging) setTgt(ev); });
        cv.addEventListener('pointerup', function () { a.dragging = false; });
        cv.addEventListener('pointercancel', function () { a.dragging = false; });
      }
    },
    tick: function (a, dt, api) {
      var d = a.dog, g = a.goal;
      // Smooth dog steering toward touch/drag target
      if (a.target) {
        var dx = a.target.x - d.x, dy = a.target.y - d.y;
        var dist = Math.hypot(dx, dy);
        if (dist > 4) {
          var spd = Math.min(235, dist * 7.5);
          d.vx = (dx / dist) * spd;
          d.vy = (dy / dist) * spd;
          if (Math.abs(dx) > 3) d.face = dx > 0 ? 1 : -1;
        } else {
          d.vx *= 0.7; d.vy *= 0.7;
          if (!a.dragging) a.target = null;
        }
      } else {
        d.vx *= 0.8; d.vy *= 0.8;
      }
      d.x = Math.max(16, Math.min(a.cw - 16, d.x + d.vx * dt));
      d.y = Math.max(16, Math.min(a.ch - 16, d.y + d.vy * dt));

      // Flower collision
      for (var fi = 0; fi < a.flowers.length; fi++) {
        var fl = a.flowers[fi];
        if (fl.cd > 0) fl.cd -= dt;
        var fdx = d.x - fl.x, fdy = d.y - fl.y, fd = Math.hypot(fdx, fdy);
        if (fd < d.r + fl.r - 3) {
          var push = (d.r + fl.r - fd) + 4;
          if (fd > 0.1) { d.x += (fdx / fd) * push; d.y += (fdy / fd) * push; }
          if (fl.cd <= 0) {
            fl.cd = 0.85;
            a.timeLeft = Math.max(0.2, a.timeLeft - 1.5);
            a.fx.push({ x: fl.x, y: fl.y - 10, text: '🌷 −1.5s', col: '#ff7b72', life: 0.75 });
            if (typeof sfx === 'function') sfx('error');
          }
        }
      }

      // Piece physics: dog pushes pieces + pieces bounce off walls & each other!
      for (var i = a.pieces.length - 1; i >= 0; i--) {
        var p = a.pieces[i];
        var pdx = p.x - d.x, pdy = p.y - d.y, pd = Math.hypot(pdx, pdy);
        var minD = d.r + p.r;
        if (pd < minD && pd > 0.01) {
          var nx = pdx / pd, ny = pdy / pd;
          var overlap = minD - pd;
          p.x += nx * overlap * 0.9;
          p.y += ny * overlap * 0.9;
          var impulse = Math.max(115, Math.hypot(d.vx, d.vy) * 1.15);
          p.vx += nx * impulse * 0.72;
          p.vy += ny * impulse * 0.72;
        }
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.vx *= Math.pow(0.08, dt); p.vy *= Math.pow(0.08, dt);
        if (p.x < 16) { p.x = 16; p.vx = Math.abs(p.vx) * 0.6; }
        if (p.x > a.cw - 14) { p.x = a.cw - 14; p.vx = -Math.abs(p.vx) * 0.6; }
        if (p.y < 16) { p.y = 16; p.vy = Math.abs(p.vy) * 0.6; }
        if (p.y > a.ch - 16) { p.y = a.ch - 16; p.vy = -Math.abs(p.vy) * 0.6; }

        // Check Goal Pen capture!
        if (p.x >= g.x - 4 && p.y >= g.y && p.y <= g.y + g.h) {
          a.pieces.splice(i, 1);
          a.scored++;
          api.playNote(620 + a.scored * 45, 0.11, 0.22);
          a.fx.push({ x: g.x + g.w / 2, y: p.y, text: 'GOAL! ✓', col: '#7ef27a', life: 0.8 });
          var sc = document.getElementById('mgScore');
          if (sc) sc.textContent = a.scored + ' / ' + a.cfg.pieces;
          if (a.scored >= a.cfg.pieces) {
            api.finish(true, {
              headline: 'Champion Herder!',
              detail: 'Steered your pup to herd all ' + a.cfg.pieces + ' yard pieces into the goal pen!',
              cash: a.cfg.cash, hearts: a.cfg.hearts, rep: a.cfg.rep, shave: a.cfg.shave,
              xp: 15 + a.cfg.hearts * 2, shortTag: 'Pup Herding!',
            });
            return;
          }
        }
      }

      for (var j = a.fx.length - 1; j >= 0; j--) { a.fx[j].y -= 24 * dt; a.fx[j].life -= dt; if (a.fx[j].life <= 0) a.fx.splice(j, 1); }

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var c = cv.getContext('2d'), t = a._animT || 0;
        c.save(); c.scale(2, 2);
        // Sunny lawn with mowed stripes
        c.fillStyle = '#6db852'; c.fillRect(0, 0, a.cw, a.ch);
        c.fillStyle = 'rgba(255,255,255,0.08)';
        for (var sx = 0; sx < a.cw; sx += 32) c.fillRect(sx, 0, 16, a.ch);
        c.strokeStyle = '#8d5b32'; c.lineWidth = 5; c.strokeRect(2.5, 2.5, a.cw - 5, a.ch - 5);

        // Glowing Goal Pen on right
        c.fillStyle = 'rgba(255,235,110,0.32)';
        c.fillRect(g.x, g.y, g.w, g.h);
        c.strokeStyle = '#ffeb3b'; c.lineWidth = 2.5; c.setLineDash([5, 4]);
        c.strokeRect(g.x, g.y, g.w, g.h); c.setLineDash([]);
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillStyle = '#fff'; c.font = 'bold 10px sans-serif';
        c.fillText('GOAL', g.x + g.w / 2, g.y + 14);
        c.font = '24px sans-serif'; c.fillText('🧺', g.x + g.w / 2, a.ch / 2);

        // Touch target ring
        if (a.target) {
          c.strokeStyle = 'rgba(255,255,255,0.65)'; c.lineWidth = 1.8;
          c.beginPath(); c.arc(a.target.x, a.target.y, 8 + Math.sin(t * 10) * 2, 0, Math.PI * 2); c.stroke();
        }
        // Flowers
        a.flowers.forEach(function (fl) {
          c.fillStyle = 'rgba(255,105,140,0.22)'; c.beginPath(); c.arc(fl.x, fl.y, fl.r, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#ffffff'; c.font = '20px sans-serif'; c.fillText('🌷', fl.x, fl.y);
        });
        // Movable Pieces
        a.pieces.forEach(function (p) {
          c.fillStyle = 'rgba(25,40,15,0.22)'; c.beginPath(); c.ellipse(p.x, p.y + 9, 10, 4, 0, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#ffffff'; c.font = '21px sans-serif'; c.fillText(p.ico, p.x, p.y);
        });
        // Player-controlled Dog
        var runHop = Math.hypot(d.vx, d.vy) > 12 ? Math.abs(Math.sin(t * 18)) * 3.5 : 0;
        c.fillStyle = 'rgba(20,35,10,0.28)'; c.beginPath(); c.ellipse(d.x, d.y + 11, 13, 5, 0, 0, Math.PI * 2); c.fill();
        c.save(); c.translate(d.x, d.y - runHop); c.scale(d.face, 1);
        c.fillStyle = '#ffffff'; c.font = '27px sans-serif'; c.fillText('🐶', 0, 0);
        c.restore();

        a.fx.forEach(function (f) {
          c.save(); c.globalAlpha = Math.max(0, Math.min(1, f.life * 1.5));
          c.font = 'bold 12px sans-serif'; c.lineWidth = 3; c.strokeStyle = '#2a1a10';
          c.strokeText(f.text, f.x, f.y); c.fillStyle = f.col; c.fillText(f.text, f.x, f.y);
          c.restore();
        });
        if (api.stage) api.stage.drawCanvasOverlay(c, a, a.cw, a.ch);
        c.restore();
      }
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Toys Still Scattered!',
          detail: 'Herded ' + a.scored + ' / ' + a.cfg.pieces + ' pieces before pickup — messy lawn!',
          spawnPoops: a.cfg.poops, fine: a.cfg.fine, fineLabel: 'Cleanup', rep: a.cfg.failRep,
          failRepMsg: '🐶 Yard toy herding fell behind!',
        });
      }
    },
  });

  // ============================================================================================
  // 22. BARK BEAT TAPPER (3-Lane Falling Note Rhythm Arcade)
  // ============================================================================================
  var RHYTHM_CFG = {
    easy:   { goal: 11, time: 16, spd: 145, spawnA: 0.55, spawnB: 0.78, cash: 55,  hearts: 3,  rep: 0.10, shave: 900,  failRep: -0.10, moodDrop: 8,  loseHearts: 1 },
    medium: { goal: 16, time: 16, spd: 180, spawnA: 0.40, spawnB: 0.58, cash: 95,  hearts: 5,  rep: 0.16, shave: 1500, failRep: -0.18, moodDrop: 12, loseHearts: 2 },
    hard:   { goal: 21, time: 16, spd: 220, spawnA: 0.30, spawnB: 0.45, cash: 170, hearts: 8,  rep: 0.24, shave: 2700, failRep: -0.28, moodDrop: 18, loseHearts: 3 },
    expert: { goal: 26, time: 16, spd: 260, spawnA: 0.24, spawnB: 0.36, cash: 270, hearts: 13, rep: 0.34, shave: 4200, failRep: -0.38, moodDrop: 24, loseHearts: 4 },
  };
  var LANE_META = [
    { col: '#e8796c', freq: 523.25, ico: '🐾' },
    { col: '#f2c14e', freq: 659.25, ico: '🦴' },
    { col: '#42b8a8', freq: 783.99, ico: '🎵' },
  ];

  MINIGAMES.register('bark_rhythm', {
    icon: '🥁',
    title: 'Bark Beat Tapper',
    warn: 'Puppy rhythm concert starting in {s}…',
    start: function (diff, api) {
      var cfg = RHYTHM_CFG[diff.id], CW = 312, CH = 200;
      var a = {
        kind: 'bark_rhythm', diff: diff, cfg: cfg, cw: CW, ch: CH,
        notes: [], hits: 0, spawnT: 0.2, flash: [0, 0, 0],
        timeLeft: cfg.time, maxTime: cfg.time, finished: false,
      };
      api.setActive(a);
      openModal(
        '<div class="mg-head"><span>🥁 Bark Beat</span>' + api.diffPill(diff) +
          '<span class="mg-score" id="mgScore">0 / ' + cfg.goal + '</span>' +
          '<span class="mg-timer" id="mgTimer">' + cfg.time.toFixed(1) + 's</span></div>' +
        '<div class="mg-tbar"><div id="mgTbarFill" style="width:100%"></div></div>' +
        '<div class="mg-photo-wrap"><canvas id="mgCanvas" width="' + (CW * 2) + '" height="' + (CH * 2) + '" style="width:' + CW + 'px;height:' + CH + 'px"></canvas></div>' +
        '<div class="mg-rhythm-btns" id="mgRhythmBtns">' +
          LANE_META.map(function (lm, i) { return '<button type="button" class="mg-lane-btn" data-ln="' + i + '" style="--lcol:' + lm.col + '">' + lm.ico + '</button>'; }).join('') +
        '</div>' +
        '<p class="mg-sub">Tap each lane button as notes cross the glowing bar (' + cfg.goal + '+ hits)!</p>',
        'minigame', 'mg-card'
      );
      var wrap = document.getElementById('mgRhythmBtns');
      if (wrap) {
        wrap.querySelectorAll('[data-ln]').forEach(function (btn) {
          btn.addEventListener('pointerdown', function () {
            if (!a || a.finished) return;
            if (typeof initAudio === 'function') initAudio();
            var ln = +btn.getAttribute('data-ln'), hitY = a.ch - 32;
            a.flash[ln] = 0.2;
            var bestIdx = -1, bestD = 34;
            for (var i = 0; i < a.notes.length; i++) {
              var n = a.notes[i];
              if (n.lane !== ln) continue;
              var d = Math.abs(n.y - hitY);
              if (d < bestD) { bestD = d; bestIdx = i; }
            }
            if (bestIdx >= 0) {
              a.notes.splice(bestIdx, 1);
              a.hits++;
              api.playNote(LANE_META[ln].freq, 0.12, 0.22);
              var sc = document.getElementById('mgScore');
              if (sc) sc.textContent = a.hits + ' / ' + a.cfg.goal;
              if (a.hits >= a.cfg.goal) {
                api.finish(true, {
                  headline: 'Bark Beat Encore!',
                  detail: 'Nailed ' + a.hits + ' beats in perfect puppy rhythm!',
                  cash: a.cfg.cash, hearts: a.cfg.hearts, rep: a.cfg.rep, shave: a.cfg.shave,
                  xp: 14 + a.cfg.hearts * 2, shortTag: 'Bark Beat!',
                });
              }
            } else {
              if (typeof sfx === 'function') sfx('error');
            }
          });
        });
      }
    },
    tick: function (a, dt, api) {
      a.spawnT -= dt;
      if (a.spawnT <= 0) {
        a.spawnT = api.randRange(a.cfg.spawnA, a.cfg.spawnB);
        a.notes.push({ lane: api.randInt(0, 2), y: -12 });
      }
      for (var k = 0; k < 3; k++) if (a.flash[k] > 0) a.flash[k] -= dt;
      for (var i = a.notes.length - 1; i >= 0; i--) {
        a.notes[i].y += a.cfg.spd * dt;
        if (a.notes[i].y > a.ch + 16) a.notes.splice(i, 1);
      }
      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var c = cv.getContext('2d'), lw = a.cw / 3, hitY = a.ch - 32, t = a._animT || 0;
        c.save(); c.scale(2, 2);
        c.fillStyle = '#251a30'; c.fillRect(0, 0, a.cw, a.ch);
        // Pulsing neon equalizer bars & rocking band pups at the top
        for (var eq = 0; eq < 12; eq++) {
          var eh = 8 + Math.abs(Math.sin(t * 9 + eq * 0.7)) * 18;
          c.fillStyle = 'rgba(255,215,100,0.14)';
          c.fillRect(eq * (a.cw / 12) + 2, 34 - eh, (a.cw / 12) - 4, eh);
        }
        var bandPups = ['🐶', '🐩', '🐕'];
        for (var l = 0; l < 3; l++) {
          c.fillStyle = a.flash[l] > 0 ? 'rgba(255,255,255,0.22)' : (l % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)');
          c.fillRect(l * lw, 0, lw, a.ch);
          c.strokeStyle = 'rgba(255,255,255,0.15)'; c.beginPath(); c.moveTo(l * lw, 0); c.lineTo(l * lw, a.ch); c.stroke();
          c.fillStyle = '#ffffff';
          c.font = '20px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText(bandPups[l], (l + 0.5) * lw, 20 - (a.flash[l] > 0 ? 5 : Math.abs(Math.sin(t * 7 + l)) * 3));
        }
        c.fillStyle = 'rgba(255,230,109,0.24)'; c.fillRect(0, hitY - 14, a.cw, 28);
        c.strokeStyle = '#ffe66d'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, hitY); c.lineTo(a.cw, hitY); c.stroke();
        c.textAlign = 'center'; c.textBaseline = 'middle';
        a.notes.forEach(function (n) {
          var lm = LANE_META[n.lane], cx = (n.lane + 0.5) * lw;
          c.fillStyle = lm.col; c.beginPath(); c.arc(cx, n.y, 16, 0, Math.PI * 2); c.fill();
          c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke();
          c.font = '16px sans-serif'; c.fillText(lm.ico, cx, n.y + 1);
        });
        if (api.stage) api.stage.drawCanvasOverlay(c, a, a.cw, a.ch);
        c.restore();
      }
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Off-Beat Howls!',
          detail: 'Hit ' + a.hits + ' / ' + a.cfg.goal + ' beats — the pups howled out of tune!',
          rep: a.cfg.failRep, moodDrop: a.cfg.moodDrop, loseHearts: a.cfg.loseHearts,
          failRepMsg: '🥁 Puppy rhythm show went off-beat!',
        });
      }
    },
  });

  // ============================================================================================
  // 23. ROLL-CALL HEADCOUNT (Moving Yard Pup Counter)
  // ============================================================================================
  var COUNT_CFG = {
    easy:   { rounds: 4, minP: 7,  maxP: 12, spd: 36, filterCol: false, time: 19, cash: 55,  hearts: 3,  rep: 0.10, shave: 900,  fine: 25,  failRep: -0.12 },
    medium: { rounds: 5, minP: 10, maxP: 15, spd: 50, filterCol: true,  time: 21, cash: 95,  hearts: 5,  rep: 0.16, shave: 1500, fine: 55,  failRep: -0.20 },
    hard:   { rounds: 5, minP: 12, maxP: 18, spd: 64, filterCol: true,  time: 22, cash: 170, hearts: 8,  rep: 0.24, shave: 2700, fine: 90,  failRep: -0.30 },
    expert: { rounds: 6, minP: 15, maxP: 22, spd: 78, filterCol: true,  time: 22, cash: 270, hearts: 13, rep: 0.34, shave: 4200, fine: 140, failRep: -0.38 },
  };

  MINIGAMES.register('crate_count', {
    icon: '🔢',
    title: 'Roll-Call Headcount',
    warn: 'Daycare headcount safety check in {s}…',
    start: function (diff, api) {
      var cfg = COUNT_CFG[diff.id], CW = 320, CH = 185;
      var a = {
        kind: 'crate_count', diff: diff, cfg: cfg, cw: CW, ch: CH,
        round: 0, pups: [], ans: 0, targetCol: null,
        timeLeft: cfg.time, maxTime: cfg.time, finished: false,
      };
      api.setActive(a);
      openModal(
        '<div class="mg-head"><span>🔢 Roll Call</span>' + api.diffPill(diff) +
          '<span class="mg-score" id="mgScore">0 / ' + cfg.rounds + '</span>' +
          '<span class="mg-timer" id="mgTimer">' + cfg.time.toFixed(1) + 's</span></div>' +
        '<div class="mg-tbar"><div id="mgTbarFill" style="width:100%"></div></div>' +
        '<div class="mg-trick-status" id="mgCntPrompt"></div>' +
        '<div class="mg-photo-wrap"><canvas id="mgCanvas" width="' + (CW * 2) + '" height="' + (CH * 2) + '" style="width:' + CW + 'px;height:' + CH + 'px"></canvas></div>' +
        '<div class="mg-choices" id="mgCntChoices"></div>' +
        '<p class="mg-sub">Count quickly &amp; tap the right headcount! Wrong tap: −2s. Fail = safety fine &amp; ★ drop.</p>',
        'minigame', 'mg-card'
      );
      function loadRound() {
        var total = api.randInt(cfg.minP, cfg.maxP);
        a.pups = [];
        var wantRed = cfg.filterCol;
        var redCount = 0;
        for (var i = 0; i < total; i++) {
          var isRed = wantRed ? (i < Math.max(3, Math.floor(total * 0.45)) || Math.random() < 0.35) : false;
          if (isRed) redCount++;
          var ang = Math.random() * Math.PI * 2;
          a.pups.push({
            x: api.randRange(26, CW - 26), y: api.randRange(26, CH - 26),
            vx: Math.cos(ang) * cfg.spd, vy: Math.sin(ang) * cfg.spd,
            red: isRed, ico: api.pickOne(['🐶', '🐕', '🐩', '🦮']),
          });
        }
        a.ans = wantRed ? redCount : total;
        var pr = document.getElementById('mgCntPrompt');
        if (pr) pr.textContent = wantRed ? '🔴 Count ONLY pups with RED collars!' : '🐾 Count ALL pups running in the yard!';
        var set = {}; set[a.ans] = 1;
        var opts = [a.ans];
        var offs = api.shuffle([-2, -1, 1, 2, 3, -3]);
        for (var k = 0; k < offs.length && opts.length < 4; k++) {
          var v = Math.max(1, a.ans + offs[k]);
          if (!set[v]) { set[v] = 1; opts.push(v); }
        }
        opts = api.shuffle(opts);
        var ch = document.getElementById('mgCntChoices');
        if (ch) {
          ch.innerHTML = opts.map(function (v) { return '<button type="button" class="wood mg-ch-btn" data-cv="' + v + '">' + v + '</button>'; }).join('');
          ch.querySelectorAll('[data-cv]').forEach(function (btn) {
            btn.onclick = function () {
              if (!a || a.finished) return;
              if (typeof initAudio === 'function') initAudio();
              if (+btn.getAttribute('data-cv') === a.ans) {
                api.playNote(700 + a.round * 70, 0.12, 0.2);
                a.round++;
                var sc = document.getElementById('mgScore');
                if (sc) sc.textContent = a.round + ' / ' + cfg.rounds;
                if (a.round >= cfg.rounds) {
                  api.finish(true, {
                    headline: 'All Pups Accounted For!',
                    detail: 'Aced all ' + cfg.rounds + ' roll-call counts!',
                    cash: cfg.cash, hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave,
                    xp: 14 + cfg.hearts * 2, shortTag: 'Roll Call!',
                  });
                } else loadRound();
              } else {
                btn.classList.add('wrong'); btn.disabled = true;
                a.timeLeft = Math.max(0.2, a.timeLeft - 2.0);
                if (typeof sfx === 'function') sfx('error');
                shakeEl('mgCntPrompt');
              }
            };
          });
        }
      }
      loadRound();
    },
    tick: function (a, dt, api) {
      a.pups.forEach(function (p) {
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.x < 22 || p.x > a.cw - 22) p.vx *= -1;
        if (p.y < 22 || p.y > a.ch - 22) p.vy *= -1;
      });
      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var c = cv.getContext('2d'), t = a._animT || 0;
        c.save(); c.scale(2, 2);
        c.fillStyle = '#6db852'; c.fillRect(0, 0, a.cw, a.ch);
        c.strokeStyle = '#a8743f'; c.lineWidth = 6; c.strokeRect(3, 3, a.cw - 6, a.ch - 6);
        c.textAlign = 'center'; c.textBaseline = 'middle';
        a.pups.forEach(function (p, pi) {
          var hop = Math.abs(Math.sin(t * 8 + pi)) * 3.5;
          c.fillStyle = 'rgba(20,40,12,0.22)';
          c.beginPath(); c.ellipse(p.x, p.y + 12, 11, 4, 0, 0, Math.PI * 2); c.fill();
          if (a.cfg.filterCol) {
            c.fillStyle = p.red ? '#e04238' : '#3d85d6';
            c.beginPath(); c.arc(p.x, p.y - hop, 16, 0, Math.PI * 2); c.fill();
            c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke();
          }
          c.fillStyle = '#ffffff';
          c.font = '22px sans-serif'; c.fillText(p.ico, p.x, p.y + 1 - hop);
        });
        if (api.stage) api.stage.drawCanvasOverlay(c, a, a.cw, a.ch);
        c.restore();
      }
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Headcount Missed!',
          detail: 'Completed ' + a.round + ' / ' + a.cfg.rounds + ' roll calls — safety inspector issued a fine!',
          fine: a.cfg.fine, fineLabel: 'Safety Fine', rep: a.cfg.failRep,
          failRepMsg: '🔢 Failed daycare roll-call safety check!',
        });
      }
    },
  });

  // ============================================================================================
  // 24. HEDGE MAZE KEY RESCUE (Control Your Dog Smoothly, Grab Keys & Push Crates!)
  // ============================================================================================
  var MAZE_CFG = {
    easy:   { cols: 7, rows: 5, keys: 1, crates: 1, time: 18, cash: 55,  hearts: 3,  rep: 0.10, shave: 900,  fine: 25,  failRep: -0.10, patDrop: 0.25 },
    medium: { cols: 8, rows: 5, keys: 2, crates: 2, time: 20, cash: 95,  hearts: 5,  rep: 0.16, shave: 1500, fine: 50,  failRep: -0.18, patDrop: 0.35 },
    hard:   { cols: 9, rows: 6, keys: 2, crates: 2, time: 22, cash: 170, hearts: 8,  rep: 0.24, shave: 2700, fine: 80,  failRep: -0.26, patDrop: 0.45 },
    expert: { cols: 10, rows: 6, keys: 3, crates: 3, time: 23, cash: 270, hearts: 13, rep: 0.34, shave: 4200, fine: 125, failRep: -0.36, patDrop: 0.55 },
  };

  function buildSmoothMaze(cols, rows, api) {
    var g = [];
    for (var y = 0; y < rows; y++) { g.push([]); for (var x = 0; x < cols; x++) g[y].push(1); }
    var path = [[0, 0]], cx = 0, cy = 0; g[0][0] = 0;
    var guard = 0;
    while ((cx !== cols - 1 || cy !== rows - 1) && guard < 240) {
      guard++;
      var moves = [];
      if (cx + 1 < cols) moves.push([1, 0], [1, 0]);
      if (cy + 1 < rows) moves.push([0, 1], [0, 1]);
      if (cx > 0 && Math.random() < 0.25) moves.push([-1, 0]);
      if (cy > 0 && Math.random() < 0.25) moves.push([0, -1]);
      var mv = api.pickOne(moves);
      cx += mv[0]; cy += mv[1];
      if (g[cy][cx] === 1) path.push([cx, cy]);
      g[cy][cx] = 0;
    }
    g[rows - 1][cols - 1] = 0;
    var openCells = [];
    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
      if (g[r][c] === 1 && Math.random() < 0.44) g[r][c] = 0;
      if (g[r][c] === 0 && !(c === 0 && r === 0) && !(c === cols - 1 && r === rows - 1)) openCells.push([c, r]);
    }
    return { g: g, path: path, openCells: api.shuffle(openCells) };
  }

  MINIGAMES.register('leash_maze', {
    icon: '🧭',
    title: 'Hedge Maze Rescue',
    warn: 'Steer your pup through the hedge maze in {s}…',
    start: function (diff, api) {
      var cfg = MAZE_CFG[diff.id], CW = 336, CH = 204;
      var tw = CW / cfg.cols, th = CH / cfg.rows;
      var built = buildSmoothMaze(cfg.cols, cfg.rows, api);
      var keyList = [], crateList = [];
      var pathMids = built.path.slice(1, Math.max(2, built.path.length - 1));
      var avail = api.shuffle(pathMids.concat(built.openCells));
      for (var k = 0; k < cfg.keys && avail.length; k++) {
        var kp = avail.shift();
        keyList.push({ x: (kp[0] + 0.5) * tw, y: (kp[1] + 0.5) * th, got: false });
      }
      for (var cr = 0; cr < cfg.crates && avail.length; cr++) {
        var cp = avail.shift();
        crateList.push({ x: (cp[0] + 0.5) * tw, y: (cp[1] + 0.5) * th, r: Math.min(tw, th) * 0.28, vx: 0, vy: 0 });
      }
      var a = {
        kind: 'leash_maze', diff: diff, cfg: cfg, cw: CW, ch: CH, tw: tw, th: th,
        grid: built.g, dog: { x: tw * 0.5, y: th * 0.5, r: Math.min(tw, th) * 0.30, vx: 0, vy: 0, face: 1 },
        goal: { x: CW - tw * 0.5, y: CH - th * 0.5 },
        keys: keyList, crates: crateList, gotKeys: 0, target: null, dragging: false,
        timeLeft: cfg.time, maxTime: cfg.time, finished: false,
      };
      api.setActive(a);
      openModal(
        '<div class="mg-head"><span>🧭 Maze Rescue</span>' + api.diffPill(diff) +
          '<span class="mg-score" id="mgScore">🔑 0/' + cfg.keys + '</span>' +
          '<span class="mg-timer" id="mgTimer">' + cfg.time.toFixed(1) + 's</span></div>' +
        '<div class="mg-tbar"><div id="mgTbarFill" style="width:100%"></div></div>' +
        '<div class="mg-photo-wrap"><canvas id="mgCanvas" width="' + (CW * 2) + '" height="' + (CH * 2) + '" style="width:' + CW + 'px;height:' + CH + 'px;touch-action:none"></canvas></div>' +
        '<p class="mg-sub">Drag to steer your 🐕 pup, push 📦 crates, grab ' + cfg.keys + ' 🔑 key(s) &amp; rescue the trapped 🐶 pup!</p>',
        'minigame', 'mg-card'
      );
      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var setTgt = function (ev) {
          var r = cv.getBoundingClientRect();
          a.target = { x: (ev.clientX - r.left) * (a.cw / r.width), y: (ev.clientY - r.top) * (a.ch / r.height) };
        };
        cv.addEventListener('pointerdown', function (ev) { if (typeof initAudio === 'function') initAudio(); a.dragging = true; setTgt(ev); });
        cv.addEventListener('pointermove', function (ev) { if (a.dragging) setTgt(ev); });
        cv.addEventListener('pointerup', function () { a.dragging = false; });
        cv.addEventListener('pointercancel', function () { a.dragging = false; });
      }
    },
    tick: function (a, dt, api) {
      var d = a.dog, tw = a.tw, th = a.th;
      function hitsWall(nx, ny, rad) {
        var pts = [[nx - rad, ny - rad], [nx + rad, ny - rad], [nx - rad, ny + rad], [nx + rad, ny + rad]];
        for (var i = 0; i < pts.length; i++) {
          var cx = Math.floor(pts[i][0] / tw), cy = Math.floor(pts[i][1] / th);
          if (cx < 0 || cy < 0 || cx >= a.cfg.cols || cy >= a.cfg.rows || a.grid[cy][cx] === 1) return true;
        }
        return false;
      }
      if (a.target) {
        var dx = a.target.x - d.x, dy = a.target.y - d.y, dist = Math.hypot(dx, dy);
        if (dist > 3) {
          var spd = Math.min(185, dist * 7);
          d.vx = (dx / dist) * spd; d.vy = (dy / dist) * spd;
          if (Math.abs(dx) > 2) d.face = dx > 0 ? 1 : -1;
        } else { d.vx = 0; d.vy = 0; if (!a.dragging) a.target = null; }
      } else { d.vx *= 0.7; d.vy *= 0.7; }
      // Wall-sliding movement
      var nx = d.x + d.vx * dt;
      if (!hitsWall(nx, d.y, d.r * 0.78)) d.x = nx;
      var ny = d.y + d.vy * dt;
      if (!hitsWall(d.x, ny, d.r * 0.78)) d.y = ny;

      // Pushable crates
      a.crates.forEach(function (cr) {
        var cdx = cr.x - d.x, cdy = cr.y - d.y, cd = Math.hypot(cdx, cdy), md = d.r + cr.r;
        if (cd < md && cd > 0.1) {
          var px = (cdx / cd) * (md - cd + 1.5), py = (cdy / cd) * (md - cd + 1.5);
          if (!hitsWall(cr.x + px, cr.y, cr.r * 0.7)) cr.x += px;
          if (!hitsWall(cr.x, cr.y + py, cr.r * 0.7)) cr.y += py;
        }
      });

      // Collect keys
      a.keys.forEach(function (k) {
        if (!k.got && Math.hypot(d.x - k.x, d.y - k.y) < d.r + 12) {
          k.got = true; a.gotKeys++;
          api.playNote(740 + a.gotKeys * 90, 0.12, 0.22);
          var sc = document.getElementById('mgScore');
          if (sc) sc.textContent = (a.gotKeys >= a.cfg.keys ? '🔓 GO!' : ('🔑 ' + a.gotKeys + '/' + a.cfg.keys));
        }
      });

      // Reach trapped puppy once unlocked!
      if (a.gotKeys >= a.cfg.keys && Math.hypot(d.x - a.goal.x, d.y - a.goal.y) < d.r + 14) {
        api.finish(true, {
          headline: 'Maze Rescue Hero!',
          detail: 'Steered your pup, grabbed all keys & rescued the hiding pup with ' + a.timeLeft.toFixed(1) + 's left!',
          cash: a.cfg.cash, hearts: a.cfg.hearts, rep: a.cfg.rep, shave: a.cfg.shave,
          xp: 15 + a.cfg.hearts * 2, shortTag: 'Maze Rescue!',
        });
        return;
      }

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var c = cv.getContext('2d'), t = a._animT || 0;
        c.save(); c.scale(2, 2);
        c.fillStyle = '#e8d7b0'; c.fillRect(0, 0, a.cw, a.ch);
        c.textAlign = 'center'; c.textBaseline = 'middle';
        for (var r = 0; r < a.cfg.rows; r++) {
          for (var col = 0; col < a.cfg.cols; col++) {
            if (a.grid[r][col] === 1) {
              c.fillStyle = '#3b7a34'; c.fillRect(col * tw + 1, r * th + 1, tw - 2, th - 2);
              c.fillStyle = '#539e48'; c.fillRect(col * tw + 3, r * th + 3, tw - 6, th - 8);
              c.fillStyle = '#ffffff'; c.font = Math.round(Math.min(tw, th) * 0.52) + 'px sans-serif';
              c.fillText('🌿', (col + 0.5) * tw, (r + 0.5) * th);
            }
          }
        }
        // Crates
        a.crates.forEach(function (cr) {
          c.fillStyle = '#ffffff'; c.font = Math.round(cr.r * 2.1) + 'px sans-serif';
          c.fillText('📦', cr.x, cr.y);
        });
        // Keys
        a.keys.forEach(function (k) {
          if (!k.got) {
            c.fillStyle = 'rgba(255,220,70,0.35)'; c.beginPath(); c.arc(k.x, k.y, 12 + Math.sin(t * 7) * 2, 0, Math.PI * 2); c.fill();
            c.fillStyle = '#ffffff'; c.font = '18px sans-serif'; c.fillText('🔑', k.x, k.y + Math.sin(t * 6) * 2);
          }
        });
        // Goal Pup & Gate
        var unlocked = a.gotKeys >= a.cfg.keys;
        c.fillStyle = unlocked ? 'rgba(120,240,120,0.4)' : 'rgba(255,100,90,0.35)';
        c.beginPath(); c.arc(a.goal.x, a.goal.y, 16, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#ffffff'; c.font = '21px sans-serif';
        c.fillText('🐶', a.goal.x, a.goal.y - Math.abs(Math.sin(t * 7)) * 3);
        if (!unlocked) { c.font = '13px sans-serif'; c.fillText('🔒', a.goal.x + 10, a.goal.y + 8); }
        // Steered Dog
        c.save(); c.translate(d.x, d.y); c.scale(d.face, 1);
        c.fillStyle = '#ffffff'; c.font = '22px sans-serif'; c.fillText('🐕', 0, 0);
        c.restore();
        if (api.stage) api.stage.drawCanvasOverlay(c, a, a.cw, a.ch);
        c.restore();
      }
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Lost in the Hedges!',
          detail: 'Took too long unlocking the hedge maze — waiting owners grew impatient!',
          fine: a.cfg.fine, fineLabel: 'Refund', rep: a.cfg.failRep, patienceDrop: a.cfg.patDrop,
          failRepMsg: '🧭 Lost pup delayed front desk pickup!',
        });
      }
    },
  });

  // ============================================================================================
  // 25. FLEA FLICKER SPRAY (Fast-Hopping Canvas Swatter)
  // ============================================================================================
  var FLEA_CFG = {
    easy:   { goal: 11, time: 13, spd: 118, maxOn: 5, cash: 50,  hearts: 3,  rep: 0.10, shave: 900,  fine: 30,  muddy: 1, failRep: -0.08 },
    medium: { goal: 16, time: 13, spd: 160, maxOn: 6, cash: 95,  hearts: 5,  rep: 0.15, shave: 1500, fine: 55,  muddy: 2, failRep: -0.14 },
    hard:   { goal: 21, time: 13, spd: 205, maxOn: 7, cash: 165, hearts: 8,  rep: 0.22, shave: 2700, fine: 90,  muddy: 3, failRep: -0.22 },
    expert: { goal: 27, time: 13, spd: 250, maxOn: 8, cash: 265, hearts: 13, rep: 0.34, shave: 4200, fine: 140, muddy: 4, failRep: -0.32 },
  };

  MINIGAMES.register('flea_zap', {
    icon: '🦟',
    title: 'Flea Flicker Spray',
    warn: 'Itchy fleas spotted on a coat in {s}…',
    start: function (diff, api) {
      var cfg = FLEA_CFG[diff.id], CW = 320, CH = 230;
      var a = {
        kind: 'flea_zap', diff: diff, cfg: cfg, cw: CW, ch: CH,
        fleas: [], fx: [], zapped: 0, timeLeft: cfg.time, maxTime: cfg.time, finished: false,
      };
      function addFlea() {
        var ang = Math.random() * Math.PI * 2;
        a.fleas.push({ x: api.randRange(28, CW - 28), y: api.randRange(28, CH - 28), vx: Math.cos(ang) * cfg.spd, vy: Math.sin(ang) * cfg.spd, hopT: api.randRange(0.4, 1.1) });
      }
      for (var i = 0; i < cfg.maxOn; i++) addFlea();
      a._addFlea = addFlea;
      api.setActive(a);
      openModal(
        '<div class="mg-head"><span>🦟 Flea Spray</span>' + api.diffPill(diff) +
          '<span class="mg-score" id="mgScore">0 / ' + cfg.goal + '</span>' +
          '<span class="mg-timer" id="mgTimer">' + cfg.time.toFixed(1) + 's</span></div>' +
        '<div class="mg-tbar"><div id="mgTbarFill" style="width:100%"></div></div>' +
        '<div class="mg-photo-wrap"><canvas id="mgCanvas" width="' + (CW * 2) + '" height="' + (CH * 2) + '" style="width:' + CW + 'px;height:' + CH + 'px;touch-action:none"></canvas></div>' +
        '<p class="mg-sub">Tap hopping 🦟 fleas to spritz ' + cfg.goal + ' of them! Fail = vet shampoo bill &amp; baths needed.</p>',
        'minigame', 'mg-card'
      );
      var cv = document.getElementById('mgCanvas');
      if (cv) {
        cv.addEventListener('pointerdown', function (ev) {
          if (!a || a.finished) return;
          if (typeof initAudio === 'function') initAudio();
          var r = cv.getBoundingClientRect();
          var px = (ev.clientX - r.left) * (a.cw / r.width), py = (ev.clientY - r.top) * (a.ch / r.height);
          for (var i = a.fleas.length - 1; i >= 0; i--) {
            if (Math.hypot(px - a.fleas[i].x, py - a.fleas[i].y) <= 28) {
              var fl = a.fleas.splice(i, 1)[0];
              a.fx.push({ x: fl.x, y: fl.y, life: 0.45 });
              a.zapped++;
              api.playNote(660 + a.zapped * 25, 0.08, 0.18);
              var sc = document.getElementById('mgScore');
              if (sc) sc.textContent = a.zapped + ' / ' + cfg.goal;
              if (a.zapped >= cfg.goal) {
                api.finish(true, {
                  headline: 'Itch-Free Coat!',
                  detail: 'Spritzed all ' + cfg.goal + ' pesky fleas with lavender mist!',
                  cash: cfg.cash, hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave,
                  xp: 14 + cfg.hearts * 2, shortTag: 'Flea Free!',
                });
                return;
              }
              addFlea();
              break;
            }
          }
        });
      }
    },
    tick: function (a, dt, api) {
      a.fleas.forEach(function (f) {
        f.hopT -= dt;
        if (f.hopT <= 0) {
          f.hopT = api.randRange(0.35, 0.95);
          var ang = Math.random() * Math.PI * 2;
          f.vx = Math.cos(ang) * a.cfg.spd; f.vy = Math.sin(ang) * a.cfg.spd;
        }
        f.x += f.vx * dt; f.y += f.vy * dt;
        if (f.x < 20 || f.x > a.cw - 20) f.vx *= -1;
        if (f.y < 20 || f.y > a.ch - 20) f.vy *= -1;
      });
      for (var j = a.fx.length - 1; j >= 0; j--) { a.fx[j].life -= dt; if (a.fx[j].life <= 0) a.fx.splice(j, 1); }
      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var c = cv.getContext('2d'), t = a._animT || 0;
        c.save(); c.scale(2, 2);
        c.fillStyle = '#e8c796'; c.fillRect(0, 0, a.cw, a.ch);
        c.strokeStyle = 'rgba(130,86,44,0.18)'; c.lineWidth = 2;
        for (var fy = 14; fy < a.ch; fy += 24) for (var fx = 14; fx < a.cw; fx += 34) {
          c.beginPath(); c.arc(fx + Math.sin(t * 3 + fy) * 1.5, fy, 9, 0.2, 1.3); c.stroke();
        }
        c.textAlign = 'center'; c.textBaseline = 'middle';
        a.fx.forEach(function (p) {
          c.fillStyle = 'rgba(195,155,255,' + (p.life * 1.6) + ')';
          c.beginPath(); c.arc(p.x, p.y, 26 * (1.2 - p.life), 0, Math.PI * 2); c.fill();
          c.fillStyle = '#ffffff';
          c.font = '16px sans-serif'; c.fillText('✨', p.x, p.y - 6);
        });
        a.fleas.forEach(function (f, fi) {
          var fHop = Math.abs(Math.sin(t * 14 + fi)) * 5;
          c.fillStyle = 'rgba(50,30,10,0.2)'; c.beginPath(); c.ellipse(f.x, f.y + 10, 8, 3, 0, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#ffffff';
          c.font = '23px sans-serif'; c.fillText('🦟', f.x, f.y - fHop);
        });
        c.font = '24px sans-serif'; c.fillText('🧴', a.cw - 24, a.ch - 20 - (a._actionPulse || 0) * 5);
        if (api.stage) api.stage.drawCanvasOverlay(c, a, a.cw, a.ch);
        c.restore();
      }
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Itchy Outbreak!',
          detail: 'Only spritzed ' + a.zapped + ' / ' + a.cfg.goal + ' fleas — vet shampoo & baths needed!',
          fine: a.cfg.fine, fineLabel: 'Vet Spray', muddyDogs: a.cfg.muddy, rep: a.cfg.failRep,
          failRepMsg: '🦟 Flea outbreak required emergency baths!',
        });
      }
    },
  });

  // ============================================================================================
  // 26. KIBBLE SCALE WEIGH-IN (Exact Binary/Scoop Weight Math)
  // ============================================================================================
  var SCALE_CFG = {
    easy:   { goal: 4, minW: 7,  maxW: 15, scoops: [1, 2, 4, 8],         time: 19, cash: 55,  hearts: 3,  rep: 0.10, shave: 900,  fine: 25,  moodDrop: 8 },
    medium: { goal: 5, minW: 13, maxW: 31, scoops: [1, 2, 4, 8, 16],     time: 22, cash: 95,  hearts: 5,  rep: 0.16, shave: 1500, fine: 50,  moodDrop: 14 },
    hard:   { goal: 6, minW: 19, maxW: 45, scoops: [1, 2, 4, 8, 12, 20], time: 24, cash: 170, hearts: 8,  rep: 0.24, shave: 2700, fine: 85,  moodDrop: 20 },
    expert: { goal: 7, minW: 25, maxW: 57, scoops: [1, 2, 4, 8, 15, 27], time: 24, cash: 270, hearts: 13, rep: 0.34, shave: 4200, fine: 135, moodDrop: 26 },
  };

  MINIGAMES.register('treat_balance', {
    icon: '⚖️',
    title: 'Kibble Scale Weigh-In',
    warn: 'Custom diet weigh-in order in {s}…',
    start: function (diff, api) {
      var cfg = SCALE_CFG[diff.id];
      var targets = [];
      for (var i = 0; i < cfg.goal; i++) targets.push(api.randInt(cfg.minW, cfg.maxW));
      var a = {
        kind: 'treat_balance', diff: diff, cfg: cfg, targets: targets, idx: 0,
        picked: {}, timeLeft: cfg.time, maxTime: cfg.time, finished: false,
      };
      api.setActive(a);
      openModal(
        '<div class="mg-head"><span>⚖️ Kibble Scale</span>' + api.diffPill(diff) +
          '<span class="mg-score" id="mgScore">0 / ' + cfg.goal + '</span>' +
          '<span class="mg-timer" id="mgTimer">' + cfg.time.toFixed(1) + 's</span></div>' +
        '<div class="mg-tbar"><div id="mgTbarFill" style="width:100%"></div></div>' +
        '<div class="mg-cash-box" id="mgScaleBox"></div>' +
        '<div class="mg-scale-grid" id="mgScaleGrid"></div>' +
        '<p class="mg-sub">Toggle scoop weights to match the exact target ounces for ' + cfg.goal + ' bowls!</p>',
        'minigame', 'mg-card'
      );
      function curWeight() {
        var s = 0;
        cfg.scoops.forEach(function (w, i) { if (a.picked[i]) s += w; });
        return s;
      }
      function renderScale() {
        var want = a.targets[a.idx], cur = curWeight();
        var box = document.getElementById('mgScaleBox');
        if (box) {
          box.innerHTML =
            '<div class="mg-cash-row"><span>Order: <b>' + want + ' oz</b></span><span>Scale: <b style="color:' + (cur > want ? '#d9483b' : '#2e7d32') + '">' + cur + ' oz</b></span></div>' +
            '<div class="mg-math-hint">' + (cur === want ? '✅ Balanced!' : cur > want ? '⬇️ Too heavy! Tap a scoop to remove it.' : '⬆️ Add ' + (want - cur) + ' more oz') + '</div>';
        }
        var grid = document.getElementById('mgScaleGrid');
        if (grid) {
          grid.innerHTML = cfg.scoops.map(function (w, i) {
            return '<button type="button" class="wood mg-scoop-btn' + (a.picked[i] ? ' on' : '') + '" data-si="' + i + '">🥣 ' + w + ' oz</button>';
          }).join('');
          grid.querySelectorAll('[data-si]').forEach(function (btn) {
            btn.onclick = function () {
              if (!a || a.finished) return;
              if (typeof initAudio === 'function') initAudio();
              var idx = +btn.getAttribute('data-si');
              a.picked[idx] = !a.picked[idx];
              var curNow = curWeight(), wantNow = a.targets[a.idx];
              api.playNote(curNow === wantNow ? 820 : 540, 0.1, 0.18);
              if (curNow === wantNow) {
                a.idx++; a.picked = {};
                var sc = document.getElementById('mgScore');
                if (sc) sc.textContent = a.idx + ' / ' + cfg.goal;
                if (a.idx >= a.targets.length) {
                  api.finish(true, {
                    headline: 'Master Nutritionist!',
                    detail: 'Weighed all ' + cfg.goal + ' gourmet bowls to the exact ounce!',
                    cash: cfg.cash, hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave,
                    xp: 14 + cfg.hearts * 2, shortTag: 'Exact Scale!',
                  });
                  return;
                }
              }
              renderScale();
            };
          });
        }
      }
      renderScale();
    },
    tick: function (a, dt, api) {
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Portion Mix-Up!',
          detail: 'Weighed ' + a.idx + ' / ' + a.cfg.goal + ' bowls — wasted gourmet kibble!',
          fine: a.cfg.fine, fineLabel: 'Wasted Kibble', moodDrop: a.cfg.moodDrop,
          failRepMsg: '⚖️ Gourmet kibble portions were off!',
        });
      }
    },
  });

  // ============================================================================================
  // 27. KENNEL PIN CODE FLASH (Short-Term Numeric Memory Keypad)
  // ============================================================================================
  var LOCK_CFG = {
    easy:   { rounds: 3, digits: 5, flashSec: 1.65, time: 15, cash: 55,  hearts: 3,  rep: 0.10, shave: 900,  fine: 30,  patDrop: 0.20 },
    medium: { rounds: 3, digits: 6, flashSec: 1.45, time: 17, cash: 95,  hearts: 5,  rep: 0.16, shave: 1500, fine: 60,  patDrop: 0.30 },
    hard:   { rounds: 4, digits: 7, flashSec: 1.25, time: 19, cash: 170, hearts: 8,  rep: 0.24, shave: 2700, fine: 100, patDrop: 0.40 },
    expert: { rounds: 4, digits: 8, flashSec: 1.05, time: 20, cash: 275, hearts: 14, rep: 0.35, shave: 4500, fine: 155, patDrop: 0.50 },
  };

  MINIGAMES.register('gate_lock', {
    icon: '🔐',
    title: 'Kennel Pin Code Flash',
    warn: 'Kennel gate keypad reset in {s}…',
    customTimer: true,
    start: function (diff, api) {
      var cfg = LOCK_CFG[diff.id];
      var a = {
        kind: 'gate_lock', diff: diff, cfg: cfg, round: 0, code: '', typed: '',
        phase: 'show', flashT: cfg.flashSec, timeLeft: cfg.time, maxTime: cfg.time, finished: false,
      };
      api.setActive(a);
      openModal(
        '<div class="mg-head"><span>🔐 Gate Pin</span>' + api.diffPill(diff) +
          '<span class="mg-score" id="mgScore">1 / ' + cfg.rounds + '</span>' +
          '<span class="mg-timer" id="mgTimer">' + cfg.time.toFixed(1) + 's</span></div>' +
        '<div class="mg-tbar"><div id="mgTbarFill" style="width:100%"></div></div>' +
        '<div class="mg-math-box" id="mgPinBox"><div class="mg-math-q" id="mgPinDisp"></div><div class="mg-math-hint" id="mgPinHint"></div></div>' +
        '<div class="mg-pin-pad" id="mgPinPad">' +
          ['1','2','3','4','5','6','7','8','9','0'].map(function (d) { return '<button type="button" class="wood mg-pin-btn" data-pd="' + d + '">' + d + '</button>'; }).join('') +
        '</div>' +
        '<p class="mg-sub">Memorize each ' + cfg.digits + '-digit gate PIN &amp; punch it in! Fail = locksmith bill.</p>',
        'minigame', 'mg-card'
      );
      function nextCode() {
        var c = '';
        for (var i = 0; i < cfg.digits; i++) c += String(api.randInt(0, 9));
        a.code = c; a.typed = ''; a.phase = 'show'; a.flashT = cfg.flashSec;
        renderPin();
      }
      function renderPin() {
        var disp = document.getElementById('mgPinDisp'), hint = document.getElementById('mgPinHint');
        if (a.phase === 'show') {
          if (disp) disp.textContent = a.code.split('').join(' ');
          if (hint) hint.textContent = '👀 Memorize this PIN quickly!';
        } else {
          var s = '';
          for (var i = 0; i < a.code.length; i++) s += (i < a.typed.length ? a.typed[i] : '•') + (i < a.code.length - 1 ? ' ' : '');
          if (disp) disp.textContent = s;
          if (hint) hint.textContent = '🔢 Enter the ' + a.code.length + '-digit PIN!';
        }
      }
      a._renderPin = renderPin;
      nextCode();
      var pad = document.getElementById('mgPinPad');
      if (pad) {
        pad.querySelectorAll('[data-pd]').forEach(function (btn) {
          btn.onclick = function () {
            if (!a || a.finished || a.phase !== 'input') return;
            if (typeof initAudio === 'function') initAudio();
            var d = btn.getAttribute('data-pd');
            var expect = a.code[a.typed.length];
            if (d === expect) {
              a.typed += d;
              api.playNote(560 + a.typed.length * 60, 0.08, 0.18);
              if (a.typed.length >= a.code.length) {
                a.round++;
                if (a.round >= cfg.rounds) {
                  api.finish(true, {
                    headline: 'Gates Unlocked!',
                    detail: 'Entered all ' + cfg.rounds + ' kennel security codes flawlessly!',
                    cash: cfg.cash, hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave,
                    xp: 14 + cfg.hearts * 2, shortTag: 'Security Pro!',
                  });
                  return;
                }
                var sc = document.getElementById('mgScore');
                if (sc) sc.textContent = (a.round + 1) + ' / ' + cfg.rounds;
                nextCode(); return;
              }
              renderPin();
            } else {
              a.timeLeft = Math.max(0.2, a.timeLeft - 2.0);
              if (typeof sfx === 'function') sfx('error');
              shakeEl('mgPinBox');
              a.phase = 'show'; a.flashT = 1.1; a.typed = ''; renderPin();
            }
          };
        });
      }
    },
    tick: function (a, dt, api) {
      if (a.phase === 'show') {
        a.flashT -= dt;
        if (a.flashT <= 0) { a.phase = 'input'; if (a._renderPin) a._renderPin(); }
        return;
      }
      a.timeLeft -= dt;
      api.updateTimerBar();
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Locked Out!',
          detail: 'Gate keypad timed out — had to call the locksmith while owners waited!',
          fine: a.cfg.fine, fineLabel: 'Locksmith', patienceDrop: a.cfg.patDrop,
          failRepMsg: '🔐 Kennel gate lockout delayed customers!',
        });
      }
    },
  });

  // ============================================================================================
  // 28. TREAT BOX STACKER (Oscillating Timing Tower)
  // ============================================================================================
  var TOWER_CFG = {
    easy:   { goal: 7,  time: 18, baseW: 110, spd: 155, cash: 55,  hearts: 3,  rep: 0.10, shave: 900,  fine: 25,  poops: 1 },
    medium: { goal: 9,  time: 20, baseW: 96,  spd: 195, cash: 95,  hearts: 5,  rep: 0.16, shave: 1500, fine: 50,  poops: 2 },
    hard:   { goal: 11, time: 21, baseW: 84,  spd: 235, cash: 170, hearts: 8,  rep: 0.24, shave: 2700, fine: 85,  poops: 3 },
    expert: { goal: 13, time: 21, baseW: 72,  spd: 275, cash: 270, hearts: 13, rep: 0.34, shave: 4200, fine: 135, poops: 4 },
  };

  MINIGAMES.register('toy_tower', {
    icon: '🗼',
    title: 'Treat Box Stacker',
    warn: 'Stack the delivery boxes in {s}…',
    start: function (diff, api) {
      var cfg = TOWER_CFG[diff.id], CW = 320, CH = 210;
      var a = {
        kind: 'toy_tower', diff: diff, cfg: cfg, cw: CW, ch: CH,
        stack: [{ x: (CW - cfg.baseW) / 2, w: cfg.baseW }],
        curX: 20, curW: cfg.baseW, dir: 1,
        timeLeft: cfg.time, maxTime: cfg.time, finished: false,
      };
      api.setActive(a);
      openModal(
        '<div class="mg-head"><span>🗼 Box Stacker</span>' + api.diffPill(diff) +
          '<span class="mg-score" id="mgScore">0 / ' + cfg.goal + '</span>' +
          '<span class="mg-timer" id="mgTimer">' + cfg.time.toFixed(1) + 's</span></div>' +
        '<div class="mg-tbar"><div id="mgTbarFill" style="width:100%"></div></div>' +
        '<div class="mg-photo-wrap"><canvas id="mgCanvas" width="' + (CW * 2) + '" height="' + (CH * 2) + '" style="width:' + CW + 'px;height:' + CH + 'px;touch-action:none"></canvas></div>' +
        '<button type="button" id="mgDropBtn" class="primary big mg-snip-btn">📦 DROP BOX!</button>' +
        '<p class="mg-sub">Stack ' + cfg.goal + ' supply boxes neatly! Missing the stack topples the boxes!</p>',
        'minigame', 'mg-card'
      );
      function dropBox() {
        if (!a || a.finished) return;
        if (typeof initAudio === 'function') initAudio();
        var top = a.stack[a.stack.length - 1];
        var left = Math.max(a.curX, top.x), right = Math.min(a.curX + a.curW, top.x + top.w);
        var overlap = right - left;
        if (overlap < 12) {
          api.finish(false, {
            headline: 'Tower Toppled!',
            detail: 'Supply boxes crashed to the floor — damaged stock & spilled kibble!',
            fine: cfg.fine, fineLabel: 'Damaged Stock', spawnPoops: cfg.poops,
            failRepMsg: '🗼 Delivery stack toppled!',
          });
          return;
        }
        a.stack.push({ x: left, w: overlap });
        a.curW = overlap;
        var built = a.stack.length - 1;
        api.playNote(520 + built * 50, 0.11, 0.2);
        var sc = document.getElementById('mgScore');
        if (sc) sc.textContent = built + ' / ' + cfg.goal;
        if (built >= cfg.goal) {
          api.finish(true, {
            headline: 'Sky-High Stack!',
            detail: 'Stacked all ' + cfg.goal + ' supply crates without a single crash!',
            cash: cfg.cash, hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave,
            xp: 14 + cfg.hearts * 2, shortTag: 'Box Stacker!',
          });
        }
      }
      var db = document.getElementById('mgDropBtn'), cv = document.getElementById('mgCanvas');
      if (db) db.addEventListener('pointerdown', dropBox);
      if (cv) cv.addEventListener('pointerdown', dropBox);
    },
    tick: function (a, dt, api) {
      var spd = a.cfg.spd * (1 + (a.stack.length - 1) * 0.06);
      a.curX += a.dir * spd * dt;
      if (a.curX <= 8) { a.curX = 8; a.dir = 1; }
      if (a.curX + a.curW >= a.cw - 8) { a.curX = a.cw - 8 - a.curW; a.dir = -1; }
      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var c = cv.getContext('2d'), bh = 16, t = a._animT || 0;
        c.save(); c.scale(2, 2);
        var bg = c.createLinearGradient(0, 0, 0, a.ch);
        bg.addColorStop(0, '#d8f0ff'); bg.addColorStop(1, '#fff5dc');
        c.fillStyle = bg; c.fillRect(0, 0, a.cw, a.ch);
        c.fillStyle = '#8d6e63'; c.fillRect(0, a.ch - 14, a.cw, 14);
        var cols = ['#d49450', '#c48342', '#e0a55e', '#b87638'];
        a.stack.forEach(function (b, idx) {
          var y = a.ch - 14 - (idx + 1) * bh;
          c.fillStyle = cols[idx % cols.length]; c.fillRect(b.x, y, b.w, bh - 1);
          c.strokeStyle = '#3b2a20'; c.lineWidth = 1.6; c.strokeRect(b.x, y, b.w, bh - 1);
        });
        var cy = Math.max(18, a.ch - 14 - (a.stack.length + 1) * bh);
        // Overhead crane cable holding the moving box
        var midX = a.curX + a.curW / 2;
        c.strokeStyle = '#546e7a'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(midX, 0); c.lineTo(midX, cy); c.stroke();
        c.fillStyle = '#f2c14e'; c.fillRect(a.curX, cy, a.curW, bh - 1);
        c.strokeStyle = '#3b2a20'; c.lineWidth = 1.8; c.strokeRect(a.curX, cy, a.curW, bh - 1);
        c.font = '22px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('🐕‍🦺', 26, a.ch - 26 - Math.abs(Math.sin(t * 5)) * 3);
        if (api.stage) api.stage.drawCanvasOverlay(c, a, a.cw, a.ch);
        c.restore();
      }
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Unloading Delayed!',
          detail: 'Stacked ' + (a.stack.length - 1) + ' / ' + a.cfg.goal + ' boxes before the delivery van left!',
          fine: a.cfg.fine, fineLabel: 'Late Fee', spawnPoops: a.cfg.poops,
          failRepMsg: '🗼 Delivery boxes left scattered!',
        });
      }
    },
  });

  // ============================================================================================
  // 29. PUP CHECKUP TRIAGE (Symptom-to-Remedy Matching)
  // ============================================================================================
  var TRIAGE_CASES = [
    { id: 'water',  sym: '🥵 Panting & Overheated', rem: '💧 Cold Water' },
    { id: 'bath',   sym: '🟤 Covered in Mud',       rem: '🛁 Warm Bath' },
    { id: 'nap',    sym: '🥱 Sleepy & Yawning',     rem: '🛏️ Cozy Nap' },
    { id: 'cuddle', sym: '🥺 Nervous & Shivering',  rem: '❤️ Gentle Hug' },
    { id: 'food',   sym: '🤤 Rumbling Tummy',       rem: '🍖 Kibble Bowl' },
    { id: 'play',   sym: '⚡ Hyper Zoomies!',       rem: '🎾 Fetch Ball' },
  ];
  var TRIAGE_CFG = {
    easy:   { goal: 7,  time: 15,   pen: 2.0, cash: 50,  hearts: 3,  rep: 0.10, shave: 900,  fine: 25,  moodDrop: 10, failRep: -0.08 },
    medium: { goal: 10, time: 17,   pen: 2.5, cash: 95,  hearts: 5,  rep: 0.15, shave: 1500, fine: 50,  moodDrop: 16, failRep: -0.14 },
    hard:   { goal: 13, time: 17,   pen: 3.0, cash: 165, hearts: 8,  rep: 0.22, shave: 2700, fine: 85,  moodDrop: 24, failRep: -0.22 },
    expert: { goal: 17, time: 16.5, pen: 3.5, cash: 265, hearts: 13, rep: 0.34, shave: 4200, fine: 135, moodDrop: 30, failRep: -0.32 },
  };

  MINIGAMES.register('mood_doctor', {
    icon: '🩺',
    title: 'Pup Checkup Triage',
    warn: 'Wellness checkup line forming in {s}…',
    start: function (diff, api) {
      var cfg = TRIAGE_CFG[diff.id];
      var queue = [];
      for (var i = 0; i < cfg.goal; i++) queue.push(api.pickOne(TRIAGE_CASES));
      var a = { kind: 'mood_doctor', diff: diff, cfg: cfg, queue: queue, idx: 0, wrong: 0, timeLeft: cfg.time, maxTime: cfg.time, finished: false };
      api.setActive(a);
      openModal(
        '<div class="mg-head"><span>🩺 Pup Triage</span>' + api.diffPill(diff) +
          '<span class="mg-score" id="mgScore">0 / ' + cfg.goal + '</span>' +
          '<span class="mg-timer" id="mgTimer">' + cfg.time.toFixed(1) + 's</span></div>' +
        '<div class="mg-tbar"><div id="mgTbarFill" style="width:100%"></div></div>' +
        '<div class="mg-sort-card" id="mgDocCard"><div class="mg-doc-sym" id="mgDocSym"></div><div class="mg-sort-tip">Pick the best remedy right away!</div></div>' +
        '<div class="mg-order-grid" id="mgDocGrid">' +
          TRIAGE_CASES.map(function (c) { return '<button type="button" class="wood mg-kit-btn" data-rem="' + c.id + '"><b>' + c.rem + '</b></button>'; }).join('') +
        '</div>' +
        '<p class="mg-sub">Treat all ' + cfg.goal + ' pups! Wrong care: −' + cfg.pen.toFixed(1) + 's. Fail = vet fee &amp; mood drop.</p>',
        'minigame', 'mg-card'
      );
      function renderSym() {
        var el = document.getElementById('mgDocSym');
        if (el && a.queue[a.idx]) el.textContent = a.queue[a.idx].sym;
      }
      renderSym();
      var grid = document.getElementById('mgDocGrid');
      if (grid) {
        grid.querySelectorAll('[data-rem]').forEach(function (btn) {
          btn.onclick = function () {
            if (!a || a.finished) return;
            if (typeof initAudio === 'function') initAudio();
            if (btn.getAttribute('data-rem') === a.queue[a.idx].id) {
              api.playNote(640 + a.idx * 40, 0.1, 0.2);
              a.idx++;
              var sc = document.getElementById('mgScore');
              if (sc) sc.textContent = a.idx + ' / ' + cfg.goal;
              if (a.idx >= a.queue.length) {
                api.finish(true, {
                  headline: 'Top Pup Medic!',
                  detail: 'Cared for all ' + cfg.goal + ' checkup pups with ' + a.timeLeft.toFixed(1) + 's left!',
                  cash: cfg.cash + (a.wrong === 0 ? 15 : 0), hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave,
                  xp: 14 + cfg.hearts * 2, shortTag: 'Pup Medic!',
                });
              } else renderSym();
            } else {
              a.wrong++; a.timeLeft = Math.max(0.2, a.timeLeft - cfg.pen);
              if (typeof sfx === 'function') sfx('error');
              shakeEl('mgDocCard');
            }
          };
        });
      }
    },
    tick: function (a, dt, api) {
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Checkup Backed Up!',
          detail: 'Treated ' + a.idx + ' / ' + a.cfg.goal + ' pups — needed an on-call vet!',
          fine: a.cfg.fine, fineLabel: 'Vet Fee', moodDrop: a.cfg.moodDrop, rep: a.cfg.failRep,
          failRepMsg: '🩺 Wellness triage fell behind!',
        });
      }
    },
  });

  // ============================================================================================
  // 30. GOLDEN FRISBEE REFLEX (Wait-for-GREEN Reaction Speed Test!)
  // ============================================================================================
  var DRAW_CFG = {
    easy:   { goal: 4, winSec: 0.58, cash: 55,  hearts: 3,  rep: 0.10, shave: 900,  failRep: -0.10, loseHearts: 1, moodDrop: 8 },
    medium: { goal: 5, winSec: 0.44, cash: 95,  hearts: 5,  rep: 0.16, shave: 1500, failRep: -0.18, loseHearts: 2, moodDrop: 12 },
    hard:   { goal: 6, winSec: 0.33, cash: 170, hearts: 8,  rep: 0.24, shave: 2700, failRep: -0.28, loseHearts: 3, moodDrop: 18 },
    expert: { goal: 7, winSec: 0.26, cash: 275, hearts: 14, rep: 0.35, shave: 4500, failRep: -0.38, loseHearts: 4, moodDrop: 24 },
  };

  MINIGAMES.register('quick_draw', {
    icon: '⚡',
    title: 'Golden Frisbee Reflex',
    warn: 'Golden Frisbee reflex catch in {s}…',
    customTimer: true,
    start: function (diff, api) {
      var cfg = DRAW_CFG[diff.id];
      var a = {
        kind: 'quick_draw', diff: diff, cfg: cfg, catches: 0,
        phase: 'wait', waitT: api.randRange(1.2, 2.6),
        timeLeft: cfg.winSec, maxTime: cfg.winSec, finished: false,
      };
      api.setActive(a);
      openModal(
        '<div class="mg-head"><span>⚡ Frisbee Reflex</span>' + api.diffPill(diff) +
          '<span class="mg-score" id="mgScore">0 / ' + cfg.goal + '</span>' +
          '<span class="mg-timer" id="mgTimer">' + cfg.winSec.toFixed(2) + 's</span></div>' +
        '<div class="mg-tbar"><div id="mgTbarFill" style="width:100%"></div></div>' +
        '<button type="button" id="mgDrawPad" class="mg-draw-pad wait">' +
          '<span class="mg-draw-ico" id="mgDrawIco">🔴</span>' +
          '<b id="mgDrawTxt">WAIT FOR THE THROW…</b>' +
        '</button>' +
        '<p class="mg-sub">Hold still on RED, then tap the instant it turns GREEN 🥏 (' + cfg.winSec.toFixed(2) + 's window)!</p>',
        'minigame', 'mg-card'
      );
      function setPad(state) {
        var p = document.getElementById('mgDrawPad'), ico = document.getElementById('mgDrawIco'), txt = document.getElementById('mgDrawTxt');
        if (!p) return;
        p.classList.toggle('wait', state === 'wait');
        p.classList.toggle('go', state === 'go');
        if (ico) ico.textContent = state === 'go' ? '🥏' : '🔴';
        if (txt) txt.textContent = state === 'go' ? 'CATCH NOW!!' : 'WAIT FOR THE THROW…';
      }
      a._setPad = setPad;
      var pad = document.getElementById('mgDrawPad');
      if (pad) {
        pad.addEventListener('pointerdown', function () {
          if (!a || a.finished) return;
          if (typeof initAudio === 'function') initAudio();
          if (a.phase === 'wait') {
            api.finish(false, {
              headline: 'False Start!',
              detail: 'Jumped too early before the Golden Frisbee was thrown!',
              rep: cfg.failRep, loseHearts: cfg.loseHearts, moodDrop: cfg.moodDrop,
              failRepMsg: '⚡ Jumped the gun on Golden Frisbee!',
            });
            return;
          }
          a.catches++;
          api.playNote(780 + a.catches * 65, 0.14, 0.24);
          var sc = document.getElementById('mgScore');
          if (sc) sc.textContent = a.catches + ' / ' + cfg.goal;
          if (a.catches >= cfg.goal) {
            api.finish(true, {
              headline: 'Lightning Paws!',
              detail: 'Snagged all ' + cfg.goal + ' Golden Frisbees mid-air!',
              cash: cfg.cash, hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave,
              xp: 15 + cfg.hearts * 2, shortTag: 'Quick Draw!',
            });
          } else {
            a.phase = 'wait'; a.waitT = api.randRange(1.0, 2.5);
            a.timeLeft = cfg.winSec; a.maxTime = cfg.winSec;
            setPad('wait'); api.updateTimerBar();
          }
        });
      }
    },
    tick: function (a, dt, api) {
      if (a.phase === 'wait') {
        a.waitT -= dt;
        if (a.waitT <= 0) {
          a.phase = 'go'; a.timeLeft = a.cfg.winSec; a.maxTime = a.cfg.winSec;
          if (a._setPad) a._setPad('go');
          api.playNote(920, 0.1, 0.22);
          api.updateTimerBar();
        }
        return;
      }
      a.timeLeft -= dt;
      api.updateTimerBar();
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Frisbee Whiffed!',
          detail: 'Caught ' + a.catches + ' / ' + a.cfg.goal + ' — too slow on the Golden Frisbee!',
          rep: a.cfg.failRep, loseHearts: a.cfg.loseHearts, moodDrop: a.cfg.moodDrop,
          failRepMsg: '⚡ Missed the Golden Frisbee catch!',
        });
      }
    },
  });

  // ============================================================================================
  // 31. MAMA'S VEGGIE CHOP (Dual-Knife Alternating LEFT ↔ RIGHT Quick-Chop Canvas!)
  // ============================================================================================
  var MAMA_CHOP_CFG = {
    easy:   { goal: 16, time: 14,   boneEvery: 3.1,  boneDur: 0.95, pen: 2.0, cash: 60,  hearts: 3,  rep: 0.11, shave: 900,  fine: 25,  failRep: -0.10, moodDrop: 8 },
    medium: { goal: 22, time: 14,   boneEvery: 2.4,  boneDur: 1.00, pen: 2.4, cash: 100, hearts: 5,  rep: 0.17, shave: 1500, fine: 50,  failRep: -0.18, moodDrop: 12 },
    hard:   { goal: 28, time: 14,   boneEvery: 1.9,  boneDur: 1.05, pen: 2.8, cash: 175, hearts: 8,  rep: 0.25, shave: 2700, fine: 85,  failRep: -0.26, moodDrop: 16 },
    expert: { goal: 34, time: 13.5, boneEvery: 1.5,  boneDur: 1.10, pen: 3.2, cash: 280, hearts: 14, rep: 0.35, shave: 4500, fine: 135, failRep: -0.36, moodDrop: 22 },
  };
  var CHOP_VEGGIES = [
    { ico: '🥕', name: 'Crunchy Carrot', col: '#ff8a2b' },
    { ico: '🎃', name: 'Sweet Pumpkin',  col: '#e87a1e' },
    { ico: '🍠', name: 'Golden Yam',     col: '#c4587e' },
    { ico: '🍎', name: 'Crisp Apple',    col: '#e54d42' },
  ];

  MINIGAMES.register('mama_chop', {
    icon: '🔪',
    title: 'Mama\'s Veggie Chop',
    warn: '👩‍🍳 Cooking Mama: Dual-Knife L/R Chop in {s}…',
    area: 'kitchen',
    start: function (diff, api) {
      var cfg = MAMA_CHOP_CFG[diff.id], CW = 336, CH = 166;
      var a = {
        kind: 'mama_chop', diff: diff, cfg: cfg, cw: CW, ch: CH,
        chops: 0, nextSide: 'L', lSwing: 0, rSwing: 0,
        hazard: false, hazT: cfg.boneEvery * 0.85, vegIdx: 0, slices: [], fx: [],
        timeLeft: cfg.time, maxTime: cfg.time, finished: false,
      };
      api.setActive(a);
      openModal(
        '<div class="mg-head"><span>👩‍🍳 Mama\'s Veggie Chop</span>' + api.diffPill(diff) +
          '<span class="mg-score" id="mgScore">0 / ' + cfg.goal + '</span>' +
          '<span class="mg-timer" id="mgTimer">' + cfg.time.toFixed(1) + 's</span></div>' +
        '<div class="mg-tbar"><div id="mgTbarFill" style="width:100%"></div></div>' +
        '<div class="mg-photo-wrap"><canvas id="mgCanvas" width="' + (CW * 2) + '" height="' + (CH * 2) + '" style="width:' + CW + 'px;height:' + CH + 'px;touch-action:none"></canvas></div>' +
        '<div class="mg-sort-btns">' +
          '<button type="button" id="mgChopL" class="mg-sort-btn safe">🔪 LEFT CUT</button>' +
          '<button type="button" id="mgChopR" class="mg-sort-btn" style="background:linear-gradient(#f2a93b,#c96e14)!important">🔪 RIGHT CUT</button>' +
        '</div>' +
        '<p class="mg-sub">Rapidly alternate tapping LEFT ↔ RIGHT sides to julienne veggies! STOP when 🐾 Puppy Paw reaches in (−' + cfg.pen.toFixed(1) + 's)!</p>',
        'minigame', 'mg-card'
      );
      function updateGlow() {
        var bL = document.getElementById('mgChopL'), bR = document.getElementById('mgChopR');
        if (bL) bL.style.opacity = (!a.hazard && a.nextSide === 'L') ? '1' : '0.52';
        if (bR) bR.style.opacity = (!a.hazard && a.nextSide === 'R') ? '1' : '0.52';
      }
      a._updateGlow = updateGlow;
      updateGlow();
      function doChop(side) {
        if (!a || a.finished) return;
        if (typeof initAudio === 'function') initAudio();
        if (a.hazard) {
          a.timeLeft = Math.max(0.2, a.timeLeft - cfg.pen);
          a.fx.push({ x: a.cw / 2, y: 74, text: '🐾 PAW! −' + cfg.pen.toFixed(1) + 's', col: '#ff7b72', life: 0.75 });
          if (typeof sfx === 'function') sfx('error');
          return;
        }
        if (side !== a.nextSide) {
          a.fx.push({ x: side === 'L' ? 84 : a.cw - 84, y: 60, text: 'SWITCH SIDE ↔!', col: '#ffd54f', life: 0.5 });
          if (typeof sfx === 'function') sfx('error');
          return;
        }
        a.chops++;
        a.nextSide = side === 'L' ? 'R' : 'L';
        if (side === 'L') a.lSwing = 1.0; else a.rSwing = 1.0;
        api.playNote(520 + (a.chops % 8) * 45, 0.06, 0.22);
        var vi = CHOP_VEGGIES[a.vegIdx % CHOP_VEGGIES.length];
        a.slices.push({
          x: a.cw / 2 + (side === 'L' ? -18 : 18), y: 102,
          vx: (side === 'L' ? -1 : 1) * api.randRange(65, 130),
          vy: -api.randRange(95, 145), col: vi.col, rot: 0, life: 0.7,
        });
        if (a.chops % 4 === 0) a.vegIdx = (a.vegIdx + 1) % CHOP_VEGGIES.length;
        var sc = document.getElementById('mgScore');
        if (sc) sc.textContent = a.chops + ' / ' + cfg.goal;
        updateGlow();
        if (a.chops >= cfg.goal) {
          api.finish(true, {
            headline: 'Even Better Than Mama!',
            detail: 'Mastered dual-knife L/R chopping for all ' + cfg.goal + ' veggie portions!',
            cash: cfg.cash, hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave,
            xp: 16 + cfg.hearts * 2, shortTag: 'Mama Chop!',
          });
        }
      }
      var bL = document.getElementById('mgChopL'), bR = document.getElementById('mgChopR'), cv = document.getElementById('mgCanvas');
      if (bL) bL.addEventListener('pointerdown', function () { doChop('L'); });
      if (bR) bR.addEventListener('pointerdown', function () { doChop('R'); });
      if (cv) cv.addEventListener('pointerdown', function (ev) {
        var r = cv.getBoundingClientRect();
        var px = (ev.clientX - r.left) * (a.cw / r.width);
        doChop(px < a.cw / 2 ? 'L' : 'R');
      });
    },
    tick: function (a, dt, api) {
      if (a.lSwing > 0) a.lSwing = Math.max(0, a.lSwing - dt * 5.2);
      if (a.rSwing > 0) a.rSwing = Math.max(0, a.rSwing - dt * 5.2);
      a.hazT -= dt;
      if (a.hazT <= 0) {
        a.hazard = !a.hazard;
        a.hazT = a.hazard ? a.cfg.boneDur : a.cfg.boneEvery * api.randRange(0.75, 1.2);
        if (a._updateGlow) a._updateGlow();
      }
      for (var i = a.slices.length - 1; i >= 0; i--) {
        var s = a.slices[i];
        s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 320 * dt; s.rot += 10 * dt; s.life -= dt;
        if (s.life <= 0) a.slices.splice(i, 1);
      }
      for (var j = a.fx.length - 1; j >= 0; j--) { a.fx[j].y -= 24 * dt; a.fx[j].life -= dt; if (a.fx[j].life <= 0) a.fx.splice(j, 1); }

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var c = cv.getContext('2d'), t = a._animT || 0;
        var vi = CHOP_VEGGIES[a.vegIdx % CHOP_VEGGIES.length];
        c.save(); c.scale(2, 2);
        // Kitchen counter backdrop
        var bg = c.createLinearGradient(0, 0, 0, a.ch);
        bg.addColorStop(0, '#fff2dc'); bg.addColorStop(0.54, '#f8d5b2'); bg.addColorStop(0.55, '#b87b48'); bg.addColorStop(1, '#8c582e');
        c.fillStyle = bg; c.fillRect(0, 0, a.cw, a.ch);
        // Glowing left / right tap zone highlights
        if (!a.hazard) {
          c.fillStyle = 'rgba(255,224,70,0.22)';
          c.fillRect(a.nextSide === 'L' ? 0 : a.cw / 2, 0, a.cw / 2, a.ch);
        }
        // Cooking Mama watching at top-left & prep bowl at top-right
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffffff';
        c.font = '32px sans-serif'; c.fillText('👩‍🍳', 36, 46 - Math.abs(Math.sin(t * 5)) * 3);
        c.font = '28px sans-serif'; c.fillText('🥗', a.cw - 36, 50);

        // Wooden butcher block
        c.fillStyle = a.hazard ? '#f7b2a8' : '#e6be8a';
        c.strokeStyle = a.hazard ? '#c62828' : '#4a301c'; c.lineWidth = 2.5;
        c.fillRect(58, 92, a.cw - 116, 56); c.strokeRect(58, 92, a.cw - 116, 56);

        // Veggie or Puppy Paw Hazard
        c.fillStyle = '#ffffff';
        if (a.hazard) {
          c.font = '44px sans-serif'; c.fillText('🐾', a.cw / 2, 114 + Math.sin(t * 18) * 3);
          c.fillStyle = '#d32f2f'; c.fillRect(68, 16, a.cw - 136, 26);
          c.fillStyle = '#fff'; c.font = 'bold 12px sans-serif';
          c.fillText('🛑 STOP! PUPPY PAW!', a.cw / 2, 29);
        } else {
          // Animated veggie on cutting board + glowing L/R cut guide lines
          c.font = '46px sans-serif'; c.fillText(vi.ico, a.cw / 2, 114);
          var cutX = a.nextSide === 'L' ? a.cw / 2 - 22 : a.cw / 2 + 22;
          c.strokeStyle = '#ffeb3b'; c.lineWidth = 3; c.setLineDash([5, 3]);
          c.beginPath(); c.moveTo(cutX, 82); c.lineTo(cutX, 146); c.stroke(); c.setLineDash([]);
          c.fillStyle = '#3b2a20'; c.font = 'bold 12px sans-serif';
          c.fillText(a.nextSide === 'L' ? '⬅️ SLICE LEFT!' : 'SLICE RIGHT! ➡️', a.cw / 2, 28);
        }

        // Dual animated knives (Left & Right)
        c.save(); c.translate(a.cw / 2 - 44, 88 + a.lSwing * 28); c.rotate(-0.5 + a.lSwing * 1.1);
        c.fillStyle = '#ffffff'; c.font = '32px sans-serif'; c.fillText('🔪', 0, 0); c.restore();
        c.save(); c.translate(a.cw / 2 + 44, 88 + a.rSwing * 28); c.scale(-1, 1); c.rotate(-0.5 + a.rSwing * 1.1);
        c.fillStyle = '#ffffff'; c.font = '32px sans-serif'; c.fillText('🔪', 0, 0); c.restore();

        // Flying diced veggie cubes!
        a.slices.forEach(function (s) {
          c.save(); c.translate(s.x, s.y); c.rotate(s.rot);
          c.fillStyle = s.col; c.fillRect(-6, -4, 12, 8);
          c.strokeStyle = '#3b2a20'; c.lineWidth = 1.2; c.strokeRect(-6, -4, 12, 8);
          c.restore();
        });
        a.fx.forEach(function (f) {
          c.save(); c.globalAlpha = Math.max(0, Math.min(1, f.life * 1.5));
          c.font = 'bold 13px sans-serif'; c.lineWidth = 3; c.strokeStyle = '#2a1a10';
          c.strokeText(f.text, f.x, f.y); c.fillStyle = f.col; c.fillText(f.text, f.x, f.y);
          c.restore();
        });
        if (api.stage) api.stage.drawCanvasOverlay(c, a, a.cw, a.ch);
        c.restore();
      }
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Oh No! Mama Is Worried!',
          detail: 'Only chopped ' + a.chops + ' / ' + a.cfg.goal + ' portions before dinner rush!',
          fine: a.cfg.fine, fineLabel: 'Takeout Kibble', moodDrop: a.cfg.moodDrop, rep: a.cfg.failRep,
          failRepMsg: '🔪 Kitchen veggie prep fell behind!',
        });
      }
    },
  });

  // ============================================================================================
  // 32. MAMA'S SIMMER & STIR (Cooking Mama Kitchen — Circular Finger-Stirring Stockpot Canvas!)
  // ============================================================================================
  var MAMA_STIR_CFG = {
    easy:   { holdReq: 5.2, time: 14.0, zoneW: 28, coolSpd: 28, stirBoost: 15, driftSpd: 1.15, cash: 60,  hearts: 3,  rep: 0.11, shave: 900,  fine: 25,  failRep: -0.10, moodDrop: 8 },
    medium: { holdReq: 6.2, time: 14.5, zoneW: 22, coolSpd: 35, stirBoost: 14, driftSpd: 1.60, cash: 100, hearts: 5,  rep: 0.17, shave: 1500, fine: 50,  failRep: -0.18, moodDrop: 12 },
    hard:   { holdReq: 7.2, time: 15.0, zoneW: 17, coolSpd: 42, stirBoost: 13, driftSpd: 2.05, cash: 175, hearts: 8,  rep: 0.25, shave: 2700, fine: 85,  failRep: -0.26, moodDrop: 16 },
    expert: { holdReq: 8.0, time: 15.0, zoneW: 14, coolSpd: 48, stirBoost: 13, driftSpd: 2.50, cash: 280, hearts: 14, rep: 0.35, shave: 4500, fine: 135, failRep: -0.36, moodDrop: 22 },
  };

  MINIGAMES.register('mama_stir', {
    icon: '🍲',
    title: 'Mama\'s Simmer & Stir',
    warn: '👩‍🍳 Cooking Mama: Simmer & Stir in {s}…',
    area: 'kitchen',
    start: function (diff, api) {
      var cfg = MAMA_STIR_CFG[diff.id];
      var CW = 336, CH = 196;
      var veggies = [
        { ico: '🥕', r: 28, a: 0.4 }, { ico: '🥩', r: 44, a: 1.7 },
        { ico: '🥔', r: 34, a: 3.1 }, { ico: '🥦', r: 46, a: 4.5 },
        { ico: '🌽', r: 24, a: 5.4 },
      ];
      var a = {
        kind: 'mama_stir', diff: diff, cfg: cfg, cw: CW, ch: CH,
        potX: 122, potY: 98, potR: 72,
        heat: 52, zoneC: 54, holdT: 0, phaseT: 0,
        ladleAng: 0, swirlVel: 0, stirring: false, lastAng: null, stirAcc: 0,
        veggies: veggies, bubbles: [], noteCd: 0,
        timeLeft: cfg.time, maxTime: cfg.time, finished: false,
      };
      api.setActive(a);
      openModal(
        '<div class="mg-head"><span>🍲 Mama\'s Simmer &amp; Stir</span>' + api.diffPill(diff) +
          '<span class="mg-score" id="mgScore">0%</span>' +
          '<span class="mg-timer" id="mgTimer">' + cfg.time.toFixed(1) + 's</span></div>' +
        '<div class="mg-tbar"><div id="mgTbarFill" style="width:100%"></div></div>' +
        '<div class="mg-trick-status" id="mgStirStatus">🥄 Drag in circles inside the pot to simmer!</div>' +
        '<div class="mg-photo-wrap"><canvas id="mgCanvas" width="' + (CW * 2) + '" height="' + (CH * 2) + '" style="width:' + CW + 'px;height:' + CH + 'px;touch-action:none"></canvas></div>' +
        '<p class="mg-sub"><b>Swirl your finger in circles</b> inside the bubbling pot to raise heat &amp; hold the marker inside the golden simmer band!</p>',
        'minigame', 'mg-card'
      );
      var cv = document.getElementById('mgCanvas');
      if (cv) {
        function getPt(ev) {
          var rect = cv.getBoundingClientRect();
          return { x: (ev.clientX - rect.left) * (CW / rect.width), y: (ev.clientY - rect.top) * (CH / rect.height) };
        }
        cv.addEventListener('pointerdown', function (ev) {
          if (!a || a.finished) return;
          if (typeof initAudio === 'function') initAudio();
          var p = getPt(ev);
          a.stirring = true;
          a.lastAng = Math.atan2(p.y - a.potY, p.x - a.potX);
          a.ladleAng = a.lastAng;
          try { cv.setPointerCapture(ev.pointerId); } catch (e) {}
        });
        cv.addEventListener('pointermove', function (ev) {
          if (!a || a.finished || !a.stirring) return;
          var p = getPt(ev);
          var dist = Math.hypot(p.x - a.potX, p.y - a.potY);
          if (dist < 10) return;
          var ang = Math.atan2(p.y - a.potY, p.x - a.potX);
          if (a.lastAng !== null) {
            var da = ang - a.lastAng;
            while (da > Math.PI) da -= Math.PI * 2;
            while (da < -Math.PI) da += Math.PI * 2;
            var mag = Math.min(0.65, Math.abs(da));
            if (mag > 0.015) {
              a.ladleAng = ang;
              a.swirlVel = Math.max(-8, Math.min(8, a.swirlVel * 0.65 + (da >= 0 ? 1 : -1) * mag * 14));
              a.heat = Math.min(98, a.heat + mag * cfg.stirBoost * 1.15);
              a.stirAcc += mag;
              if (a.bubbles.length < 24 && Math.random() < 0.45) {
                var br = api.randRange(12, a.potR - 14);
                var ba = ang + api.randRange(-0.8, 0.8);
                a.bubbles.push({ x: a.potX + Math.cos(ba) * br, y: a.potY + Math.sin(ba) * br, r: api.randRange(3, 7), life: 0.65 });
              }
              if (a.stirAcc >= 1.35 && a.noteCd <= 0) {
                a.stirAcc = 0; a.noteCd = 0.22;
                api.playNote(460 + Math.round(a.heat * 3.2), 0.07, 0.16);
              }
            }
          }
          a.lastAng = ang;
        });
        function endStir() { a.stirring = false; a.lastAng = null; }
        cv.addEventListener('pointerup', endStir);
        cv.addEventListener('pointercancel', endStir);
      }
    },
    tick: function (a, dt, api) {
      var cfg = a.cfg;
      a.noteCd = Math.max(0, a.noteCd - dt);
      a.phaseT += dt * cfg.driftSpd;
      a.zoneC = 52 + Math.sin(a.phaseT) * 22;
      a.heat = Math.max(2, a.heat - cfg.coolSpd * dt);
      a.swirlVel *= Math.pow(0.08, dt);
      a.veggies.forEach(function (v) { v.a += (0.55 + a.swirlVel * 0.45) * dt; });
      if (Math.random() < dt * (2.5 + a.heat * 0.08) && a.bubbles.length < 26) {
        var br = api.randRange(8, a.potR - 14), ba = api.randRange(0, Math.PI * 2);
        a.bubbles.push({ x: a.potX + Math.cos(ba) * br, y: a.potY + Math.sin(ba) * br, r: api.randRange(2.5, 6), life: 0.7 });
      }
      for (var bi = a.bubbles.length - 1; bi >= 0; bi--) {
        a.bubbles[bi].life -= dt;
        a.bubbles[bi].r += dt * 4;
        if (a.bubbles[bi].life <= 0) a.bubbles.splice(bi, 1);
      }

      var z0 = a.zoneC - cfg.zoneW / 2, z1 = a.zoneC + cfg.zoneW / 2;
      var inZone = a.heat >= z0 && a.heat <= z1;
      if (inZone) a.holdT = Math.min(cfg.holdReq, a.holdT + dt);

      var pct = Math.min(100, Math.round((a.holdT / cfg.holdReq) * 100));
      var scEl = document.getElementById('mgScore'), stEl = document.getElementById('mgStirStatus');
      if (scEl) scEl.textContent = pct + '%';
      if (stEl) {
        stEl.textContent = inZone ? '✨ Golden Simmer! Keep swirling gently! (' + pct + '%)' :
          (a.heat < z0 ? '❄️ Too cool — swirl the ladle faster! ↻' : '🔥 Too hot — pause stirring to cool down!');
      }

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var c = cv.getContext('2d'), t = a._animT || 0;
        c.save(); c.scale(2, 2);
        // Kitchen stovetop tile background
        c.fillStyle = '#3d302b'; c.fillRect(0, 0, a.cw, a.ch);
        c.strokeStyle = 'rgba(255,255,255,0.06)'; c.lineWidth = 1;
        for (var gx = 0; gx < a.cw; gx += 28) { c.beginPath(); c.moveTo(gx, 0); c.lineTo(gx, a.ch); c.stroke(); }
        for (var gy = 0; gy < a.ch; gy += 28) { c.beginPath(); c.moveTo(0, gy); c.lineTo(a.cw, gy); c.stroke(); }

        // Burner heat glow under pot
        var glowA = Math.min(0.85, 0.15 + (a.heat / 100) * 0.7);
        c.fillStyle = inZone ? 'rgba(255,213,79,' + glowA.toFixed(2) + ')' : 'rgba(255,87,34,' + glowA.toFixed(2) + ')';
        c.beginPath(); c.arc(a.potX, a.potY, a.potR + 13 + Math.sin(t * 9) * 2, 0, Math.PI * 2); c.fill();

        // Pot handles
        c.fillStyle = '#546e7a'; c.strokeStyle = '#263238'; c.lineWidth = 2.5;
        c.fillRect(a.potX - a.potR - 18, a.potY - 12, 20, 24); c.strokeRect(a.potX - a.potR - 18, a.potY - 12, 20, 24);
        c.fillRect(a.potX + a.potR - 2, a.potY - 12, 20, 24); c.strokeRect(a.potX + a.potR - 2, a.potY - 12, 20, 24);

        // Metallic pot rim + stew broth
        c.fillStyle = '#90a4ae'; c.beginPath(); c.arc(a.potX, a.potY, a.potR + 6, 0, Math.PI * 2); c.fill(); c.stroke();
        var stewCol = a.heat > z1 ? '#d84315' : inZone ? '#f59e0b' : '#b45309';
        c.fillStyle = stewCol; c.beginPath(); c.arc(a.potX, a.potY, a.potR - 2, 0, Math.PI * 2); c.fill();

        // Swirl lines inside broth
        c.strokeStyle = 'rgba(255,245,210,0.28)'; c.lineWidth = 3;
        for (var sr = 0; sr < 2; sr++) {
          var sa = a.ladleAng + sr * Math.PI + t * 1.4;
          c.beginPath(); c.arc(a.potX, a.potY, 26 + sr * 22, sa, sa + 1.8); c.stroke();
        }
        // Dashed circular guide
        c.strokeStyle = inZone ? 'rgba(255,235,59,0.75)' : 'rgba(255,255,255,0.42)';
        c.lineWidth = 2; c.setLineDash([6, 5]);
        c.beginPath(); c.arc(a.potX, a.potY, 48, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);

        // Orbiting stew veggies
        c.textAlign = 'center'; c.textBaseline = 'middle';
        a.veggies.forEach(function (v) {
          var vx = a.potX + Math.cos(v.a) * v.r, vy = a.potY + Math.sin(v.a) * v.r;
          c.fillStyle = '#ffffff'; c.font = '19px sans-serif'; c.fillText(v.ico, vx, vy);
        });

        // Bubbling stew bubbles
        a.bubbles.forEach(function (b) {
          c.strokeStyle = 'rgba(255,248,220,' + Math.max(0, b.life).toFixed(2) + ')';
          c.lineWidth = 1.6; c.beginPath(); c.arc(b.x, b.y, b.r, 0, Math.PI * 2); c.stroke();
        });

        // Wooden ladle at ladleAng
        var lx = a.potX + Math.cos(a.ladleAng) * 44, ly = a.potY + Math.sin(a.ladleAng) * 44;
        c.strokeStyle = '#5d3a1a'; c.lineWidth = 7; c.lineCap = 'round';
        c.beginPath(); c.moveTo(lx, ly); c.lineTo(lx + Math.cos(a.ladleAng) * 34, ly + Math.sin(a.ladleAng) * 34); c.stroke();
        c.strokeStyle = '#c98a4b'; c.lineWidth = 4;
        c.beginPath(); c.moveTo(lx, ly); c.lineTo(lx + Math.cos(a.ladleAng) * 32, ly + Math.sin(a.ladleAng) * 32); c.stroke();
        c.fillStyle = '#d7a168'; c.strokeStyle = '#4a2e14'; c.lineWidth = 2;
        c.beginPath(); c.arc(lx, ly, 11, 0, Math.PI * 2); c.fill(); c.stroke();

        // Center swirl hint badge when not stirring
        if (!a.stirring) {
          c.fillStyle = 'rgba(25,18,12,0.72)'; c.fillRect(a.potX - 44, a.potY - 11, 88, 22);
          c.fillStyle = '#ffeb3b'; c.font = 'bold 11px sans-serif'; c.fillText('↻ SWIRL POT', a.potX, a.potY);
        }

        // Right-side Thermometer & Simmer Progress Panel
        var tx = 236, ty = 30, tw = 28, th = 136;
        c.fillStyle = '#261e1a'; c.strokeStyle = '#8d6e63'; c.lineWidth = 2;
        c.fillRect(tx, ty, tw, th); c.strokeRect(tx, ty, tw, th);
        // Golden simmer target band
        var zy1 = ty + th - (Math.min(100, z1) / 100) * th;
        var zy0 = ty + th - (Math.max(0, z0) / 100) * th;
        c.fillStyle = inZone ? 'rgba(255,235,59,0.68)' : 'rgba(255,213,79,0.38)';
        c.fillRect(tx + 2, zy1, tw - 4, Math.max(4, zy0 - zy1));
        c.strokeStyle = '#ffeb3b'; c.lineWidth = 2;
        c.strokeRect(tx + 1, zy1, tw - 2, Math.max(4, zy0 - zy1));
        // Live heat bar + needle
        var hy = ty + th - (a.heat / 100) * th;
        c.fillStyle = a.heat > z1 ? '#ef5350' : inZone ? '#66bb6a' : '#42a5f5';
        c.fillRect(tx + 6, hy, tw - 12, ty + th - hy);
        c.fillStyle = '#ffffff'; c.fillRect(tx - 4, hy - 2.5, tw + 8, 5);
        c.strokeStyle = '#212121'; c.lineWidth = 1.5; c.strokeRect(tx - 4, hy - 2.5, tw + 8, 5);

        // Simmer Completion Ring next to thermometer
        var rx = 300, ry = 82;
        c.fillStyle = '#261e1a'; c.beginPath(); c.arc(rx, ry, 26, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#5d4037'; c.lineWidth = 5; c.beginPath(); c.arc(rx, ry, 22, 0, Math.PI * 2); c.stroke();
        c.strokeStyle = inZone ? '#ffeb3b' : '#66bb6a'; c.lineWidth = 5;
        c.beginPath(); c.arc(rx, ry, 22, -Math.PI / 2, -Math.PI / 2 + (pct / 100) * Math.PI * 2); c.stroke();
        c.fillStyle = '#ffffff'; c.font = 'bold 12px sans-serif'; c.fillText(pct + '%', rx, ry);
        c.fillStyle = '#ffe082'; c.font = 'bold 10px sans-serif'; c.fillText('SIMMER', rx, ry + 36);
        c.fillStyle = '#fff'; c.fillText('HEAT', tx + tw / 2, ty + th + 14);

        if (api.stage) api.stage.drawCanvasOverlay(c, a, a.cw, a.ch);
        c.restore();
      }

      if (a.holdT >= cfg.holdReq) {
        api.finish(true, {
          headline: 'Bellissimo! Rich Puppy Stew!',
          detail: 'Swirled and simmered a pot of gourmet puppy stew to golden perfection!',
          cash: cfg.cash, hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave,
          xp: 15 + cfg.hearts * 2, shortTag: 'Mama Stew!',
        });
        return;
      }
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Stew Boiled Over!',
          detail: 'Reached ' + pct + '% simmer before the kitchen timer ran out!',
          fine: cfg.fine, fineLabel: 'Pot Cleanup', moodDrop: cfg.moodDrop, rep: cfg.failRep,
          failRepMsg: '🍲 Puppy stew boiled over on the stove!',
        });
      }
    },
  });

  // ============================================================================================
  // 33. MAMA'S PUP-CAKE FLIP (Cooking Mama Kitchen — Swipe-Up Skillet Toss & 360° Flip Canvas!)
  // ============================================================================================
  var MAMA_FLIP_CFG = {
    easy:   { goal: 6,  pans: 3, time: 16, cookSpd: 38, cash: 60,  hearts: 3,  rep: 0.11, shave: 900,  fine: 25,  failRep: -0.10, poops: 2 },
    medium: { goal: 8,  pans: 3, time: 17, cookSpd: 46, cash: 100, hearts: 5,  rep: 0.17, shave: 1500, fine: 50,  failRep: -0.18, poops: 3 },
    hard:   { goal: 10, pans: 4, time: 18, cookSpd: 54, cash: 175, hearts: 8,  rep: 0.25, shave: 2700, fine: 85,  failRep: -0.26, poops: 4 },
    expert: { goal: 12, pans: 4, time: 18, cookSpd: 62, cash: 280, hearts: 14, rep: 0.35, shave: 4500, fine: 135, failRep: -0.36, poops: 5 },
  };

  MINIGAMES.register('mama_flip', {
    icon: '🥞',
    title: 'Mama\'s Pup-Cake Flip',
    warn: '👩‍🍳 Cooking Mama: Pup-Cake Flip in {s}…',
    area: 'kitchen',
    start: function (diff, api) {
      var cfg = MAMA_FLIP_CFG[diff.id];
      var CW = 336, CH = 196;
      var skillets = [];
      var pad = cfg.pans === 4 ? 44 : 58;
      var step = (CW - pad * 2) / Math.max(1, cfg.pans - 1);
      for (var i = 0; i < cfg.pans; i++) {
        skillets.push({
          idx: i, x: pad + i * step, y: 122, r: cfg.pans === 4 ? 32 : 36,
          prog: i * 22, rate: api.randRange(0.85, 1.18), lift: 0, shakeT: 0,
        });
      }
      var a = {
        kind: 'mama_flip', diff: diff, cfg: cfg, cw: CW, ch: CH,
        flipped: 0, skillets: skillets, flying: [], fx: [],
        drag: null, timeLeft: cfg.time, maxTime: cfg.time, finished: false,
      };
      api.setActive(a);
      openModal(
        '<div class="mg-head"><span>🥞 Mama\'s Pup-Cake Flip</span>' + api.diffPill(diff) +
          '<span class="mg-score" id="mgScore">0 / ' + cfg.goal + '</span>' +
          '<span class="mg-timer" id="mgTimer">' + cfg.time.toFixed(1) + 's</span></div>' +
        '<div class="mg-tbar"><div id="mgTbarFill" style="width:100%"></div></div>' +
        '<div class="mg-photo-wrap"><canvas id="mgCanvas" width="' + (CW * 2) + '" height="' + (CH * 2) + '" style="width:' + CW + 'px;height:' + CH + 'px;touch-action:none"></canvas></div>' +
        '<p class="mg-sub"><b>⬆️ SWIPE UP</b> on any skillet when it turns 🥞 <b>GOLDEN (62%–84%)</b> to toss the pup-cake spinning onto Mama\'s plate! Raw flip: −1s; burn: −1.5s.</p>',
        'minigame', 'mg-card'
      );

      function tossSkillet(sk) {
        if (!sk || a.finished) return;
        sk.lift = 1.0;
        if (sk.prog >= 62 && sk.prog <= 84) {
          a.flipped++;
          api.playNote(660 + a.flipped * 45, 0.12, 0.22);
          a.flying.push({
            sx: sk.x, sy: sk.y - 6, ex: CW - 44, ey: 34, t: 0, dur: 0.55, ico: '🥞', good: true,
          });
          a.fx.push({ x: sk.x, y: sk.y - 26, text: '✨ PERFECT FLIP!', col: '#ffeb3b', life: 0.75 });
          sk.prog = 0; sk.rate = api.randRange(0.85, 1.22);
          var sc = document.getElementById('mgScore');
          if (sc) sc.textContent = a.flipped + ' / ' + cfg.goal;
          if (a.flipped >= cfg.goal) {
            api.finish(true, {
              headline: 'Golden Fluffy Pup-Cakes!',
              detail: 'Swiped & tossed all ' + cfg.goal + ' skillet pup-cakes onto Mama\'s serving plate!',
              cash: cfg.cash, hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave,
              xp: 15 + cfg.hearts * 2, shortTag: 'Pup-Cake Flip!',
            });
          }
        } else {
          var wasHot = sk.prog > 84;
          a.flying.push({
            sx: sk.x, sy: sk.y - 6, ex: sk.x + api.randRange(-28, 28), ey: -18, t: 0, dur: 0.42, ico: wasHot ? '💨' : '🥣', good: false,
          });
          a.fx.push({ x: sk.x, y: sk.y - 26, text: wasHot ? '🔥 BURNT! -1s' : '🥣 RAW! -1s', col: '#ff7b72', life: 0.75 });
          sk.prog = 0; sk.shakeT = 0.35;
          a.timeLeft = Math.max(0.2, a.timeLeft - 1.0);
          if (typeof sfx === 'function') sfx('error');
        }
      }

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        function getPt(ev) {
          var rect = cv.getBoundingClientRect();
          return { x: (ev.clientX - rect.left) * (CW / rect.width), y: (ev.clientY - rect.top) * (CH / rect.height) };
        }
        cv.addEventListener('pointerdown', function (ev) {
          if (!a || a.finished) return;
          if (typeof initAudio === 'function') initAudio();
          var p = getPt(ev);
          var best = null, bd = 56;
          a.skillets.forEach(function (sk) {
            var d = Math.hypot(p.x - sk.x, p.y - sk.y);
            if (d < bd) { bd = d; best = sk; }
          });
          if (!best) return;
          a.drag = { sk: best, sx: p.x, sy: p.y, cx: p.x, cy: p.y, fired: false };
          try { cv.setPointerCapture(ev.pointerId); } catch (e) {}
        });
        cv.addEventListener('pointermove', function (ev) {
          if (!a || a.finished || !a.drag || a.drag.fired) return;
          var p = getPt(ev);
          a.drag.cx = p.x; a.drag.cy = p.y;
          if (p.y - a.drag.sy <= -24) {
            a.drag.fired = true;
            tossSkillet(a.drag.sk);
          }
        });
        function endFlip(ev) {
          if (!a || !a.drag) return;
          if (!a.drag.fired && ev && ev.clientY != null) {
            var p = getPt(ev);
            if (p.y - a.drag.sy <= -18) {
              a.drag.fired = true;
              tossSkillet(a.drag.sk);
            }
          }
          a.drag = null;
        }
        cv.addEventListener('pointerup', endFlip);
        cv.addEventListener('pointercancel', function () { a.drag = null; });
      }
    },
    tick: function (a, dt, api) {
      var cfg = a.cfg;
      for (var i = 0; i < a.skillets.length; i++) {
        var sk = a.skillets[i];
        sk.prog += cfg.cookSpd * sk.rate * dt;
        sk.lift = Math.max(0, sk.lift - dt * 4.5);
        sk.shakeT = Math.max(0, sk.shakeT - dt);
        if (sk.prog >= 100) {
          sk.prog = 0; sk.rate = api.randRange(0.85, 1.22); sk.shakeT = 0.45;
          a.timeLeft = Math.max(0.2, a.timeLeft - 1.5);
          a.fx.push({ x: sk.x, y: sk.y - 24, text: '🔥 SMOKED! -1.5s', col: '#ff7b72', life: 0.85 });
          if (typeof sfx === 'function') sfx('error');
        }
      }
      for (var fi = a.flying.length - 1; fi >= 0; fi--) {
        a.flying[fi].t += dt;
        if (a.flying[fi].t >= a.flying[fi].dur) a.flying.splice(fi, 1);
      }
      for (var xi = a.fx.length - 1; xi >= 0; xi--) {
        a.fx[xi].y -= 26 * dt; a.fx[xi].life -= dt;
        if (a.fx[xi].life <= 0) a.fx.splice(xi, 1);
      }

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var c = cv.getContext('2d'), t = a._animT || 0;
        c.save(); c.scale(2, 2);
        // Kitchen backsplash + stainless stovetop
        c.fillStyle = '#fff3e0'; c.fillRect(0, 0, a.cw, 66);
        c.fillStyle = '#546e7a'; c.fillRect(0, 66, a.cw, a.ch - 66);
        c.fillStyle = '#37474f'; c.fillRect(0, 64, a.cw, 5);

        // Chef Mama & serving plate with stacked pup-cakes
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillStyle = '#ffffff'; c.font = '32px sans-serif'; c.fillText('👩‍🍳', 36, 36);
        c.fillStyle = '#3e2723'; c.font = 'bold 11px sans-serif'; c.textAlign = 'left';
        c.fillText('SWIPE UP ⬆️ ON GOLDEN PANS!', 64, 24);
        c.fillStyle = '#6d4c41'; c.font = '10px sans-serif';
        c.fillText('Golden sweet spot: 62%–84%', 64, 42);

        // Serving plate top-right
        c.fillStyle = '#eceff1'; c.strokeStyle = '#90a4ae'; c.lineWidth = 2;
        c.beginPath(); c.ellipse(a.cw - 44, 46, 32, 11, 0, 0, Math.PI * 2); c.fill(); c.stroke();
        var stackShow = Math.min(6, a.flipped);
        for (var st = 0; st < stackShow; st++) {
          c.fillStyle = '#e09b3d'; c.strokeStyle = '#8d5524'; c.lineWidth = 1.2;
          c.beginPath(); c.ellipse(a.cw - 44, 43 - st * 4.5, 20, 6, 0, 0, Math.PI * 2); c.fill(); c.stroke();
        }
        c.textAlign = 'center';
        c.fillStyle = '#3e2723'; c.font = 'bold 10px sans-serif'; c.fillText('🍽️ ' + a.flipped + '/' + cfg.goal, a.cw - 44, 14);

        // Skillets on burners
        a.skillets.forEach(function (sk) {
          var gold = sk.prog >= 62 && sk.prog <= 84;
          var hot = sk.prog > 84;
          var sx = sk.x + (sk.shakeT > 0 ? Math.sin(t * 55) * 4 : 0);
          var sy = sk.y - sk.lift * 14;

          // Burner ring glow
          c.fillStyle = hot ? 'rgba(244,67,54,0.55)' : gold ? 'rgba(255,213,79,0.55)' : 'rgba(255,152,0,0.28)';
          c.beginPath(); c.arc(sk.x, sk.y + 4, sk.r + 7, 0, Math.PI * 2); c.fill();

          // Cast-iron skillet handle + pan
          c.fillStyle = '#263238'; c.fillRect(sx - 5, sy + sk.r - 4, 10, 26);
          c.fillStyle = '#37474f'; c.strokeStyle = gold ? '#ffeb3b' : hot ? '#ff5252' : '#1c2428';
          c.lineWidth = gold || hot ? 3 : 2;
          c.beginPath(); c.arc(sx, sy, sk.r, 0, Math.PI * 2); c.fill(); c.stroke();

          // Cooking batter / pup-cake disc
          var batterCol = hot ? '#5d2614' : gold ? '#e8a23c' : '#f7e5b7';
          c.fillStyle = batterCol;
          c.beginPath(); c.arc(sx, sy, sk.r - 8, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#ffffff'; c.font = (gold ? '26px' : '22px') + ' sans-serif';
          c.fillText(hot ? '🔥' : gold ? '🥞' : '🥣', sx, sy + (gold ? Math.sin(t * 14) * 2 : 0));

          // Animated SWIPE UP cue above golden skillet
          if (gold) {
            var upY = sy - sk.r - 12 - Math.abs(Math.sin(t * 10)) * 7;
            c.fillStyle = '#ffeb3b'; c.font = 'bold 11px sans-serif'; c.fillText('⬆️ FLIP!', sx, upY);
          }

          // Sizzle bar under skillet
          var bw = sk.r * 1.9, bx = sk.x - bw / 2, by = sk.y + sk.r + 18;
          c.fillStyle = '#1c2428'; c.fillRect(bx, by, bw, 10);
          // Golden zone bracket on bar (62%-84%)
          c.fillStyle = 'rgba(255,235,59,0.35)'; c.fillRect(bx + bw * 0.62, by, bw * 0.22, 10);
          c.fillStyle = hot ? '#ef5350' : gold ? '#4caf50' : '#ffb300';
          c.fillRect(bx + 1, by + 1, Math.min(1, sk.prog / 100) * (bw - 2), 8);
          c.strokeStyle = '#ffeb3b'; c.lineWidth = 1.2; c.strokeRect(bx + bw * 0.62, by, bw * 0.22, 10);
        });

        // Live drag arrow while swiping
        if (a.drag && !a.drag.fired) {
          c.strokeStyle = '#ffeb3b'; c.lineWidth = 3; c.lineCap = 'round';
          c.beginPath(); c.moveTo(a.drag.sx, a.drag.sy); c.lineTo(a.drag.cx, a.drag.cy); c.stroke();
        }

        // Flying spinning 360° pup-cakes!
        a.flying.forEach(function (fl) {
          var p = fl.t / fl.dur;
          var x = fl.sx + (fl.ex - fl.sx) * p;
          var y = fl.sy + (fl.ey - fl.sy) * p - Math.sin(p * Math.PI) * 78;
          c.save(); c.translate(x, y); c.rotate(p * Math.PI * 4);
          var sc = 1 + Math.sin(p * Math.PI) * 0.45;
          c.scale(sc, sc);
          c.fillStyle = '#ffffff'; c.font = '26px sans-serif'; c.fillText(fl.ico, 0, 0);
          c.restore();
        });

        a.fx.forEach(function (f) {
          c.save(); c.globalAlpha = Math.max(0, Math.min(1, f.life * 1.4));
          c.font = 'bold 12px sans-serif'; c.lineWidth = 3; c.strokeStyle = '#1a120c';
          c.strokeText(f.text, f.x, f.y); c.fillStyle = f.col; c.fillText(f.text, f.x, f.y);
          c.restore();
        });
        if (api.stage) api.stage.drawCanvasOverlay(c, a, a.cw, a.ch);
        c.restore();
      }

      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Smoky Skillets!',
          detail: 'Flipped ' + a.flipped + ' / ' + cfg.goal + ' pup-cakes before the batter burned!',
          fine: cfg.fine, fineLabel: 'Skillet Scrub', spawnPoops: cfg.poops, rep: cfg.failRep,
          failRepMsg: '🥞 Burnt pup-cakes smoked up the kitchen!',
        });
      }
    },
  });

  // ============================================================================================
  // 34. MAMA'S BISCUIT DOUGH ROLL (Cooking Mama Kitchen — Swipe Rolling-Pin & Tap Bone Stamp!)
  // ============================================================================================
  var MAMA_KNEAD_CFG = {
    easy:   { batches: 4, stepsPer: 4, time: 16, pen: 2.0, cash: 60,  hearts: 3,  rep: 0.11, shave: 900,  fine: 25,  failRep: -0.10, moodDrop: 8 },
    medium: { batches: 5, stepsPer: 5, time: 17, pen: 2.5, cash: 100, hearts: 5,  rep: 0.17, shave: 1500, fine: 50,  failRep: -0.18, moodDrop: 12 },
    hard:   { batches: 5, stepsPer: 6, time: 18, pen: 3.0, cash: 175, hearts: 8,  rep: 0.25, shave: 2700, fine: 85,  failRep: -0.26, moodDrop: 16 },
    expert: { batches: 6, stepsPer: 7, time: 18, pen: 3.5, cash: 280, hearts: 14, rep: 0.35, shave: 4500, fine: 135, failRep: -0.36, moodDrop: 22 },
  };
  var KNEAD_MOVES = [
    { id: 'up',    ico: '⬆️', name: 'Swipe Up' },
    { id: 'down',  ico: '⬇️', name: 'Swipe Down' },
    { id: 'left',  ico: '⬅️', name: 'Swipe Left' },
    { id: 'right', ico: '➡️', name: 'Swipe Right' },
    { id: 'stamp', ico: '🦴', name: 'Tap Stamp' },
  ];

  MINIGAMES.register('mama_knead', {
    icon: '🥐',
    title: 'Mama\'s Biscuit Dough Roll',
    warn: '👩‍🍳 Cooking Mama: Biscuit Dough Roll in {s}…',
    area: 'kitchen',
    start: function (diff, api) {
      var cfg = MAMA_KNEAD_CFG[diff.id];
      var CW = 336, CH = 166;
      var batches = [];
      for (var b = 0; b < cfg.batches; b++) {
        var seq = [];
        for (var s = 0; s < cfg.stepsPer - 1; s++) seq.push(api.pickOne(KNEAD_MOVES.slice(0, 4)));
        seq.push(KNEAD_MOVES[4]);
        batches.push(seq);
      }
      var a = {
        kind: 'mama_knead', diff: diff, cfg: cfg, cw: CW, ch: CH,
        batches: batches, bIdx: 0, sIdx: 0,
        doughRx: 52, doughRy: 36, pinX: CW / 2, pinY: CH / 2, pinAng: 0, pinAnim: 0, pinDir: null,
        puffs: [], fx: [], swipe: null,
        timeLeft: cfg.time, maxTime: cfg.time, finished: false,
      };
      api.setActive(a);
      openModal(
        '<div class="mg-head"><span>🥐 Biscuit Dough Roll</span>' + api.diffPill(diff) +
          '<span class="mg-score" id="mgScore">0 / ' + cfg.batches + '</span>' +
          '<span class="mg-timer" id="mgTimer">' + cfg.time.toFixed(1) + 's</span></div>' +
        '<div class="mg-tbar"><div id="mgTbarFill" style="width:100%"></div></div>' +
        '<div class="mg-order-box" id="mgKneadBox">' +
          '<div class="mg-order-who" id="mgKneadTitle"></div>' +
          '<div class="mg-order-seq" id="mgKneadSeq"></div>' +
        '</div>' +
        '<div class="mg-photo-wrap"><canvas id="mgCanvas" width="' + (CW * 2) + '" height="' + (CH * 2) + '" style="width:' + CW + 'px;height:' + CH + 'px;touch-action:none"></canvas></div>' +
        '<p class="mg-sub"><b>Swipe ⬆️ ⬇️ ⬅️ ➡️</b> across the dough with the rolling pin following Mama\'s sequence, then <b>TAP the dough</b> to 🦴 Stamp Bone!</p>',
        'minigame', 'mg-card'
      );
      function renderBatch() {
        var seq = a.batches[a.bIdx];
        if (!seq) return;
        var ttl = document.getElementById('mgKneadTitle'), sq = document.getElementById('mgKneadSeq');
        if (ttl) ttl.textContent = '👩‍🍳 Pastry Sheet ' + (a.bIdx + 1) + ' of ' + a.batches.length;
        if (sq) {
          sq.innerHTML = seq.map(function (m, idx) {
            var cls = idx < a.sIdx ? 'done' : idx === a.sIdx ? 'now' : '';
            return '<div class="mg-order-chip ' + cls + '"><span>' + m.ico + '</span><small>' + m.name + '</small></div>';
          }).join('<span class="mg-order-arr">→</span>');
        }
      }
      renderBatch();

      function spawnFlour(x, y, n) {
        for (var i = 0; i < n; i++) {
          var ang = api.randRange(0, Math.PI * 2), spd = api.randRange(25, 75);
          a.puffs.push({ x: x, y: y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, r: api.randRange(4, 10), life: 0.55 });
        }
      }

      function applyMove(id) {
        if (!a || a.finished) return;
        var seq = a.batches[a.bIdx], want = seq && seq[a.sIdx];
        if (want && want.id === id) {
          a.sIdx++;
          api.playNote(560 + a.sIdx * 65, 0.1, 0.2);
          a.pinDir = id; a.pinAnim = 0.34;
          if (id === 'left' || id === 'right') a.doughRx = Math.min(108, a.doughRx + 14);
          else if (id === 'up' || id === 'down') a.doughRy = Math.min(62, a.doughRy + 10);
          spawnFlour(CW / 2, CH / 2, id === 'stamp' ? 14 : 8);
          a.fx.push({ x: CW / 2, y: 42, text: id === 'stamp' ? '🦴 STAMPED!' : '✨ NICE ROLL!', col: '#ffeb3b', life: 0.65 });
          if (a.sIdx >= seq.length) {
            a.bIdx++; a.sIdx = 0;
            a.doughRx = 52; a.doughRy = 36;
            var sc = document.getElementById('mgScore');
            if (sc) sc.textContent = a.bIdx + ' / ' + cfg.batches;
            if (a.bIdx >= a.batches.length) {
              api.finish(true, {
                headline: 'Crispy Bone Biscuits!',
                detail: 'Rolled & stamped all ' + cfg.batches + ' trays of homemade dog biscuits!',
                cash: cfg.cash, hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave,
                xp: 15 + cfg.hearts * 2, shortTag: 'Mama Knead!',
              });
              return;
            }
          }
          renderBatch();
        } else {
          a.timeLeft = Math.max(0.2, a.timeLeft - cfg.pen);
          a.fx.push({ x: CW / 2, y: 44, text: '✗ WRONG! -' + cfg.pen.toFixed(1) + 's', col: '#ff7b72', life: 0.75 });
          if (typeof sfx === 'function') sfx('error');
          shakeEl('mgKneadBox');
        }
      }

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        function getPt(ev) {
          var rect = cv.getBoundingClientRect();
          return { x: (ev.clientX - rect.left) * (CW / rect.width), y: (ev.clientY - rect.top) * (CH / rect.height) };
        }
        cv.addEventListener('pointerdown', function (ev) {
          if (!a || a.finished) return;
          if (typeof initAudio === 'function') initAudio();
          var p = getPt(ev);
          a.swipe = { sx: p.x, sy: p.y, cx: p.x, cy: p.y, fired: false, maxD: 0 };
          try { cv.setPointerCapture(ev.pointerId); } catch (e) {}
        });
        cv.addEventListener('pointermove', function (ev) {
          if (!a || a.finished || !a.swipe || a.swipe.fired) return;
          var p = getPt(ev);
          a.swipe.cx = p.x; a.swipe.cy = p.y;
          var dx = p.x - a.swipe.sx, dy = p.y - a.swipe.sy;
          var d = Math.hypot(dx, dy);
          if (d > a.swipe.maxD) a.swipe.maxD = d;
          if (d >= 26) {
            a.swipe.fired = true;
            var dir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
            applyMove(dir);
          }
        });
        function endSwipe() {
          if (!a || !a.swipe) return;
          if (!a.swipe.fired && a.swipe.maxD < 22) {
            var seq = a.batches[a.bIdx], want = seq && seq[a.sIdx];
            if (want && want.id === 'stamp') {
              applyMove('stamp');
            } else if (want) {
              a.fx.push({ x: CW / 2, y: 42, text: 'Swipe ' + want.ico + '!', col: '#ffe082', life: 0.6 });
            }
          }
          a.swipe = null;
        }
        cv.addEventListener('pointerup', endSwipe);
        cv.addEventListener('pointercancel', function () { a.swipe = null; });
      }
    },
    tick: function (a, dt, api) {
      a.pinAnim = Math.max(0, a.pinAnim - dt);
      for (var pi = a.puffs.length - 1; pi >= 0; pi--) {
        var pf = a.puffs[pi];
        pf.x += pf.vx * dt; pf.y += pf.vy * dt; pf.life -= dt;
        if (pf.life <= 0) a.puffs.splice(pi, 1);
      }
      for (var xi = a.fx.length - 1; xi >= 0; xi--) {
        a.fx[xi].y -= 24 * dt; a.fx[xi].life -= dt;
        if (a.fx[xi].life <= 0) a.fx.splice(xi, 1);
      }
      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var c = cv.getContext('2d'), t = a._animT || 0;
        var seq = a.batches[a.bIdx], want = seq && seq[a.sIdx];
        c.save(); c.scale(2, 2);
        // Flour-dusted wooden pastry board
        c.fillStyle = '#c89b63'; c.fillRect(0, 0, a.cw, a.ch);
        c.strokeStyle = 'rgba(90,56,24,0.16)'; c.lineWidth = 2;
        for (var ly = 14; ly < a.ch; ly += 22) { c.beginPath(); c.moveTo(0, ly); c.lineTo(a.cw, ly); c.stroke(); }
        c.fillStyle = 'rgba(255,252,245,0.28)';
        c.beginPath(); c.ellipse(a.cw / 2, a.ch / 2, 126, 66, 0, 0, Math.PI * 2); c.fill();

        // Stretchy biscuit dough
        c.fillStyle = 'rgba(70,40,15,0.20)';
        c.beginPath(); c.ellipse(a.cw / 2, a.ch / 2 + 6, a.doughRx + 3, a.doughRy + 2, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#f6dfad'; c.strokeStyle = '#c59c5c'; c.lineWidth = 3;
        c.beginPath(); c.ellipse(a.cw / 2, a.ch / 2, a.doughRx, a.doughRy, 0, 0, Math.PI * 2); c.fill(); c.stroke();

        // Animated gesture guide overlay on dough
        c.textAlign = 'center'; c.textBaseline = 'middle';
        if (want) {
          if (want.id === 'stamp') {
            var pulse = 1 + Math.sin(t * 10) * 0.1;
            c.strokeStyle = '#ffeb3b'; c.lineWidth = 3; c.setLineDash([5, 4]);
            c.beginPath(); c.arc(a.cw / 2, a.ch / 2, 30 * pulse, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
            c.fillStyle = '#ffffff'; c.font = '32px sans-serif'; c.fillText('🦴', a.cw / 2, a.ch / 2);
            c.fillStyle = '#3e2723'; c.font = 'bold 12px sans-serif'; c.fillText('👇 TAP DOUGH TO STAMP BONE!', a.cw / 2, a.ch - 14);
          } else {
            var dx = want.id === 'right' ? 1 : want.id === 'left' ? -1 : 0;
            var dy = want.id === 'down' ? 1 : want.id === 'up' ? -1 : 0;
            var slide = ((t * 2.2) % 1) * 76 - 38;
            c.strokeStyle = 'rgba(255,235,59,0.85)'; c.lineWidth = 4; c.lineCap = 'round';
            c.beginPath();
            c.moveTo(a.cw / 2 - dx * 38, a.ch / 2 - dy * 32);
            c.lineTo(a.cw / 2 + dx * 38, a.ch / 2 + dy * 32);
            c.stroke();
            c.fillStyle = '#ffffff'; c.font = '26px sans-serif';
            c.fillText(want.ico, a.cw / 2 + dx * slide, a.ch / 2 + dy * (slide * 0.85));
            c.fillStyle = '#3e2723'; c.font = 'bold 12px sans-serif';
            c.fillText(want.ico + ' ' + want.name.toUpperCase() + ' ACROSS DOUGH!', a.cw / 2, a.ch - 14);
          }
        }

        // Animated wooden rolling pin during roll
        if (a.pinAnim > 0 && a.pinDir && a.pinDir !== 'stamp') {
          var prog = 1 - (a.pinAnim / 0.34);
          var off = (prog - 0.5) * 90;
          var px = a.cw / 2 + (a.pinDir === 'right' ? off : a.pinDir === 'left' ? -off : 0);
          var py = a.ch / 2 + (a.pinDir === 'down' ? off * 0.7 : a.pinDir === 'up' ? -off * 0.7 : 0);
          var horiz = (a.pinDir === 'up' || a.pinDir === 'down');
          c.save(); c.translate(px, py); if (!horiz) c.rotate(Math.PI / 2);
          c.fillStyle = '#a46a34'; c.strokeStyle = '#4e2e11'; c.lineWidth = 2;
          c.fillRect(-38, -8, 76, 16); c.strokeRect(-38, -8, 76, 16);
          c.fillStyle = '#d32f2f'; c.fillRect(-52, -5, 14, 10); c.fillRect(38, -5, 14, 10);
          c.restore();
        }

        // Active swipe trail
        if (a.swipe && !a.swipe.fired) {
          c.strokeStyle = '#ffeb3b'; c.lineWidth = 4; c.lineCap = 'round';
          c.beginPath(); c.moveTo(a.swipe.sx, a.swipe.sy); c.lineTo(a.swipe.cx, a.swipe.cy); c.stroke();
        }

        // Flour puffs
        a.puffs.forEach(function (pf) {
          c.fillStyle = 'rgba(255,255,255,' + Math.max(0, pf.life * 1.6).toFixed(2) + ')';
          c.beginPath(); c.arc(pf.x, pf.y, pf.r, 0, Math.PI * 2); c.fill();
        });
        a.fx.forEach(function (f) {
          c.save(); c.globalAlpha = Math.max(0, Math.min(1, f.life * 1.5));
          c.font = 'bold 12px sans-serif'; c.lineWidth = 3; c.strokeStyle = '#2a1a10';
          c.strokeText(f.text, f.x, f.y); c.fillStyle = f.col; c.fillText(f.text, f.x, f.y);
          c.restore();
        });
        if (api.stage) api.stage.drawCanvasOverlay(c, a, a.cw, a.ch);
        c.restore();
      }
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Tough Biscuit Dough!',
          detail: 'Finished ' + a.bIdx + ' / ' + a.cfg.batches + ' pastry trays before the oven timer buzzed!',
          fine: a.cfg.fine, fineLabel: 'Flour Waste', moodDrop: a.cfg.moodDrop, rep: a.cfg.failRep,
          failRepMsg: '🥐 Biscuit dough got overworked in the kitchen!',
        });
      }
    },
  });

  // ============================================================================================
  // 35. MAMA'S PUP-CUP DECORATOR (Cooking Mama Kitchen — Pick Base, Pipe Swirl Drag, Topper!)
  // ============================================================================================
  var MAMA_FROST_CFG = {
    easy:   { orders: 3, time: 18, pen: 2.0, cash: 60,  hearts: 3,  rep: 0.11, shave: 900,  fine: 25,  failRep: -0.10, loseHearts: 1 },
    medium: { orders: 4, time: 19, pen: 2.5, cash: 100, hearts: 5,  rep: 0.17, shave: 1500, fine: 50,  failRep: -0.18, loseHearts: 2 },
    hard:   { orders: 5, time: 20, pen: 3.0, cash: 175, hearts: 8,  rep: 0.25, shave: 2700, fine: 85,  failRep: -0.26, loseHearts: 3 },
    expert: { orders: 6, time: 20, pen: 3.5, cash: 280, hearts: 14, rep: 0.35, shave: 4500, fine: 135, failRep: -0.36, loseHearts: 4 },
  };
  var FROST_PARTS = [
    { id: 'pumpkin', ico: '🎃', name: 'Pumpkin Base', col: '#e67e22' },
    { id: 'peanut',  ico: '🥜', name: 'Peanut Base',  col: '#c48b48' },
    { id: 'yogurt',  ico: '🍦', name: 'Yogurt Swirl', col: '#fffdf7' },
    { id: 'cheese',  ico: '🧀', name: 'Cream Whip',   col: '#ffe082' },
    { id: 'bone',    ico: '🦴', name: 'Bone Topper',  col: '#f5e6c8' },
    { id: 'berry',   ico: '🫐', name: 'Berry Topper', col: '#5c6bc0' },
  ];

  MINIGAMES.register('mama_frost', {
    icon: '🧁',
    title: 'Mama\'s Pup-Cup Decorator',
    warn: '👩‍🍳 Cooking Mama: Pup-Cup Decorator in {s}…',
    area: 'kitchen',
    start: function (diff, api) {
      var cfg = MAMA_FROST_CFG[diff.id];
      var CW = 336, CH = 156;
      var tickets = [];
      for (var i = 0; i < cfg.orders; i++) {
        tickets.push([
          FROST_PARTS[api.randInt(0, 1)],
          FROST_PARTS[api.randInt(2, 3)],
          FROST_PARTS[api.randInt(4, 5)],
        ]);
      }
      function makeCheckpoints() {
        return [
          { x: 134, y: 88, done: false },
          { x: 202, y: 88, done: false },
          { x: 146, y: 66, done: false },
          { x: 184, y: 50, done: false },
        ];
      }
      var a = {
        kind: 'mama_frost', diff: diff, cfg: cfg, cw: CW, ch: CH,
        tickets: tickets, oIdx: 0, step: 0,
        bagReady: false, piping: false, pipePts: [], nozzle: { x: 168, y: 40 },
        cps: makeCheckpoints(), builtBase: null, builtSwirl: null, builtTop: null,
        fx: [], timeLeft: cfg.time, maxTime: cfg.time, finished: false,
      };
      api.setActive(a);
      openModal(
        '<div class="mg-head"><span>🧁 Pup-Cup Decorator</span>' + api.diffPill(diff) +
          '<span class="mg-score" id="mgScore">0 / ' + cfg.orders + '</span>' +
          '<span class="mg-timer" id="mgTimer">' + cfg.time.toFixed(1) + 's</span></div>' +
        '<div class="mg-tbar"><div id="mgTbarFill" style="width:100%"></div></div>' +
        '<div class="mg-order-box" id="mgFrostBox">' +
          '<div class="mg-order-who" id="mgFrostTitle"></div>' +
          '<div class="mg-order-seq" id="mgFrostSeq"></div>' +
        '</div>' +
        '<div class="mg-photo-wrap"><canvas id="mgCanvas" width="' + (CW * 2) + '" height="' + (CH * 2) + '" style="width:' + CW + 'px;height:' + CH + 'px;touch-action:none"></canvas></div>' +
        '<div class="row" id="mgFrostChoiceRow"></div>' +
        '<p class="mg-sub">Pick the matching Base, choose the Piping Bag &amp; <b>drag across all 4 swirl dots</b> on the cupcake, then add the Topper!</p>',
        'minigame', 'mg-card'
      );

      function renderCup() {
        var tk = a.tickets[a.oIdx];
        if (!tk) return;
        var ttl = document.getElementById('mgFrostTitle'), sq = document.getElementById('mgFrostSeq');
        var row = document.getElementById('mgFrostChoiceRow');
        if (ttl) ttl.textContent = '🧁 Order #' + (a.oIdx + 1) + ' of ' + a.tickets.length + (a.step === 1 && a.bagReady ? ' — DRAG TO PIPE SWIRL!' : '');
        if (sq) {
          sq.innerHTML = tk.map(function (p, idx) {
            var cls = idx < a.step ? 'done' : idx === a.step ? 'now' : '';
            return '<div class="mg-order-chip ' + cls + '"><span>' + p.ico + '</span><small>' + p.name + '</small></div>';
          }).join('<span class="mg-order-arr">→</span>');
        }
        if (row) {
          if (a.step === 1 && a.bagReady) {
            row.innerHTML = '<div class="mg-trick-status" style="width:100%;margin:0">🌀 Drag your finger over all 4 glowing swirl dots above!</div>';
          } else {
            var pair = a.step === 0 ? [FROST_PARTS[0], FROST_PARTS[1]] : a.step === 1 ? [FROST_PARTS[2], FROST_PARTS[3]] : [FROST_PARTS[4], FROST_PARTS[5]];
            row.innerHTML = pair.map(function (p) {
              return '<button type="button" class="wood" style="flex:1;padding:9px 6px;font-weight:800" data-frost="' + p.id + '">' + p.ico + ' ' + p.name + '</button>';
            }).join('');
            row.querySelectorAll('[data-frost]').forEach(function (btn) {
              btn.addEventListener('pointerdown', function () {
                if (!a || a.finished) return;
                if (typeof initAudio === 'function') initAudio();
                var id = btn.getAttribute('data-frost');
                var want = tk[a.step];
                if (want && want.id === id) {
                  api.playNote(600 + a.step * 85, 0.1, 0.22);
                  if (a.step === 0) {
                    a.builtBase = want; a.step = 1; a.bagReady = false;
                    a.fx.push({ x: CW / 2, y: 112, text: want.ico + ' BASE SET!', col: '#7ef27a', life: 0.65 });
                  } else if (a.step === 1) {
                    a.builtSwirl = want; a.bagReady = true; a.pipePts = []; a.cps = makeCheckpoints();
                    a.fx.push({ x: CW / 2, y: 36, text: '🌀 NOW DRAG SWIRL!', col: '#ffeb3b', life: 0.8 });
                  } else {
                    a.builtTop = want;
                    a.oIdx++; a.step = 0; a.bagReady = false; a.pipePts = []; a.cps = makeCheckpoints();
                    a.builtBase = null; a.builtSwirl = null; a.builtTop = null;
                    var sc = document.getElementById('mgScore');
                    if (sc) sc.textContent = a.oIdx + ' / ' + cfg.orders;
                    if (a.oIdx >= a.tickets.length) {
                      api.finish(true, {
                        headline: 'Bakery Showcase Perfection!',
                        detail: 'Piped & decorated all ' + cfg.orders + ' custom gourmet Pup-Cups!',
                        cash: cfg.cash, hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave,
                        xp: 15 + cfg.hearts * 2, shortTag: 'Pup-Cup Pro!',
                      });
                      return;
                    }
                  }
                  renderCup();
                } else {
                  a.timeLeft = Math.max(0.2, a.timeLeft - cfg.pen);
                  a.fx.push({ x: CW / 2, y: 40, text: '✗ WRONG! -' + cfg.pen.toFixed(1) + 's', col: '#ff7b72', life: 0.75 });
                  if (typeof sfx === 'function') sfx('error');
                  shakeEl('mgFrostBox');
                }
              });
            });
          }
        }
      }
      renderCup();

      var cv = document.getElementById('mgCanvas');
      if (cv) {
        function getPt(ev) {
          var rect = cv.getBoundingClientRect();
          return { x: (ev.clientX - rect.left) * (CW / rect.width), y: (ev.clientY - rect.top) * (CH / rect.height) };
        }
        function handlePipe(ev) {
          if (!a || a.finished || a.step !== 1 || !a.bagReady) return;
          var p = getPt(ev);
          a.nozzle.x = p.x; a.nozzle.y = p.y;
          a.pipePts.push({ x: p.x, y: p.y });
          if (a.pipePts.length > 90) a.pipePts.shift();
          var allDone = true;
          a.cps.forEach(function (cp) {
            if (!cp.done && Math.hypot(p.x - cp.x, p.y - cp.y) <= 26) {
              cp.done = true;
              api.playNote(660 + a.cps.filter(function (q) { return q.done; }).length * 70, 0.08, 0.18);
            }
            if (!cp.done) allDone = false;
          });
          if (allDone) {
            a.step = 2; a.bagReady = false; a.piping = false;
            a.fx.push({ x: CW / 2, y: 42, text: '✨ SWIRL PIPED!', col: '#ffeb3b', life: 0.75 });
            renderCup();
          }
        }
        cv.addEventListener('pointerdown', function (ev) {
          if (!a || a.finished || a.step !== 1 || !a.bagReady) return;
          if (typeof initAudio === 'function') initAudio();
          a.piping = true;
          handlePipe(ev);
          try { cv.setPointerCapture(ev.pointerId); } catch (e) {}
        });
        cv.addEventListener('pointermove', function (ev) {
          if (!a || !a.piping) return;
          handlePipe(ev);
        });
        cv.addEventListener('pointerup', function () { a.piping = false; });
        cv.addEventListener('pointercancel', function () { a.piping = false; });
      }
    },
    tick: function (a, dt, api) {
      for (var xi = a.fx.length - 1; xi >= 0; xi--) {
        a.fx[xi].y -= 24 * dt; a.fx[xi].life -= dt;
        if (a.fx[xi].life <= 0) a.fx.splice(xi, 1);
      }
      var cv = document.getElementById('mgCanvas');
      if (cv) {
        var c = cv.getContext('2d'), t = a._animT || 0;
        c.save(); c.scale(2, 2);
        // Bakery counter & pastel pink wallpaper
        var bg = c.createLinearGradient(0, 0, 0, a.ch);
        bg.addColorStop(0, '#fce4ec'); bg.addColorStop(0.72, '#f8bbd0'); bg.addColorStop(0.72, '#d7a86e'); bg.addColorStop(1, '#b8834a');
        c.fillStyle = bg; c.fillRect(0, 0, a.cw, a.ch);

        // Bakery turntable stand
        c.fillStyle = '#eceff1'; c.strokeStyle = '#90a4ae'; c.lineWidth = 2;
        c.fillRect(a.cw / 2 - 14, 128, 28, 16); c.strokeRect(a.cw / 2 - 14, 128, 28, 16);
        c.beginPath(); c.ellipse(a.cw / 2, 128, 72, 14, 0, 0, Math.PI * 2); c.fill(); c.stroke();

        // Cupcake paper liner + base
        if (a.builtBase) {
          c.fillStyle = '#ec407a'; c.strokeStyle = '#880e4f'; c.lineWidth = 2;
          c.beginPath();
          c.moveTo(130, 96); c.lineTo(206, 96); c.lineTo(194, 128); c.lineTo(142, 128); c.closePath();
          c.fill(); c.stroke();
          c.fillStyle = a.builtBase.col;
          c.beginPath(); c.ellipse(168, 96, 40, 14, 0, 0, Math.PI * 2); c.fill();
          c.strokeStyle = '#5d3a1a'; c.lineWidth = 1.6; c.stroke();
        } else {
          c.strokeStyle = 'rgba(136,14,79,0.45)'; c.lineWidth = 2; c.setLineDash([5, 4]);
          c.beginPath(); c.ellipse(168, 108, 42, 20, 0, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
          c.fillStyle = '#880e4f'; c.font = 'bold 11px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText('1️⃣ Choose Cupcake Base Below', 168, 108);
        }

        // Piped frosting swirl (live stroke + completed lush swirl)
        if (a.builtSwirl) {
          if (a.step >= 2) {
            c.fillStyle = a.builtSwirl.col; c.strokeStyle = '#b08b57'; c.lineWidth = 2;
            c.beginPath(); c.ellipse(168, 86, 36, 13, 0, 0, Math.PI * 2); c.fill(); c.stroke();
            c.beginPath(); c.ellipse(168, 70, 27, 11, 0, 0, Math.PI * 2); c.fill(); c.stroke();
            c.beginPath(); c.ellipse(168, 56, 17, 9, 0, 0, Math.PI * 2); c.fill(); c.stroke();
          } else if (a.pipePts.length > 1) {
            c.strokeStyle = a.builtSwirl.col; c.lineWidth = 16; c.lineCap = 'round'; c.lineJoin = 'round';
            c.beginPath(); c.moveTo(a.pipePts[0].x, a.pipePts[0].y);
            for (var k = 1; k < a.pipePts.length; k++) c.lineTo(a.pipePts[k].x, a.pipePts[k].y);
            c.stroke();
            c.strokeStyle = 'rgba(160,120,70,0.35)'; c.lineWidth = 2; c.stroke();
          }
        }

        // Swirl checkpoints when bagReady
        c.textAlign = 'center'; c.textBaseline = 'middle';
        if (a.step === 1 && a.bagReady) {
          c.strokeStyle = 'rgba(255,193,7,0.7)'; c.lineWidth = 2.5; c.setLineDash([4, 4]);
          c.beginPath();
          a.cps.forEach(function (cp, idx) { if (idx === 0) c.moveTo(cp.x, cp.y); else c.lineTo(cp.x, cp.y); });
          c.stroke(); c.setLineDash([]);
          a.cps.forEach(function (cp, idx) {
            var pulse = cp.done ? 1 : 1 + Math.sin(t * 10 + idx) * 0.14;
            c.fillStyle = cp.done ? '#4caf50' : '#ffca28';
            c.strokeStyle = '#4e2e11'; c.lineWidth = 2;
            c.beginPath(); c.arc(cp.x, cp.y, 11 * pulse, 0, Math.PI * 2); c.fill(); c.stroke();
            c.fillStyle = cp.done ? '#fff' : '#3e2723'; c.font = 'bold 11px sans-serif';
            c.fillText(cp.done ? '✓' : String(idx + 1), cp.x, cp.y);
          });
          // Live piping nozzle following finger
          c.fillStyle = '#ffffff'; c.font = '24px sans-serif';
          c.fillText(a.builtSwirl ? a.builtSwirl.ico : '🍦', a.nozzle.x + 8, a.nozzle.y - 12);
        }

        // Chef Mama watching on left
        c.fillStyle = '#ffffff'; c.font = '32px sans-serif'; c.fillText('👩‍🍳', 40, 108);

        a.fx.forEach(function (f) {
          c.save(); c.globalAlpha = Math.max(0, Math.min(1, f.life * 1.5));
          c.font = 'bold 12px sans-serif'; c.lineWidth = 3; c.strokeStyle = '#2a1a10';
          c.strokeText(f.text, f.x, f.y); c.fillStyle = f.col; c.fillText(f.text, f.x, f.y);
          c.restore();
        });
        if (api.stage) api.stage.drawCanvasOverlay(c, a, a.cw, a.ch);
        c.restore();
      }
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Frosting Meltdown!',
          detail: 'Completed ' + a.oIdx + ' / ' + a.cfg.orders + ' Pup-Cups before the frosting melted!',
          fine: a.cfg.fine, fineLabel: 'Bakery Waste', loseHearts: a.cfg.loseHearts, rep: a.cfg.failRep,
          failRepMsg: '🧁 Pup-Cup bakery orders were incomplete!',
        });
      }
    },
  });

  // ============================================================================================
  // 36. MAMA'S SECRET RECIPE MEMORY (Cooking Mama Kitchen — Repeat Mama's Ingredient Drops!)
  // ============================================================================================
  var MAMA_TASTE_CFG = {
    easy:   { lens: [4, 5],    showSec: 0.46, time: 14, cash: 60,  hearts: 3,  rep: 0.11, shave: 900,  fine: 25,  failRep: -0.10, moodDrop: 8 },
    medium: { lens: [4, 5, 6], showSec: 0.38, time: 16, cash: 100, hearts: 5,  rep: 0.17, shave: 1500, fine: 50,  failRep: -0.18, moodDrop: 12 },
    hard:   { lens: [5, 6, 7], showSec: 0.30, time: 17, cash: 175, hearts: 8,  rep: 0.25, shave: 2700, fine: 85,  failRep: -0.26, moodDrop: 16 },
    expert: { lens: [6, 7, 8], showSec: 0.24, time: 17, cash: 280, hearts: 14, rep: 0.35, shave: 4500, fine: 135, failRep: -0.38, moodDrop: 22 },
  };
  var TASTE_INGS = [
    { id: 0, ico: '🥩', name: 'Prime Beef',   freq: 440 },
    { id: 1, ico: '🥕', name: 'Carrot',       freq: 523 },
    { id: 2, ico: '🐟', name: 'Wild Salmon',  freq: 587 },
    { id: 3, ico: '🎃', name: 'Pumpkin',      freq: 659 },
  ];

  MINIGAMES.register('mama_taste', {
    icon: '🥣',
    title: 'Mama\'s Secret Recipe',
    warn: '👩‍🍳 Cooking Mama: Secret Recipe in {s}…',
    area: 'kitchen',
    customTimer: true,
    start: function (diff, api) {
      var cfg = MAMA_TASTE_CFG[diff.id];
      var a = {
        kind: 'mama_taste', diff: diff, cfg: cfg,
        roundIdx: 0, seq: [], inputIdx: 0,
        phase: 'show', showIdx: -1, stepT: 0.45, litId: -1,
        timeLeft: cfg.time, maxTime: cfg.time, finished: false,
      };
      api.setActive(a);
      var padsHtml = TASTE_INGS.map(function (ing) {
        return '<button type="button" class="mg-trick-pad" id="mgTastePad' + ing.id + '" data-ing="' + ing.id + '">' +
          '<span class="mg-tp-ico">' + ing.ico + '</span><b>' + ing.name + '</b></button>';
      }).join('');
      openModal(
        '<div class="mg-head"><span>🥣 Mama\'s Secret Recipe</span>' + api.diffPill(diff) +
          '<span class="mg-score" id="mgScore">Course 1/' + cfg.lens.length + '</span>' +
          '<span class="mg-timer" id="mgTimer">' + cfg.time.toFixed(1) + 's</span></div>' +
        '<div class="mg-tbar"><div id="mgTbarFill" style="width:100%"></div></div>' +
        '<div class="mg-trick-status" id="mgTasteStatus">👩‍🍳 Watch Mama add ingredients to the pot…</div>' +
        '<div class="mg-trick-grid" id="mgTasteGrid">' + padsHtml + '</div>' +
        '<p class="mg-sub">Watch the order Mama drops ingredients into the pot, then tap them in the exact same order!</p>',
        'minigame', 'mg-card'
      );
      function buildCourse() {
        var len = cfg.lens[a.roundIdx];
        a.seq = [];
        for (var i = 0; i < len; i++) a.seq.push(api.randInt(0, TASTE_INGS.length - 1));
        a.inputIdx = 0; a.phase = 'show'; a.showIdx = -1; a.stepT = 0.45; a.litId = -1;
        var sc = document.getElementById('mgScore'), st = document.getElementById('mgTasteStatus');
        if (sc) sc.textContent = 'Course ' + (a.roundIdx + 1) + '/' + cfg.lens.length;
        if (st) st.textContent = '👩‍🍳 Watch Mama add ' + len + ' ingredients…';
      }
      a._buildCourse = buildCourse;
      buildCourse();
      var grid = document.getElementById('mgTasteGrid');
      if (grid) {
        grid.querySelectorAll('[data-ing]').forEach(function (btn) {
          btn.addEventListener('pointerdown', function () {
            if (!a || a.finished || a.phase !== 'input') return;
            if (typeof initAudio === 'function') initAudio();
            var id = +btn.getAttribute('data-ing');
            var ing = TASTE_INGS[id];
            if (ing) api.playNote(ing.freq, 0.14, 0.22);
            btn.classList.add('lit');
            setTimeout(function () { btn.classList.remove('lit'); }, 160);
            if (id === a.seq[a.inputIdx]) {
              a.inputIdx++;
              if (a.inputIdx >= a.seq.length) {
                a.roundIdx++;
                if (a.roundIdx >= cfg.lens.length) {
                  api.finish(true, {
                    headline: 'Master Chef Mama\'s Gold Star!',
                    detail: 'Memorized and cooked all ' + cfg.lens.length + ' courses of Mama\'s secret recipe!',
                    cash: cfg.cash, hearts: cfg.hearts, rep: cfg.rep, shave: cfg.shave,
                    xp: 16 + cfg.hearts * 2, shortTag: 'Master Chef!',
                  });
                } else {
                  buildCourse();
                }
              }
            } else {
              api.finish(false, {
                headline: 'Wrong Ingredient Added!',
                detail: 'Mixed up the secret recipe on Course ' + (a.roundIdx + 1) + '!',
                fine: cfg.fine, fineLabel: 'Spoiled Batch', moodDrop: cfg.moodDrop, rep: cfg.failRep,
                failRepMsg: '🥣 Added the wrong ingredient to Mama\'s secret stew!',
              });
            }
          });
        });
      }
    },
    tick: function (a, dt, api) {
      if (a.phase === 'show') {
        a.stepT -= dt;
        if (a.stepT <= 0) {
          if (a.litId >= 0) {
            var prevEl = document.getElementById('mgTastePad' + a.litId);
            if (prevEl) prevEl.classList.remove('lit');
            a.litId = -1;
            a.stepT = 0.14;
            return;
          }
          a.showIdx++;
          if (a.showIdx >= a.seq.length) {
            a.phase = 'input';
            var st = document.getElementById('mgTasteStatus');
            if (st) st.textContent = '🥄 Your turn! Tap the ' + a.seq.length + ' ingredients in order!';
            return;
          }
          var id = a.seq[a.showIdx];
          a.litId = id;
          var pad = document.getElementById('mgTastePad' + id);
          if (pad) pad.classList.add('lit');
          if (TASTE_INGS[id]) api.playNote(TASTE_INGS[id].freq, a.cfg.showSec * 0.8, 0.22);
          a.stepT = a.cfg.showSec;
        }
        return;
      }
      a.timeLeft -= dt;
      api.updateTimerBar();
      if (a.timeLeft <= 0) {
        api.finish(false, {
          headline: 'Recipe Timed Out!',
          detail: 'Took too long adding ingredients on Course ' + (a.roundIdx + 1) + '!',
          fine: a.cfg.fine, fineLabel: 'Spoiled Batch', moodDrop: a.cfg.moodDrop, rep: a.cfg.failRep,
          failRepMsg: '🥣 Mama\'s secret recipe timed out!',
        });
      }
    },
  });
})();
