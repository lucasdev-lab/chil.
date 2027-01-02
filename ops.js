/* Chil Business: the daily-operations data and the sums. No screens here. */
(function () {
  var C = window.Chil, U = C.U, S = C.Store;
  var O = C.Ops = {};

  O.EXP_CATS = ['Rent', 'Wages', 'Transport', 'Electricity', 'Airtime', 'Licences', 'Other'];
  O.fresh = function () { return { v: 1, days: {}, exp: [], items: [], moves: [], own: [], closes: {}, alerts: [] }; };
  O.clean = function (o) {
    var out = O.fresh();
    if (!o || typeof o !== 'object') return out;
    if (o.days && typeof o.days === 'object') Object.keys(o.days).forEach(function (d) {
      var x = o.days[d]; if (x && Array.isArray(x.sales)) out.days[d] = { sales: x.sales.filter(function (s) { return s && s.id && s.amount > 0; }) };
    });
    ['exp', 'items', 'moves', 'own'].forEach(function (k) { if (Array.isArray(o[k])) out[k] = o[k].filter(function (x) { return x && x.id; }); });
    if (o.closes && typeof o.closes === 'object') out.closes = o.closes;
    if (Array.isArray(o.alerts)) out.alerts = o.alerts.filter(function (x) { return x && x.id; });
    return out;
  };
  function D() { return S.D.ops; }
  function by() { return C.A && C.A.byName ? C.A.byName() : ''; }
  function inR(d, a, b) { return d >= a && d <= b; }
  O.today = U.todayISO;

  /* ----- entering things ----- */
  O.addSale = function (kind, amount, name, date) {
    date = date || U.todayISO();
    var d = D().days[date] = D().days[date] || { sales: [] };
    var s = { id: U.uid(), kind: kind, amount: U.round2(amount), name: name || '', at: Date.now(), by: by() };
    d.sales.push(s);
    if (kind === 'credit') {
      var debt = { id: U.uid(), kind: 'owed', name: name || 'Customer', desc: 'Credit sale', amount: s.amount, date: date, due: '', payments: [], src: 'sale', sale: s.id };
      S.D.debts.push(debt); S.commit('debts');
    }
    S.commit('ops'); return s;
  };
  O.addExpense = function (cat, amount, note, date) {
    var e = { id: U.uid(), date: date || U.todayISO(), amount: U.round2(amount), cat: cat, paid: 'cash', note: note || '', at: Date.now(), by: by() };
    D().exp.push(e); S.commit('ops'); return e;
  };
  O.addOwn = function (kind, amount, note, date) {
    var e = { id: U.uid(), date: date || U.todayISO(), kind: kind, amount: U.round2(amount), note: note || '', at: Date.now(), by: by() };
    D().own.push(e); S.commit('ops'); return e;
  };
  O.removeEntry = function (type, id) {
    var o = D();
    if (type === 'sale') {
      Object.keys(o.days).forEach(function (d) { o.days[d].sales = o.days[d].sales.filter(function (s) { return s.id !== id; }); });
      S.D.debts = S.D.debts.filter(function (x) { return !(x.src === 'sale' && x.sale === id && !(x.payments || []).length); }); S.commit('debts');
    } else if (type === 'exp') o.exp = o.exp.filter(function (x) { return x.id !== id; });
    else if (type === 'move') {
      var m = o.moves.filter(function (x) { return x.id === id; })[0]; if (!m) return;
      S.D.debts = S.D.debts.filter(function (x) { return !(x.src === 'restock' && x.move === id && !(x.payments || []).length); }); S.commit('debts');
      o.moves = o.moves.filter(function (x) { return x.id !== id; });
      O.recompute(m.item);
    }
    S.commit('ops');
  };

  /* ----- stock ----- */
  O.item = function (id) { return D().items.filter(function (x) { return x.id === id; })[0]; };
  O.addItem = function (name, unit) { var it = { id: U.uid(), name: name, unit: unit || '', qty: 0, avg: 0 }; D().items.push(it); S.commit('ops'); return it; };
  O.restock = function (id, qty, cost, paid, supplier) {
    var it = O.item(id); if (!it) return null;
    var tot = it.qty * it.avg + cost; it.qty = U.round2(it.qty + qty); it.avg = it.qty > 0 ? tot / it.qty : 0;
    var m = { id: U.uid(), date: U.todayISO(), item: id, type: 'in', qty: qty, cost: U.round2(cost), paid: paid, supplier: supplier || '', ts: Date.now(), by: by() };
    D().moves.push(m);
    if (paid === 'credit') { S.D.debts.push({ id: U.uid(), kind: 'owe', name: supplier || 'Supplier', desc: 'Stock: ' + it.name, amount: U.round2(cost), date: m.date, due: '', payments: [], src: 'restock', move: m.id }); S.commit('debts'); }
    S.commit('ops'); return m;
  };
  O.takeOut = function (id, qty, why) {
    var it = O.item(id); if (!it) return null;
    var m = { id: U.uid(), date: U.todayISO(), item: id, type: why, qty: qty, cost: U.round2(qty * it.avg), unit: it.avg, ts: Date.now(), by: by() };
    it.qty = Math.max(0, U.round2(it.qty - qty)); D().moves.push(m); S.commit('ops'); return m;
  };
  // The stock count of an item is always what its entries add up to, so entries from two phones never fight.
  O.recompute = function (only) {
    D().items.forEach(function (it) {
      if (only && it.id !== only) return;
      var mv = D().moves.filter(function (m) { return m.item === it.id; }).sort(function (a, b) { return (a.ts || 0) - (b.ts || 0); }), q = 0, a = 0;
      mv.forEach(function (m) {
        if (m.type === 'in') { var tot = q * a + m.cost; q += m.qty; a = q > 0 ? tot / q : 0; }
        else if (m.type === 'fix') { q += m.qty; if (m.avg != null) a = m.avg; }
        else q -= m.qty;
        if (q < 0) q = 0;
      });
      it.qty = U.round2(q); it.avg = a;
    });
  };
  // One tap: the item is finished. Stock goes to zero and the owner is told.
  O.markFinished = function (id) {
    var it = O.item(id); if (!it) return;
    if (it.qty > 0) O.takeOut(id, it.qty, 'finished');
    D().alerts = D().alerts || [];
    D().alerts.push({ id: U.uid(), item: id, name: it.name, by: by(), at: Date.now(), seen: false });
    S.commit('ops');
  };
  // Items with a daily rate use themselves up by that rate, one 'finished' entry per day (same entry id on every phone, so nothing is counted twice).
  O.daysLeft = function (it) { return it && +it.rate > 0 ? it.qty / +it.rate : null; };
  O.autoUse = function () {
    var today = U.todayISO(), changed = false;
    D().items.forEach(function (it) {
      var rate = +it.rate; if (!(rate > 0)) return;
      if (!it.rateAt) { it.rateAt = today; changed = true; return; }
      var n = Math.min(60, U.daysBetween(it.rateAt, today)); if (n <= 0) return;
      var d = it.rateAt, i, was = it.qty;
      for (i = 0; i < n; i++) {
        var id = 'au-' + it.id + '-' + d;
        if (!D().moves.some(function (m) { return m.id === id; }) && it.qty > 0) {
          var q = Math.min(rate, it.qty), m = { id: id, date: d, item: it.id, type: 'finished', qty: q, cost: U.round2(q * it.avg), unit: it.avg, ts: Date.parse(d + 'T23:59:00') || Date.now(), by: 'Auto', auto: true };
          D().moves.push(m); it.qty = Math.max(0, U.round2(it.qty - q));
        }
        d = U.addDays(d, 1);
      }
      it.rateAt = today; changed = true;
      if (was > 0 && it.qty <= 0) { D().alerts = D().alerts || []; var aid = 'al-' + it.id + '-' + today; if (!D().alerts.some(function (x) { return x.id === aid; })) D().alerts.push({ id: aid, item: it.id, name: it.name, by: 'Auto', at: Date.now(), seen: false, auto: true }); }
    });
    if (changed) S.commit('ops');
    return changed;
  };
  O.unseenAlerts = function () { return (D().alerts || []).filter(function (a) { return !a.seen; }); };
  O.fixStock = function (id, qty, avg) {
    var it = O.item(id); if (!it) return;
    var d = U.round2(qty - it.qty), avgChanged = avg != null && Math.abs(avg - it.avg) > 0.001;
    if (d !== 0 || avgChanged) D().moves.push({ id: U.uid(), date: U.todayISO(), item: id, type: 'fix', qty: d, cost: 0, avg: avg != null ? avg : null, ts: Date.now(), by: by() });
    O.recompute(id); S.commit('ops');
  };
  O.deleteItem = function (id) { var o = D(); o.items = o.items.filter(function (x) { return x.id !== id; }); o.moves = o.moves.filter(function (m) { return m.item !== id || m.type === 'finished' || m.type === 'damaged' || m.type === 'home'; }); S.commit('ops'); };
  O.stockValue = function () { return U.round2(D().items.reduce(function (t, i) { return t + i.qty * i.avg; }, 0)); };

  /* ----- money in the tills ----- */
  O.lastClose = function () { var ks = Object.keys(D().closes).sort(); return ks.length ? ks[ks.length - 1] : null; };
  O.cashMoves = function (a, b) {   // net change in cash drawer between two dates (inclusive)
    var t = 0;
    Object.keys(D().days).forEach(function (d) { if (inR(d, a, b)) D().days[d].sales.forEach(function (s) { if (s.kind === 'cash') t += s.amount; }); });
    D().exp.forEach(function (e) { if (inR(e.date, a, b)) t -= e.amount; });
    D().moves.forEach(function (m) { if (m.type === 'in' && m.paid === 'cash' && inR(m.date, a, b)) t -= m.cost; });
    D().own.forEach(function (e) { if (inR(e.date, a, b)) t += e.kind === 'in' ? e.amount : -e.amount; });
    S.D.tx.forEach(function (r) {   // cash moving to or from M-Pesa and the bank: the balances exchange hands
      if (!inR(r.date, a, b)) return;
      if (r.kind === 'deposit' && r.xfer) t -= r.amount; else if ((r.kind === 'withdrawal' || r.kind === 'atm') && r.xfer) t += r.amount; else if (r.kind === 'cash-to-bank') t -= r.amount;
    });
    return U.round2(t);
  };
  O.cashNow = function () {
    var lc = O.lastClose(), base = lc ? D().closes[lc].counted : 0;
    return U.round2(base + O.cashMoves(lc ? U.addDays(lc, 1) : '0000-00-00', '9999-12-31'));
  };
  O.cashExpected = function (date) {
    var prev = Object.keys(D().closes).sort().filter(function (d) { return d < date; }).pop();
    return U.round2((prev ? D().closes[prev].counted : 0) + O.cashMoves(prev ? U.addDays(prev, 1) : '0000-00-00', date));
  };
  function latest(test, field) {
    var best = null; S.D.tx.forEach(function (r) { if (!r.bank && r[field] != null && test(r) && (!best || (r.ts || '') > (best.ts || ''))) best = r; });
    return best ? best[field] : null;
  }
  O.mpesaBal = function () { return latest(function (r) { return r.account === 'M-PESA' || r.account === 'Both'; }, 'balance'); };
  O.pochiBal = function () { var a = latest(function (r) { return r.account === 'Pochi'; }, 'balance'), b = latest(function (r) { return r.pochiBal != null; }, 'pochiBal'); return a == null ? b : b == null ? a : (function () { var ta = '', tb = ''; S.D.tx.forEach(function (r) { if (r.account === 'Pochi' && r.balance === a) ta = r.ts || ta; if (r.pochiBal === b) tb = r.ts || tb; }); return ta >= tb ? a : b; })(); };
  O.shwariBal = function () { return latest(function () { return true; }, 'shwariBal'); };
  O.bankBal = function () {
    var cb = S.D.cash.bankBal || {}, ks = Object.keys(cb), t = 0, any = false;
    ks.forEach(function (k) { t += cb[k]; any = true; });
    var seen = {};
    S.D.tx.filter(function (r) { return r.bank && r.balance != null && !(r.account in cb); }).sort(function (a, b) { return (b.ts || '') < (a.ts || '') ? -1 : 1; }).forEach(function (r) { if (!seen[r.account]) { seen[r.account] = 1; t += r.balance; any = true; } });
    return any ? U.round2(t) : null;
  };

  /* ----- messages waiting for the owner ----- */
  O.needsConfirm = function (r) { return !!r && (r.dir === 'in' || r.dir === 'out') && !r.conf && !r.xfer; };
  /* A remembered person is found even when the bank or M-Pesa writes the name in another order, with a phone number or with stars. */
  O.pkey = function (name) { return String(name || '').toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(Boolean).sort().join(' '); };
  var ri = null;
  function rIndex() {
    var R = S.D.rules, n = Object.keys(R).length;
    if (ri && ri.R === R && ri.n === n) return ri.m;
    var m = {};
    Object.keys(R).forEach(function (k) { var i = k.lastIndexOf('|'); if (i < 0) return; var pre = k.slice(0, i + 1); if (/^(conf\|(in|out)\||in\||out\||own\|)$/.test(pre)) { var pk = O.pkey(k.slice(i + 1)); if (pk && !m[pre + pk]) m[pre + pk] = R[k]; } });
    ri = { R: R, n: n, m: m }; return m;
  }
  O.ruleFind = function (pre, r) { var k = U.key(r.name); if (!k) return null; return S.D.rules[pre + k] || rIndex()[pre + O.pkey(r.name)] || null; };
  O.autoRule = function (r) { var ru = O.ruleFind('conf|' + r.dir + '|', r); return ru && ru.auto && ru.conf ? ru : null; };
  // What a business or personal tag means in To confirm
  O.confOf = function (x) {
    var t = U.key(x.tag || '');
    if (!t || t === 'business debt') return null;
    if (x.dir === 'out' && t === 'savings') return 'savings';
    if (x.bucket === 'business') return x.dir === 'in' ? 'sale' : (t === 'stock' ? 'stock' : 'expense');
    if (x.bucket === 'personal') return x.dir === 'out' ? 'home' : 'notbiz';
    return null;
  };
  // Remember these people: next time the same person arrives, Chil does it for you.
  O.learn = function (list, conf, tag) {
    if (conf === 'debt' || conf === 'other' || conf === 'own') return 0;
    var n = 0, seen = {};
    list.forEach(function (x) {
      var nm = U.key(x.name); if ((x.dir !== 'in' && x.dir !== 'out') || !nm) return;
      var id = x.dir + '|' + O.pkey(x.name); if (seen[id]) return; seen[id] = 1;
      S.D.rules['conf|' + x.dir + '|' + nm] = { conf: conf, tag: tag || null, auto: true };
      if (x.bucket && x.tag) S.D.rules[x.dir + '|' + nm] = { bucket: x.bucket, tag: x.tag };
      n++;
    });
    return n;
  };
  O.pending = function (date) { return S.D.tx.filter(function (r) { return O.needsConfirm(r) && (!date || r.date === date); }); };
  O.confirm = function (r, conf, tag, quiet) {
    r.conf = conf; if (tag) r.tag = tag; else if (conf === 'sale') r.tag = 'Sales';
    r.bucket = conf === 'sale' || conf === 'expense' || conf === 'stock' ? 'business' : (conf === 'home' ? 'personal' : r.bucket);
    delete r.auto;
    if (conf === 'own') { S.D.rules['own|' + U.key(r.name)] = { own: true }; if (!quiet) S.commit('rules'); C.A.setTransfer(r, true, quiet); }
    if (conf === 'debt' && r.dir === 'in') {
      var k = U.key(r.name), d = S.D.debts.filter(function (x) { return x.kind === 'owed' && U.key(x.name) === k && C.A.debtInfo(x).key !== 'paid'; })[0];
      if (d) { d.payments = d.payments || []; d.payments.push({ id: U.uid(), date: r.date, amount: Math.min(r.amount, C.A.debtInfo(d).bal), code: r.code }); if (!quiet) S.commit('debts'); }
    }
    if (!quiet) S.commit('tx');
  };
  O.undoConfirm = function (r) { if (r.xfer) C.A.setTransfer(r, false); delete r.conf; S.commit('tx'); };

  /* ----- the sums (any date range) ----- */
  O.range = function (a, b) {
    var o = D(), R = { sales: 0, cashSales: 0, creditSales: 0, phoneSales: 0, cogs: 0, loss: 0, home: 0, exp: 0, bought: 0, cats: {}, hcats: {}, capital: 0, save: 0, n: 0 };
    Object.keys(o.days).forEach(function (d) { if (inR(d, a, b)) o.days[d].sales.forEach(function (s) { R.sales += s.amount; if (s.kind === 'credit') R.creditSales += s.amount; else R.cashSales += s.amount; }); });
    S.D.tx.forEach(function (r) {
      if (!inR(r.date, a, b) || !r.conf) return;
      if (r.conf === 'sale' && r.dir === 'in') { R.sales += r.amount; R.phoneSales += r.amount; }
      else if (r.conf === 'capital' && r.dir === 'in') R.capital += r.amount;
      else if (r.conf === 'savings' && r.dir === 'out') R.save += r.amount;
      else if (r.conf === 'home' && r.dir === 'out') { R.home += r.amount; var hc = r.tag || 'Personal'; R.hcats[hc] = (R.hcats[hc] || 0) + r.amount; }
      else if (r.conf === 'expense' && r.dir === 'out') { var c = r.tag || 'Other'; R.exp += r.amount; R.cats[c] = (R.cats[c] || 0) + r.amount; }
    });
    o.own.forEach(function (e) { if (inR(e.date, a, b)) { if (e.kind === 'in') R.capital += e.amount; else { R.home += e.amount; R.hcats.Cash = (R.hcats.Cash || 0) + e.amount; } } });
    o.exp.forEach(function (e) { if (inR(e.date, a, b)) { R.exp += e.amount; R.cats[e.cat] = (R.cats[e.cat] || 0) + e.amount; } });
    o.moves.forEach(function (m) {
      if (!inR(m.date, a, b)) return;
      if (m.type === 'finished') R.cogs += m.cost; else if (m.type === 'damaged') R.loss += m.cost; else if (m.type === 'home') { R.home += m.cost; R.hcats.Stock = (R.hcats.Stock || 0) + m.cost; } else if (m.type === 'in') R.bought += m.cost;
    });
    ['sales', 'cashSales', 'creditSales', 'phoneSales', 'cogs', 'loss', 'home', 'exp', 'bought', 'capital', 'save'].forEach(function (k) { R[k] = U.round2(R[k]); });
    R.gross = U.round2(R.sales - R.cogs); R.profit = U.round2(R.sales - R.cogs - R.loss - R.exp);
    return R;
  };
  O.monthRange = function (key) { var p = key.split('-'); var last = new Date(+p[0], +p[1], 0).getDate(); return [key + '-01', key + '-' + U.pad(last)]; };
  O.month = function (key) { var r = O.monthRange(key); return O.range(r[0], r[1]); };
  O.prevMonth = function (key) { var p = key.split('-').map(Number); var d = new Date(p[0], p[1] - 2, 1); return d.getFullYear() + '-' + U.pad(d.getMonth() + 1); };
  O.day = function (d) { return O.range(d, d); };
  O.months = function () {
    var ks = {}, o = D(), t = U.monthKey(U.todayISO());
    function add(d) { if (d) ks[d.slice(0, 7)] = 1; }
    Object.keys(o.days).forEach(function (d) { if (o.days[d].sales.length) add(d); });
    o.exp.forEach(function (e) { add(e.date); }); o.moves.forEach(function (m) { add(m.date); });
    S.D.tx.forEach(function (r) { if (r.conf === 'sale' || r.conf === 'expense') add(r.date); });
    ks[t] = 1; return Object.keys(ks).sort();
  };
  O.activeDays = function () {
    var ks = {}, d0 = D();
    Object.keys(d0.days).forEach(function (d) { if (d0.days[d].sales.length) ks[d] = 1; });
    d0.exp.forEach(function (e) { ks[e.date] = 1; }); d0.moves.forEach(function (m) { if (m.type !== 'fix') ks[m.date] = 1; });
    S.D.tx.forEach(function (r) { if (r.conf === 'sale' || r.conf === 'expense' || r.conf === 'home') ks[r.date] = 1; });
    return Object.keys(ks).filter(Boolean).sort();
  };
  O.bestDay = function (key) {
    var r = O.monthRange(key), best = null, seen = {};
    Object.keys(D().days).forEach(function (d) { if (d >= r[0] && d <= r[1]) seen[d] = 1; });
    S.D.tx.forEach(function (x) { if (x.conf === 'sale' && x.date >= r[0] && x.date <= r[1]) seen[x.date] = 1; });
    Object.keys(seen).forEach(function (d) { var p = O.day(d).sales; if (!best || p > best.v) best = { d: d, v: p }; });
    return best;
  };
  O.owedToMe = function () { return C.A.debtTotals('owed').open; };
  O.iOwe = function () { return C.A.debtTotals('owe').open; };
  O.all = function () { return O.range('0000-00-00', '9999-12-31'); };
  /* Record-keeping score out of 10: the days with a real record, out of the days the person works, over the last 30 days
     (or since their first record). Real records only: tagged payments, sales, restocks, cash entries and personal entries. */
  O.recScore = function () {
    var D = S.D, has = {}, first = '', i;
    function mark(d) { if (d && /^\d{4}-\d\d-\d\d$/.test(d)) { has[d] = 1; if (!first || d < first) first = d; } }
    (D.tx || []).forEach(function (x) { if (x.conf || x.tag || x.bucket) mark(x.date); });
    Object.keys((D.ops && D.ops.days) || {}).forEach(function (d) { if (D.ops.days[d].sales && D.ops.days[d].sales.length) mark(d); });
    ((D.ops && D.ops.moves) || []).forEach(function (x) { mark(x.date); });
    Object.keys((D.cash && D.cash.days) || {}).forEach(mark);
    ((D.cash && D.cash.used) || []).forEach(function (x) { mark(x.date); });
    (D.personal || []).forEach(function (x) { mark(x.date); });
    var rest = (D.settings && D.settings.restDays) || [], today = U.todayISO(), start = U.addDays(today, -29);
    if (!first) return { s: 0, kept: 0, days: 0, streak: 0 };
    if (first > start) start = first;
    var kept = 0, days = 0, d;
    for (d = start; d <= today; d = U.addDays(d, 1)) {
      if (rest.indexOf(new Date(d + 'T00:00:00').getDay()) >= 0) continue;
      days++; if (has[d]) kept++;
    }
    var streak = 0; d = has[today] ? today : U.addDays(today, -1);
    for (i = 0; i < 400; i++) { if (rest.indexOf(new Date(d + 'T00:00:00').getDay()) >= 0) { d = U.addDays(d, -1); continue; } if (has[d]) { streak++; d = U.addDays(d, -1); } else break; }
    return { s: days ? Math.round(kept * 100 / days) / 10 : 0, kept: kept, days: days, streak: streak };
  };
  O.years = function () { var y = {}; O.months().forEach(function (k) { y[k.slice(0, 4)] = 1; }); return Object.keys(y).sort(); };
  O.hasData = function () { var o = D(); return o.items.length || o.exp.length || Object.keys(o.days).length; };
})();
