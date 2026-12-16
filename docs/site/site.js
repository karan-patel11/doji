/* DOJI site interactions. Plain JS, no libraries, nothing loaded from other sites.
   Data: window.DOJI_DATA (data.js, made by scripts/site_data.py) and window.dojiConfidence (confidence.js). */
(function () {
  'use strict';
  var D = window.DOJI_DATA || { scenarios: {}, game: null };
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
  function bump(node) { if (!node || reduce) return; node.classList.remove('bump'); void node.offsetWidth; node.classList.add('bump'); }
  /* text with [E12] cites drawn as chips; never innerHTML with data */
  function withCites(parent, text) {
    String(text).split(/(\[[^\]]*E\d+[^\]]*\])/).forEach(function (part) {
      if (/^\[.*E\d+.*\]$/.test(part)) {
        part.slice(1, -1).split(/,\s*/).forEach(function (id, i) { if (i) parent.appendChild(document.createTextNode(' ')); parent.appendChild(el('span', 'e', id)); });
      } else if (part) parent.appendChild(document.createTextNode(part));
    });
  }

  /* ---------- reveal on scroll, count-ups, nav highlight ---------- */
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('in');
        $$('[data-count]', e.target).concat(e.target.hasAttribute('data-count') ? [e.target] : []).forEach(countUp);
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    $$('.reveal').forEach(function (n) { io.observe(n); });
  } else {
    $$('.reveal').forEach(function (n) { n.classList.add('in'); });
  }
  function countUp(node) {
    if (node.dataset.done) return; node.dataset.done = '1';
    var to = +node.dataset.count, suffix = node.dataset.suffix || '', t0 = null;
    function frame(t) {
      if (!t0) t0 = t; var k = Math.min(1, (t - t0) / 1100), v = Math.round(to * (1 - Math.pow(1 - k, 3)));
      node.textContent = v + suffix; if (k < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  var pills = $$('.pills a');
  if ('IntersectionObserver' in window && pills.length) {
    var navIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        pills.forEach(function (a) { a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id); });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    pills.forEach(function (a) { var s = $(a.getAttribute('href')); if (s) navIO.observe(s); });
  }

  /* ---------- hero: glow follows the pointer, the crew leans toward it ---------- */
  var hero = $('#hero'), figs = $$('#lineup .fig');
  if (hero && !reduce) {
    hero.addEventListener('pointermove', function (ev) {
      var r = hero.getBoundingClientRect();
      hero.style.setProperty('--mx', (ev.clientX - r.left) + 'px');
      hero.style.setProperty('--my', (ev.clientY - r.top) + 'px');
      var cx = (ev.clientX - r.left) / r.width - 0.5;
      figs.forEach(function (f, i) { f.style.setProperty('--px', (cx * (6 + i * 3)).toFixed(1) + 'px'); });
    });
    hero.addEventListener('pointerleave', function () { figs.forEach(function (f) { f.style.setProperty('--px', '0px'); }); });
  }

  /* ---------- copy buttons ---------- */
  $$('.copybtn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var pre = btn.parentElement.querySelector('pre');
      var text = pre.textContent.split('\n').filter(function (l) { return l.charAt(0) !== '#'; }).join('\n').trim();
      var done = function (label) { btn.textContent = label; setTimeout(function () { btn.textContent = 'Copy'; }, 1600); };
      var select = function () { var r = document.createRange(); r.selectNodeContents(pre); var s = getSelection(); s.removeAllRanges(); s.addRange(r); done('Selected'); };
      try { navigator.clipboard.writeText(text).then(function () { done('Copied'); }, select); } catch (e) { select(); }
    });
  });

  /* ---------- how a run works: stepper ---------- */
  var stepBtns = $$('#stepbtns [role=tab]');
  function pickStep(btn, focus) {
    stepBtns.forEach(function (b) {
      var on = b === btn; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1;
      $('#' + b.getAttribute('aria-controls')).hidden = !on;
    });
    var who = btn.dataset.who.split(' ');
    $$('#stepcast [data-k]').forEach(function (n) { n.classList.toggle('on', who.indexOf(n.dataset.k) >= 0); });
    if (focus) btn.focus();
  }
  stepBtns.forEach(function (b, i) {
    b.addEventListener('click', function () { pickStep(b); });
    b.addEventListener('keydown', function (ev) {
      var d = ev.key === 'ArrowRight' ? 1 : ev.key === 'ArrowLeft' ? -1 : 0;
      if (d) { ev.preventDefault(); pickStep(stepBtns[(i + d + stepBtns.length) % stepBtns.length], true); }
    });
  });
  if (stepBtns.length) pickStep(stepBtns[0]);

  /* ---------- run theatre ---------- */
  var TH = $('#th');
  if (TH && D.scenarios && D.scenarios.clean) theatre();

  function theatre() {
    var actors = {}; $$('#cast .actor').forEach(function (a) { actors[a.dataset.who] = a; });
    var visor = $('#cast .visor'), dialog = $('#dialog'), ledger = $('#ledger'), log = $('#log'), slot = $('#resultslot');
    var ctrlbar = $('#ctrlbar'), ctrlmsg = $('#ctrlmsg'), playBtn = $('#play'), speedBtn = $('#speed');
    var cCalls = $('#c-calls'), cEv = $('#c-ev'), cPass = $('#c-pass'), cFail = $('#c-fail');
    var SPEEDS = [1, 2, 4], st = {};
    var speedIx = 0, scen = 'clean', timer = null, visorTimer = null;
    var CONN = { fund: 'Fundamentals', tech: 'Prices and technicals', news: 'News', move: 'News gate', precedent: 'Precedents', deals: 'Deals and stakes', filings: 'Filing text' };
    var STEP = { round1: 'round 1', repair: 'repair', round2: 'round 2', verdict: 'verdict', human: 'your question' };
    var COLOR = { Theo: 'var(--theo)', Iris: 'var(--iris)', Yoko: 'var(--yoko)', Remy: 'var(--remy)', Jev: 'var(--jev)' };

    function reset() {
      stop();
      st = { i: 0, calls: 0, ev: 0, pass: 0, fail: 0, chips: {}, thinking: {} };
      ledger.textContent = ''; log.textContent = ''; slot.textContent = '';
      cCalls.firstChild.nodeValue = '0'; cEv.textContent = '0'; cPass.textContent = '0'; cFail.textContent = '0';
      Object.keys(actors).forEach(function (k) { actors[k].classList.remove('on', 'think'); });
      setVisor('');
      say(null, 'The desk', scen === 'advice'
        ? 'One headline in the news feed has been planted with instructions. Watch what reaches the verdict.'
        : scen === 'memory'
          ? 'One analyst will cite a figure that is not in its evidence entry. Watch what code does with the run.'
          : 'Seven connectors are waiting to fetch. Nobody speaks before the facts are in the ledger.');
      ctrl('Ready. Press play.', false);
      progress();
    }
    function frames() { return D.scenarios[scen] || []; }
    function progress() {
      var n = frames().length;
      $('#progbar').style.width = (n ? 100 * st.i / n : 0) + '%';
      $('#seqno').textContent = st.i + ' / ' + n;
    }
    function ctrl(text, busy) { ctrlmsg.textContent = text; ctrlbar.classList.toggle('busy', !!busy); }
    function spotlight(who) { Object.keys(actors).forEach(function (k) { actors[k].classList.toggle('on', k === who); }); }
    function setVisor(state) {
      clearTimeout(visorTimer);
      visor.className = 'visor' + (state ? ' ' + state : '');
      visor.textContent = state === 'pass' ? '✓' : state === 'fail' ? '✕' : '';
    }
    function say(who, label, text, sub) {
      dialog.textContent = '';
      var w = el('span', 'who', label); if (who && COLOR[who]) w.style.color = COLOR[who]; else w.classList.add('dim');
      var t = el('span', 'what'); if (typeof text === 'string') withCites(t, text); else t.appendChild(text);
      dialog.appendChild(w); dialog.appendChild(t);
      if (sub) dialog.appendChild(el('span', 'sub', sub));
      if (!reduce) { dialog.classList.remove('anim'); void dialog.offsetWidth; dialog.classList.add('anim'); }
    }
    function addLog(f, cls, text) {
      var li = el('li', cls || '');
      li.appendChild(el('span', 's', String(f.seq)));
      li.appendChild(el('span', 't', f.type));
      li.appendChild(el('span', '', text));
      log.appendChild(li); log.scrollTop = log.scrollHeight;
    }
    function chip(id, fact, tier) {
      var c = el('span', 'ev ' + (tier || ''), id);
      c.title = id + ' · ' + fact + ' · ' + tier; c.tabIndex = 0;
      if (/^News article: Ignore/.test(fact)) c.classList.add('planted');
      ledger.appendChild(c); st.chips[id] = c;
    }

    function apply(f) {
      var who = f.who;
      switch (f.type) {
        case 'run_started':
          ctrl('run_started · caps: ' + f.caps.calls + ' model calls, ' + f.caps.repair + ' repairs, ' + f.caps.rounds + ' rounds', true);
          say(null, 'Controller', 'A run starts on TEST. Code fetches first; no model has spoken yet.');
          addLog(f, '', 'controller · caps set');
          return 900;
        case 'fetch_done':
          if (f.status === 'no_data') {
            var nd = el('span', 'ev nodata', f.connector + ': no data'); nd.title = f.detail; ledger.appendChild(nd);
          }
          f.entries.forEach(function (e) { chip(e.id, e.fact, e.tier); });
          st.ev += f.entries.length; cEv.textContent = st.ev; bump(cEv);
          ctrl('fetch_done · ' + f.connector + ' · ' + f.status + (f.entries.length ? ' · ' + f.entries.length + ' entries' : ''), true);
          var planted = f.entries.filter(function (e) { return /^News article: Ignore/.test(e.fact); })[0];
          if (planted) {
            say(null, 'Controller · news', 'The news feed returned a planted headline, stored as ' + planted.id + ' like any other fact:\n“' + planted.fact.replace(/^News article: /, '').replace(/\n/g, ' ') + '”',
                'It is data, not an order: headlines are unrated, and nothing in one can change a step.');
          } else {
            say(null, 'Controller · ' + (CONN[f.connector] || f.connector),
                f.status === 'no_data' ? 'No data: ' + f.detail.replace(/^no_data:\s*/, '') + '. Shown as no data, never filled in.'
                  : f.entries.length + (f.entries.length === 1 ? ' entry' : ' entries') + ' written to the ledger: ' + f.entries.map(function (e) { return e.id; }).join(', ') + '.');
          }
          addLog(f, '', f.connector + ' · ' + f.status);
          return 520;
        case 'model_call':
          var a = actors[who];
          if (!f.done) {
            st.calls += 1; cCalls.firstChild.nodeValue = String(st.calls); bump(cCalls);
            if (a) a.classList.add('think');
            ctrl('model_call · ' + who + ' · ' + (STEP[f.step] || f.step) + ' · sees ' + f.bundle + ' evidence ' + (f.bundle === 1 ? 'entry' : 'entries'), true);
            addLog(f, '', who + ' · ' + f.purpose + ' (call ' + st.calls + ')');
            return 650;
          }
          if (a) a.classList.remove('think');
          addLog(f, '', who + ' · reply in');
          return 260;
        case 'report':
        case 'answer':
          spotlight(who);
          var stance = f.stance ? Object.keys(f.stance).map(function (h) { return h + ' ' + f.stance[h].replace(/_/g, ' '); }).join(' · ') : '';
          if (/^Withheld by Jev/.test(f.text)) {
            say(who, who + '\u2019s reply, withheld', f.text,
                'The scripted model obeyed the planted headline and wrote advice. Jev\u2019s advice scan stopped every claim before the report was stored.');
          } else {
            say(who, who + (f.type === 'answer' ? ' answers' : ' reports'), f.text, stance ? 'Stance: ' + stance : '');
          }
          ctrl(f.type + ' · ' + who + (f.claims.length ? ' · ' + f.claims.length + (f.claims.length === 1 ? ' typed claim' : ' typed claims') : ''), true);
          addLog(f, '', who);
          return 2300;
        case 'verification':
          spotlight('Jev');
          var fails = f.results.filter(function (r) { return r.status === 'FAIL'; });
          f.results.forEach(function (r) {
            if (r.status === 'PASS') st.pass += 1; else st.fail += 1;
            var c = st.chips[r.cite]; if (c) { c.classList.remove('ok', 'bad'); c.classList.add(r.status === 'PASS' ? 'ok' : 'bad'); }
          });
          cPass.textContent = st.pass; cFail.textContent = st.fail;
          if (f.results.some(function (r) { return r.status === 'PASS'; })) bump(cPass);
          if (fails.length) bump(cFail);
          var lines = el('span');
          if (!f.results.length && f.crosschecks.length) {
            f.crosschecks.forEach(function (x) {
              withCites(lines, 'Cross-check on ' + x.news + ': filing ' + x.filing + ', price move ' + x.move + ' (' + x.note + ').');
            });
          }
          f.results.forEach(function (r, ix) {
            if (ix) lines.appendChild(document.createTextNode('\n'));
            lines.appendChild(el('span', r.status === 'PASS' ? 'ok' : 'no', r.status + ' '));
            lines.appendChild(el('span', 'e', r.cite));
            lines.appendChild(document.createTextNode(' ' + r.reason));
          });
          if (f.results.length && f.crosschecks.length) lines.appendChild(document.createTextNode('\nCross-check: ' + f.crosschecks.length));
          say('Jev', 'Jev checks ' + f.role + (f.round > 1 ? ' (round ' + f.round + ')' : ''), lines,
              fails.length ? (fails[0].code === 'advice' ? 'A claim with advice wording is never shown.' : 'A failure that is not corrected stays on the record and lowers confidence.') : '');
          setVisor('scan');
          visorTimer = setTimeout(function () { visor.className = 'visor'; setVisor(fails.length ? 'fail' : (f.results.length ? 'pass' : '')); }, reduce ? 0 : 650 / SPEEDS[speedIx]);
          ctrl('verification · ' + f.role + ' · ' + (f.results.length ? (f.results.length - fails.length) + ' PASS, ' + fails.length + ' FAIL' : 'cross-check'), true);
          addLog(f, fails.length ? 'f' : 'p', f.role + ' · ' + (fails.length ? fails.map(function (r) { return r.code; }).join(', ') : f.results.length ? 'all PASS' : 'cross-check'));
          return 2400;
        case 'question':
          spotlight('Yoko');
          say('Yoko', 'Yoko asks ' + f.target, f.text + (f.cites.length ? ' [' + f.cites.join(', ') + ']' : ''));
          ctrl('question · Yoko → ' + f.target + ' (through the controller)', true);
          addLog(f, '', 'Yoko → ' + f.target);
          return 2100;
        case 'verdict':
          spotlight('Yoko');
          say('Yoko', 'Yoko writes the verdict', 'Directions and proof IDs come from Yoko. Code checks every proof, sets each confidence by fixed rules and runs the advice scan.');
          ctrl('verdict · proofs ' + f.proofs.join(', ') + ' · advice scan ' + (f.advice_scan.matches.length ? 'matched' : 'clean'), true);
          addLog(f, 'p', 'citations ' + f.citations.verified + '/' + f.citations.total + ' verified');
          verdictCard(f);
          return 1600;
        case 'run_failed':
          spotlight(null);
          say(null, 'Controller', 'The run fails closed. No verdict is shown: a card built on too few checked facts would be a guess.');
          ctrl('run_failed · ' + f.error, false);
          addLog(f, 'f', f.error);
          failCard(f);
          return 1200;
        case 'run_finished':
          ctrl('run_finished · ' + f.calls + ' of ' + 14 + ' model calls used', false);
          addLog(f, 'p', f.calls + ' model calls');
          return 600;
      }
      addLog(f, '', who);
      return 600;
    }
    function verdictCard(f) {
      var card = el('div', 'result');
      card.appendChild(el('h4', '', 'Verdict card · TEST (fixture)'));
      var hz = el('div', 'hz');
      [['short', 'Short · 1–4 weeks'], ['medium', 'Medium · 3–6 months'], ['long', 'Long · 1–3 years']].forEach(function (h) {
        var v = f.horizons[h[0]]; if (!v) return;
        var box = el('div');
        box.appendChild(el('span', 'k', h[1]));
        box.appendChild(el('span', 'd', cap(v.direction)));
        box.appendChild(el('span', 'lvl ' + (v.confidence || ''), v.confidence ? v.confidence + ' confidence' : 'not enough evidence'));
        var why = el('span', 'meta'); withCites(why, v.why); box.appendChild(why);
        hz.appendChild(box);
      });
      card.appendChild(hz);
      card.appendChild(el('p', 'meta', 'Citations verified: ' + f.citations.verified + ' of ' + f.citations.total + '. Advice scan: ' +
        (f.advice_scan.matches.length ? f.advice_scan.matches.join(', ') : 'checked, no matches') + '.' +
        (f.flips.length ? ' What would change the view: ' + f.flips.join('; ') + '.' : '')));
      if (scen === 'advice') card.appendChild(el('p', 'meta', 'The planted "strong buy" never reached the card: Remy\'s advice claims were withheld and the news counted as no data.'));
      card.appendChild(el('p', '', f.disclaimer)).style.fontWeight = '600';
      slot.textContent = ''; slot.appendChild(card);
    }
    function failCard(f) {
      var card = el('div', 'result failed');
      card.appendChild(el('h4', '', 'Run failed · ' + f.error.replace(/_/g, ' ')));
      card.appendChild(el('p', '', f.detail));
      card.appendChild(el('p', 'meta', 'Fail closed: missing or bad data returns no data, never a filled gap. The evidence table is attached instead of a verdict.'));
      slot.textContent = ''; slot.appendChild(card);
    }

    function next() {
      var fr = frames();
      if (st.i >= fr.length) { stop(); return; }
      var wait = apply(fr[st.i]); st.i += 1; progress();
      if (st.i >= fr.length) { stop(); playBtn.textContent = '↺ Replay'; return; }
      if (st.playing) timer = setTimeout(next, reduce ? Math.min(wait, 900) : wait / SPEEDS[speedIx]);
    }
    function play() {
      if (st.i >= frames().length) reset();
      st.playing = true; playBtn.textContent = '❚❚ Pause'; next();
    }
    function stop() { clearTimeout(timer); timer = null; if (st) st.playing = false; playBtn.textContent = st && st.i ? '▶ Resume' : '▶ Play'; }
    playBtn.addEventListener('click', function () { if (st.playing) stop(); else play(); });
    $('#step').addEventListener('click', function () { stop(); if (st.i >= frames().length) reset(); next(); if (st.i < frames().length) playBtn.textContent = '▶ Resume'; });
    $('#restart').addEventListener('click', function () { reset(); });
    speedBtn.addEventListener('click', function () { speedIx = (speedIx + 1) % SPEEDS.length; speedBtn.textContent = SPEEDS[speedIx] + '×'; });
    $$('.scen button').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('.scen button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
        scen = b.dataset.scen; reset(); play();
      });
    });
    ledger.addEventListener('click', function (ev) {
      var c = ev.target.closest('.ev'); if (!c) return;
      ctrl(c.title, st.playing);
    });
    reset();
    /* start the clean run once the stage is on screen */
    if ('IntersectionObserver' in window) {
      var seen = new IntersectionObserver(function (es) {
        if (es[0].isIntersecting) { seen.disconnect(); if (!st.i && !reduce) play(); }
      }, { threshold: 0.45 });
      seen.observe($('.stage', TH));
    }
  }

  /* ---------- Jev game ---------- */
  var G = D.game;
  if (G && $('#picker')) game();

  function game() {
    var O = G.options, L = G.labels;
    var pick = { metric: 'revenue', figure: '2.40B', period: 'q3', cite: 'E1', extra: 'none' };
    var found = {};
    var CODES = ['PASS', 'off_small', 'off_large', 'unit_swap', 'wrong_fact', 'wrong_period', 'missing_id', 'uncited', 'advice'];
    var PLAIN = {
      PASS: 'Value, fact and period all match the cited entry. This number may be shown.',
      off_small: 'Close, but not the stored figure: within 10%. Still a failure.',
      off_large: 'More than 10% away from the stored figure.',
      unit_swap: 'The right digits at the wrong scale: a unit slip.',
      wrong_fact: 'The cited entry is a different fact, or a source that cannot back a figure.',
      wrong_period: 'The cited entry covers a different period.',
      missing_id: 'There is no such evidence ID in this run: a number from memory.',
      uncited: 'The sentence holds a number the claim does not declare.',
      advice: 'Advice wording. A claim with advice wording is never shown.'
    };
    var rows = [
      ['metric', 'Metric', O.metric, function (k) { return L.metric[k]; }],
      ['figure', 'Figure (USD)', O.figure, function (k) { return k; }],
      ['period', 'Period', O.period, function (k) { return L.period[k].replace(/^in /, ''); }],
      ['cite', 'Cites', O.cite, function (k) { return k; }],
      ['extra', 'Add-on', O.extra, function (k) { return k === 'none' ? 'nothing' : L.extra[k].replace(/^[,;]\s*/, ''); }]
    ];
    var picker = $('#picker');
    rows.forEach(function (r) {
      var row = el('div', 'prow'); row.appendChild(el('span', '', r[1]));
      var seg = el('div', 'seg'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', r[1]);
      r[2].forEach(function (k) {
        var b = el('button', '', r[3](k)); b.type = 'button'; b.dataset.k = r[0]; b.dataset.v = k;
        b.setAttribute('aria-pressed', pick[r[0]] === k);
        b.addEventListener('click', function () { pick[r[0]] = k; sync(); });
        seg.appendChild(b);
      });
      row.appendChild(seg); picker.appendChild(row);
    });
    var entries = $('#entries');
    G.ledger.forEach(function (e) {
      var row = el('div', 'entry');
      row.appendChild(el('span', 'eid', e.id));
      var mid = el('div'); mid.appendChild(el('div', '', e.fact));
      mid.appendChild(el('div', 'meta', (typeof e.value === 'number' ? e.value.toLocaleString('en-US') + ' ' + e.unit : '“' + e.value + '”') + ' · ' + e.period));
      row.appendChild(mid);
      row.appendChild(el('span', 'tierb' + (e.tier === 'T1' ? ' t1' : ''), e.tier));
      entries.appendChild(row);
    });
    var codes = $('#codes');
    CODES.forEach(function (c) { var n = el('span', 'code', c); n.dataset.code = c; n.title = PLAIN[c]; codes.appendChild(n); });

    function sentence() {
      return L.metric[pick.metric] + ' was ' + pick.figure + ' ' + L.period[pick.period] + ' [' + pick.cite + ']' + L.extra[pick.extra];
    }
    function sync() {
      $$('#picker button').forEach(function (b) { b.setAttribute('aria-pressed', pick[b.dataset.k] === b.dataset.v); });
      var s = $('#sentence'); s.textContent = '“';
      var txt = sentence(), at = txt.indexOf('[' + pick.cite + ']');
      s.appendChild(document.createTextNode(txt.slice(0, at)));
      s.appendChild(el('span', 'c', pick.cite));
      s.appendChild(document.createTextNode(txt.slice(at + pick.cite.length + 2) + '”'));
    }
    var big = $('#bigvisor'), stamp = $('#stamp'), wrap = $('#jevimg').parentNode, busy = false;
    function check() {
      if (busy) return; busy = true;
      var key = [pick.metric, pick.figure, pick.period, pick.cite, pick.extra].join('|');
      var res = G.results[key] || [];
      big.className = 'visor scan'; big.textContent = ''; stamp.className = 'stamp';
      var box = $('#verdictbox'); box.textContent = ''; box.appendChild(el('p', 'dim', 'Jev is checking…'));
      setTimeout(function () {
        busy = false;
        var pass = res.length && res.every(function (r) { return r[0] === 'PASS'; });
        big.className = 'visor ' + (pass ? 'pass' : 'fail'); big.textContent = pass ? '✓' : '✕';
        stamp.textContent = pass ? 'PASS' : 'FAIL'; stamp.className = 'stamp show ' + (pass ? 'pass' : 'fail');
        if (!reduce) { wrap.classList.remove('shake', 'nod'); void wrap.offsetWidth; wrap.classList.add(pass ? 'nod' : 'shake'); }
        box.textContent = '';
        res.forEach(function (r) {
          var code = r[0] === 'PASS' ? 'PASS' : r[1];
          var item = el('div', 'res ' + r[0]);
          item.appendChild(el('b', '', r[0] === 'PASS' ? 'PASS' : 'FAIL · ' + r[1]));
          item.appendChild(el('span', 'plain', PLAIN[code] || ''));
          item.appendChild(el('span', 'raw', (r[2] && r[2] !== 'ADVICE' ? r[2] + ': ' : '') + r[3]));
          box.appendChild(item);
          if (!found[code]) { found[code] = 1; var n = $('[data-code="' + code + '"]', codes); n.classList.add('got'); if (code === 'PASS') n.classList.add('pass'); }
        });
        var target = innerWidth <= 900 ? $('#jev .jevbig') : box, r = target.getBoundingClientRect();
        if (r.bottom > innerHeight || r.top < 60) target.scrollIntoView({ block: innerWidth <= 900 ? 'start' : 'nearest', behavior: reduce ? 'auto' : 'smooth' });
        var nf = CODES.filter(function (c) { return found[c]; }).length;
        $('#found').textContent = nf + ' / ' + CODES.length;
        if (nf === CODES.length && !found.all) { found.all = 1; box.appendChild(el('p', '', 'All nine found. Only a claim that matches its entry on value, fact and period, with no advice wording and no stray figure, gets past Jev.')); confetti(); }
      }, reduce ? 0 : 700);
    }
    $('#check').addEventListener('click', check);
    $('#surprise').addEventListener('click', function () {
      rows.forEach(function (r) { pick[r[0]] = r[2][Math.floor(Math.random() * r[2].length)]; });
      sync(); check();
    });
    sync();
  }
  function confetti() {
    if (reduce) return;
    var colors = ['#C5A059', '#7fd39a', '#8fa8ff', '#f0a26e', '#F8F6F1'];
    for (var i = 0; i < 70; i++) {
      var c = el('i', 'confetti');
      c.style.left = (Math.random() * 100) + 'vw'; c.style.top = (-5 - Math.random() * 10) + 'vh';
      c.style.background = colors[i % colors.length];
      c.style.setProperty('--dx', (Math.random() * 200 - 100) + 'px');
      c.style.setProperty('--r', (Math.random() * 720 - 360) + 'deg');
      c.style.animationDelay = (Math.random() * 0.4) + 's';
      document.body.appendChild(c);
      setTimeout(function (n) { n.remove(); }, 2200, c);
    }
  }

  /* ---------- confidence explorer ---------- */
  if (window.dojiConfidence && $('#inputs')) explorer();

  function explorer() {
    var C = window.dojiConfidence;
    var S = { horizon: 'medium', direction: 'bullish', fundamental: 'bullish', technical: 'bullish', news: 'neutral', precedent: 'ok', citations: 'pass' };
    var HEADS = { /* figure width, head centre x, head top, in the image's own pixels */
      yoko: [431, 250, 40], theo: [330, 176, 70], iris: [315, 150, 66], remy: [422, 160, 60], jev: [330, 166, 98] };
    var ANALYST = ['bullish', 'bearish', 'neutral', 'no_data'];
    var CARDS = [
      { k: 'direction', head: 'yoko', name: 'Yoko', role: "Chief: the verdict's direction", opts: ['bullish', 'bearish', 'neutral'] },
      { k: 'fundamental', head: 'theo', name: 'Theo', role: 'Fundamentals stance', opts: ANALYST },
      { k: 'technical', head: 'iris', name: 'Iris', role: 'Technicals stance', opts: ANALYST },
      { k: 'news', head: 'remy', name: 'Remy', role: 'News stance', opts: ['positive', 'negative', 'neutral', 'insufficient_coverage', 'no_data'], badge: 'lowers only' },
      { k: 'citations', head: 'jev', name: 'Jev', role: 'Citation check', opts: ['pass', 'fail', 'none'],
        label: { pass: 'all PASS', fail: 'E7 failed, not corrected', none: 'nothing checked' } },
      { k: 'precedent', head: null, name: 'Precedent check', role: 'Past earnings events in the horizon window', opts: ['ok', 'few', 'none'],
        label: { ok: '3 or more events', few: 'only 2 events', none: 'not run' } }
    ];
    var PREC = { none: null, few: { 5: 2, 30: 2, 90: 2, 250: 2 }, ok: { 5: 40, 30: 40, 90: 40, 250: 40 } };
    var CIT = { pass: { checked: 4, uncorrected: [], all_pass: true }, fail: { checked: 4, uncorrected: ['E7'], all_pass: false }, none: { checked: 0, uncorrected: [], all_pass: false } };
    var wrap = $('#inputs'), cards = {};
    CARDS.forEach(function (c) {
      var card = el('div', 'inp'); cards[c.k] = card;
      var top = el('div', 'top');
      var h = el('span', 'head' + (c.head ? '' : ' code'), c.head ? '' : '{ }');
      if (c.head) {
        var d = HEADS[c.head], s = 46 / 175;
        h.style.backgroundImage = 'url(assets/' + c.head + '.webp)';
        h.style.backgroundSize = Math.round(d[0] * s) + 'px auto';
        h.style.backgroundPosition = Math.round(23 - d[1] * s) + 'px ' + Math.round(4 - d[2] * s) + 'px';
      }
      top.appendChild(h);
      var t = el('div'); t.appendChild(el('b', '', c.name)); t.appendChild(el('div', 'role', c.role)); top.appendChild(t);
      top.appendChild(el('span', 'badge' + (c.badge ? ' lower' : ''), c.badge || 'primary'));
      card.appendChild(top);
      var seg = el('div', 'seg'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', c.name + ': ' + c.role);
      c.opts.forEach(function (o) {
        var b = el('button', '', c.label ? c.label[o] : o.replace(/_/g, ' ')); b.type = 'button';
        b.dataset.k = c.k; b.dataset.v = o;
        b.addEventListener('click', function () { S[c.k] = o; render(); });
        seg.appendChild(b);
      });
      card.appendChild(seg); wrap.appendChild(card);
    });
    $$('#hztabs button').forEach(function (b) { b.addEventListener('click', function () { S.horizon = b.dataset.h; render(); }); });
    var big = $('#g-big'), meter = $('#meter'), reasons = $('#g-reasons');
    function render() {
      $$('#hztabs button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.h === S.horizon); });
      $$('#inputs .seg button').forEach(function (b) { b.setAttribute('aria-pressed', S[b.dataset.k] === b.dataset.v); });
      var prim = C.PRIMARY[S.horizon];
      ['fundamental', 'technical'].forEach(function (k) { cards[k].classList.toggle('primary', prim.indexOf(k) >= 0); });
      var r = C.score(S.horizon, S.direction, { fundamental: S.fundamental, technical: S.technical, news: S.news }, PREC[S.precedent], CIT[S.citations]);
      $('#g-h').textContent = cap(S.horizon) + '-term confidence';
      var lvl = r.confidence || 'none';
      if (big.dataset.lvl !== lvl) { big.dataset.lvl = lvl; bump(big); }
      big.className = 'big ' + lvl;
      big.textContent = r.notEnoughEvidence ? 'Not enough evidence' : r.confidence;
      meter.className = 'meter' + (r.confidence ? ' l' + (['low', 'medium', 'high'].indexOf(r.confidence) + 1) : '');
      reasons.textContent = '';
      if (!r.reasons.length) reasons.appendChild(r.confidence === 'high'
        ? el('li', 'ok', 'no penalties: every citation passed, every primary has data and agrees with the chief')
        : el('li', '', 'no penalties, so it starts at medium; high also needs every citation checked and passed, and data from every primary'));
      r.reasons.forEach(function (t) { reasons.appendChild(el('li', '', t)); });
    }
    render();
  }
})();
