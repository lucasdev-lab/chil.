/* Chil core: shared state, sheets, summaries, rules, debts maths. Views live in v-*.js */
(function () {
  var C = window.Chil, U = C.U, S = C.Store;
  var A = { V: {}, st: {
    tab: 'home', sim: 0, month: 'all',
    sumMode: 'day', sumDay: U.todayISO(), sumMonth: U.monthKey(U.todayISO()), sumYear: String(new Date().getFullYear()),
    debtView: 'owed', bizMonth: 'all', cmpOpen: false, cashDay: U.todayISO(), bsDate: U.todayISO(), custMonth: 'all', custOpen: {}
  } };
  C.A = A;

  function ic(path) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + path + '</svg>'; }
  A.IC = {
    money: ic('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h4"/>'),
    home: ic('<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10M10 20v-6h4v6"/>'),
    bellGold: '<svg class="gold" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M12 2.5c-.8 0-1.4.6-1.4 1.4v.6C7.8 5.2 6 7.6 6 10.5V15l-2 2.3V18h16v-.7L18 15v-4.5c0-2.9-1.8-5.3-4.6-6v-.6c0-.8-.6-1.4-1.4-1.4z" fill="#F5B921" stroke="#B77A06" stroke-width="1.2" stroke-linejoin="round"/><path d="M9.6 18.6a2.5 2.5 0 0 0 4.8 0z" fill="#E09A0B" stroke="#B77A06" stroke-width="1"/><path d="M8.8 8.6c.4-1.2 1.3-2 2.4-2.3" stroke="#FFE59A" stroke-width="1.4" stroke-linecap="round" fill="none"/></svg>',
    bell: ic('<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/>'),
    sum: ic('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
    plus: ic('<path d="M12 5v14M5 12h14"/>'),
    biz: ic('<path d="M3 17l5-5 4 4 8-9"/><path d="M15 7h5v5"/>'),
    calc: ic('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h2M14 12h2M8 16h2M14 16h2"/>'),
    debt: ic('<path d="M4 4h16v16H4zM4 10h16M10 4v16"/>'),
    more: ic('<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>'),
    spend: ic('<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>'),
    help: ic('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17h.01"/>'),
    social: ic('<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>'),
    people: ic('<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 5.2a3.2 3.2 0 0 1 0 5.6M18 14.3c1.8.8 3 2.6 3 4.7"/>'),
    search: ic('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>'),
    gear: ic('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>')
  };

  /* ---------- sheets (bottom pop-ups) ---------- */
  A.sheet = function (html, mount) {
    var b = U.$('#sheet-body');
    b.innerHTML = html;
    if (!U.$('#sheet').classList.contains('open') && A.nav) { A.nav.guard(); if (A.nav.ready) A.nav.push(); }
    U.$('#sheet').classList.add('open');
    U.$('#sheet .body').scrollTop = 0;
    if (mount) mount(b);
  };
  A.closeSheet = function () { U.$('#sheet').classList.remove('open'); U.$('#sheet-body').innerHTML = ''; };
  A.confirm = function (title, text, okLabel, fn, danger) {
    A.sheet('<h2>' + U.esc(title) + '</h2><p class="mute">' + U.esc(text) + '</p><div class="gap"></div>' +
      '<div class="row"><button class="btn ghost grow" data-x="no">Cancel</button><button class="btn ' + (danger ? 'danger' : 'green') + ' grow" data-x="yes">' + U.esc(okLabel) + '</button></div>',
      function (b) {
        U.$('[data-x=no]', b).onclick = A.closeSheet;
        U.$('[data-x=yes]', b).onclick = function () { A.closeSheet(); fn(); };
      });
  };

  /* ---------- records and rules ---------- */
  A.ruleKey = function (r) { return r.dir + '|' + U.key(r.name); };
  A.applyRules = function (list) {
    var rules = S.D.rules, n = 0, biz = A.has && A.has('business'), O_ = C.Ops;
    list.forEach(function (r) {
      if (r.dir === 'own') return;
      if (O_ && O_.ruleFind('own|', r) && !r.xfer && !r.tag && (r.dir === 'in' || r.dir === 'out')) { A.setTransfer(r, true); n++; return; }   // learned: this name is your own money moving
      var ru = O_ ? O_.ruleFind(r.dir + '|', r) : rules[A.ruleKey(r)];
      if (!ru) return;
      var changed = false;
      if (ru.bucket && (r.auto || !r.bucket)) { r.bucket = ru.bucket; delete r.auto; changed = true; }
      if (!r.tag && ru.tag) { r.tag = ru.tag; changed = true; }
      if (changed) { n++; if (r.tag && U.key(r.tag) === 'business debt') A.syncLoan(r); }
    });
    return n;
  };
  // Does the record still need the owner's attention?
  A.needsTag = function (r) {
    if (r.dir === 'own') return false;
    if (A.has && A.has('business')) return r.dir === 'in' ? !r.bucket : (!r.tag);   // business account: money in is Business by default; money out is Personal by default but needs a category
    if (r.dir === 'in') return !r.bucket || !r.tag;
    if (r.tag === 'Savings') return false;
    return !r.bucket || !r.tag;
  };
  // Rows with no category yet (shown on request in a business account, so only the non-business ones need changing)
  A.noCategory = function (r) { return r.dir !== 'own' && !r.tag && !(r.dir === 'out' && r.tag === 'Savings'); };
  A.allTags = function (dir) {
    var base = A.modeTags ? A.modeTags(dir) : (dir === 'in' ? S.IN_TAGS : S.OUT_TAGS);
    var seen = {}, out = [];
    base.concat(S.D.settings.customTags || []).forEach(function (t) { if (!seen[U.key(t)]) { seen[U.key(t)] = 1; out.push(t); } });
    return out;
  };
  A.rememberTag = function (t) {
    if (!t) return;
    var all = S.IN_TAGS.concat(S.OUT_TAGS).concat(S.D.settings.customTags || []).map(U.key);
    if (all.indexOf(U.key(t)) < 0) { S.D.settings.customTags.push(t); S.commit('settings'); }
  };

  /* ---------- periods and summaries ---------- */
  A.inPeriod = function (mode, val) {
    return S.D.tx.filter(function (r) { return r.date.indexOf(val) === 0 && (mode !== 'day' || r.date === val); });
  };
  A.periodList = function () {
    var s = A.st;
    if (s.sumMode === 'day') return A.inPeriod('day', s.sumDay);
    if (s.sumMode === 'month') return A.inPeriod('month', s.sumMonth);
    return A.inPeriod('year', s.sumYear);
  };
  A.periodLabel = function () {
    var s = A.st;
    if (s.sumMode === 'day') return U.fmtDayLong(s.sumDay);
    if (s.sumMode === 'month') return U.monthLabel(s.sumMonth);
    return 'Year ' + s.sumYear;
  };

  A.summarize = function (list) {
    var s = { inn: 0, spent: 0, saved: 0, fees: 0, left: 0, inBiz: 0, inPer: 0, inUn: 0, outBiz: 0, outPer: 0, outUn: 0, outFee: 0,
      cats: {}, from: {}, count: list.length, untagged: 0, check: 0 };
    list.forEach(function (r) {
      var fee = r.fee || 0;
      if (r.check) s.check++;
      if (A.needsTag(r)) s.untagged++;
      if (r.dir === 'in') {
        s.inn += r.amount;
        if (r.bucket === 'business') s.inBiz += r.amount; else if (r.bucket === 'personal') s.inPer += r.amount; else s.inUn += r.amount;
        s.from[r.name] = (s.from[r.name] || 0) + r.amount;
      } else if (r.dir === 'out') {
        s.fees += fee;
        if (r.tag === 'Savings') {
          s.saved += r.amount; s.spent += fee;
          if (fee) s.cats['Transaction cost'] = (s.cats['Transaction cost'] || 0) + fee;
          s.cats.Savings = (s.cats.Savings || 0) + r.amount;
          s.outFee += fee;
        } else {
          var tot = r.amount + fee;
          s.spent += tot;
          if (r.bucket === 'business') s.outBiz += tot; else if (r.bucket === 'personal') s.outPer += tot; else s.outUn += tot;
          var c = r.tag || 'Not tagged yet';
          s.cats[c] = (s.cats[c] || 0) + r.amount;
          if (fee) s.cats['Transaction cost'] = (s.cats['Transaction cost'] || 0) + fee;
        }
      } else { // own money moved (withdrawals): only the fee is a cost
        if (fee) { s.fees += fee; s.spent += fee; s.outFee += fee; s.cats['Transaction cost'] = (s.cats['Transaction cost'] || 0) + fee; }
      }
    });
    ['inn', 'spent', 'saved', 'fees', 'inBiz', 'inPer', 'inUn', 'outBiz', 'outPer', 'outUn', 'outFee'].forEach(function (k) { s[k] = U.round2(s[k]); });
    s.left = U.round2(s.inn - s.spent - s.saved);
    Object.keys(s.cats).forEach(function (k) { s.cats[k] = U.round2(s.cats[k]); });
    Object.keys(s.from).forEach(function (k) { s.from[k] = U.round2(s.from[k]); });
    return s;
  };
  A.sorted = function (obj) {
    return Object.keys(obj).map(function (k) { return [k, obj[k]]; }).sort(function (a, b) { return b[1] - a[1]; });
  };

  /* ---------- daily cash: the owner types opening cash and closing cash; Chil works out the cash sales ---------- */
  A.bizPaid = function (date) {
    return U.round2(U.sum(S.D.biz.rows.filter(function (r) { return r.date === date; }), function (r) { return +r.amount || 0; }));
  };
  A.cashUsedList = function (date) { return S.D.cash.used.filter(function (x) { return !date || x.date === date; }); };
  A.cashBankedList = function (date) { return S.D.cash.banked.filter(function (x) { return !date || x.date === date; }); };
  // One entry per day with any activity.
  // Cash sales = closing cash - opening cash + cash used + business costs paid + deposits to M-Pesa - withdrawals + cash banked.
  A.ledger = function () {
    var byDay = {}, dates = {};
    S.D.tx.forEach(function (r) { (byDay[r.date] = byDay[r.date] || []).push(r); dates[r.date] = 1; });
    Object.keys(S.D.cash.days).forEach(function (d) { var c = S.D.cash.days[d]; if (c.in || c.open != null || c.close != null) dates[d] = 1; });
    S.D.cash.used.forEach(function (x) { dates[x.date] = 1; });
    S.D.cash.banked.forEach(function (x) { dates[x.date] = 1; });
    S.D.biz.rows.forEach(function (r) { dates[r.date] = 1; });
    return Object.keys(dates).sort().map(function (d) {
      var txs = byDay[d] || [], sm = A.summarize(txs), c = S.D.cash.days[d] || { in: 0, open: null, close: null };
      var dep = 0, wd = 0, banked = 0;
      txs.forEach(function (r) {
        if (r.kind === 'deposit') dep += r.amount;
        else if (r.kind === 'withdrawal' || r.kind === 'atm') wd += r.amount;
        else if (r.kind === 'cash-to-bank') banked += r.amount;
      });
      A.cashBankedList(d).forEach(function (x) { banked += x.amount; });
      var ub = 0, up = 0;
      A.cashUsedList(d).forEach(function (x) { if (x.bucket === 'business') ub += x.amount; else up += x.amount; });
      var bp = A.bizPaid(d), used = ub + up, derived = c.open != null && c.close != null;
      var raw = derived ? U.round2(c.close - c.open + used + bp + dep - wd + banked) : (c.in || 0);
      return { date: d, open: c.open, close: c.close, derived: derived, mIn: sm.inn, mOut: U.round2(sm.spent + sm.saved),
        cashInRaw: raw, cashIn: Math.max(0, raw), cashUsed: U.round2(used), cashUsedBiz: U.round2(ub), cashUsedPer: U.round2(up), bizPaid: bp,
        deposits: U.round2(dep), withdrawals: U.round2(wd), banked: U.round2(banked), sm: sm };
    });
  };
  A.ledgerFor = function (date) {
    var hit = null;
    A.ledger().forEach(function (e) { if (e.date === date) hit = e; });
    return hit || { date: date, open: null, close: null, derived: false, mIn: 0, mOut: 0, cashInRaw: 0, cashIn: 0, cashUsed: 0, cashUsedBiz: 0, cashUsedPer: 0, bizPaid: 0, deposits: 0, withdrawals: 0, banked: 0, sm: A.summarize([]) };
  };
  // The last closing cash the owner typed on or before a date (null when none was ever typed).
  A.cashAt = function (date) {
    var v = null, d = null;
    Object.keys(S.D.cash.days).sort().forEach(function (k) { var c = S.D.cash.days[k]; if (k <= date && c.close != null) { v = c.close; d = k; } });
    return v == null ? null : { value: v, date: d };
  };
  // Totals for the period shown in Summary.
  A.periodCash = function () {
    var s = A.st, from, to;
    if (s.sumMode === 'day') { from = to = s.sumDay; }
    else if (s.sumMode === 'month') { from = s.sumMonth; to = s.sumMonth + '-31'; }
    else { from = s.sumYear; to = s.sumYear + '-12-31'; }
    var rows = A.ledger().filter(function (e) { return e.date >= from && e.date <= to; });
    if (!rows.length) return null;
    var t = { open: null, close: null, cashIn: 0, cashUsed: 0, bizPaid: 0, deposits: 0, withdrawals: 0, banked: 0 };
    rows.forEach(function (e) {
      if (t.open == null && e.open != null) t.open = e.open;
      if (e.close != null) t.close = e.close;
      ['cashIn', 'cashUsed', 'bizPaid', 'deposits', 'withdrawals', 'banked'].forEach(function (k) { t[k] += e[k]; });
    });
    ['cashIn', 'cashUsed', 'bizPaid', 'deposits', 'withdrawals', 'banked'].forEach(function (k) { t[k] = U.round2(t[k]); });
    return t;
  };

  /* ---------- bank accounts: balance from the latest bank message, plus cash you took to the bank after it ---------- */
  A.bankAccounts = function (date) {
    var acc = {};
    function get(l) { return acc[l] || (acc[l] = { label: l, auto: null, last: '', count: 0, add: [], man: [] }); }
    S.D.tx.forEach(function (r) {
      if (!r.bank || (date && r.date > date)) return;
      var a = get(r.account); a.count++;
      if (r.manual) { a.man.push(r); return; }
      if (r.balance != null && r.ts >= a.last) { a.auto = r.balance; a.last = r.ts; }
    });
    S.D.cash.banked.forEach(function (x) { if (!date || x.date <= date) get(x.account || 'Bank').add.push(x); });
    (S.D.settings.banks || []).forEach(function (b) { get(b.name); });
    var out = Object.keys(acc).sort().map(function (k) {
      var a = acc[k], extra = U.sum(a.add.filter(function (x) { return !a.last || x.date > a.last.slice(0, 10); }), function (x) { return x.amount; });
      a.man.forEach(function (r) { if (!a.last || r.ts > a.last) extra += r.dir === 'in' ? r.amount : r.dir === 'out' ? -r.amount : 0; });
      var typed = !date && S.D.cash.bankBal[k] != null ? S.D.cash.bankBal[k] : null;
      a.balance = typed != null ? typed : U.round2((a.auto || 0) + extra); a.typed = typed != null;
      return a;
    });
    Object.keys(S.D.cash.bankBal).forEach(function (k) { if (!acc[k] && !date) out.push({ label: k, auto: null, last: '', count: 0, add: [], man: [], balance: S.D.cash.bankBal[k], typed: true }); });
    out.total = U.round2(U.sum(out, function (a) { return a.balance; }));
    return out;
  };
  // Own money moved between your accounts is not income or spending. Only the fee counts.
  A.setTransfer = function (r, on, quiet) {
    if (on && !r.xfer && (r.dir === 'in' || r.dir === 'out')) {
      r.xfer = true; r.dir0 = r.dir; r.kind0 = r.kind; r.dir = 'own';
      r.kind = r.kind === 'bank-cash-deposit' ? 'cash-to-bank' : 'transfer';
    } else if (!on && r.xfer) {
      r.dir = r.dir0 || r.dir; r.kind = r.kind0 || r.kind; delete r.xfer; delete r.dir0; delete r.kind0;
    }
    if (!quiet) S.commit('tx');
  };
  // A bank credit from M-Pesa that matches an M-Pesa payment of the same amount at about the same time is your own money moving.
  A.linkTransfers = function (list) {
    var n = 0, mins = function (r) { return Date.parse(r.date + 'T' + (r.time || '00:00') + ':00Z') / 60000; };
    (list || S.D.tx).forEach(function (b) {
      if (!b.bank || b.xfer || (b.kind !== 'from-mobile' && b.kind !== 'to-mobile')) return;
      var want = b.kind === 'from-mobile' ? 'out' : 'in';
      var m = S.D.tx.filter(function (x) { return !x.bank && !x.xfer && x.dir === want && x.amount === b.amount && x.date === b.date && Math.abs(mins(x) - mins(b)) <= 180; })[0];
      if (m) { A.setTransfer(b, true); A.setTransfer(m, true); n++; }
    });
    return n;
  };

  /* ---------- comparison (days of a month, months of a year, or all years) ---------- */
  A.compare = function (mode) {
    var st = A.st, groups = {}, title, mk = st.cmpMk || U.monthKey(st.sumDay), yr = st.cmpYr || st.sumMonth.slice(0, 4);
    A.ledger().forEach(function (e) {
      var k;
      if (mode === 'day') { if (U.monthKey(e.date) !== mk) return; k = e.date; }
      else if (mode === 'month') { if (e.date.slice(0, 4) !== yr) return; k = U.monthKey(e.date); }
      else k = e.date.slice(0, 4);
      (groups[k] = groups[k] || []).push(e);
    });
    title = mode === 'day' ? 'Days of ' + U.monthLabel(mk) : mode === 'month' ? 'Months of ' + yr : 'All years';
    var rows = Object.keys(groups).sort().reverse().map(function (k) {   // newest first
      var es = groups[k], r = { bIn: 0, bOut: 0, pIn: 0, pOut: 0, inn: 0, out: 0, made: 0 };
      es.forEach(function (e) {
        r.bIn += e.sm.inBiz + e.cashIn; r.bOut += e.sm.outBiz + e.bizPaid + e.cashUsedBiz;
        r.pIn += e.sm.inPer; r.pOut += e.sm.outPer + e.cashUsedPer;
        r.inn += e.sm.inn + e.cashIn; r.out += e.sm.spent + e.sm.saved + e.cashUsed + e.bizPaid;
      });
      Object.keys(r).forEach(function (x) { r[x] = U.round2(r[x]); });
      r.made = U.round2(r.inn - r.out);
      r.key = k; r.close = null; es.forEach(function (e) { if (e.close != null) r.close = e.close; });
      r.label = mode === 'day' ? U.fmtDayLong(k) : mode === 'month' ? U.monthLabel(k) : k;
      r.short = mode === 'day' ? U.DAYS[U.parseISO(k).getDay()].slice(0, 3) + ' ' + U.fmtDay(k) : mode === 'month' ? U.MON[+k.slice(5) - 1] + ' ' + k.slice(2, 4) : k;
      return r;
    });
    var t = { bIn: 0, bOut: 0, pIn: 0, pOut: 0, made: 0, inn: 0, out: 0 };
    rows.forEach(function (r) { Object.keys(t).forEach(function (k) { t[k] += r[k]; }); });
    Object.keys(t).forEach(function (k) { t[k] = U.round2(t[k]); });
    t.close = null; rows.slice().reverse().forEach(function (r) { if (r.close != null) t.close = r.close; });   // the latest day's close
    return { title: title, rows: rows, total: t, unit: mode === 'day' ? 'Day' : mode === 'month' ? 'Month' : 'Year' };
  };

  // Gentle backup nudge: only when there is data worth saving, 7+ days since the last backup, and not snoozed.
  A.backupDue = function () {
    var s = S.D.settings, t = U.todayISO();
    if (S.D.tx.length < 5 && !S.D.debts.length) return false;
    if (s.backupSnoozeUntil && s.backupSnoozeUntil > t) return false;
    var ref = s.lastBackup || s.installedAt;
    if (!ref) return false;
    return U.daysBetween(ref, t) >= 7;
  };

  /* ---------- debts ---------- */
  A.debtInfo = function (d) {
    var paid = U.sum(d.payments || [], function (p) { return p.amount; });
    var bal = U.round2(d.amount - paid);
    var out = { paid: paid, bal: bal < 0 ? 0 : bal, key: 'open', label: 'Open' };
    if (bal <= 0) { out.key = 'paid'; out.label = 'Paid'; return out; }
    if (d.due) {
      var n = U.daysBetween(U.todayISO(), d.due);
      if (n < 0) { out.key = 'over'; out.label = 'Overdue ' + (-n) + (n === -1 ? ' day' : ' days'); }
      else if (n === 0) { out.key = 'soon'; out.label = 'Due today'; }
      else if (n <= 3) { out.key = 'soon'; out.label = 'Due in ' + n + (n === 1 ? ' day' : ' days'); }
    }
    return out;
  };
  // Loans made from M-Pesa rows tagged "Business debt": money in = a loan I received (I owe: Creditors),
  // money out = a loan I gave (they owe me: Debtors). Kept in step with the row's tag.
  A.syncLoan = function (r) {
    var want = r && r.tag && U.key(r.tag) === 'business debt' && (r.dir === 'in' || r.dir === 'out');
    var i, cur = null;
    for (i = 0; i < S.D.debts.length; i++) if (S.D.debts[i].src === 'mpesa' && S.D.debts[i].code === r.code) { cur = S.D.debts[i]; break; }
    if (!want) { if (cur && !(cur.payments || []).length) S.D.debts.splice(i, 1); S.commit('debts'); return; }
    var kind = r.dir === 'in' ? 'owe' : 'owed';
    if (cur) { cur.kind = kind; cur.name = r.name || 'Loan'; cur.amount = r.amount; cur.date = r.date; }
    else S.D.debts.push({ id: U.uid(), kind: kind, name: r.name || 'Loan', desc: 'Loan (from M-Pesa)', amount: r.amount, date: r.date, due: '', payments: [], src: 'mpesa', code: r.code });
    S.commit('debts');
  };
  A.debtTotals = function (kind) {
    var t = { open: 0, over: 0, count: 0 };
    S.D.debts.forEach(function (d) {
      if (d.kind !== kind) return;
      var i = A.debtInfo(d);
      if (i.key === 'paid') return;
      t.open += i.bal; t.count++;
      if (i.key === 'over') t.over += i.bal;
    });
    t.open = U.round2(t.open); t.over = U.round2(t.over);
    return t;
  };

  /* ---------- rendering ---------- */
  var NAV = [['home', 'Home', 'home', 't'], ['stock', 'Stock', 'stock', 'a'], ['add', 'Add', 'plus'], ['reports', 'Reports', 'reports', 'a'], ['soc', 'Fiba', 'social', 'v']];
  var NAV_G = [['money', 'Records', 'home', 't'], ['biz', 'Group', 'people', 'b'], ['add', 'Add', 'plus'], ['debts', 'Debts', 'stock', 'a'], ['menu', 'More', 'reports', 'v']];
  var NAV_I = [['home', 'Home', 'home', 't'], ['earn', 'Earnings', 'reports', 'a'], ['add', 'Add', 'plus'], ['ispend', 'Spending', 'spend', 'b'], ['soc', 'Fiba', 'social', 'v']];
  var NAV_S = [['home', 'Today', 'home', 't'], ['stock', 'Stock', 'stock', 'a'], ['add', 'Add', 'plus'], ['money', 'Money', 'money', 'b'], ['soc', 'Fiba', 'social', 'v']];
  var HOME_TABS = ['home', 'confirm', 'today', 'notes'];
  var MORE_TABS = ['soc', 'team', 'shops', 'menu', 'money', 'group', 'train', 'debts', 'bank', 'spend', 'calc', 'search', 'help', 'more'];

  A.shell = function () {
    var s = S.D.settings;
    var grp = A.mode && A.mode() !== 'business';
    document.body.setAttribute('data-mode', grp ? A.mode() : 'business');
    var role = A.role ? A.role() : 'owner', staff = A.staffUI();
    var nav = (staff ? NAV_S : (A.indiv && A.indiv()) ? NAV_I : grp ? NAV_G : NAV).map(function (t) {
      if (t[0] === 'add') return '<button class="add" data-tab="add" aria-label="Enter today"><span>' + A.IC.plus + '</span></button>';
      var on = A.st.tab === t[0] || (t[0] === 'biz' && A.st.tab === 'sum' && A.st.sumSub === 'biz') || (t[0] === 'menu' && MORE_TABS.indexOf(A.st.tab) >= 0 && A.st.tab !== 'money' && A.st.tab !== 'debts') || (t[0] === 'home' && (HOME_TABS.indexOf(A.st.tab) >= 0 || (!staff && A.st.tab === 'money' && !grp))) || (t[0] === 'reports' && A.st.tab !== 'soc' && MORE_TABS.indexOf(A.st.tab) >= 0 && A.st.tab !== 'money');
      return '<button data-tab="' + t[0] + '" class="c-' + t[3] + (on ? ' on' : '') + '"><span class="ic">' + A.IC[t[2]] + '</span>' + t[1] + '</button>';
    }).join('');
    U.$('#app').innerHTML =
      '<div class="top">' + ('' + '<button class="icon-btn" id="burger" aria-label="Menu"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>') + '<button class="biz-h" id="acc-sw" aria-label="My accounts"><span class="own">' + (grp ? (A.mode() === 'chama' ? 'Merry-go-round' : 'Savings group') : 'Business owner') + '</span>' + U.esc(s.shopName || 'My business') + '</button>' +
      (staff ? '<button class="icon-btn bell" data-tab="notes" aria-label="Notifications">' + A.IC.bellGold + (A.notesCount && A.notesCount() ? '<i class="dot-n">' + A.notesCount() + '</i>' : '') + '</button>' : '<button class="icon-btn bell" data-tab="notes" aria-label="Notifications">' + A.IC.bellGold + (A.notesCount && A.notesCount() ? '<i class="dot-n">' + A.notesCount() + '</i>' : '') + '</button><button class="icon-btn" data-tab="search" aria-label="Search">' + A.IC.search + '</button><button class="icon-btn" data-tab="more" aria-label="Settings">' + A.IC.gear + '</button>') + '</div>' +
      '<div id="main"></div><nav class="nav">' + nav + '</nav>';
    var bg = U.$('#burger'); if (bg) bg.onclick = function () { A.drawer(); };
    var asw = U.$('#acc-sw'); if (asw) asw.onclick = function () { if (A.accountsSheet) A.accountsSheet(); };
    U.$$('[data-tab]', U.$('#app')).forEach(function (b) {
      b.onclick = function () {
        var t = b.getAttribute('data-tab');
        if (t === 'add') { A.plusSheet(); return; }
        if (t === 'switch') { if (A.switchSpaceSheet) A.switchSpaceSheet(); return; }
        A.go(t);
      };
    });
  };

  // A shopkeeper has the small screens. An executive (a shopkeeper login with the executive tick) has the owner's screens, except Team and Shops.
  A.staffUI = function () { return !!(A.role && A.role() === 'staff' && !(C.SK && C.SK.exec && C.SK.exec())); };
  A.drawer = function () {
    var items = [['customers', 'people', A.L ? A.L('cust') : 'People', 'Ranked by what they spent'], ['debts', 'debt', 'Debts', 'Who owes you, who you owe'], ['bank', 'bank', 'Bank', 'Bank balances'], ['spend', 'spend', 'Expenditure', 'Money out by category'], ['calc', 'calc', 'Calculator', 'Quick sums'], ['search', 'search', 'Search', 'Names, amounts, codes'], ['help', 'help', 'Help', 'Guide, answers, training'], ['train', 'help', 'Training', 'A quick lesson for first-time users'], ['team', 'people', 'Team and shops', 'Shops, staff, PINs'], ['shops', 'people', 'All shops together', 'Every shop at once'], ['more', 'gear', 'Settings', 'Shop, backup, subscription'], ['switch', 'people', 'Switch space', 'Business owner, Shopkeeper'], ['theme', 'gear', 'Theme', '20 colours with maths writing']];
    items.push(['habits', 'spend', 'Habits', 'Tick your daily habits']);
    items.push(['refer', 'people', 'Refer a friend', 'Earn 100 coins for each friend']);
    if (A.indiv && A.indiv()) items = items.filter(function (i) { return ['customers', 'team', 'shops', 'spend'].indexOf(i[0]) < 0; });
    if (A.staffUI()) items = items.filter(function (i) { return ['calc', 'help', 'switch', 'theme', 'habits'].indexOf(i[0]) >= 0; });
    if (A.role && A.role() === 'staff' && C.SK && C.SK.exec && C.SK.exec()) items = items.filter(function (i) { return ['team', 'shops', 'admin'].indexOf(i[0]) < 0; });
    if (!A.habitsOK()) items = items.filter(function (i) { return i[0] !== 'habits'; });
    if (C.Cloud && C.Cloud.isMod && C.Cloud.isMod()) items.push(['admin', 'gear', 'Admin', 'Reports, warnings, suspensions']);
    if (C.Cloud && C.Cloud.signedIn && C.Cloud.signedIn() && !(A.role && A.role() === 'staff')) items.push(['logout', 'gear', 'Log out', 'Records stay on this phone']);
    var role = A.role ? A.role() : 'owner';
    A.sheet('<h2>Menu</h2>' + items.map(function (i) { return '<button class="menu-it" data-go="' + i[0] + '"><span class="mi">' + A.IC[i[1]] + '</span><span class="grow"><b>' + U.esc(i[2]) + '</b><small>' + U.esc(i[3]) + '</small></span><span class="chev">›</span></button>'; }).join('') + (A.role && S.team().staff.length ? '<button class="menu-it" data-go="who"><span class="mi">' + A.IC.people + '</span><span class="grow"><b>Switch user</b><small>Owner or staff</small></span><span class="chev">›</span></button>' : ''), function (b) {
      U.$$('[data-go]', b).forEach(function (x) { x.onclick = function () { var g = x.getAttribute('data-go'); A.closeSheet(); if (g === 'refer') { setTimeout(function () { A.referSheet(); }, 260); } else if (g === 'theme') { setTimeout(function () { A.themeSheet(); }, 260); } else if (g === 'logout') { setTimeout(function () { A.confirm('Log out?', 'Your records stay on this phone. You will need your email and password to come back in.', 'Log out', function () { C.Cloud.signOut(); try { localStorage.removeItem('chil.who'); sessionStorage.removeItem('chil.who'); } catch (e) { /* ignore */ } location.reload(); }); }, 260); } else if (g === 'switch') { if (A.switchSpaceSheet) A.switchSpaceSheet(); } else if (g === 'admin') { if (A.adminScreen) setTimeout(function () { A.adminScreen(); }, 260); } else if (g === 'who') { if (A.lockNow) A.lockNow(); else A.go('who'); } else A.go(g); }; });
    });
  };

  /* ---------- Back button: close a pop-up, then go back a step, then Home, then ask before exiting ---------- */
  var nav = A.nav = { depth: 0, ready: false };
  nav.push = function () { try { history.pushState({ chil: 1, d: nav.depth + 1 }, ''); nav.depth++; } catch (e) { /* ignore */ } };
  nav.guard = function () { if (nav.ready && nav.depth === 0) nav.push(); };
  nav.start = function () {
    if (nav.ready) return;
    nav.ready = true;
    try { history.replaceState({ chil: 1, d: 0 }, ''); } catch (e) { /* ignore */ }
    document.addEventListener('pointerdown', nav.guard, true);
    window.addEventListener('popstate', function (e) {
      if (!nav.ready) return;
      nav.depth = e.state && typeof e.state.d === 'number' ? e.state.d : 0;
      if (A.select && A.select.active()) { A.select.clear(); return; }
      if (U.$('#sheet').classList.contains('open')) { A.closeSheet(); return; }
      var scr = U.$('#screen-host .screen');
      if (scr && scr.querySelector('[data-x=back]')) { A.clearScreen(); return; }
      if (!scr && A.st.tab !== 'home') { A.go(A.backTarget(), true); return; }
      if (nav.depth > 0) { history.go(-nav.depth); return; } // clear leftover steps, then ask
      U.toast('Press back again to exit', 2200, 'exit');
    });
  };
  A.MORE_SUB = ['habits', 'team', 'shops', 'money', 'notes', 'customers', 'group', 'train', 'debts', 'bank', 'spend', 'calc', 'search', 'help', 'more'];
  A.backTarget = function () { return A.MORE_SUB.indexOf(A.st.tab) >= 0 && A.st.from === 'menu' ? 'menu' : 'home'; };
  A.go = function (tab, silent) {
    if (tab === 'sum') A.st.sumSub = 'sum';
    if (tab === 'biz') { A.st.sumSub = 'biz'; tab = 'sum'; }   // Business now lives inside Summary
    if (A.staffUI() && ['home', 'stock', 'today', 'who', 'money', 'soc', 'notes', 'habits'].indexOf(tab) < 0) tab = 'home';
    if (A.role && A.role() === 'staff' && C.SK && C.SK.exec && C.SK.exec() && ['team', 'shops'].indexOf(tab) >= 0) tab = 'home';
    if (tab === 'habits' && !A.habitsOK()) tab = 'home';
    if (tab === 'who') { A.whoScreen(); return; }
    if (tab === 'home' && A.mode && A.mode() !== 'business') tab = 'money';
    var prev = A.st.tab;
    A.st.from = prev === 'menu' ? 'menu' : null;
    A.st.tab = tab;
    try { sessionStorage.setItem('chil.last', tab); } catch (e) { /* ignore */ }
    if (!silent && prev === 'home' && tab !== 'home') { nav.guard(); if (nav.ready) nav.push(); }
    A.shell();
    A.render(true);
  };

  A.render = function (top) {
    var main = U.$('#main');
    if (!main) return;
    if (A.st.tab === 'biz') { A.st.sumSub = 'biz'; A.st.tab = 'sum'; }
    var y = top ? 0 : main.scrollTop;
    var v = A.V[A.st.tab];
    if (A.select) A.select.before(A.st.tab);
    main.innerHTML = v.html();
    if (v.mount) v.mount(main);
    main.scrollTop = y;
  };

  // Redraw the current screen without losing scroll or the tab bar.
  A.refresh = function () { A.render(false); };

  window.addEventListener('keydown', function (e) { if (e.key === 'Escape') A.closeSheet(); });
  document.addEventListener('click', function (e) { if (e.target && e.target.getAttribute && e.target.getAttribute('data-close')) A.closeSheet(); });

  A.fileDate = function () { return U.todayISO(); };
  A.shopLabel = function () { return S.D.settings.shopName || 'My shop'; };
})();
