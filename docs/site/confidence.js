/* DOJI confidence rules (src/stockdesk/engine/confidence.py, score()), ported line by line for the site's
   confidence explorer. Checked against the Python on all 6,480 input combinations the explorer offers before it
   was committed. If the Python changes, port the change here and check again. */
(function (root) {
  'use strict';
  var LEVELS = ['low', 'medium', 'high'];
  var PRIMARY = { short: ['technical'], medium: ['fundamental', 'technical'], long: ['fundamental'] };
  var CEILING = { short: 2, medium: 2, long: 1 };
  var WINDOWS = { short: [5], medium: [30, 90], long: [250] };   // stockdesk/confidence.py PRECEDENT_WINDOWS
  var MIN_EVENTS = 3;                                              // stockdesk/confidence.py MIN_EVENTS
  var MISSING_PRIMARY_CAP = 1;
  var LONG_CAP_REASON = 'capped: about 3 years of filings, no valuation data';
  var OPPOSES = { bullish: 'negative', bearish: 'positive' };

  /* horizon: short|medium|long; direction: bullish|bearish|neutral (Yoko's);
     stances: {fundamental, technical: bullish|bearish|neutral|no_data,
               news: positive|negative|neutral|insufficient_coverage|no_data};
     precedent: null (not run) or {5: n, 30: n, 90: n, 250: n} events per window;
     citations: {checked, uncorrected: [ids], all_pass} */
  function score(horizon, direction, stances, precedent, citations) {
    var primaries = PRIMARY[horizon];
    var withData = primaries.filter(function (r) { return stances[r] !== 'no_data'; });
    var missing = primaries.filter(function (r) { return stances[r] === 'no_data'; });
    if (!withData.length) {
      return { confidence: null, notEnoughEvidence: true, consensus: null, primaries: primaries,
               reasons: ['not enough evidence: every primary has no data'] };
    }
    var seen = [];
    withData.forEach(function (r) { if (seen.indexOf(stances[r]) < 0) seen.push(stances[r]); });
    var consensus = seen.length === 1 ? seen[0] : null;

    var reasons = [];
    if (citations.uncorrected.length) reasons.push('uncorrected citation failure: ' + citations.uncorrected.join(', '));
    if (OPPOSES[direction] === stances.news) reasons.push('news disagrees');
    if (precedent === null) {
      reasons.push('no precedent check');
    } else {
      var n = Math.min.apply(null, WINDOWS[horizon].map(function (w) { return precedent[w] || 0; }));
      if (n < MIN_EVENTS) reasons.push('only ' + n + ' precedent events');
    }
    var notes = [];
    if (stances.news === 'insufficient_coverage' || stances.news === 'no_data') {
      notes.push('news: ' + stances.news.replace(/_/g, ' ') + ' (kept, no change)');
    }

    var value = 1 - reasons.length;
    if (!reasons.length && citations.all_pass && !missing.length && consensus === direction) value = 2;
    if (missing.length && value > MISSING_PRIMARY_CAP) notes.push('capped at medium: no data from ' + missing.join(', '));
    if (missing.length) value = Math.min(value, MISSING_PRIMARY_CAP);
    if (value > CEILING[horizon]) notes.push(LONG_CAP_REASON);
    value = Math.min(value, CEILING[horizon]);
    if (consensus !== direction) {
      reasons.push('chief direction ' + direction + ' differs from the code consensus (' +
                   (consensus || 'primaries split') + ')');
      value = 0;
    }
    return { confidence: LEVELS[Math.max(0, Math.min(value, 2))], notEnoughEvidence: false, consensus: consensus,
             primaries: primaries, reasons: reasons.concat(notes) };
  }

  root.dojiConfidence = { score: score, PRIMARY: PRIMARY };
})(typeof window !== 'undefined' ? window : globalThis);
