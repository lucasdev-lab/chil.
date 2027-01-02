/* Chil: Expenditure. All the money that went out, by group (Business / Personal / Savings), then by category. */
(function () {
  var C = window.Chil, U = C.U, S = C.Store, A = C.A;
  var st = A.st;
  st.spOpen = st.spOpen || {}; st.spG = st.spG || 'month'; st.spP = st.spP || { g: 'all' };
  var PAL = ['#6A3FC0', '#2F6FDE', '#0E8A9B', '#C24E00', '#9A5B00', '#9AA3B2'];
  function keyOf(g, d) { return g === 'day' ? d : g === 'month' ? U.monthKey(d) : d.slice(0, 4); }
  function inPeriod(d) { var p = st.spP; return p.g === 'all' || keyOf(p.g, d) === p.k; }
  function labelOf(g, k) { return g === 'day' ? U.fmtDayYear(k) : g === 'month' ? U.monthLabel(k) : '' + k; }
  function groupName(b) { return b === 'business' ? A.L('biz') : b === 'personal' ? 'Personal' : b === 'savings' ? 'Savings' : 'Not sorted yet'; }
  function ORDERS() { return [A.L('biz'), 'Personal', 'Savings', 'Not sorted yet']; }

  // Every money-out item, one flat list.
  function items() {
    var out = [];
    S.D.tx.forEach(function (r) {
      if (!inPeriod(r.date)) return;
      var g = groupName(r.bucket);
      if (r.dir === 'out') {
        out.push({ date: r.date, ts: r.ts, what: r.name, group: g, cat: r.tag || (r.bucket === 'savings' ? 'Savings' : 'No category'), amount: U.round2(r.amount), fee: 0, src: r.bank ? r.account : 'M-Pesa' });
      }
      if ((r.dir === 'out' || r.dir === 'own') && r.fee) {
        out.push({ date: r.date, ts: r.ts, what: (r.name || 'Transfer') + ' (cost)', group: g, cat: 'Transaction cost', amount: U.round2(r.fee), fee: r.fee, src: r.bank ? r.account : 'M-Pesa' });
      }
    });
    ((S.D.biz && S.D.biz.rows) || []).forEach(function (b) {
      if (!inPeriod(b.date)) return;
      out.push({ date: b.date, ts: b.date + ' 00:00', what: b.item || (b.kind === 'stock' ? 'Stock' : 'Business expense'), group: 'Business', cat: b.kind === 'stock' ? 'Stock bought' : 'Other business costs', amount: U.round2(b.amount), fee: 0, src: 'Business tab' });
    });
    ((S.D.cash && S.D.cash.used) || []).forEach(function (x) {
      if (!inPeriod(x.date)) return;
      out.push({ date: x.date, ts: x.date + ' 00:00', what: x.note || 'Cash used', group: x.bucket === 'business' ? 'Business' : x.bucket === 'personal' ? 'Personal' : 'Not sorted yet', cat: x.tag || 'Cash used', amount: U.round2(x.amount), fee: 0, src: 'Cash' });
    });
    return out;
  }
  function build() {
    var its = items(), groups = {}, grand = 0;
    its.forEach(function (i) {
      var g = groups[i.group] = groups[i.group] || { name: i.group, total: 0, cats: {} };
      var c = g.cats[i.cat] = g.cats[i.cat] || { name: i.cat, total: 0, items: [] };
      c.total += i.amount; c.items.push(i); g.total += i.amount; grand += i.amount;
    });
    var list = ORDERS().filter(function (n) { return groups[n]; }).map(function (n) {
      var g = groups[n];
      g.catList = Object.keys(g.cats).map(function (k) { var c = g.cats[k]; c.total = U.round2(c.total); c.items.sort(function (a, b) { return a.ts < b.ts ? -1 : 1; }); return c; }).sort(function (a, b) { return b.total - a.total; });
      g.total = U.round2(g.total); return g;
    });
    return { groups: list, total: U.round2(grand), count: its.length };
  }
  function months() {
    var m = {};
    var save = st.spP; st.spP = { g: 'all' };
    items().forEach(function (i) { m[U.monthKey(i.date)] = 1; });
    st.spP = save;
    return Object.keys(m).sort().reverse();
  }
  function period() { return st.spP.g === 'all' ? 'All time' : labelOf(st.spP.g, st.spP.k); }
  // every item ever, then totals per bucket and category (for the bars and the comparison)
  function allItems() { var save = st.spP; st.spP = { g: 'all' }; var l = items(); st.spP = save; return l; }
  function bucketKeys(g, all) {
    var t = U.todayISO(), out = [], i;
    if (g === 'day') { for (i = 13; i >= 0; i--) out.push(U.addDays(t, -i)); }
    else if (g === 'month') { var d = t.slice(0, 7); for (i = 0; i < 12; i++) { out.unshift(d); d = C.Ops.prevMonth(d); } }
    else { var y0 = +t.slice(0, 4), lo = y0; all.forEach(function (x) { lo = Math.min(lo, +x.date.slice(0, 4)); }); lo = Math.max(lo, y0 - 5); for (i = lo; i <= y0; i++) out.push('' + i); }
    return out;
  }
  function tally(all, g, keys) {
    var m = {}; keys.forEach(function (k) { m[k] = { total: 0, cats: {} }; });
    all.forEach(function (i) { var b = m[keyOf(g, i.date)]; if (!b) return; b.total += i.amount; b.cats[i.cat] = (b.cats[i.cat] || 0) + i.amount; });
    return m;
  }
  function chart(all) {
    var g = st.spG, keys = bucketKeys(g, all), m = tally(all, g, keys), W = 342, n = keys.length, bw = W / n, i;
    var cat = {}; keys.forEach(function (k) { Object.keys(m[k].cats).forEach(function (c) { cat[c] = (cat[c] || 0) + m[k].cats[c]; }); });
    var top = Object.keys(cat).sort(function (a, b) { return cat[b] - cat[a]; }).slice(0, 5), mx = 1;
    keys.forEach(function (k) { mx = Math.max(mx, m[k].total); });
    var out = '<line x1="0" y1="120" x2="342" y2="120" stroke="#ECE8DF"/>';
    keys.forEach(function (k, j) {
      var x = j * bw + bw * 0.15, w = bw * 0.7, y = 120, sel = st.spP.g === g && st.spP.k === k, b = m[k], segs = '';
      var rest = b.total;
      top.forEach(function (c, ci) { var v = b.cats[c] || 0; rest -= v; if (!v) return; var h = Math.max(1.5, v / mx * 100); y -= h; segs += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + h.toFixed(1) + '" fill="' + PAL[ci] + '"/>'; });
      if (rest > 0.5) { var h2 = Math.max(1.5, rest / mx * 100); y -= h2; segs += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + h2.toFixed(1) + '" fill="' + PAL[5] + '"/>'; }
      var lab = g === 'day' ? k.slice(8) : g === 'month' ? U.MON[+k.slice(5) - 1] : k.slice(2);
      out += '<g data-sb="' + k + '" style="cursor:pointer"><rect x="' + (j * bw).toFixed(1) + '" y="0" width="' + bw.toFixed(1) + '" height="142" fill="transparent"/>' + (sel ? '<rect x="' + (j * bw + 1).toFixed(1) + '" y="8" width="' + (bw - 2).toFixed(1) + '" height="112" rx="6" fill="#11877f" fill-opacity=".12"/>' : '') + (b.total ? '<g clip-path="inset(0 round 4px)">' + segs + '</g>' : '<rect x="' + x.toFixed(1) + '" y="118" width="' + w.toFixed(1) + '" height="2" fill="#E3E6EC"/>') + '<text x="' + (j * bw + bw / 2).toFixed(1) + '" y="136" font-size="10" text-anchor="middle" fill="' + (sel ? '#17202E' : '#5A6472') + '"' + (sel ? ' font-weight="700"' : '') + '>' + lab + '</text></g>';
    });
    var leg = top.map(function (c, ci) { return '<span><i style="background:' + PAL[ci] + '"></i>' + U.esc(c) + '</span>'; }).join('') + '<span><i style="background:' + PAL[5] + '"></i>Other</span>';
    return '<svg viewBox="0 0 342 142" width="100%" role="img" aria-label="Spending per ' + g + ', split by category">' + out + '</svg><div class="leg" style="flex-wrap:wrap">' + leg + '</div>';
  }
  function compareCard(all) {
    var p = st.spP; if (p.g === 'all') return '';
    var keys = bucketKeys(p.g, all), m = tally(all, p.g, keys.concat([p.k]));
    var other = st.spCmp && st.spCmp.g === p.g && st.spCmp.k !== p.k ? st.spCmp.k : keys[Math.max(0, keys.indexOf(p.k) - 1)] === p.k ? keys[0] : keys[Math.max(0, keys.indexOf(p.k) - 1)];
    if (!m[other]) m[other] = tally(all, p.g, [other])[other];
    var a = m[p.k], b = m[other], cats = {}; Object.keys(a.cats).concat(Object.keys(b.cats)).forEach(function (c) { cats[c] = 1; });
    var list = Object.keys(cats).sort(function (x, y) { return (a.cats[y] || 0) + (b.cats[y] || 0) - (a.cats[x] || 0) - (b.cats[x] || 0); });
    function ch(x, y) { return y ? (x >= y ? '↑ ' : '↓ ') + Math.abs(Math.round((x - y) / y * 100)) + '%' : (x ? 'new' : ''); }
    var opts = keys.filter(function (k) { return k !== p.k; }).map(function (k) { return '<option value="' + k + '"' + (k === other ? ' selected' : '') + '>' + U.esc(labelOf(p.g, k)) + '</option>'; }).join('');
    return '<div class="card"><div class="ct">Compare spending</div><div class="row" style="gap:8px;margin-bottom:6px"><b class="grow">' + U.esc(labelOf(p.g, p.k)) + '</b><span class="mute">with</span><select class="sel" id="sp-cmp">' + opts + '</select></div>' +
      '<table class="cmp"><tr><th></th><th class="n">' + U.esc(labelOf(p.g, p.k)) + '</th><th class="n">' + U.esc(labelOf(p.g, other)) + '</th><th class="n">Change</th></tr>' +
      list.map(function (c) { return '<tr><td>' + U.esc(c) + '</td><td class="n">' + U.money(a.cats[c] || 0) + '</td><td class="n">' + U.money(b.cats[c] || 0) + '</td><td class="n">' + ch(a.cats[c] || 0, b.cats[c] || 0) + '</td></tr>'; }).join('') +
      '<tr><th>Total</th><th class="n">' + U.money(a.total) + '</th><th class="n">' + U.money(b.total) + '</th><th class="n">' + ch(a.total, b.total) + '</th></tr></table></div>';
  }

  A.spendReportHTML = function () {
    var b = build();
    var h = '<h1>Expenditure report · ' + U.esc(A.shopLabel()) + '</h1><p class="sub">' + U.esc(period()) + ' · made ' + U.fmtDayYear(U.todayISO()) + '</p>';
    b.groups.forEach(function (g) {
      h += '<h2>' + U.esc(g.name) + ' · KSh ' + U.money2(g.total) + '</h2>';
      g.catList.forEach(function (c) {
        h += '<table><tr><th colspan="3">' + U.esc(c.name) + '</th><th class="n">' + U.money2(c.total) + '</th></tr>' +
          c.items.map(function (i) { return '<tr><td>' + U.fmtDayYear(i.date) + '</td><td>' + U.esc(i.what) + '</td><td>' + U.esc(i.src) + '</td><td class="n">' + U.money2(i.amount) + '</td></tr>'; }).join('') + '</table>';
      });
    });
    h += '<h2>Summary</h2><table><tr><th>Group</th><th>Category</th><th class="n">Total</th></tr>' +
      b.groups.map(function (g) { return g.catList.map(function (c) { return '<tr><td>' + U.esc(g.name) + '</td><td>' + U.esc(c.name) + '</td><td class="n">' + U.money2(c.total) + '</td></tr>'; }).join(''); }).join('') +
      '<tr><th colspan="2">TOTAL SPENT</th><th class="n">' + U.money2(b.total) + '</th></tr></table>';
    return h;
  };
  A.spendXLSX = function () {
    var X = C.Xlsx, b = build(), rows = [['Date', 'Group', 'Category', 'What', 'Where from', 'Amount']], sum = [['Group', 'Category', 'Items', 'Total spent']];
    b.groups.forEach(function (g) {
      g.catList.forEach(function (c) {
        c.items.forEach(function (i) { rows.push([{ d: i.date }, g.name, c.name, i.what, i.src, { m: i.amount }]); });
        sum.push([g.name, c.name, c.items.length, { m: c.total }]);
      });
      sum.push([{ b: g.name }, { b: 'Total ' + g.name }, '', { bm: g.total }]);
    });
    rows.push([]); rows.push([{ b: 'TOTAL SPENT' }, '', '', '', '', { bm: b.total }]);
    sum.push([]); sum.push([{ b: 'TOTAL SPENT' }, '', '', { bm: b.total }]);
    return X.build([{ name: 'Expenditure', cols: [14, 16, 22, 32, 14, 14], rows: rows }, { name: 'By category', cols: [16, 26, 8, 16], rows: sum }]);
  };

  A.V.spend = {
    html: function () {
      var all = allItems(), b = build();
      var h = '<h1 class="page-title">Expenditure</h1><div class="seg">' + [['day', 'Days'], ['month', 'Months'], ['year', 'Years']].map(function (x) { return '<button data-sg="' + x[0] + '" class="' + (st.spG === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>';
      if (!all.length) return h + '<div class="empty"><b>No spending yet</b>Money you send out by M-Pesa, business costs and cash used appear here.</div>';
      h += '<div class="card">' + chart(all) + '<div class="row" style="margin-top:4px"><span class="hint grow" style="margin:0">Tap a bar to open that ' + st.spG + '. Each colour is a category.</span>' + (st.spP.g !== 'all' ? '<button class="lnk" id="sp-all">Show all time</button>' : '') + '</div></div>';
      h += '<p class="hint" style="margin:4px 2px"><b>' + U.esc(period()) + '</b></p>';
      h += compareCard(all);
      if (!b.count) return h + '<div class="empty"><b>Nothing spent</b>No spending in this period.</div>';
      h += '<div class="tot four"><div><small>Total spent</small><b class="num neg">' + U.money(b.total) + '</b></div><div><small>Items</small><b class="num">' + b.count + '</b></div></div>';
      h += '<div class="row" style="margin-bottom:10px"><button class="btn grow" id="sp-rep">Print report</button><button class="btn ghost grow" id="sp-xls">Excel</button></div>';
      b.groups.forEach(function (g) {
        h += '<div class="card"><div class="row"><h3 class="grow">' + U.esc(g.name) + '</h3><b class="num">' + U.money(g.total) + '</b></div>';
        g.catList.forEach(function (c) {
          var k = g.name + '|' + c.name, open = st.spOpen[k] != null ? !!st.spOpen[k] : st.spP.g !== 'all';
          h += '<div class="sp-cat" data-k="' + U.esc(k) + '"><div class="list-item sp-h" style="cursor:pointer"><div class="grow"><b>' + U.esc(c.name) + '</b><small>' + c.items.length + (c.items.length === 1 ? ' item' : ' items') + '</small></div><b class="num">' + U.money(c.total) + '</b><span class="chev">' + (open ? '▲' : '▼') + '</span></div>';
          if (open) h += c.items.slice(0, st.spLim && st.spLim[k] || 40).map(function (i) { return '<div class="list-item" style="padding-left:12px"><div class="grow"><span>' + U.esc(i.what) + '</span><small>' + U.fmtDayYear(i.date) + ' · ' + U.esc(i.src) + '</small></div><span class="num">' + U.money2(i.amount) + '</span></div>'; }).join('');
          if (open && c.items.length > (st.spLim && st.spLim[k] || 40)) h += '<button class="btn small ghost block" data-more="' + U.esc(k) + '">Show 40 more (' + (c.items.length - (st.spLim && st.spLim[k] || 40)) + ' left)</button>';
          h += '</div>';
        });
        h += '</div>';
      });
      return h + '<p class="hint center">Transaction costs (M-Pesa, bank and ATM charges) show as their own category. Tap a bar to open that day, month or year, and tap a category to see each payment. Categories come from the tags you set in Money.</p>';
    },
    mount: function (root) {
      U.$$('[data-sg]', root).forEach(function (x) { x.onclick = function () { st.spG = x.getAttribute('data-sg'); st.spP = { g: 'all' }; st.spOpen = {}; st.spLim = {}; A.refresh(); }; });
      U.$$('[data-sb]', root).forEach(function (x) { x.onclick = function () { st.spP = { g: st.spG, k: x.getAttribute('data-sb') }; st.spCmp = null; st.spOpen = {}; st.spLim = {}; A.refresh(); };
      U.$$('[data-more]', root).forEach(function (x) { x.onclick = function () { var k = x.getAttribute('data-more'); st.spLim = st.spLim || {}; st.spLim[k] = (st.spLim[k] || 40) + 40; A.refresh(); }; }); });
      var sa = U.$('#sp-all', root); if (sa) sa.onclick = function () { st.spP = { g: 'all' }; A.refresh(); };
      var sc = U.$('#sp-cmp', root); if (sc) sc.onchange = function () { st.spCmp = { g: st.spP.g, k: sc.value }; A.refresh(); };
      var r = U.$('#sp-rep', root); if (!r) return;
      r.onclick = function () { C.Export.print(A.spendReportHTML(), 'Chil expenditure report'); };
      U.$('#sp-xls', root).onclick = function () { U.download('Chil-expenditure-' + (st.spP.g === 'all' ? 'all-time' : st.spP.k) + '.xlsx', A.spendXLSX(), C.Xlsx.MIME); };
      U.$$('.sp-h', root).forEach(function (h) { h.onclick = function () { var k = h.parentNode.getAttribute('data-k'), cur = st.spOpen[k] != null ? !!st.spOpen[k] : st.spP.g !== 'all'; st.spOpen[k] = !cur; A.refresh(); }; });
    }
  };
})();
