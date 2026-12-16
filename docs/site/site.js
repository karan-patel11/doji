/* DOJI site interactions. Plain JS, no libraries, nothing loaded from other sites.
   Data: window.DOJI_DATA (data.js, made by scripts/site_data.py). */
(function () {
  'use strict';
  var D = window.DOJI_DATA || {};
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function replay(node, cls) { if (reduce || !node) return; node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); }

  /* ---------- reveal on scroll, nav ---------- */
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -6% 0px' });
    $$('.reveal').forEach(function (n) { io.observe(n); });
  } else {
    $$('.reveal').forEach(function (n) { n.classList.add('in'); });
  }
  var nav = $('.nav');
  function onScroll() { nav.classList.toggle('solid', window.scrollY > 24); }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  var links = $$('.links a');
  if ('IntersectionObserver' in window) {
    var navIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) links.forEach(function (a) { a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id); });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('main > section').forEach(function (s) { navIO.observe(s); });
  }

  /* ---------- the crew ---------- */
  var CREW = [
    { k: 'jev', name: 'Jev', role: 'Verifier · code, not a model', w: 330,
      quote: 'I’m not a model. I check every number and stamp PASS or FAIL.',
      desc: 'Checks every number an analyst cites against its evidence entry, on value, fact and period, scans for advice wording, and stamps PASS or FAIL.',
      tags: ['Value', 'Fact', 'Period', 'Advice scan'] },
    { k: 'iris', name: 'Iris', role: 'Technicals', w: 315,
      quote: 'Price, volume and tested signals. That’s my lane.',
      desc: 'Price, volume and tested technical signals from daily prices. When news is cited, code looks for an unusual price move on that date in Iris’s lane.',
      tags: ['Price', 'Volume', 'Tested signals'] },
    { k: 'yoko', name: 'Yoko', role: 'Chief', w: 431,
      quote: 'I run the debate and write the verdict. Code sets the confidence, not me.',
      desc: 'Runs the debate, asks up to three follow-up questions and writes the verdict: Bullish, Bearish or Neutral for each horizon, with proof IDs. Code, not Yoko, sets the confidence.',
      tags: ['Debate', 'Follow-up questions', 'Verdict'] },
    { k: 'theo', name: 'Theo', role: 'Fundamentals', w: 330,
      quote: 'Filings and financials. Every figure I give carries its evidence ID.',
      desc: 'SEC filings and financials. When news is cited, code looks for a filing near that date in Theo’s lane.',
      tags: ['SEC filings', 'Financials'] },
    { k: 'remy', name: 'Remy', role: 'News and events', w: 422,
      quote: 'Headlines and company events. News can only lower confidence.',
      desc: 'News headlines and company events. Headlines stay unrated until the proposed publisher tier list is approved, and news can only lower confidence, never raise it.',
      tags: ['Headlines', 'Company events'] }
  ];
  var cur = 2;
  var stageBtns = $$('#lineup [role=radio]'), thumbs = $$('#thumbs [role=tab]'), crewSec = $('#crew');

  function show(i, opts) {
    opts = opts || {};
    i = (i + CREW.length) % CREW.length;
    var changed = i !== cur; cur = i;
    var c = CREW[i];
    stageBtns.forEach(function (b, j) { b.setAttribute('aria-checked', j === i); b.tabIndex = j === i ? 0 : -1; });
    thumbs.forEach(function (b, j) { b.setAttribute('aria-selected', j === i); b.tabIndex = j === i ? 0 : -1; });
    if (opts.focusStage) stageBtns[i].focus();
    if (opts.focusThumb) thumbs[i].focus();
    if (!changed && !opts.force) return;
    crewSec.dataset.c = c.k;
    var img = $('#show-img');
    img.src = 'assets/' + c.k + '.webp'; img.width = c.w; img.height = 778;
    replay(img, 'swap');
    $('#show-n').textContent = '0' + (i + 1);
    $('#show-role').textContent = c.role;
    $('#show-name').textContent = c.name;
    $('#show-quote').textContent = '“' + c.quote + '”';
    $('#show-desc').textContent = c.desc;
    var tags = $('#show-tags'); tags.textContent = '';
    c.tags.forEach(function (t) { tags.appendChild(el('li', '', t)); });
    ['#show-role', '#show-name', '#show-quote', '#show-desc', '#show-tags'].forEach(function (s) { replay($(s), 'swap'); });
  }
  function arrows(list, opt) {
    list.forEach(function (b, j) {
      b.addEventListener('click', function () { show(j); });
      b.addEventListener('keydown', function (ev) {
        var d = (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') ? 1 : (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') ? -1 : 0;
        if (ev.key === 'Home') d = -cur; if (ev.key === 'End') d = CREW.length - 1 - cur;
        if (d) { ev.preventDefault(); var o = {}; o[opt] = true; show(cur + d, o); }
      });
    });
  }
  arrows(stageBtns, 'focusStage');
  arrows(thumbs, 'focusThumb');
  $('#prev').addEventListener('click', function () { show(cur - 1); });
  $('#next').addEventListener('click', function () { show(cur + 1); });
  /* swipe the arch on touch screens */
  var arch = $('.arch'), x0 = null;
  arch.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
  arch.addEventListener('touchend', function (e) {
    if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 40) show(cur + (dx < 0 ? 1 : -1));
  });

  /* hero: soft light follows the pointer, the crew leans toward it */
  var hero = $('#hero'), figs = $$('#lineup img');
  if (hero && !reduce && window.matchMedia('(hover: hover)').matches) {
    hero.addEventListener('pointermove', function (ev) {
      var r = hero.getBoundingClientRect();
      hero.style.setProperty('--mx', (ev.clientX - r.left) + 'px');
      hero.style.setProperty('--my', (ev.clientY - r.top) + 'px');
      var cx = (ev.clientX - r.left) / r.width - 0.5;
      figs.forEach(function (f, i) { f.style.setProperty('--px', (cx * (4 + i * 2.5)).toFixed(1) + 'px'); });
    });
    hero.addEventListener('pointerleave', function () { figs.forEach(function (f) { f.style.setProperty('--px', '0px'); }); });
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
      missing_id: 'There is no such evidence ID: a number from memory.',
      uncited: 'The sentence holds a number the claim does not declare.',
      advice: 'Advice wording. A claim with advice wording is never shown.'
    };
    var rows = [
      ['metric', 'Metric', O.metric, function (k) { return L.metric[k]; }],
      ['figure', 'Figure, USD', O.figure, function (k) { return k; }],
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

    function sentence() { return L.metric[pick.metric] + ' was ' + pick.figure + ' ' + L.period[pick.period] + ' [' + pick.cite + ']' + L.extra[pick.extra]; }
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
      var res = G.results[[pick.metric, pick.figure, pick.period, pick.cite, pick.extra].join('|')] || [];
      big.className = 'visor scan'; big.textContent = ''; stamp.className = 'stamp';
      var box = $('#verdictbox'); box.textContent = ''; box.appendChild(el('p', 'muted', 'Jev is checking…'));
      setTimeout(function () {
        busy = false;
        var pass = res.length && res.every(function (r) { return r[0] === 'PASS'; });
        big.className = 'visor ' + (pass ? 'pass' : 'fail'); big.textContent = pass ? '✓' : '✕';
        stamp.textContent = pass ? 'PASS' : 'FAIL'; stamp.className = 'stamp show ' + (pass ? 'pass' : 'fail');
        replay(wrap, pass ? 'nod' : 'shake');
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
        var target = innerWidth <= 900 ? $('#jev .jevbig') : box, rr = target.getBoundingClientRect();
        if (rr.bottom > innerHeight || rr.top < 70) target.scrollIntoView({ block: innerWidth <= 900 ? 'start' : 'nearest', behavior: reduce ? 'auto' : 'smooth' });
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
    var colors = ['#C5A059', '#E7D5A9', '#8F6E35', '#F8F6F1'];
    for (var i = 0; i < 60; i++) {
      var c = el('i', 'confetti');
      c.style.left = (Math.random() * 100) + 'vw'; c.style.top = (-5 - Math.random() * 10) + 'vh';
      c.style.background = colors[i % colors.length];
      c.style.setProperty('--dx', (Math.random() * 200 - 100) + 'px');
      c.style.setProperty('--r', (Math.random() * 720 - 360) + 'deg');
      c.style.animationDelay = (Math.random() * 0.4) + 's';
      document.body.appendChild(c);
      setTimeout(function (n) { n.remove(); }, 2400, c);
    }
  }
})();
