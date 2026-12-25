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
  function undoOn() { return Ex.lastTag && Date.now() - Ex.lastTag.at < 15 * 60 * 1000; }
  Ex.undo = function () {
    var u = Ex.lastTag; if (!u) return; undoing = true;
    var by = {}; S.D.tx.forEach(function (r, i) { if (r && r.code) by[r.code] = i; });
    u.rows.forEach(function (x) { if (by[x.code] != null) S.D.tx[by[x.code]] = JSON.parse(x.prev); });
    S.commit('tx'); undoing = false; snap = take(); Ex.lastTag = null;
    U.toast(u.rows.length + ' payments put back', 2500); A.refresh();
  };

  /* ---- low stock ---- */
  function low() { return ((S.D.ops && S.D.ops.items) || []).filter(function (i) { return +i.min > 0 && i.qty <= +i.min; }); }

  /* ---- this week's biggest spending ---- */
  function weekKey() { var t = U.todayISO(), d = new Date(t + 'T00:00:00'); var dow = (d.getDay() + 6) % 7; return U.addDays(t, -dow); }
  function top3() {
    var from = U.addDays(U.todayISO(), -6), m = {}, tot = 0;
    S.D.tx.forEach(function (r) { if (r.dir === 'out' && r.date >= from && r.bucket !== 'notbusiness') { var k = r.tag || 'Not tagged'; m[k] = (m[k] || 0) + r.amount + (r.fee || 0); tot += r.amount; } });
    return Object.keys(m).sort(function (a, b) { return m[b] - m[a]; }).slice(0, 3).map(function (k) { return [k, U.round2(m[k])]; });
  }
  function wkUnread() { return top3().length && jget(KW, []).indexOf(weekKey()) < 0; }

  Ex.count = function () { return (low().length ? 1 : 0) + (wkUnread() ? 1 : 0) + (undoOn() ? 1 : 0); };
  Ex.notes = function () {
    var h = '', ic = A.IC.bell;
    if (undoOn()) h += '<div class="note new"><span class="nb">' + ic + '</span><div class="grow"><b>You just tagged ' + Ex.lastTag.rows.length + ' payments</b><p>Changed your mind? Put them back as they were.</p><button class="btn small" data-x="undo">Undo</button></div></div>';
    var l = low();
    if (l.length) h += '<div class="note new"><span class="nb">' + ic + '</span><div class="grow"><b>' + (l.length === 1 ? 'One item is' : l.length + ' items are') + ' running low</b>' + l.slice(0, 6).map(function (i) { return '<p>' + U.esc(i.name) + ': ' + i.qty + ' left (warning at ' + (+i.min) + ')</p>'; }).join('') + '<button class="btn small" data-x="stock">Open Stock</button></div></div>';
    var t = top3();
    if (t.length) h += '<div class="note' + (wkUnread() ? ' new' : '') + '"><span class="nb">' + ic + '</span><div class="grow"><b>Your biggest spending, last 7 days</b>' + t.map(function (x, i) { return '<p>' + (i + 1) + '. ' + U.esc(x[0]) + ': ' + U.money(x[1]) + '</p>'; }).join('') + '<button class="btn small ghost" data-x="spend">Open Expenditure</button></div></div>';
    return h;
  };
  Ex.wire = function (root) {
    var u = U.$('[data-x=undo]', root); if (u) u.onclick = Ex.undo;
    var s = U.$('[data-x=stock]', root); if (s) s.onclick = function () { A.go('stock'); };
    var e = U.$('[data-x=spend]', root); if (e) e.onclick = function () { A.go('spend'); };
    if (top3().length) { var r = jget(KW, []); if (r.indexOf(weekKey()) < 0) { r.push(weekKey()); jset(KW, r.slice(-20)); setTimeout(A.updateBell, 500); } }
  };
})();
