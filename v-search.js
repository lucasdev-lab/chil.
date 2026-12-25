/* Chil: search across money records, debts and business evaluation rows. */
(function () {
  var C = window.Chil, U = C.U, S = C.Store, A = C.A;
  var q = '';

  function norm(s) { return String(s == null ? '' : s).toLowerCase(); }
  function commas(t) { return String(t).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function amounts(n) {
    if (n == null || isNaN(n)) return '';
    var r = U.round2(n), f = r.toFixed(2), i = f.split('.');
    return [String(r), f, commas(Math.round(r)), commas(i[0]) + '.' + i[1]].join(' ');
  }
  var cache = (typeof WeakMap !== 'undefined') ? new WeakMap() : null;
  function sigOf(r) { return [r.name, r.code, r.tag, r.bucket, r.account, r.amount, r.fee, r.balance, r.date, r.time, r.dir, r.sim, S.D.settings.simNames[r.sim] || '', A.needsTag(r) ? 1 : 0].join('\u0001'); }
  function txHay(r) {
    if (!cache) return txHayRaw(r);
    var sg = sigOf(r), c = cache.get(r);
    if (c && c.s === sg) return c.h;
    var h = txHayRaw(r); cache.set(r, { s: sg, h: h }); return h;
  }
  var filled = -1, warming = null, waiters = [];
  // Fill the search texts a little at a time (about 12 ms, then let the screen breathe), so typing never freezes the phone.
  function warm(done) {
    var rows = S.D.tx, n = rows.length;
    if (filled === n) { if (done) done(); return; }
    if (done) waiters.push(done);
    if (warming) return;
    var i = 0; warming = true;
    (function step() {
      var t0 = Date.now(), L = S.D.tx;
      if (L !== rows) { rows = L; n = L.length; i = 0; }
      while (i < n && Date.now() - t0 < 12) { txHay(rows[i]); i++; }
      if (i < n) { setTimeout(step, 8); return; }
      filled = n; warming = null; var w = waiters; waiters = []; w.forEach(function (f) { f(); });
    })();
  }
  function txHayRaw(r) {
    var d = U.parseISO(r.date);
    return norm([r.name, r.code, r.tag, r.bucket, r.account, amounts(r.amount), amounts(r.fee), amounts(r.balance), r.date, U.fmtDay(r.date), U.fmtDayYear(r.date),
      U.MONTHS[d.getMonth()], U.DAYS[d.getDay()], r.time, U.time12(r.time),
      r.dir === 'in' ? 'in income received money in' : r.dir === 'out' ? 'out expense sent spent money out' : 'own withdrawal transfer',
      S.D.settings.simNames[r.sim] || 'SIM ' + r.sim, A.needsTag(r) ? 'untagged not tagged' : ''].join(' | '));
  }
  function debtHay(d) {
    var i = A.debtInfo(d);
    return norm([d.name, d.desc, amounts(d.amount), amounts(i.bal), d.date, d.due, U.fmtDay(d.date), U.fmtDay(d.due), i.label,
      d.kind === 'owed' ? 'debtor debtors owed to me debt customer' : 'creditor creditors i owe credit supplier'].join(' | '));
  }
  function workHay(w) {
    return norm([w.item, w.date, U.fmtDay(w.date), amounts(+w.amount), w.kind === 'stock' ? 'stock bought' : 'expense cost', 'business'].join(' | '));
  }
  function matches(hay, toks) { return toks.every(function (t) { return hay.indexOf(t) >= 0; }); }

  function results() {
    var toks = norm(q).replace(/,/g, '').split(/\s+/).filter(Boolean);
    var out = { tx: [], debts: [], work: [] };
    if (!toks.length) return null;
    out.tx = S.D.tx.filter(function (r) { return matches(txHay(r), toks); }).sort(function (a, b) { return a.ts < b.ts ? 1 : -1; });
    out.debts = S.D.debts.filter(function (d) { return matches(debtHay(d), toks); });
    out.work = S.D.biz.rows.filter(function (w) { return matches(workHay(w), toks); });
    return out;
  }

  var shown = 60;
  function resultHTML() {
    var r = results();
    if (!r) return '<div class="empty">Search by name, amount, category, date or M-Pesa code.<br><span class="hint">Examples: "Mama Mboga", "1500", "food", "Nov", "business"</span></div>';
    var n = r.tx.length + r.debts.length + r.work.length;
    if (!n) return '<div class="empty"><b>We are sorry, we couldn\'t find your search.</b>Try a different name, amount or category.</div>';
    var h = '<p class="hint" style="margin:0 0 10px">' + n + (n === 1 ? ' result' : ' results') + '</p>';
    if (r.tx.length) {
      var ni = 0, no = 0, ai = 0, ao = 0;
      r.tx.forEach(function (t) { if (t.dir === 'in') { ni++; ai += t.amount; } else if (t.dir === 'out') { no++; ao += t.amount + (t.fee || 0); } });
      var net = U.round2(ai - ao);
      h += '<div class="card"><h3>Money (' + r.tx.length + ')</h3><div class="two" style="margin:0 0 8px"><div><small class="mute">Money in · ' + ni + (ni === 1 ? ' payment' : ' payments') + '</small><br><b class="pos">' + U.money(U.round2(ai)) + '</b></div><div><small class="mute">Money out · ' + no + (no === 1 ? ' payment' : ' payments') + '</small><br><b class="neg">' + U.money(U.round2(ao)) + '</b></div></div><p class="hint" style="margin:0 0 6px">Difference: <b class="' + (net >= 0 ? 'pos' : 'neg') + '">' + (net >= 0 ? '+' : '−') + U.money(Math.abs(net)) + '</b></p>';
      r.tx.slice(0, shown).forEach(function (t) {
        h += '<div class="list-item" data-tx="' + t.code + '" style="cursor:pointer"><div class="grow"><b>' + U.esc(t.name) + '</b><small>' + U.fmtDayYear(t.date) + ' · ' + U.time12(t.time) + ' · ' +
          (t.dir === 'own' ? 'Own money' : U.esc((t.bucket ? U.cap(t.bucket) + ' · ' : '') + (t.tag || (A.needsTag(t) ? 'Not tagged' : '')))) + '</small></div>' +
          '<b class="num ' + (t.dir === 'in' ? 'pos' : t.dir === 'out' ? 'neg' : 'mute') + '">' + (t.dir === 'in' ? '+' : t.dir === 'out' ? '−' : '') + U.money2(t.dir === 'out' ? t.amount + (t.fee || 0) : t.amount) + '</b></div>';
      });
      if (r.tx.length > shown) h += '<button class="btn small ghost block" id="q-more">Show 60 more (' + (r.tx.length - shown) + ' left)</button>';
      h += '</div>';
    }
    if (r.debts.length) {
      h += '<div class="card"><h3>Debtors and creditors (' + r.debts.length + ')</h3>';
      r.debts.forEach(function (d) {
        var i = A.debtInfo(d);
        h += '<div class="list-item" data-debt="' + d.id + '" style="cursor:pointer"><div class="grow"><b>' + U.esc(d.name) + '</b><small>' + (d.kind === 'owed' ? 'Debtor (owes me)' : 'Creditor (I owe)') + (d.desc ? ' · ' + U.esc(d.desc) : '') + (d.due ? ' · due ' + U.fmtDayYear(d.due) : '') + '</small></div>' +
          '<div class="right"><b class="num">' + U.money2(i.bal) + '</b><br><span class="pill ' + (i.key === 'over' ? 'bad' : i.key === 'paid' ? 'ok' : i.key === 'soon' ? 'warn' : '') + '">' + i.label + '</span></div></div>';
      });
      h += '</div>';
    }
    if (r.work.length) {
      h += '<div class="card"><h3>Business costs (' + r.work.length + ')</h3>';
      r.work.forEach(function (w) {
        h += '<div class="list-item" data-work="1" style="cursor:pointer"><div class="grow"><b>' + U.esc(w.item || (w.kind === 'stock' ? 'Stock' : 'Cost')) + '</b><small>' + U.fmtDayYear(w.date) + ' · ' + (w.kind === 'stock' ? 'Stock bought' : 'Other cost') + '</small></div><b class="num neg">' + U.money(+w.amount || 0) + '</b></div>';
      });
      h += '</div>';
    }
    return h;
  }

  A.V.search = {
    html: function () {
      return '<div class="row" style="margin-bottom:12px"><input class="in grow" id="q" type="search" inputmode="search" autocomplete="off" placeholder="Search name, amount, category..." value="' + U.esc(q) + '"><button class="btn ghost small hide" id="q-x">Clear</button></div><div id="q-res">' + resultHTML() + '</div>';
    },
    mount: function (root) {
      var inp = U.$('#q', root), res = U.$('#q-res', root), x = U.$('#q-x', root);
      function bind() {
        U.$$('[data-tx]', res).forEach(function (e) { e.onclick = function () { A.tagSheet(e.getAttribute('data-tx')); }; });
        U.$$('[data-debt]', res).forEach(function (e) { e.onclick = function () { A.V.debts.open(e.getAttribute('data-debt')); }; });
        U.$$('[data-work]', res).forEach(function (e) { e.onclick = function () { A.go('biz'); }; });
        x.classList.toggle('hide', !q);
        var mo = U.$('#q-more', res); if (mo) mo.onclick = function () { shown += 60; res.innerHTML = resultHTML(); bind(); };
      }
      var tm = 0;
      var seq = 0;
      function run() {
        var my = ++seq;
        if (q && filled !== S.D.tx.length) { res.innerHTML = '<p class="hint">Getting your records ready to search…</p>'; warm(function () { if (my === seq) { res.innerHTML = resultHTML(); bind(); } }); return; }
        res.innerHTML = resultHTML(); bind();
      }
      inp.oninput = function () { q = inp.value; shown = 60; x.classList.toggle('hide', !q); clearTimeout(tm); tm = setTimeout(run, S.D.tx.length > 800 ? 250 : 0); };
      warm();
      x.onclick = function () { q = ''; inp.value = ''; clearTimeout(tm); run(); inp.focus(); };
      bind();
      if (!q) setTimeout(function () { try { inp.focus(); } catch (e) { /* ignore */ } }, 50);
    },
    reset: function () { q = ''; }
  };
})();
