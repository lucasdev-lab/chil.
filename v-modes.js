/* Chil: App modes. Business (default), Merry-go-round (chama), or both together. Rounds, who paid, who receives, arrears, payouts. */
(function () {
  var C = window.Chil, U = C.U, S = C.Store, A = C.A, st = A.st;

  /* ---------- mode and labels ---------- */
  var TYPES = [
    { id: 'business', name: 'Business', sub: 'A shop or any business. Sales, profit, customers, stock, closing reminders.' },
    { id: 'chama', name: 'Merry-go-round', sub: 'A chama. Rounds, who paid, who receives, arrears and payouts. No shop hours.' },
    { id: 'savings', name: 'Savings group', sub: 'Friends saving together, each an unequal amount. Everyone\'s share in %, ranked from top to least.' }
  ];
  var LAB = {
    biz: { business: 'Business', chama: 'Group', savings: 'Savings' },
    cust: { business: 'Customers', chama: 'Members', savings: 'Members' },
    shop: { business: 'My shop', chama: 'My group', savings: 'My group' }
  };
  A.mode = function () { var m = S.D.settings.mode; return m === 'chama' || m === 'savings' ? m : 'business'; };
  A.has = function (k) { return A.mode() === k; };
  A.L = function (k) { return (LAB[k] || {})[A.mode()] || k; };
  var CH_TAGS = { 'in': ['Contribution', 'Fine', 'Loan repaid', 'Business debt', 'Other'], out: ['Payout', 'Welfare', 'Transport', 'Savings', 'Bank charges', 'Business debt', 'Other'] };
  var SV_TAGS = { 'in': ['Savings', 'Fine', 'Other'], out: ['Withdrawal', 'Loan to member', 'Bank charges', 'Other'] };
  A.modeTags = function (dir) {
    var k = dir === 'in' ? 'in' : 'out';
    if (A.mode() === 'chama') return CH_TAGS[k];
    if (A.mode() === 'savings') return SV_TAGS[k];
    return k === 'in' ? S.IN_TAGS : S.OUT_TAGS;
  };
  A.setMode = function (m) { S.setProfileType(m); };
  function typeName(t) { return t === 'chama' ? 'Merry-go-round' : t === 'savings' ? 'Savings group' : 'Business'; }

  /* ---------- accounts: separate, like two WhatsApp accounts ---------- */
  A.accountsSheet = function () {
    var P = S.profiles();
    A.sheet('<h2>My accounts</h2><p class="mute">Each account is separate, with its own records, settings and reports. All accounts use the same activation code.</p>' +
      P.list.map(function (p) { var on = p.id === P.active; return '<button class="menu-it" data-sw="' + p.id + '"><span class="grow"><b>' + U.esc(p.name) + (on ? ' (open now)' : '') + '</b><small>' + typeName(p.type) + '</small></span><span class="chev">' + (on ? '✓' : '›') + '</span></button>'; }).join('') +
      '<div class="gap"></div><button class="btn green block" id="ac-add">+ Add another account</button>', function (b) {
      U.$$('[data-sw]', b).forEach(function (x) { x.onclick = function () { var id = x.getAttribute('data-sw'); if (id === P.active) { A.closeSheet(); return; } if (S.switchTo(id)) { try { sessionStorage.removeItem('chil.last'); } catch (e) { /* ignore */ } location.reload(); } }; });
      U.$('#ac-add', b).onclick = addAccountSheet;
    });
  };
  function addAccountSheet() {
    var type = 'business';
    function draw(name) {
      A.sheet('<h2>Add an account</h2><label class="f">Account name</label><input class="in" id="ac-name" maxlength="30" placeholder="e.g. Umoja Chama" value="' + U.esc(name || '') + '"><label class="f">What is it for?</label>' +
        TYPES.map(function (t) { return '<button class="menu-it" data-t="' + t.id + '"><span class="grow"><b>' + t.name + '</b><small>' + t.sub + '</small></span><span class="chev">' + (type === t.id ? '✓' : '') + '</span></button>'; }).join('') +
        '<div class="err" id="ac-err"></div><button class="btn green block" id="ac-save">Create and open</button>', function (b) {
        U.$$('[data-t]', b).forEach(function (x) { x.onclick = function () { var n = U.$('#ac-name', b).value; type = x.getAttribute('data-t'); draw(n); }; });
        U.$('#ac-save', b).onclick = function () {
          var n = U.$('#ac-name', b).value.trim();
          if (!n) { U.$('#ac-err', b).textContent = 'Please type a name for the account.'; return; }
          var id = S.addProfile(n, type); if (!id) { U.$('#ac-err', b).textContent = 'Could not save. Phone storage may be full.'; return; }
          S.switchTo(id); try { sessionStorage.removeItem('chil.last'); } catch (e) { /* ignore */ } location.reload();
        };
      });
    }
    draw('');
  }

  /* ---------- helpers ---------- */
  function digits(s) { return String(s || '').replace(/\D/g, ''); }
  function toks(n) { return U.key(n).split(' ').filter(function (x) { return x.length > 1; }); }
  function matches(m, name) {
    var ph = digits(m.phone), nd = digits(name);
    if (ph.length >= 9 && nd.indexOf(ph.slice(-9)) >= 0) return true;
    var mt = toks(m.name), nt = toks(name);
    if (!mt.length || !nt.length) return false;
    if (U.key(m.name) === U.key(name)) return true;
    if (mt.length === 1) return nt.indexOf(mt[0]) === 0 || nt[0] === mt[0];
    return mt.every(function (t) { return nt.indexOf(t) >= 0; });
  }
  function incoming(from, to) {
    return S.D.tx.filter(function (r) { return r.dir === 'in' && r.bucket !== 'personal' && (!from || r.date >= from) && (!to || r.date < to); });
  }
  function cat(r) { return r.tag || 'No category'; }
  function sortTs(rows) { return rows.slice().sort(function (a, b) { return a.ts < b.ts ? -1 : a.ts > b.ts ? 1 : 0; }); }
  function sumBy(rows) {
    var m = {}, t = 0;
    rows.forEach(function (r) { var k = cat(r); m[k] = m[k] || { n: 0, t: 0 }; m[k].n++; m[k].t += r.amount; t += r.amount; });
    return { cats: Object.keys(m).sort(function (a, b) { return m[b].t - m[a].t; }).map(function (k) { return { cat: k, n: m[k].n, total: U.round2(m[k].t) }; }), total: U.round2(t) };
  }
  function addMonths(iso, n) {
    var d = U.parseISO(iso), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n);
    var last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(day, last)); return U.toISO(d);
  }
  function title(t) { return '<h1>' + U.esc(t) + ' · ' + U.esc(A.shopLabel()) + '</h1><p class="sub">Made ' + U.fmtDayYear(U.todayISO()) + '</p>'; }
  function trow(cells, cls) { return '<tr>' + cells.map(function (c, i) { return '<td' + (cls && cls[i] ? ' class="' + cls[i] + '"' : '') + '>' + c + '</td>'; }).join('') + '</tr>'; }
  function months() {
    var m = {}; S.D.tx.forEach(function (r) { m[U.monthKey(r.date)] = 1; }); m[U.monthKey(U.todayISO())] = 1;
    return Object.keys(m).sort().reverse();
  }
  function monthSel(id, val) {
    return '<select class="sel" id="' + id + '" style="width:auto"><option value="all"' + (val === 'all' ? ' selected' : '') + '>All time</option>' + months().map(function (k) { return '<option value="' + k + '"' + (k === val ? ' selected' : '') + '>' + U.monthLabel(k) + '</option>'; }).join('') + '</select>';
  }
  function plabel(mk) { return mk === 'all' ? 'All time' : U.monthLabel(mk); }
  function inMonth(r, mk) { return mk === 'all' || U.monthKey(r.date) === mk; }

  var origBiz = A.V.biz;
  /* ---------- merry-go-round ---------- */
  function cfg() { return S.D.settings.chama; }
  function rStart(g, i) { return g.freq === 'monthly' ? addMonths(g.start, i) : U.addDays(g.start, 7 * i); }
  function curRound(g) {
    var t = U.todayISO(), i = -1;
    if (t < g.start) return -1;
    while (rStart(g, i + 1) <= t && i < 2000) i++;
    return i;
  }
  A.chamaCalc = function () {
    var g = cfg(); if (!g || !g.members.length) return null;
    var n = g.members.length, cur = curRound(g), cyc = cur < 0 ? 0 : Math.floor(cur / n), first = cyc * n;
    var all = incoming(g.start);
    function paidIn(mi, i) {
      var m = g.members[mi], from = rStart(g, i), to = rStart(g, i + 1);
      var man = g.pays.filter(function (p) { return p.mid === m.id && p.round === i; });
      var auto = all.filter(function (r) { return r.date >= from && r.date < to && matches(m, r.name); });
      return { man: man, auto: auto, total: U.round2(U.sum(man, function (p) { return p.amount; }) + U.sum(auto, function (r) { return r.amount; })) };
    }
    var arrears = g.members.map(function (m, mi) {
      var owed = 0, rounds = 0;
      for (var i = 0; i <= cur; i++) { var p = paidIn(mi, i).total; if (p < g.amount) { owed += g.amount - p; rounds++; } }
      return { m: m, owed: U.round2(owed), rounds: rounds };
    });
    return { g: g, n: n, cur: cur, cyc: cyc, first: first, paidIn: paidIn, arrears: arrears };
  };
  function potOf(c, i) { var t = 0; for (var mi = 0; mi < c.n; mi++) t += c.paidIn(mi, i).total; return U.round2(t); }
  function payoutOf(g, i) { return g.payouts.filter(function (x) { return x.round === i; })[0]; }
  function chamaSetup() {
    var g = cfg() || { name: '', amount: '', freq: 'monthly', start: U.todayISO(), members: [], pays: [], payouts: [] };
    var members = g.members.map(function (m) { return { id: m.id, name: m.name, phone: m.phone || '' }; });
    var freq = g.freq;
    function draw(keep) {
      var cur = keep || { name: g.name, amount: g.amount, start: g.start };
      A.sheet('<h2>' + (cfg() ? 'Group settings' : 'Set up your merry-go-round') + '</h2><label class="f">Group name</label><input class="in" id="cg-name" maxlength="40" value="' + U.esc(cur.name) + '" placeholder="e.g. Umoja Chama">' +
        '<label class="f">Each member pays (KSh) every round</label><input class="in" id="cg-amt" inputmode="decimal" value="' + U.esc(cur.amount) + '">' +
        '<label class="f">How often?</label><div class="chips"><button class="chip' + (freq === 'weekly' ? ' on' : '') + '" data-f="weekly">Every week</button><button class="chip' + (freq === 'monthly' ? ' on' : '') + '" data-f="monthly">Every month</button></div>' +
        '<label class="f">First round date</label><input class="in" type="date" id="cg-start" value="' + cur.start + '">' +
        '<label class="f">Members, in the order they receive</label>' + (members.map(function (m, i) { return '<div class="list-item"><span class="rank">' + (i + 1) + '</span><div class="grow"><b>' + U.esc(m.name) + '</b><small>' + U.esc(m.phone) + '</small></div><button class="btn small ghost" data-up="' + i + '"' + (i ? '' : ' disabled') + '>↑</button><button class="btn small ghost" data-rm="' + i + '">✕</button></div>'; }).join('') || '<p class="hint">No members yet.</p>') +
        '<div class="row" style="margin-top:8px"><input class="in grow" id="cg-mn" maxlength="50" placeholder="Member name"><input class="in" id="cg-mp" type="tel" maxlength="20" placeholder="Phone" style="width:42%"></div><button class="btn ghost block" id="cg-add" style="margin-top:8px">+ Add member</button>' +
        '<div class="err" id="cg-err"></div><button class="btn green block" id="cg-save">Save</button>', function (b) {
        function snap() { return { name: U.$('#cg-name', b).value, amount: U.$('#cg-amt', b).value, start: U.$('#cg-start', b).value }; }
        U.$$('[data-f]', b).forEach(function (x) { x.onclick = function () { var s = snap(); freq = x.getAttribute('data-f'); draw(s); }; });
        U.$$('[data-up]', b).forEach(function (x) { x.onclick = function () { var s = snap(), i = +x.getAttribute('data-up'), t = members[i]; members[i] = members[i - 1]; members[i - 1] = t; draw(s); }; });
        U.$$('[data-rm]', b).forEach(function (x) { x.onclick = function () { var s = snap(); members.splice(+x.getAttribute('data-rm'), 1); draw(s); }; });
        U.$('#cg-add', b).onclick = function () {
          var s = snap(), nm = U.$('#cg-mn', b).value.trim(), ph = U.$('#cg-mp', b).value.trim();
          if (!nm) { U.$('#cg-err', b).textContent = 'Type the member name first.'; return; }
          members.push({ id: U.uid(), name: nm, phone: ph }); draw(s);
        };
        U.$('#cg-save', b).onclick = function () {
          var s = snap(), a = C.Calc.evalExpr(s.amount), err = U.$('#cg-err', b);
          if (!s.name.trim()) { err.textContent = 'Please type the group name.'; return; }
          if (a == null || a <= 0) { err.textContent = 'Please type the amount each member pays.'; return; }
          if (!s.start) { err.textContent = 'Please pick the first round date.'; return; }
          if (members.length < 2) { err.textContent = 'Add at least 2 members.'; return; }
          var old = cfg();
          S.D.settings.chama = { name: s.name.trim(), amount: U.round2(a), freq: freq, start: s.start, members: members, pays: old ? old.pays : [], payouts: old ? old.payouts : [] };
          S.commit('settings'); A.closeSheet(); U.toast('Saved'); A.refresh();
        };
      });
    }
    draw();
  }
  function cellSheet(mi, i) {
    var c = A.chamaCalc(), g = c.g, m = g.members[mi], p = c.paidIn(mi, i), need = U.round2(Math.max(0, g.amount - p.total));
    A.sheet('<h2>' + U.esc(m.name) + '</h2><p class="mute">Round ' + (i + 1) + ' · ' + U.fmtDayYear(rStart(g, i)) + ' · should pay ' + U.money(g.amount) + '</p>' +
      p.auto.map(function (r) { return '<div class="list-item"><div class="grow"><span>' + U.fmtDayYear(r.date) + '</span><small>From M-Pesa</small></div><b class="num pos">' + U.money2(r.amount) + '</b></div>'; }).join('') +
      p.man.map(function (x) { return '<div class="list-item"><div class="grow"><span>' + U.fmtDayYear(x.date) + '</span><small>Written by you</small></div><b class="num pos">' + U.money2(x.amount) + '</b><button class="btn small ghost" data-del="' + x.id + '">Delete</button></div>'; }).join('') +
      '<div class="list-item"><div class="grow"><b>Paid so far</b></div><b class="num">' + U.money2(p.total) + '</b></div>' +
      '<label class="f">Record a payment (cash or other)</label><input class="in" id="cl-amt" inputmode="decimal" value="' + (need || '') + '"><label class="f">Date</label><input class="in" type="date" id="cl-date" value="' + U.todayISO() + '"><div class="err" id="cl-err"></div><button class="btn green block" id="cl-save">Save payment</button>', function (b) {
      U.$('#cl-save', b).onclick = function () {
        var a = C.Calc.evalExpr(U.$('#cl-amt', b).value), d = U.$('#cl-date', b).value;
        if (a == null || a <= 0) { U.$('#cl-err', b).textContent = 'Please type an amount above 0.'; return; }
        g.pays.push({ id: U.uid(), mid: m.id, round: i, amount: U.round2(a), date: d || U.todayISO() }); S.commit('settings'); A.closeSheet(); U.toast('Saved'); A.refresh();
      };
      U.$$('[data-del]', b).forEach(function (x) { x.onclick = function () { g.pays = g.pays.filter(function (y) { return y.id !== x.getAttribute('data-del'); }); S.commit('settings'); A.closeSheet(); A.refresh(); }; });
    });
  }
  function chamaReportHTML(c) {
    var g = c.g, h = title('Merry-go-round: ' + g.name) + '<p class="sub">Each member pays ' + U.money2(g.amount) + ' ' + (g.freq === 'weekly' ? 'every week' : 'every month') + '</p>';
    h += '<table><tr><th>Member</th>' + range(c).map(function (i) { return '<th class="n">R' + (i + 1) + '</th>'; }).join('') + '<th class="n">Paid</th></tr>' +
      g.members.map(function (m, mi) { var t = 0; return '<tr><td>' + U.esc(m.name) + '</td>' + range(c).map(function (i) { var p = c.paidIn(mi, i).total; t += p; return '<td class="n">' + (i > c.cur ? '' : U.money2(p)) + '</td>'; }).join('') + '<td class="n">' + U.money2(U.round2(t)) + '</td></tr>'; }).join('') + '</table>';
    h += '<h2>Who receives</h2><table><tr><th>Round</th><th>Date</th><th>Receiver</th><th class="n">Collected</th><th>Payout</th></tr>' + range(c).map(function (i) { var po = payoutOf(g, i); return trow(['R' + (i + 1), U.fmtDayYear(rStart(g, i)), U.esc(g.members[i % c.n].name), i > c.cur ? '' : U.money2(potOf(c, i)), po ? 'Paid ' + U.money2(po.amount) + ' on ' + U.fmtDayYear(po.date) : (i <= c.cur ? 'Not yet' : '')], ['', '', '', 'n', '']); }).join('') + '</table>';
    var ar = c.arrears.filter(function (a) { return a.owed > 0; });
    h += '<h2>Arrears</h2>' + (ar.length ? '<table><tr><th>Member</th><th class="n">Rounds behind</th><th class="n">Owes</th></tr>' + ar.map(function (a) { return trow([U.esc(a.m.name), a.rounds, U.money2(a.owed)], ['', 'n', 'n']); }).join('') + '</table>' : '<p>Everyone is up to date.</p>');
    return h;
  }
  function range(c) { var r = []; for (var i = c.first; i < c.first + c.n; i++) r.push(i); return r; }
  function chamaXLSX(c) {
    var g = c.g, rows = [['Member'].concat(range(c).map(function (i) { return 'R' + (i + 1) + ' ' + U.fmtDay(rStart(g, i)); })).concat(['Paid', 'Arrears'])];
    g.members.forEach(function (m, mi) { var t = 0; rows.push([m.name].concat(range(c).map(function (i) { var p = c.paidIn(mi, i).total; t += p; return i > c.cur ? '' : { m: p }; })).concat([{ m: U.round2(t) }, { m: c.arrears[mi].owed }])); });
    var r2 = [['Round', 'Date', 'Receiver', 'Collected', 'Payout paid']];
    range(c).forEach(function (i) { var po = payoutOf(g, i); r2.push(['R' + (i + 1), { d: rStart(g, i) }, g.members[i % c.n].name, i > c.cur ? '' : { m: potOf(c, i) }, po ? { m: po.amount } : '']); });
    var cols = [26]; range(c).forEach(function () { cols.push(14); }); cols.push(14, 14);
    return C.Xlsx.build([{ name: 'Who paid', cols: cols, rows: rows }, { name: 'Who receives', cols: [10, 14, 26, 14, 14], rows: r2 }]);
  }
  function chamaView() {
    var g = cfg(), h = '<h1 class="page-title">Group</h1>';
    if (!g) return h + '<div class="empty"><b>Set up your merry-go-round</b>Add the members, how much each pays and how often. Chil tracks who paid and who receives next.</div><button class="btn block" id="cg-setup">Set up now</button>';
    var c = A.chamaCalc();
    if (!c) return h + '<button class="btn block" id="cg-setup">Add members</button>';
    var cur = c.cur, recv = cur >= 0 ? g.members[cur % c.n] : null, nextI = cur + 1, next = g.members[nextI % c.n];
    h += '<div class="card"><h3>' + U.esc(g.name) + '</h3><div class="list-item"><div class="grow"><small>Each member pays</small><b>' + U.money(g.amount) + ' ' + (g.freq === 'weekly' ? 'every week' : 'every month') + '</b></div><button class="btn small ghost" id="cg-setup">Edit</button></div></div>';
    if (cur < 0) h += '<div class="banner">Your first round starts on ' + U.fmtDayYear(g.start) + '. First to receive: <b>' + U.esc(g.members[0].name) + '</b>.</div>';
    else {
      var pot = potOf(c, cur), exp = g.amount * c.n, po = payoutOf(g, cur);
      h += '<div class="card"><h3>Round ' + (cur + 1) + ' · ' + U.fmtDayYear(rStart(g, cur)) + '</h3><div class="list-item"><div class="grow"><small>Receives this round</small><b>' + U.esc(recv.name) + '</b></div><b class="num pos">' + U.money(pot) + '</b></div><p class="hint" style="margin:6px 0">Collected ' + U.money(pot) + ' of ' + U.money(exp) + '</p>' +
        (po ? '<p class="hint" style="margin:6px 0"><b>Payout of ' + U.money(po.amount) + ' paid on ' + U.fmtDayYear(po.date) + '.</b></p><button class="btn ghost small" id="cg-unpay">Undo payout</button>' : '<button class="btn green block" id="cg-pay">Record payout to ' + U.esc(recv.name) + '</button>') +
        '<div class="list-item" style="margin-top:8px"><div class="grow"><small>Next to receive</small><b>' + U.esc(next.name) + '</b></div><small>' + U.fmtDayYear(rStart(g, nextI)) + '</small></div></div>';
    }
    h += '<div class="card"><h3>Who paid · cycle ' + (c.cyc + 1) + '</h3><div class="tw"><table class="t cmp"><thead><tr><th class="name">Member</th>' + range(c).map(function (i) { return '<th class="r">R' + (i + 1) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      g.members.map(function (m, mi) {
        return '<tr><td class="name"><b>' + U.esc(m.name) + '</b></td>' + range(c).map(function (i) {
          var p = c.paidIn(mi, i).total, txt = i > cur ? '' : p >= g.amount ? '<span class="pos">✓</span>' : p > 0 ? '<span class="neg">' + U.money(p) + '</span>' : '<span class="neg">–</span>';
          return '<td class="r" data-cell="' + mi + ':' + i + '" style="cursor:pointer;' + (i === cur ? 'background:rgba(127,127,127,.12)' : '') + '">' + (txt || '<span class="mute">·</span>') + '</td>';
        }).join('') + '</tr>';
      }).join('') + '</tbody></table></div><p class="hint">✓ paid in full · a number is part-paid · – not paid. Tap a box to record a payment. M-Pesa money from a member is counted automatically.</p></div>';
    var ar = c.arrears.filter(function (a) { return a.owed > 0; }).sort(function (a, b) { return b.owed - a.owed; });
    h += '<div class="card"><h3>Arrears</h3>' + (ar.length ? ar.map(function (a) { return '<div class="list-item"><div class="grow"><b>' + U.esc(a.m.name) + '</b><small>' + a.rounds + (a.rounds === 1 ? ' round' : ' rounds') + ' behind' + (a.m.phone ? ' · ' + U.esc(a.m.phone) : '') + '</small></div><b class="num neg">' + U.money(a.owed) + '</b></div>'; }).join('') : '<p class="hint">Everyone is up to date.</p>') + '</div>';
    h += '<div class="row"><button class="btn grow" id="cg-rep">Print report</button><button class="btn ghost grow" id="cg-xls">Excel</button></div>';
    return h;
  }
  function chamaMount(root) {
    var su = U.$('#cg-setup', root); if (su) su.onclick = chamaSetup;
    var g = cfg(); if (!g) return;
    var c = A.chamaCalc(); if (!c) return;
    U.$$('[data-cell]', root).forEach(function (el) { el.onclick = function () { var p = el.getAttribute('data-cell').split(':'); if (+p[1] > c.cur) { U.toast('This round has not started yet'); return; } cellSheet(+p[0], +p[1]); }; });
    var pay = U.$('#cg-pay', root);
    if (pay) pay.onclick = function () {
      var pot = potOf(c, c.cur);
      A.sheet('<h2>Record payout</h2><p class="mute">Round ' + (c.cur + 1) + ' to ' + U.esc(g.members[c.cur % c.n].name) + '</p><label class="f">Amount paid out (KSh)</label><input class="in" id="po-amt" inputmode="decimal" value="' + pot + '"><label class="f">Date</label><input class="in" type="date" id="po-date" value="' + U.todayISO() + '"><div class="err" id="po-err"></div><button class="btn green block" id="po-save">Save</button>', function (b) {
        U.$('#po-save', b).onclick = function () {
          var a = C.Calc.evalExpr(U.$('#po-amt', b).value); if (a == null || a <= 0) { U.$('#po-err', b).textContent = 'Please type an amount above 0.'; return; }
          g.payouts.push({ round: c.cur, amount: U.round2(a), date: U.$('#po-date', b).value || U.todayISO() }); S.commit('settings'); A.closeSheet(); U.toast('Payout saved'); A.refresh();
        };
      });
    };
    var un = U.$('#cg-unpay', root); if (un) un.onclick = function () { g.payouts = g.payouts.filter(function (x) { return x.round !== c.cur; }); S.commit('settings'); A.refresh(); };
    U.$('#cg-rep', root).onclick = function () { C.Export.print(chamaReportHTML(c), 'Chil merry-go-round report'); };
    U.$('#cg-xls', root).onclick = function () { U.download('Chil-merry-go-round-' + U.todayISO() + '.xlsx', chamaXLSX(c), C.Xlsx.MIME); };
  }


  /* ---------- savings group: unequal amounts, share in %, ranked ---------- */
  function sv() { return S.D.settings.savings; }
  A.savingsCalc = function () {
    var g = sv(); if (!g || !g.members.length) return null;
    var all = incoming(g.start), tot = 0;
    var rows = g.members.map(function (m) {
      var man = g.pays.filter(function (p) { return p.mid === m.id; });
      var auto = all.filter(function (r) { return matches(m, r.name); });
      var t = U.round2(U.sum(man, function (p) { return p.amount; }) + U.sum(auto, function (r) { return r.amount; }));
      tot += t; return { m: m, man: man, auto: auto, total: t };
    });
    tot = U.round2(tot);
    rows.forEach(function (r) { r.pct = tot > 0 ? Math.round(r.total / tot * 1000) / 10 : 0; });
    var ranked = rows.slice().sort(function (a, b) { return b.total - a.total || (a.m.name < b.m.name ? -1 : 1); });
    ranked.forEach(function (r, i) { r.rank = i + 1; });
    return { g: g, rows: rows, ranked: ranked, total: tot };
  };
  function svSetup() {
    var g = sv() || { name: '', start: U.todayISO(), members: [], pays: [] };
    var members = g.members.map(function (m) { return { id: m.id, name: m.name, phone: m.phone || '' }; });
    function draw(keep) {
      var cur = keep || { name: g.name, start: g.start };
      A.sheet('<h2>' + (sv() ? 'Group settings' : 'Set up your savings group') + '</h2><label class="f">Group name</label><input class="in" id="sv-name" maxlength="40" value="' + U.esc(cur.name) + '" placeholder="e.g. Friends Savings">' +
        '<label class="f">Count money received from this date</label><input class="in" type="date" id="sv-start" value="' + cur.start + '"><p class="hint">M-Pesa money received from a member after this date is counted for them automatically.</p>' +
        '<label class="f">Members</label>' + (members.map(function (m, i) { return '<div class="list-item"><span class="rank">' + (i + 1) + '</span><div class="grow"><b>' + U.esc(m.name) + '</b><small>' + U.esc(m.phone) + '</small></div><button class="btn small ghost" data-rm="' + i + '">✕</button></div>'; }).join('') || '<p class="hint">No members yet.</p>') +
        '<div class="row" style="margin-top:8px"><input class="in grow" id="sv-mn" maxlength="50" placeholder="Member name"><input class="in" id="sv-mp" type="tel" maxlength="20" placeholder="Phone" style="width:42%"></div><button class="btn ghost block" id="sv-add" style="margin-top:8px">+ Add member</button>' +
        '<div class="err" id="sv-err"></div><button class="btn green block" id="sv-save">Save</button>', function (b) {
        function snap() { return { name: U.$('#sv-name', b).value, start: U.$('#sv-start', b).value }; }
        U.$$('[data-rm]', b).forEach(function (x) { x.onclick = function () { var s = snap(); members.splice(+x.getAttribute('data-rm'), 1); draw(s); }; });
        U.$('#sv-add', b).onclick = function () {
          var s = snap(), nm = U.$('#sv-mn', b).value.trim(), ph = U.$('#sv-mp', b).value.trim();
          if (!nm) { U.$('#sv-err', b).textContent = 'Type the member name first.'; return; }
          members.push({ id: U.uid(), name: nm, phone: ph }); draw(s);
        };
        U.$('#sv-save', b).onclick = function () {
          var s = snap(), err = U.$('#sv-err', b);
          if (!s.name.trim()) { err.textContent = 'Please type the group name.'; return; }
          if (!s.start) { err.textContent = 'Please pick a date.'; return; }
          if (members.length < 2) { err.textContent = 'Add at least 2 members.'; return; }
          var old = sv(), keep = old ? old.pays.filter(function (p) { return members.some(function (m) { return m.id === p.mid; }); }) : [];
          S.D.settings.savings = { name: s.name.trim(), start: s.start, members: members, pays: keep };
          S.commit('settings'); A.closeSheet(); U.toast('Saved'); A.refresh();
        };
      });
    }
    draw();
  }
  function svMemberSheet(mid) {
    var c = A.savingsCalc(), r = c.rows.filter(function (x) { return x.m.id === mid; })[0]; if (!r) return;
    A.sheet('<h2>' + U.esc(r.m.name) + '</h2><p class="mute">Saved ' + U.money2(r.total) + ' · ' + r.pct + '% of the group · rank ' + c.ranked.filter(function (x) { return x.m.id === mid; })[0].rank + ' of ' + c.rows.length + '</p>' +
      r.auto.map(function (x) { return '<div class="list-item"><div class="grow"><span>' + U.fmtDayYear(x.date) + '</span><small>From M-Pesa</small></div><b class="num pos">' + U.money2(x.amount) + '</b></div>'; }).join('') +
      r.man.map(function (x) { return '<div class="list-item"><div class="grow"><span>' + U.fmtDayYear(x.date) + '</span><small>Written by you</small></div><b class="num pos">' + U.money2(x.amount) + '</b><button class="btn small ghost" data-del="' + x.id + '">Delete</button></div>'; }).join('') +
      '<label class="f">Add savings (cash or other)</label><input class="in" id="sm-amt" inputmode="decimal" placeholder="Amount (KSh)"><label class="f">Date</label><input class="in" type="date" id="sm-date" value="' + U.todayISO() + '"><div class="err" id="sm-err"></div><button class="btn green block" id="sm-save">Save</button>', function (b) {
      U.$('#sm-save', b).onclick = function () {
        var a = C.Calc.evalExpr(U.$('#sm-amt', b).value);
        if (a == null || a <= 0) { U.$('#sm-err', b).textContent = 'Please type an amount above 0.'; return; }
        c.g.pays.push({ id: U.uid(), mid: mid, amount: U.round2(a), date: U.$('#sm-date', b).value || U.todayISO() }); S.commit('settings'); A.closeSheet(); U.toast('Saved'); A.refresh();
      };
      U.$$('[data-del]', b).forEach(function (x) { x.onclick = function () { c.g.pays = c.g.pays.filter(function (y) { return y.id !== x.getAttribute('data-del'); }); S.commit('settings'); A.closeSheet(); A.refresh(); }; });
    });
  }
  function svView() {
    var g = sv(), h = '<h1 class="page-title">Savings</h1>';
    if (!g) return h + '<div class="empty"><b>Set up your savings group</b>Add the members. Everyone saves a different amount. Chil shows each person\'s share in % and who is on top.</div><button class="btn block" id="sv-setup">Set up now</button>';
    var c = A.savingsCalc(); if (!c) return h + '<button class="btn block" id="sv-setup">Add members</button>';
    h += '<div class="card"><h3>' + U.esc(g.name) + '</h3><div class="list-item"><div class="grow"><small>Group total saved</small><b class="num pos" style="font-size:22px">' + U.money(c.total) + '</b></div><button class="btn small ghost" id="sv-setup">Edit</button></div>' +
      (c.total > 0 ? '<p class="hint" style="margin:6px 0">Top saver: <b>' + U.esc(c.ranked[0].m.name) + '</b> with ' + c.ranked[0].pct + '%</p>' : '') + '</div>';
    h += '<div class="card"><h3>Who saved most</h3>' + c.ranked.map(function (r) {
      return '<button class="menu-it" data-sv="' + r.m.id + '" style="display:block;width:100%;text-align:left"><div class="row" style="align-items:center"><span class="rank">' + r.rank + '</span><div class="grow"><b>' + U.esc(r.m.name) + '</b><div style="height:6px;border-radius:3px;background:rgba(127,127,127,.18);margin-top:5px"><div style="height:6px;border-radius:3px;background:var(--o);width:' + Math.min(100, r.pct) + '%"></div></div></div><div style="text-align:right;min-width:92px"><b class="num">' + U.money(r.total) + '</b><small style="display:block">' + r.pct + '%</small></div></div></button>';
    }).join('') + '<p class="hint">Tap a name to see their savings or add cash they gave. M-Pesa money from a member is counted automatically.</p></div>';
    h += '<div class="row"><button class="btn grow" id="sv-rep">Print report</button><button class="btn ghost grow" id="sv-xls">Excel</button></div>';
    return h;
  }
  function svReportHTML(c) {
    return title('Savings group: ' + c.g.name) + '<p class="sub">Group total ' + U.money2(c.total) + '</p><table><tr><th>#</th><th>Member</th><th class="n">Saved</th><th class="n">Share</th></tr>' +
      c.ranked.map(function (r) { return trow([r.rank, U.esc(r.m.name), U.money2(r.total), r.pct + '%'], ['', '', 'n', 'n']); }).join('') + trow(['', '<b>Total</b>', '<b>' + U.money2(c.total) + '</b>', '100%'], ['', '', 'n', 'n']) + '</table>';
  }
  function svXLSX(c) {
    var rows = [['Rank', 'Member', 'Saved', 'Share %']]; c.ranked.forEach(function (r) { rows.push([r.rank, r.m.name, { m: r.total }, r.pct]); }); rows.push(['', 'Total', { m: c.total }, 100]);
    return C.Xlsx.build([{ name: 'Savings', cols: [8, 28, 16, 12], rows: rows }]);
  }
  function svMount(root) {
    var su = U.$('#sv-setup', root); if (su) su.onclick = svSetup;
    var c = A.savingsCalc(); if (!c) return;
    U.$$('[data-sv]', root).forEach(function (el) { el.onclick = function () { svMemberSheet(el.getAttribute('data-sv')); }; });
    U.$('#sv-rep', root).onclick = function () { C.Export.print(svReportHTML(c), 'Chil savings group report'); };
    U.$('#sv-xls', root).onclick = function () { U.download('Chil-savings-' + U.todayISO() + '.xlsx', svXLSX(c), C.Xlsx.MIME); };
  }
  A.savingsReport = function (doc, m2) {
    var c = A.savingsCalc(); if (!c) return;
    doc.h2('11. Savings group: ' + c.g.name);
    doc.table([{ h: '#', w: 0.1, a: 'l' }, { h: 'Member', w: 0.4, a: 'l' }, { h: 'Saved', w: 0.3, a: 'r' }, { h: 'Share', w: 0.2, a: 'r' }], c.ranked.map(function (r) { return [String(r.rank), r.m.name, m2(r.total), r.pct + '%']; }), ['', 'Total', m2(c.total), '100%']);
  };

  /* ---------- tabs follow the mode ---------- */
  A.V.biz = {
    html: function () { var m = A.mode(); return m === 'chama' ? chamaView() : m === 'savings' ? svView() : origBiz.html(); },
    mount: function (root) { var m = A.mode(); if (m === 'chama') chamaMount(root); else if (m === 'savings') svMount(root); else if (origBiz.mount) origBiz.mount(root); }
  };
  Object.keys(origBiz).forEach(function (k) { if (!A.V.biz[k]) A.V.biz[k] = origBiz[k]; });

  /* ---------- Settings card ---------- */
  A.modeCardHTML = function () {
    var P = S.profiles();
    return '<div class="card"><h3>My accounts</h3>' + P.list.map(function (p) {
      var on = p.id === P.active;
      return '<div class="list-item"><div class="grow"><b>' + U.esc(p.name) + '</b><small>' + typeName(p.type) + (on ? ' · open now' : '') + '</small></div>' +
        (on ? '' : '<button class="btn small" data-ps="' + p.id + '">Open</button><button class="btn small ghost" data-pd="' + p.id + '" aria-label="Delete ' + U.esc(p.name) + '" style="color:var(--red)">✕</button>') + '</div>';
    }).join('') + '<button class="btn ghost block" id="s-acc" style="margin-top:8px">+ Add another account</button><p class="hint">Each account is separate, like two WhatsApp accounts. One activation code works for all of them.</p></div>';
  };
  var origMoreHtml = A.V.more.html, origMoreMount = A.V.more.mount;
  A.V.more.html = function () {
    var h = origMoreHtml();
    h = h.replace('<h3>My shop</h3>', '<h3>' + (A.mode() !== 'business' ? 'This account' : 'My shop') + '</h3>');
    var i = h.indexOf('<div class="card"><h3>My SIM cards</h3>');
    return i < 0 ? h : h.slice(0, i) + A.modeCardHTML() + h.slice(i);
  };
  A.V.more.mount = function (root) {
    origMoreMount(root);
    var b = U.$('#s-acc', root); if (b) b.onclick = function () { addAccountSheet(); };
    U.$$('[data-ps]', root).forEach(function (x) { x.onclick = function () { if (S.switchTo(x.getAttribute('data-ps'))) { try { sessionStorage.removeItem('chil.last'); } catch (e) { /* ignore */ } location.reload(); } }; });
    U.$$('[data-pd]', root).forEach(function (x) { x.onclick = function () {
      var id = x.getAttribute('data-pd'), p = S.profiles().list.filter(function (q) { return q.id === id; })[0];
      A.confirm('Delete "' + (p ? p.name : 'this account') + '"?', 'All its records are deleted from this phone. This cannot be undone. Make a backup first if you are not sure.', 'Delete', function () { S.deleteProfile(id); A.closeSheet(); A.refresh(); }, true);
    }; });
  };
})();
