/* Chil: Personal tab. Money calculations that are not part of the business or M-Pesa messages, kept here so they still appear in the reports. */
(function () {
  var C = window.Chil, U = C.U, S = C.Store, A = C.A;
  var st = A.st; st.perMonth = st.perMonth || U.monthKey(U.todayISO()); st.perKind = st.perKind || 'out';

  function monthOf(ym) { return S.D.personal.filter(function (x) { return x.date.slice(0, 7) === ym; }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; }); }
  A.personalTotals = function (list) {
    var i = U.round2(U.sum(list.filter(function (x) { return x.kind === 'in'; }), function (x) { return x.amount; }));
    var o = U.round2(U.sum(list.filter(function (x) { return x.kind === 'out'; }), function (x) { return x.amount; }));
    return { inn: i, out: o, net: U.round2(i - o) };
  };
  A.personalInRange = function (from, to) { return S.D.personal.filter(function (x) { return x.date >= from && x.date <= to; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; }); };
  function shift(ym, n) { var p = ym.split('-'), d = new Date(+p[0], +p[1] - 1 + n, 1); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2); }

  function printHTML(ym) {
    var l = monthOf(ym).slice().reverse(), t = A.personalTotals(l);
    return '<h1>Personal calculations: ' + U.esc(U.monthLabel(ym)) + '</h1><p class="sub">' + U.esc(A.shopLabel()) + ' · made ' + U.fmtDayYear(U.todayISO()) + '</p><table><tr><th>Date</th><th>What for</th><th class="n">In</th><th class="n">Out</th></tr>' +
      l.map(function (x) { return '<tr><td>' + U.fmtDayYear(x.date) + '</td><td>' + U.esc(x.desc) + '</td><td class="n">' + (x.kind === 'in' ? U.money2(x.amount) : '') + '</td><td class="n">' + (x.kind === 'out' ? U.money2(x.amount) : '') + '</td></tr>'; }).join('') +
      '<tr><td></td><td><b>Total</b></td><td class="n"><b>' + U.money2(t.inn) + '</b></td><td class="n"><b>' + U.money2(t.out) + '</b></td></tr></table><p><b>Left: ' + U.money2(t.net) + '</b></p>';
  }
  function xlsx(ym) {
    var l = monthOf(ym).slice().reverse(), t = A.personalTotals(l), rows = [['Date', 'What for', 'Money in', 'Money out']];
    l.forEach(function (x) { rows.push([x.date, x.desc, x.kind === 'in' ? { m: x.amount } : '', x.kind === 'out' ? { m: x.amount } : '']); });
    rows.push(['', 'Total', { m: t.inn }, { m: t.out }], ['', 'Left', { m: t.net }, '']);
    return C.Xlsx.build([{ name: 'Personal', cols: [14, 36, 16, 16], rows: rows }]);
  }

  A.V.personal = {
    html: function () {
      var ym = st.perMonth, l = monthOf(ym), t = A.personalTotals(l);
      var h = '<h1 class="page-title">Personal</h1><p class="mute" style="margin:0 4px 8px">Your own calculations that are not in the business or in M-Pesa messages. They still appear in your reports.</p>';
      h += '<div class="card"><div class="chips"><button class="chip' + (st.perKind === 'out' ? ' on' : '') + '" data-pk="out">Money out</button><button class="chip' + (st.perKind === 'in' ? ' on' : '') + '" data-pk="in">Money in</button></div>' +
        '<input class="in" id="pe-desc" maxlength="60" placeholder="What for (e.g. School fees, Rent at home)" style="margin-top:8px"><div class="row" style="margin-top:6px"><input class="in grow" id="pe-amt" inputmode="decimal" placeholder="Amount, or 500+250"><input class="in grow" type="date" id="pe-date" value="' + U.todayISO() + '"></div>' +
        '<div class="err" id="pe-err"></div><button class="btn green block" id="pe-add">Save</button></div>';
      h += '<div class="row" style="align-items:center;margin:8px 0"><button class="btn small ghost" id="pe-prev">‹</button><b class="grow" style="text-align:center">' + U.esc(U.monthLabel(ym)) + '</b><button class="btn small ghost" id="pe-next">›</button></div>';
      h += '<div class="tot"><div><small>Money in</small><b class="num pos">' + U.money(t.inn) + '</b></div><div><small>Money out</small><b class="num neg">' + U.money(t.out) + '</b></div><div><small>Left</small><b class="num ' + (t.net < 0 ? 'neg' : 'pos') + '">' + U.money(t.net) + '</b></div></div>';
      h += '<div class="card"><h3>This month</h3>' + (l.length ? l.map(function (x) {
        return '<div class="list-item"><div class="grow"><b>' + U.esc(x.desc) + '</b><small>' + U.fmtDayYear(x.date) + '</small></div><b class="num ' + (x.kind === 'in' ? 'pos' : 'neg') + '">' + (x.kind === 'in' ? '+ ' : '- ') + U.money2(x.amount) + '</b><button class="btn small ghost" data-pd="' + x.id + '">✕</button></div>';
      }).join('') : '<p class="hint">Nothing written for this month yet.</p>') + '</div>';
      if (l.length) h += '<div class="row"><button class="btn grow" id="pe-print">Print</button><button class="btn ghost grow" id="pe-xls">Excel</button></div>';
      return h;
    },
    mount: function (root) {
      U.$$('[data-pk]', root).forEach(function (b) { b.onclick = function () { st.perKind = b.getAttribute('data-pk'); A.refresh(); }; });
      U.$('#pe-prev', root).onclick = function () { st.perMonth = shift(st.perMonth, -1); A.refresh(); };
      U.$('#pe-next', root).onclick = function () { st.perMonth = shift(st.perMonth, 1); A.refresh(); };
      U.$('#pe-add', root).onclick = function () {
        var d = U.$('#pe-desc', root).value.trim(), v = C.Calc.evalExpr(U.$('#pe-amt', root).value), date = U.$('#pe-date', root).value, err = U.$('#pe-err', root);
        if (!d) { err.textContent = 'Write what it is for.'; return; }
        if (v == null || v <= 0) { err.textContent = 'Enter an amount above 0.'; return; }
        if (!date) { err.textContent = 'Pick the date.'; return; }
        S.D.personal.push({ id: U.uid(), date: date, desc: d, kind: st.perKind, amount: U.round2(v) }); S.commit('personal');
        st.perMonth = date.slice(0, 7); U.toast('Saved'); A.refresh();
      };
      U.$$('[data-pd]', root).forEach(function (b) { b.onclick = function () { S.D.personal = S.D.personal.filter(function (x) { return x.id !== b.getAttribute('data-pd'); }); S.commit('personal'); A.refresh(); }; });
      var p = U.$('#pe-print', root); if (p) p.onclick = function () { C.Export.print(printHTML(st.perMonth), 'Chil personal calculations'); };
      var x = U.$('#pe-xls', root); if (x) x.onclick = function () { U.download('Chil-personal-' + st.perMonth + '.xlsx', xlsx(st.perMonth), C.Xlsx.MIME); };
    }
  };

  /* Summary and Business share one tab: a switch at the top picks which one shows. */
  var sumOrig = A.V.sum;
  function sumSeg() {
    var on = st.sumSub === 'biz' ? 'biz' : 'sum';
    return '<div class="seg" style="margin-bottom:10px"><button data-ss="sum" class="' + (on === 'sum' ? 'on' : '') + '">Summary</button><button data-ss="biz" class="' + (on === 'biz' ? 'on' : '') + '">' + U.esc(A.L ? A.L('biz') : 'Business') + '</button></div>';
  }
  A.V.sum = {
    html: function () { return sumSeg() + (st.sumSub === 'biz' ? A.V.biz.html() : sumOrig.html()); },
    mount: function (root) {
      U.$$('[data-ss]', root).forEach(function (b) { b.onclick = function () { st.sumSub = b.getAttribute('data-ss'); A.refresh(); }; });
      if (st.sumSub === 'biz') { if (A.V.biz.mount) A.V.biz.mount(root); } else if (sumOrig.mount) sumOrig.mount(root);
    }
  };

  A.personalReport = function (doc, m2, from, to) {
    var l = A.personalInRange(from, to); if (!l.length) return;
    var t = A.personalTotals(l);
    doc.h2('12. Personal calculations (not in the business)');
    doc.table([{ h: 'Date', w: 0.16, a: 'l' }, { h: 'What for', w: 0.4, a: 'l' }, { h: 'In', w: 0.22, a: 'r' }, { h: 'Out', w: 0.22, a: 'r' }],
      l.map(function (x) { return [U.fmtDay(x.date), x.desc, x.kind === 'in' ? m2(x.amount) : '', x.kind === 'out' ? m2(x.amount) : '']; }), ['', 'Total (left ' + m2(t.net) + ')', m2(t.inn), m2(t.out)]);
  };
})();
