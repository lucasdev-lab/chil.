/* Chil: small helpers shown only in the bell: low stock, this week's top spending, undo the last batch of tags. */
(function () {
  var C = window.Chil, U = C.U, S = C.Store, A = C.A, Ex = C.Extras = {};
  var KW = 'chil.wk.read';
  function jget(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }
  function jset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } }

  /* ---- undo the last batch of tags ---- */
  var snap = null, lastTap = 0, undoing = false;
  document.addEventListener('pointerdown', function () { lastTap = Date.now(); }, true);
  function take() { var m = {}; S.D.tx.forEach(function (r) { if (r && r.code) m[r.code] = JSON.stringify(r); }); return m; }
  var oc = S.commit;
  S.commit = function () {
    var ks = arguments.length ? Array.prototype.slice.call(arguments) : ['tx'], res;
    var hit = ks.indexOf('tx') >= 0;
    try {
      if (hit && !undoing && snap && Date.now() - lastTap < 2500) {
        var rows = [];
        S.D.tx.forEach(function (r) { var p = r && snap[r.code]; if (p && p !== JSON.stringify(r)) rows.push({ code: r.code, prev: p }); });
        if (rows.length >= 2 && rows.length <= 5000) { Ex.lastTag = { rows: rows, at: Date.now() }; }
      }
    } catch (e) { /* never block saving */ }
    res = oc.apply(S, arguments);
    if (hit) { try { snap = take(); } catch (e2) { snap = null; } }
    return res;
  };
  setTimeout(function () { try { if (!snap) snap = take(); } catch (e) { /* ignore */ } }, 3000);
  function tick() { try { if (S.D && S.D.ops && !(A.staffUI && A.staffUI()) && C.Ops.autoUse()) { if (A.updateBell) A.updateBell(); if (A.st && (A.st.tab === 'stock' || A.st.tab === 'home')) A.refresh(); } } catch (e) { /* never block the app */ } }
  setTimeout(tick, 4500); setInterval(tick, 10 * 60 * 1000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) tick(); });
  function undoOn() { return Ex.lastTag && Date.now() - Ex.lastTag.at < 15 * 60 * 1000; }
  Ex.undo = function () {
    var u = Ex.lastTag; if (!u) return; undoing = true;
    var by = {}; S.D.tx.forEach(function (r, i) { if (r && r.code) by[r.code] = i; });
    u.rows.forEach(function (x) { if (by[x.code] != null) S.D.tx[by[x.code]] = JSON.parse(x.prev); });
    S.commit('tx'); undoing = false; snap = take(); Ex.lastTag = null;
    U.toast(u.rows.length + ' payments put back', 2500); A.refresh();
  };

  /* ---- low stock ---- */
  function items() { return (S.D.ops && S.D.ops.items) || []; }
  function low() { return items().filter(function (i) { return (+i.min > 0 && i.qty <= +i.min && i.qty > 0) || (+i.rate > 0 && i.qty > 0 && i.qty / i.rate <= 3); }); }
  function weekDue() { return items().filter(function (i) { return +i.rate > 0 && (!i.rateOk || U.daysBetween(i.rateOk, U.todayISO()) >= 7); }); }

  /* ---- this week's biggest spending ---- */
  function weekKey() { var t = U.todayISO(), d = new Date(t + 'T00:00:00'); var dow = (d.getDay() + 6) % 7; return U.addDays(t, -dow); }
  function top3() {
    var from = U.addDays(U.todayISO(), -6), m = {}, tot = 0;
    S.D.tx.forEach(function (r) { if (r.dir === 'out' && r.date >= from && r.bucket !== 'notbusiness') { var k = r.tag || 'Not tagged'; m[k] = (m[k] || 0) + r.amount + (r.fee || 0); tot += r.amount; } });
    return Object.keys(m).sort(function (a, b) { return m[b] - m[a]; }).slice(0, 3).map(function (k) { return [k, U.round2(m[k])]; });
  }
  function wkUnread() { return top3().length && jget(KW, []).indexOf(weekKey()) < 0; }

  Ex.count = function () { return (low().length ? 1 : 0) + (weekDue().length ? 1 : 0) + (wkUnread() ? 1 : 0) + (undoOn() ? 1 : 0); };
  Ex.notes = function () {
    var h = '', ic = A.IC.bell;
    if (undoOn()) h += '<div class="note new"><span class="nb">' + ic + '</span><div class="grow"><b>You just tagged ' + Ex.lastTag.rows.length + ' payments</b><p>Changed your mind? Put them back as they were.</p><button class="btn small" data-x="undo">Undo</button></div></div>';
    var l = low();
    if (l.length) h += '<div class="note new"><span class="nb">' + ic + '</span><div class="grow"><b>' + (l.length === 1 ? 'One item is' : l.length + ' items are') + ' running low</b>' + l.slice(0, 6).map(function (i) { return '<p>' + U.esc(i.name) + ': ' + i.qty + ' left' + (+i.rate > 0 ? ', about ' + Math.max(1, Math.ceil(i.qty / i.rate)) + (Math.ceil(i.qty / i.rate) === 1 ? ' day' : ' days') + ' at ' + (+i.rate) + ' a day' : ' (warning at ' + (+i.min) + ')') + '</p>'; }).join('') + '<button class="btn small" data-x="stock">Restock now</button></div></div>';
    weekDue().slice(0, 3).forEach(function (i) { h += '<div class="note new"><span class="nb">' + ic + '</span><div class="grow"><b>Weekly check: ' + U.esc(i.name) + '</b><p>Chil is using ' + (+i.rate) + ' a day. Still right? Change it if not, and count what is left.</p><div class="row" style="gap:6px"><input class="in" style="width:42%" inputmode="decimal" data-wr="' + i.id + '" value="' + (+i.rate) + '" aria-label="Sold per day"><input class="in" style="width:42%" inputmode="decimal" data-wc="' + i.id + '" placeholder="Count now" aria-label="Count now"></div><button class="btn small" data-wk="' + i.id + '">Confirm</button></div></div>'; });
    var t = top3();
    if (t.length) h += '<div class="note' + (wkUnread() ? ' new' : '') + '"><span class="nb">' + ic + '</span><div class="grow"><b>Your biggest spending, last 7 days</b>' + t.map(function (x, i) { return '<p>' + (i + 1) + '. ' + U.esc(x[0]) + ': ' + U.money(x[1]) + '</p>'; }).join('') + '<button class="btn small ghost" data-x="spend">Open Expenditure</button></div></div>';
    return h;
  };
  Ex.wire = function (root) {
    U.$$('[data-wk]', root).forEach(function (b) { b.onclick = function () {
      var id = b.getAttribute('data-wk'), it = C.Ops.item(id); if (!it) return;
      var r = +U.$('[data-wr="' + id + '"]', root).value || 0, cv = U.$('[data-wc="' + id + '"]', root).value.trim();
      it.rate = Math.max(0, r); it.rateOk = U.todayISO(); if (!(it.rate > 0)) it.rateAt = null;
      if (cv !== '' && isFinite(+cv)) C.Ops.fixStock(id, +cv, null); else S.commit('ops');
      U.toast('Saved', 1800); A.refresh();
    }; });
    var u = U.$('[data-x=undo]', root); if (u) u.onclick = Ex.undo;
    var s = U.$('[data-x=stock]', root); if (s) s.onclick = function () { A.go('stock'); };
    var e = U.$('[data-x=spend]', root); if (e) e.onclick = function () { A.go('spend'); };
    if (top3().length) { var r = jget(KW, []); if (r.indexOf(weekKey()) < 0) { r.push(weekKey()); jset(KW, r.slice(-20)); setTimeout(A.updateBell, 500); } }
  };
})();
