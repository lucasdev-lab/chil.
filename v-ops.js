/* Chil Business: Home, Stock, To confirm, Close the day, Reports, and the + sheet. */
(function () {
  var C = window.Chil, U = C.U, S = C.Store, A = C.A, O = C.Ops;
  var st = A.st; st.rep = st.rep || 'over';
  function ic(path, w) { return '<svg width="' + (w || 22) + '" height="' + (w || 22) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + '</svg>'; }
  A.IC.stock = ic('<path d="M4 8l8-4 8 4-8 4zM4 8v8l8 4 8-4V8"/>');
  A.IC.reports = ic('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>');
  var K = function (n) { return U.money(Math.round(n)); };
  function arrow(d, unit) { return (d >= 0 ? '↑ ' : '↓ ') + 'KSh ' + K(Math.abs(d)); }
  function pct(a, b) { return b > 0 ? Math.round((a - b) / b * 1000) / 10 : null; }
  function bizName() { return S.D.settings.shopName || 'My business'; }

  /* The old message screens stay: Records is the list of all messages. */
  A.V.records = A.V.money;
  A.tagSheet = function (code) { var r = S.D.tx.filter(function (x) { return x.code === code; })[0]; if (r) confirmSheet(r); };
  A.needsTag = O.needsConfirm;

  /* ---------- Home ---------- */
  function bars7() {
    var t = U.todayISO(), vals = [], i;
    for (i = 6; i >= 0; i--) { var d = U.addDays(t, -i); vals.push({ d: d, v: Math.max(0, O.day(d).profit) }); }
    var mx = Math.max.apply(null, vals.map(function (x) { return x.v; })) || 1, W = 30, G = 16, out = '';
    vals.forEach(function (x, k) {
      var h = Math.max(4, Math.round(x.v / mx * 62)), last = k === 6;
      out += '<g class="bar-g" data-d="' + x.d + '" role="button" tabindex="0" aria-label="See ' + U.fmtDay(x.d) + '" style="cursor:pointer"><rect x="' + (k * (W + G)) + '" y="0" width="' + (W + 12) + '" height="88" fill="transparent"/><rect x="' + (6 + k * (W + G)) + '" y="' + (72 - h) + '" width="' + W + '" height="' + h + '" rx="6" fill="' + (last ? '#1F9D55' : '#D5D9E0') + '"/>' +
        '<text x="' + (21 + k * (W + G)) + '" y="84" font-size="10" text-anchor="middle" fill="' + (last ? '#17202E' : '#5A6472') + '"' + (last ? ' font-weight="700"' : '') + '>' + (last ? 'Today' : U.DAYS[U.parseISO(x.d).getDay()].slice(0, 3)) + '</text></g>';
    });
    return '<svg viewBox="0 0 326 88" width="100%" role="img" aria-label="Profit for the last 7 days">' + out + '</svg>';
  }
  function balRow() {
    var cells = [['#13794A', 'Cash', O.cashNow()], ['#0B7285', 'M-Pesa', O.mpesaBal()], ['#6A3FC0', 'M-Shwari', O.shwariBal()], ['#C24E00', 'Pochi', O.pochiBal()], ['#2457C5', 'Bank', O.bankBal()]];
    cells = cells.filter(function (c, i) { return i < 2 || i === 4 || c[2] != null; });
    return '<div class="card bals">' + cells.map(function (c) { return '<div><div class="k"><span class="dot" style="background:' + c[0] + '"></span>' + c[1] + '</div><div class="n">' + (c[2] == null ? '–' : U.money(c[2])) + '</div></div>'; }).join('') + '</div>';
  }
  A.V.home = {
    html: function () {
      st.homeDay = null; var t = U.todayISO(), td = O.day(t), lw = O.day(U.addDays(t, -7)), cl = S.D.ops.closes[t], np = O.pending().length;
      var tot = S.D.ops.days[t] ? S.D.ops.days[t].sales.length : 0;
      var h = '<div class="hero"><div class="k">' + (cl ? 'Day closed' : 'Your business today') + ' · ' + U.fmtDayLong(t).replace(/ \d{4}$/, '') + '</div>';
      if (!O.hasData() && !S.D.tx.length) {
        h += '<div class="big mute">KSh 0</div><div class="coach mute">Tap the orange + to enter today\'s sales.</div></div>';
      } else {
        h += '<div class="big' + (td.profit < 0 ? ' neg' : '') + '" data-count="' + td.profit + '">KSh ' + K(td.profit) + '</div>';
        if (cl) h += '<div class="coach">Day closed. Your business made KSh ' + K(td.profit) + ' today.</div>';
        else if (lw.sales > 0 || lw.profit !== 0) h += '<div class="coach' + (td.profit < lw.profit ? ' down' : '') + '">' + arrow(td.profit - lw.profit) + (td.profit >= lw.profit ? ' more' : ' less') + ' than last ' + U.DAYS[U.parseISO(t).getDay()] + '</div>';
        else h += '<div class="coach mute">Your first days. Keep entering your sales.</div>';
        h += '<div class="est">Profit from sales of KSh ' + K(td.sales) + ' · an estimate until you count your stock</div></div>';
      }
      h += '<div class="card">' + bars7() + '</div>' + balRow();
      if (np) h += '<div class="card need"><b>' + np + (np === 1 ? ' payment' : ' payments') + ' to confirm</b><button class="go" data-go="confirm">Review</button></div>';
      if (!cl) h += '<div class="card need"><b>' + (tot ? 'Ready to end the day?' : 'Start by entering today\'s sales') + '</b><button class="go' + (tot ? '' : ' alt') + '" data-go="' + (tot ? 'close' : 'plus') + '">' + (tot ? 'Close the day' : 'Enter') + '</button></div>';
      var low = S.D.ops.items.filter(function (i) { return i.qty <= 0 || (i.low && i.qty <= i.low); });
      if (S.D.ops.items.length === 0) h += '<div class="card need"><b>Add your items so Chil can keep your stock</b><button class="go alt" data-go="stock">Add</button></div>';
      else if (low.length) h += '<div class="card need"><b>' + low.length + (low.length === 1 ? ' item is' : ' items are') + ' finished or low</b><button class="go alt" data-go="stock">See</button></div>';
      return h + '<div class="gap"></div><button class="link" data-go="today">Everything entered today ›</button>';
    },
    mount: function (root) {
      U.$$('.bar-g', root).forEach(function (g) { g.onclick = function () { var d = g.getAttribute('data-d'); st.homeDay = d === U.todayISO() ? null : d; if (st.homeDay) A.go('today'); }; });
      U.$$('[data-go]', root).forEach(function (b) { b.onclick = function () { var g = b.getAttribute('data-go'); if (g === 'today') st.homeDay = null; if (g === 'plus') plusSheet(); else if (g === 'close') closeSheet(); else A.go(g); }; });
      var big = U.$('[data-count]', root);
      if (big && !window.matchMedia('(prefers-reduced-motion: reduce)').matches && !st.counted) {
        st.counted = true; var to = +big.getAttribute('data-count'), t0 = Date.now();
        (function f() { var p = Math.min(1, (Date.now() - t0) / 700); big.textContent = 'KSh ' + K(Math.round(to * (1 - Math.pow(1 - p, 3)))); if (p < 1 && document.body.contains(big)) requestAnimationFrame(f); else big.textContent = 'KSh ' + K(to); })();
      }
    }
  };

  /* ---------- the + sheet ---------- */
  function amountField(id, label, ph) { return '<label class="f">' + label + '</label><input class="in" id="' + id + '" inputmode="decimal" placeholder="' + (ph || '0') + '">'; }
  function readAmt(sb, id, errId) {
    var v = C.Calc.evalExpr(U.$('#' + id, sb).value); if (v == null || !(v > 0)) { U.$('#' + (errId || 'e'), sb).textContent = 'Enter an amount.'; return null; } return v;
  }
  function closedToday() { return !!S.D.ops.closes[U.todayISO()]; }
  function plusSheet() {
    if (A.mode && A.mode() !== 'business') { A.V.add.open(); return; }
    var cl = closedToday();
    A.sheet('<h2>Enter today</h2><div class="menu-list">' +
      (cl ? '<p class="mute">Today is closed. New entries will count for tomorrow.</p>' : '') +
      '<button class="pick" data-p="cash"><b>Cash sales</b><small>Total sold for cash</small></button>' +
      '<button class="pick" data-p="credit"><b>A sale on credit</b><small>Someone will pay later</small></button>' +
      '<button class="pick" data-p="used"><b>Cash used</b><small>Rent, transport, wages…</small></button>' +
      '<button class="pick" data-p="stock"><b>Stock came in</b><small>Restock an item</small></button>' +
      (A.staffUI() ? '' : '<button class="pick" data-p="owner"><b>My own money</b><small>Put in or took out of the business</small></button><button class="pick" data-p="msg"><b>M-Pesa and bank messages</b><small>Paste or share messages</small></button>') + '</div>',
      function (b) { U.$$('[data-p]', b).forEach(function (x) { x.onclick = function () { var p = x.getAttribute('data-p'); if (p === 'cash') salesSheet('cash'); else if (p === 'credit') salesSheet('credit'); else if (p === 'used') usedSheet(); else if (p === 'owner') ownSheet(); else if (p === 'stock') { A.closeSheet(); A.go('stock'); } else { A.closeSheet(); A.V.add.open(); } }; }); });
  }
  function entryDate() { var t = U.todayISO(); return S.D.ops.closes[t] ? U.addDays(t, 1) : t; }
  function salesSheet(kind) {
    var cr = kind === 'credit', day = S.D.ops.days[U.todayISO()], sofar = day ? day.sales.filter(function (s) { return s.kind === 'cash'; }).reduce(function (t, s) { return t + s.amount; }, 0) : 0;
    A.sheet('<h2>' + (cr ? 'A sale on credit' : 'Cash sales') + '</h2><p class="mute">' + (cr ? 'Chil will remember who owes you.' : 'Add what you sold for cash. ' + (sofar ? 'So far today: KSh ' + K(sofar) + '.' : '')) + '</p>' +
      (cr ? '<label class="f">Customer</label><input class="in" id="o-name" placeholder="Name">' : '') + amountField('o-amt', 'Amount (KSh)') +
      '<div class="err" id="e"></div><button class="btn block" id="o-save" style="margin-top:10px">Save</button>',
      function (b) {
        setTimeout(function () { var f = U.$(cr ? '#o-name' : '#o-amt'); if (f) f.focus(); }, 60);
        U.$('#o-save', b).onclick = function () {
          var v = readAmt(b, 'o-amt'); if (v == null) return;
          var nm = cr ? U.$('#o-name', b).value.trim() : ''; if (cr && !nm) { U.$('#e', b).textContent = 'Who is it?'; return; }
          O.addSale(kind, v, nm, entryDate()); A.closeSheet(); U.toast('Saved. KSh ' + K(v)); A.refresh();
        };
      });
  }
  function usedSheet() {
    var sel = 'Transport';
    A.sheet('<h2>Cash used</h2><p class="mute">Money you took from the cash drawer.</p>' + amountField('o-amt', 'Amount (KSh)') + '<label class="f">What for</label><div class="chips" id="o-cats">' +
      O.EXP_CATS.map(function (c) { return '<button class="chip' + (c === sel ? ' on' : '') + '" data-c="' + c + '">' + c + '</button>'; }).join('') + '</div><div class="err" id="e"></div><button class="btn block" id="o-save" style="margin-top:10px">Save</button>',
      function (b) {
        U.$$('[data-c]', b).forEach(function (x) { x.onclick = function () { sel = x.getAttribute('data-c'); U.$$('[data-c]', b).forEach(function (y) { y.classList.toggle('on', y === x); }); }; });
        U.$('#o-save', b).onclick = function () { var v = readAmt(b, 'o-amt'); if (v == null) return; O.addExpense(sel, v, '', entryDate()); A.closeSheet(); U.toast('Saved. KSh ' + K(v)); A.refresh(); };
      });
  }
  function ownSheet() {
    var kind = 'in';
    A.sheet('<h2>My own money</h2><div class="chips five" id="o-k"><button class="chip on" data-k="in">I put money in</button><button class="chip" data-k="out">I took money out</button></div><p class="hint">Cash only. Money you moved by M-Pesa is classified in To confirm.</p>' + amountField('o-amt', 'Amount (KSh)') + '<div class="err" id="e"></div><button class="btn block" id="o-save" style="margin-top:10px">Save</button>', function (b) {
      U.$$('[data-k]', b).forEach(function (x) { x.onclick = function () { kind = x.getAttribute('data-k'); U.$$('[data-k]', b).forEach(function (y) { y.classList.toggle('on', y === x); }); }; });
      U.$('#o-save', b).onclick = function () { var v = readAmt(b, 'o-amt'); if (v == null) return; O.addOwn(kind, v, '', entryDate()); A.closeSheet(); U.toast('Saved'); A.refresh(); };
    });
  }
  A.plusSheet = plusSheet;

  /* ---------- Stock ---------- */
  A.V.stock = {
    html: function () {
      var its = S.D.ops.items, h = '<h1 class="page-title">Stock</h1><p class="sub">' + (its.length ? 'Tap − when something is finished or lost. Tap + when new stock comes in.' : 'List the items you sell. Then use + and − to keep your stock true.') + '</p>';
      var mx = Math.max.apply(null, its.map(function (i) { return i.max || i.qty; }).concat([1]));
      h += its.map(function (i) {
        var low = i.qty <= 0 || (i.low && i.qty <= i.low);
        return '<div class="it"><div class="g"><button class="nm" data-edit="' + i.id + '">' + U.esc(i.name) + ' <span class="mute">edit</span></button><div class="left' + (low ? ' low' : '') + '">' + (i.qty <= 0 ? 'Finished' : K(i.qty) + (i.unit ? ' ' + U.esc(i.unit) : '') + ' left' + (+i.rate > 0 ? ' · about ' + Math.max(0, Math.ceil(i.qty / i.rate)) + ' days (' + K(i.rate) + ' a day)' : '')) + '</div><div class="bar"><i style="width:' + Math.min(100, Math.round(i.qty / (i.max || mx) * 100)) + '%;' + (low ? 'background:#E08A00' : '') + '"></i></div></div>' +
          (i.qty > 0 || A.staffUI() ? '<button class="fin" data-fin="' + i.id + '">Finished</button>' : '') + '<button class="minus" data-out="' + i.id + '" aria-label="Take ' + U.esc(i.name) + ' out">−</button><button class="plus-s" data-in="' + i.id + '" aria-label="Restock ' + U.esc(i.name) + '">' + ic('<path d="M12 5v14M5 12h14"/>', 24) + '</button></div>';
      }).join('');
      if (!A.staffUI()) h += '<button class="btn ghost block" data-add="1" style="margin-top:8px">' + (its.length ? 'Add another item' : 'Add your first item') + '</button>';
      if (its.length) h += '<p class="hint center">Stock worth about KSh ' + K(O.stockValue()) + ' at what you paid.</p>';
      return h;
    },
    mount: function (root) {
      U.$$('[data-in]', root).forEach(function (b) { b.onclick = function () { restockSheet(b.getAttribute('data-in')); }; });
      U.$$('[data-fin]', root).forEach(function (b) { b.onclick = function () { var it = O.item(b.getAttribute('data-fin')); if (!it) return; A.confirm(it.name + ' is finished?', 'All ' + it.name + ' stock goes to zero' + (A.role() === 'staff' ? ' and the owner is told.' : '.') + ' You can add stock again with +.', 'Yes, finished', function () { O.markFinished(it.id); A.shell(); A.refresh(); U.toast('Marked finished'); }); }; });
      U.$$('[data-out]', root).forEach(function (b) { b.onclick = function () { outSheet(b.getAttribute('data-out')); }; });
      U.$$('[data-edit]', root).forEach(function (b) { b.onclick = function () { editItemSheet(b.getAttribute('data-edit')); }; });
      var ad = U.$('[data-add]', root); if (ad) ad.onclick = addItemSheet;
    }
  };
  function editItemSheet(id) {
    var it = O.item(id), mv = S.D.ops.moves.filter(function (m) { return m.item === id; }).sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); }).slice(0, 8);
    var lab = { 'in': 'came in', finished: 'finished', damaged: 'damaged', home: 'for home', fix: 'corrected' };
    A.sheet('<h2>Fix ' + U.esc(it.name) + '</h2><label class="f">Name</label><input class="in" id="e-n" value="' + U.esc(it.name) + '">' +
      '<label class="f">It sells about this many a day (optional)</label><input class="in" id="e-r" inputmode="decimal" placeholder="e.g. 5" value="' + (+it.rate > 0 ? it.rate : '') + '"><p class="hint" style="margin:2px 0 8px">Chil then uses the stock up by itself each day, tells you before it finishes and when it finishes. You confirm the rate once a week.</p>' + '<label class="f">Warn me when it is this low or less (optional)</label><input class="in" id="e-m" inputmode="decimal" placeholder="e.g. 5" value="' + (+it.min > 0 ? it.min : '') + '">' + '<div class="two"><div><label class="f">In stock now</label><input class="in big-in" id="e-q" inputmode="decimal" value="' + it.qty + '"></div><div><label class="f">Cost each (KSh)</label><input class="in big-in" id="e-a" inputmode="decimal" value="' + Math.round(it.avg * 100) / 100 + '"></div></div>' +
      '<div class="hint">Changing the count only fixes your stock. It does not count as a sale or a loss.</div><div class="err" id="e"></div><button class="btn block" id="e-s">Save</button>' +
      (mv.length ? '<label class="f" style="margin-top:14px">Recent entries. Tap ✕ to undo one.</label>' + mv.map(function (m) { return '<div class="brow"><span>' + U.fmtDay(m.date) + ' · ' + (lab[m.type] || m.type) + ' ' + K(Math.abs(m.qty)) + (m.type === 'in' ? ' · KSh ' + K(m.cost) : '') + '</span><button class="x" data-u="' + m.id + '" aria-label="Undo">✕</button></div>'; }).join('') : '') +
      '<button class="btn ghost block" id="e-d" style="margin-top:14px;color:var(--red)">Delete this item</button>',
      function (b) {
        U.$('#e-s', b).onclick = function () {
          var n = U.$('#e-n', b).value.trim(), q = C.Calc.evalExpr(U.$('#e-q', b).value), a = C.Calc.evalExpr(U.$('#e-a', b).value);
          if (!n) { U.$('#e', b).textContent = 'Give the item a name.'; return; } if (q == null || q < 0) { U.$('#e', b).textContent = 'How many are in stock now?'; return; }
          it.min = Math.max(0, +C.Calc.evalExpr(U.$('#e-m', b).value) || 0); var nr = Math.max(0, +C.Calc.evalExpr(U.$('#e-r', b).value) || 0); if (nr !== (+it.rate || 0)) { it.rate = nr; it.rateOk = U.todayISO(); it.rateAt = nr > 0 ? U.todayISO() : null; } it.name = n; O.fixStock(id, q, a != null && a >= 0 ? a : null); A.closeSheet(); U.toast('Stock fixed'); A.refresh();
        };
        U.$$('[data-u]', b).forEach(function (x) { x.onclick = function () { O.removeEntry('move', x.getAttribute('data-u')); A.closeSheet(); U.toast('Undone'); A.refresh(); editItemSheet(id); }; });
        U.$('#e-d', b).onclick = function () { A.confirm('Delete ' + it.name + '?', 'Its sales and losses stay in your reports. Its stock count goes.', 'Delete', function () { O.deleteItem(id); A.refresh(); }, true); };
      });
  }
  function addItemSheet() {
    A.sheet('<h2>New item</h2><label class="f">Name</label><input class="in" id="i-n" placeholder="e.g. Sugar 2kg"><label class="f">Counted in (optional)</label><input class="in" id="i-u" placeholder="e.g. packets, cartons"><div class="err" id="e"></div><button class="btn block" id="i-s" style="margin-top:10px">Add item</button>', function (b) {
      U.$('#i-s', b).onclick = function () { var n = U.$('#i-n', b).value.trim(); if (!n) { U.$('#e', b).textContent = 'Give the item a name.'; return; } var it = O.addItem(n, U.$('#i-u', b).value.trim()); A.closeSheet(); A.refresh(); restockSheet(it.id); };
    });
  }
  function restockSheet(id) {
    var it = O.item(id), paid = 'cash';
    A.sheet('<h2>Restock ' + U.esc(it.name) + '</h2><div class="two"><div><label class="f">How many</label><input class="in big-in" id="r-q" inputmode="decimal"></div><div><label class="f">Total cost (KSh)</label><input class="in big-in" id="r-c" inputmode="decimal"></div></div>' +
      '<label class="f">Paid by</label><div class="chips five" id="r-p"><button class="chip on" data-p="cash">Cash</button><button class="chip" data-p="mpesa">M-Pesa</button><button class="chip" data-p="bank">Bank</button><button class="chip" data-p="credit">Credit</button></div>' +
      '<div id="r-sup" class="hide"><label class="f">Supplier</label><input class="in" id="r-s" placeholder="Who will you pay?"></div><div class="hint" id="r-h"></div><div class="err" id="e"></div><button class="btn block" id="r-save" style="margin-top:10px">Save restock</button>',
      function (b) {
        function hint() {
          var q = C.Calc.evalExpr(U.$('#r-q', b).value), c = C.Calc.evalExpr(U.$('#r-c', b).value);
          U.$('#r-h', b).textContent = q > 0 && c > 0 ? 'KSh ' + K(c / q) + ' each. ' + ({ cash: K(c) + ' comes out of your cash.', mpesa: K(c) + ' comes off your M-Pesa. Confirm its message later as Stock.', bank: K(c) + ' comes out of your bank.', credit: 'You owe the supplier KSh ' + K(c) + '.' })[paid] : '';
        }
        U.$$('input', b).forEach(function (x) { x.oninput = hint; });
        U.$$('[data-p]', b).forEach(function (x) { x.onclick = function () { paid = x.getAttribute('data-p'); U.$$('[data-p]', b).forEach(function (y) { y.classList.toggle('on', y === x); }); U.$('#r-sup', b).classList.toggle('hide', paid !== 'credit'); hint(); }; });
        U.$('#r-save', b).onclick = function () {
          var q = C.Calc.evalExpr(U.$('#r-q', b).value), c = C.Calc.evalExpr(U.$('#r-c', b).value);
          if (!(q > 0)) { U.$('#e', b).textContent = 'How many came in?'; return; }
          if (!(c >= 0) || U.$('#r-c', b).value.trim() === '') { U.$('#e', b).textContent = 'Enter what it cost, and how you paid.'; return; }
          O.restock(id, q, c, paid, paid === 'credit' ? U.$('#r-s', b).value.trim() : ''); A.closeSheet(); U.toast('Stock added'); A.refresh();
        };
      });
  }
  function outSheet(id) {
    var it = O.item(id), why = 'finished', q = 1;
    A.sheet('<h2>Take ' + U.esc(it.name) + ' out</h2><label class="f">How many</label><div class="step"><button class="sb" id="q-m" aria-label="One less">−</button><div class="num2" id="q-n">1</div><button class="sb" id="q-p" aria-label="One more">+</button></div>' +
      '<label class="f">Why</label><div class="chips five" id="w"><button class="chip on" data-w="finished">Finished</button><button class="chip" data-w="damaged">Damaged</button><button class="chip" data-w="home">For home</button></div>' +
      '<div class="hint" id="q-h"></div><div class="hint"><b>Damaged</b> counts as a loss in your reports. <b>For home</b> counts as money you took out. Sales go in your daily sales, not here.</div><button class="btn block" id="q-s" style="margin-top:10px">Save</button>',
      function (b) {
        function draw() { U.$('#q-n', b).textContent = q; U.$('#q-h', b).textContent = K(it.qty) + ' left now, ' + K(Math.max(0, it.qty - q)) + ' after this.'; }
        draw();
        U.$('#q-m', b).onclick = function () { if (q > 1) q--; draw(); }; U.$('#q-p', b).onclick = function () { q++; draw(); };
        U.$$('[data-w]', b).forEach(function (x) { x.onclick = function () { why = x.getAttribute('data-w'); U.$$('[data-w]', b).forEach(function (y) { y.classList.toggle('on', y === x); }); }; });
        U.$('#q-s', b).onclick = function () { O.takeOut(id, Math.min(q, Math.max(it.qty, 0)) || q, why); A.closeSheet(); U.toast('Taken out'); A.refresh(); };
      });
  }

  /* ---------- To confirm ---------- */
  var PERS_CATS = ['Food', 'Transport', 'Airtime', 'Home & rent', 'School', 'Health', 'Other'];
  function confirmSheet(rs) {
    var many = Array.isArray(rs), list = many ? rs : [rs], r = list[0], inn = r.dir === 'in', always = false;
    var rule = O.ruleFind('conf|' + r.dir + '|', r);
    var opts = inn ? [['sale', 'A sale', 'A customer paid me'], ['debt', 'Paid an old debt', 'Credit they owed me'], ['capital', 'I put it in the business', 'My own money brought in'], ['own', 'My own money', 'Moving between my accounts'], ['other', 'Something else', 'Loan, gift, other'], ['notbiz', 'Not business', 'Hidden from all records']]
      : [['expense', 'A business cost', 'Rent, transport, wages…'], ['stock', 'Stock I bought', 'Already in my stock list'], ['home', 'Personal spending', 'Food, transport, home…'], ['savings', 'Savings', 'Money I set aside'], ['own', 'My own money', 'Moving between my accounts'], ['notbiz', 'Not business', 'Hidden from all records']];
    var guess = rule && rule.conf; if (!guess && !inn && !many && S.D.ops.moves.some(function (m) { return m.type === 'in' && m.paid === 'mpesa' && m.date === r.date && Math.abs(m.cost - r.amount) < 1; })) guess = 'stock';
    var head = many ? list.length + ' payments' : U.esc(r.name), sub = many ? (inn ? 'All received' : 'All sent') + ' · KSh ' + U.money2(list.reduce(function (t, x) { return t + x.amount; }, 0)) : (inn ? 'Received' : 'Sent') + ' KSh ' + U.money2(r.amount) + ' · ' + U.fmtDay(r.date) + ' ' + U.time12(r.time);
    A.sheet('<h2>' + head + '</h2><p class="mute">' + sub + '</p>' +
      '<label class="always"><input type="checkbox" id="al" checked> <span>' + (many ? 'Remember these people for next time' : 'Remember <b>' + U.esc(r.name) + '</b> for next time') + '</span></label>' +
      '<label class="f">' + (inn ? 'What was this?' : 'What was this for?') + '</label>' +
      '<div class="picks">' + opts.map(function (o) { return '<button class="pick' + (guess === o[0] ? ' on' : '') + '" data-o="' + o[0] + '"><b>' + o[1] + '</b><small>' + o[2] + '</small></button>'; }).join('') + '</div>' +
      '<div id="cats" class="hide"><label class="f" id="cats-l">Category</label><div class="chips" id="cats-c"></div><div class="row" style="margin-top:8px"><input class="in grow" id="cats-x" placeholder="Or type your own"><button class="btn small" id="cats-u">Use</button></div></div>',
      function (b) {
        var cur = null;
        function done(conf, tag, shop) {
          always = !!(U.$('#al', b) && U.$('#al', b).checked);
          var shops = S.profiles().list.filter(function (p) { return p.type === 'business'; });
          if (shop === undefined && conf !== 'notbiz' && conf !== 'own' && shops.length > 1) {
            b.innerHTML = '<h2>Which shop?</h2>' + shops.map(function (s2) { return '<button class="menu-it" data-sh="' + s2.id + '"><span class="grow"><b>' + U.esc(s2.name) + '</b></span><span class="chev">›</span></button>'; }).join('');
            U.$$('[data-sh]', b).forEach(function (x) { x.onclick = function () { done(conf, tag, x.getAttribute('data-sh')); }; });
            return;
          }
          if (shop && shop !== S.profiles().active) {
            var moved = list.map(function (x) { var rec = JSON.parse(JSON.stringify(x)); delete rec.conf; return rec; });
            S.peek(shop, function () { moved.forEach(function (rec) { S.D.tx.push(rec); O.confirm(rec, conf, tag, true); }); if (always) O.learn(moved, conf, tag); S.commit('tx', 'rules', 'debts'); });
            var goneSet = new Set(list); S.D.tx = S.D.tx.filter(function (y) { return !goneSet.has(y); });
            S.commit('tx'); A.closeSheet(); A.shell(); A.refresh(); U.toast('Saved to ' + (shops.filter(function (q) { return q.id === shop; })[0] || {}).name); return;
          }
          list.forEach(function (x) { O.confirm(x, conf, tag, true); });
          var extra = 0, learned = 0;
          if (conf !== 'own') {
            if (always) {
              learned = O.learn(list, conf, tag);
              if (!many) S.D.tx.slice().forEach(function (x) { if (x !== r && x.dir === r.dir && (U.key(x.name) === U.key(r.name) || O.pkey(x.name) === O.pkey(r.name)) && O.needsConfirm(x)) { O.confirm(x, conf, tag, true); extra++; } });
            } else if (!many) { delete S.D.rules['conf|' + r.dir + '|' + U.key(r.name)]; }
          }
          S.commit('tx', 'rules', 'debts');
          A.closeSheet(); A.shell(); A.refresh(); U.toast(many ? list.length + ' payments classified' + (learned ? '. ' + learned + ' people remembered' : '') : extra ? 'Saved. ' + extra + ' more from ' + r.name + ' done too.' : always ? 'Saved. Every new one from ' + r.name + ' will be done for you.' : 'Saved. Chil will ask again next time.', 3500);
        }
        U.$$('[data-o]', b).forEach(function (x) {
          x.onclick = function () {
            cur = x.getAttribute('data-o');
            if (cur === 'expense' || cur === 'home') {
              var cats = cur === 'expense' ? O.EXP_CATS : PERS_CATS, pre = rule && rule.conf === cur ? rule.tag : null;
              U.$('#cats-c', b).innerHTML = cats.map(function (c) { return '<button class="chip' + (c === pre ? ' on' : '') + '" data-c="' + c + '">' + c + '</button>'; }).join('');
              U.$('#cats', b).classList.remove('hide'); U.$('#cats-l', b).textContent = cur === 'expense' ? 'Which business cost?' : 'What kind of personal spending?';
              U.$$('[data-c]', b).forEach(function (y) { y.onclick = function () { done(cur, y.getAttribute('data-c')); }; });
              U.$('#cats', b).scrollIntoView({ block: 'nearest' });
            } else done(cur, null);
          };
        });
        U.$('#cats-u', b).onclick = function () { var t = U.$('#cats-x', b).value.trim(); if (t && cur) done(cur, t.slice(0, 24)); };
      });
  }
  A.confirmSheet = confirmSheet;
  function cfBar(n, tot) { return A.barGrip + '<b>' + n + ' ticked</b><button class="ghost2" data-selall="1">All</button><button class="go" data-do="1"' + (n ? '' : ' disabled') + '>Classify</button>'; }
  A.V.confirm = {
    html: function () {
      var l = O.pending().sort(function (a, b) { return (b.ts || '') < (a.ts || '') ? -1 : 1; });
      st.sel = st.sel || {};
      var h = '<h1 class="page-title">To confirm</h1>';
      if (!l.length) return h + '<div class="empty"><b>All confirmed</b>Nothing is waiting. New M-Pesa and bank messages show here first.</div>';
      h += '<p class="sub">' + l.length + ' waiting. Chil never counts a payment as business on its own. Tick several and press Classify, or tap one row.</p>';
      var ins = l.filter(function (r) { return r.dir === 'in'; });
      if (ins.length > 1) h += '<div class="row" style="margin-bottom:8px"><button class="btn ghost small grow" data-all="1">All received are sales</button></div>';
      var lim = st.cfLimit || 50, n = Object.keys(st.sel).length;
      h += '<div class="rows">' + l.slice(0, lim).map(function (r) {
        return '<div class="mr" data-t="' + r.code + '"><span class="cb' + (st.sel[r.code] ? ' on' : '') + '" data-cb="' + r.code + '">' + (st.sel[r.code] ? '✓' : '') + '</span><div class="mm"><b class="nm">' + U.esc(r.name) + '</b><small>' + U.fmtDay(r.date) + ' ' + U.time12(r.time) + ' · ' + (r.dir === 'in' ? 'received' : 'sent') + '</small></div><div class="ma"><b class="num ' + (r.dir === 'in' ? 'pos' : 'neg') + '">' + (r.dir === 'in' ? '+' : '−') + U.money2(r.amount) + '</b><span class="tgc"><span class="untag">Tap to tag</span></span></div></div>';
      }).join('') + '</div>';
      if (l.length > lim) h += '<button class="btn ghost block" data-more="1" style="margin:8px 0">Show 50 more (' + (l.length - lim) + ' left)</button>';
      h += '<div class="selbar sticky" id="cf-bar">' + cfBar(n) + '</div>';
      return h;
    },
    mount: function (root) {
      st.sel = st.sel || {};
      A.barFloat(U.$('#cf-bar', root));
      function bar() { var b = U.$('#cf-bar', root); if (!b) return; b.innerHTML = cfBar(Object.keys(st.sel).length); wire(); }
      function dirOf(c) { return (S.D.tx.filter(function (x) { return x.code === c; })[0] || {}).dir; }
      U.$$('[data-cb]', root).forEach(function (c) {
        c.onclick = function (e) {
          e.stopPropagation(); var k = c.getAttribute('data-cb'), first = Object.keys(st.sel)[0];
          if (!st.sel[k] && first && dirOf(first) !== dirOf(k)) { U.toast('Tick received or sent, not both', 2500); return; }
          if (st.sel[k]) delete st.sel[k]; else st.sel[k] = 1;
          c.classList.toggle('on', !!st.sel[k]); c.textContent = st.sel[k] ? '✓' : ''; bar();
        };
      });
      U.$$('.mr[data-t]', root).forEach(function (b) { b.onclick = function () { A.tagSheet(b.getAttribute('data-t')); }; });
      function wire() {
        var dob = U.$('[data-do]', root); if (dob) dob.onclick = function () { var rs = S.D.tx.filter(function (x) { return st.sel[x.code]; }); if (!rs.length) return; st.sel = {}; confirmSheet(rs); };
        var sa = U.$('[data-selall]', root); if (sa) sa.onclick = function () {
          var l = O.pending(), d = (Object.keys(st.sel).length ? dirOf(Object.keys(st.sel)[0]) : (l[0] || {}).dir);
          l.forEach(function (r) { if (r.dir === d) st.sel[r.code] = 1; });
          U.$$('[data-cb]', root).forEach(function (c) { var on = !!st.sel[c.getAttribute('data-cb')]; c.classList.toggle('on', on); c.textContent = on ? '✓' : ''; });
          U.toast('Ticked all ' + (d === 'in' ? 'received' : 'sent') + ' ones', 2200); bar();
        };
      }
      wire();
      var mo = U.$('[data-more]', root); if (mo) mo.onclick = function () { st.cfLimit = (st.cfLimit || 50) + 50; A.refresh(); };
      var a = U.$('[data-all]', root); if (a) a.onclick = function () {
        var ins = O.pending().filter(function (r) { return r.dir === 'in'; });
        A.confirm('Mark them all as sales?', ins.length + ' payments received will count as sales. You can still change any one later.', 'Yes, sales', function () { ins.forEach(function (r) { O.confirm(r, 'sale', null, true); }); S.commit('tx'); A.shell(); A.refresh(); });
      };
    }
  };

  /* learned "always" rules are applied to new messages as they arrive */
  var origApply = A.applyRules;
  A.applyRules = function (list) {
    var n = origApply ? origApply.apply(this, arguments) : 0;
    var n0 = n; list.forEach(function (r) {
      if (!O.needsConfirm(r)) return;
      var ru = O.autoRule(r);
      if (ru) { O.confirm(r, ru.conf, ru.tag, true); n++; return; }
      var tr = A.has && A.has('business') ? O.ruleFind(r.dir + '|', r) : null, cf = tr && tr.bucket && tr.tag ? O.confOf({ dir: r.dir, bucket: tr.bucket, tag: tr.tag }) : null;
      if (cf) { O.confirm(r, cf, tr.tag, true); n++; }
    });
    if (n > n0) S.commit('tx', 'rules', 'debts');
    return n;
  };

  /* People you asked Chil to remember are done for you, also the ones already waiting. */
  A.sweepRules = function () {
    try {
      var rows = S.D.tx.filter(function (r) { return O.needsConfirm(r); });
      if (!rows.length) return 0;
      var n = A.applyRules(rows);
      if (n) { A.shell(); A.refresh(); U.toast(n + ' waiting payment' + (n > 1 ? 's' : '') + ' done by people you asked Chil to remember', 3500); }
      return n;
    } catch (e) { return 0; }
  };
  setTimeout(A.sweepRules, 4000);
  setTimeout(function () { try { if (C.Cloud && C.Cloud.signedIn && C.Cloud.signedIn()) C.Cloud.refreshPerms(); } catch (e) { /* ignore */ } }, 5000);

  /* ---------- Today: everything entered ---------- */
  A.V.today = {
    html: function () {
      var t = st.homeDay || U.todayISO(), o = S.D.ops, rows = [], isToday = t === U.todayISO(), d = O.day(t);
      (o.days[t] ? o.days[t].sales : []).forEach(function (s) { rows.push({ type: 'sale', id: s.id, t: s.kind === 'credit' ? 'Credit sale · ' + s.name : 'Cash sales', v: s.amount, pos: 1, by: s.by, at: s.at }); });
      S.D.tx.filter(function (r) { return r.date === t && r.conf === 'sale'; }).forEach(function (r) { rows.push({ t: 'M-Pesa sale · ' + r.name, v: r.amount, pos: 1, ro: 1 }); });
      o.own.filter(function (e) { return e.date === t; }).forEach(function (e) { rows.push({ type: 'own', id: e.id, t: e.kind === 'in' ? 'My money put in' : 'My money taken out', v: e.amount, pos: e.kind === 'in', by: e.by, at: e.at }); });
      o.exp.filter(function (e) { return e.date === t; }).forEach(function (e) { rows.push({ type: 'exp', id: e.id, t: 'Cash used · ' + e.cat, v: e.amount, by: e.by, at: e.at }); });
      S.D.tx.filter(function (r) { return r.date === t && r.conf === 'expense'; }).forEach(function (r) { rows.push({ t: (r.tag || 'Cost') + ' · ' + r.name, v: r.amount, ro: 1 }); });
      o.moves.filter(function (m) { return m.date === t && m.type !== 'fix'; }).forEach(function (m) { var it = O.item(m.item); rows.push({ type: 'move', id: m.id, t: (it ? it.name : 'Item') + ' · ' + ({ in: 'came in', finished: 'finished', damaged: 'damaged', home: 'for home' })[m.type] + ' ' + K(m.qty), v: m.cost, none: m.type !== 'in', by: m.by, at: m.ts }); });
      var cl = o.closes[t], locked = !!cl;
      var h = (isToday ? '' : '<button class="link left" data-back="1">‹ Back to today</button>') + '<h1 class="page-title">' + (isToday ? 'Today' : U.fmtDayLong(t)) + '</h1>';
      h += '<div class="two2"><div class="card"><div class="k">Sales</div><div class="n">' + K(d.sales) + '</div></div><div class="card"><div class="k">Profit</div><div class="n ' + (d.profit < 0 ? 'dn' : 'up') + '">' + K(d.profit) + '</div></div></div>';
      if (cl) h += '<p class="sub" style="margin-top:8px">Closed. Cash counted KSh ' + K(cl.counted) + (cl.diff ? ' (' + (cl.diff > 0 ? '+' : '−') + K(Math.abs(cl.diff)) + ')' : '') + '. Entries are locked.</p>';
      if (!rows.length) return h + '<div class="empty"><b>Nothing entered</b>' + (isToday ? 'Tap the orange + to add sales, cash used or stock.' : 'Nothing was entered on this day.') + '</div>';
      return h + '<div class="gap"></div>' + rows.map(function (r) { return '<div class="list-item"><div class="grow"><b>' + U.esc(r.t) + '</b>' + (r.by ? '<small>Entered by ' + U.esc(r.by) + (r.at ? ', ' + U.time12(new Date(r.at).toTimeString().slice(0, 5)) : '') + '</small>' : '') + '</div><b class="num">' + (r.none ? '' : (r.pos ? '+' : '−') + K(r.v)) + '</b>' + (locked || r.ro ? '' : '<button class="x" data-rm="' + r.type + ':' + r.id + '" aria-label="Remove">✕</button>') + '</div>'; }).join('');
    },
    mount: function (root) {
      var bk = U.$('[data-back]', root); if (bk) bk.onclick = function () { st.homeDay = null; A.go('home'); };
      U.$$('[data-rm]', root).forEach(function (b) { b.onclick = function () { var p = b.getAttribute('data-rm').split(':'); A.confirm('Remove this entry?', 'It will be taken out of your numbers.', 'Remove', function () { O.removeEntry(p[0], p[1]); A.refresh(); }, true); }; });
    }
  };

  /* ---------- Close the day ---------- */
  function closeSheet() {
    var t = U.todayISO(), np = O.pending(t).length, exp = O.cashExpected(t), td = O.day(t), mb = O.mpesaBal();
    A.sheet('<h2>Close the day</h2><div class="steps">' +
      '<div class="stp ' + (np ? '' : 'ok') + '"><i>' + (np ? '1' : '✓') + '</i><div><b>Payments confirmed</b><small>' + (np ? np + ' still to confirm' : 'All confirmed') + '</small></div>' + (np ? '<button class="go small" id="c-conf">Review</button>' : '') + '</div>' +
      '<div class="stp ok"><i>✓</i><div><b>Sales entered</b><small>KSh ' + K(td.sales) + ' today</small></div></div></div>' +
      '<label class="f">Cash you should have: KSh ' + K(exp) + '. Count your cash:</label><input class="in big-in" id="c-cnt" inputmode="decimal" placeholder="' + K(exp) + '"><div class="hint" id="c-diff"></div>' +
      (mb != null ? '<div class="hint">M-Pesa balance from your messages: KSh ' + K(mb) + '.</div>' : '') +
      '<div class="err" id="e"></div><button class="btn block" id="c-ok" style="margin-top:10px">Close the day</button>',
      function (b) {
        var cf = U.$('#c-conf', b); if (cf) cf.onclick = function () { A.closeSheet(); A.go('confirm'); };
        U.$('#c-cnt', b).oninput = function () { var v = C.Calc.evalExpr(this.value); U.$('#c-diff', b).textContent = v == null ? '' : (Math.abs(v - exp) < 0.5 ? 'It matches.' : (v > exp ? 'KSh ' + K(v - exp) + ' more than expected.' : 'KSh ' + K(exp - v) + ' short.')); };
        U.$('#c-ok', b).onclick = function () {
          var raw = U.$('#c-cnt', b).value.trim(), v = raw === '' ? exp : C.Calc.evalExpr(raw);
          if (v == null || v < 0) { U.$('#e', b).textContent = 'Type the cash you counted.'; return; }
          var go = function () { S.D.ops.closes[t] = { expected: exp, counted: U.round2(v), diff: U.round2(v - exp), profit: td.profit, at: Date.now() }; S.commit('ops'); A.closeSheet(); st.counted = false; A.refresh(); U.toast('Day closed. Your business made KSh ' + K(td.profit) + ' today.', 4200); };
          if (np) A.confirm('Close with ' + np + ' to confirm?', 'They will stay in To confirm and count when you confirm them.', 'Close anyway', go); else go();
        };
      });
  }
  A.closeDay = closeSheet;

  /* ---------- Reports ---------- */
  function chg(a, b) { var p = pct(a, b); return p == null ? '' : (p >= 0 ? '↑ ' : '↓ ') + Math.abs(p) + '%'; }
  function weeks(key) {
    var r = O.monthRange(key), out = [0, 0, 0, 0];
    for (var w = 0; w < 4; w++) { var a = key + '-' + U.pad(w * 7 + 1), bd = w === 3 ? r[1] : key + '-' + U.pad(w * 7 + 7); out[w] = O.range(a, bd).sales; }
    return out;
  }
  function lineChart(cur, prev) {
    var mx = Math.max.apply(null, cur.concat(prev).concat([1])), X = [40, 130, 220, 310];
    function pts(a) { return a.map(function (v, i) { return X[i] + ',' + (130 - v / mx * 110).toFixed(1); }).join(' '); }
    var lastY = 130 - cur[3] / mx * 110;
    return '<svg viewBox="0 0 342 150" width="100%" role="img" aria-label="Weekly sales this month and last month"><g stroke="#ECE8DF"><line x1="32" y1="130" x2="342" y2="130"/><line x1="32" y1="75" x2="342" y2="75"/><line x1="32" y1="20" x2="342" y2="20"/></g>' +
      '<g font-size="10" fill="#5A6472" text-anchor="end"><text x="26" y="133">0</text><text x="26" y="78">' + Math.round(mx / 2000) + 'k</text><text x="26" y="23">' + Math.round(mx / 1000) + 'k</text></g>' +
      '<polyline points="' + pts(prev) + '" fill="none" stroke="#9AA3B2" stroke-width="2.5" stroke-dasharray="6 5" stroke-linecap="round"/><polyline points="' + pts(cur) + '" fill="none" stroke="#1F9D55" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="310" cy="' + lastY.toFixed(1) + '" r="6" fill="#1F9D55"/>' +
      '<g font-size="10" fill="#5A6472" text-anchor="middle"><text x="40" y="146">Wk 1</text><text x="130" y="146">Wk 2</text><text x="220" y="146">Wk 3</text><text x="310" y="146">Wk 4</text></g></svg>';
  }
  function bars6(key) {
    var ks = [], k = key, i; for (i = 0; i < 6; i++) { ks.unshift(k); k = O.prevMonth(k); }
    var v = ks.map(function (x) { return O.month(x).profit; }), mx = Math.max.apply(null, v.map(Math.abs).concat([1])), out = '';
    v.forEach(function (x, j) { var h = Math.max(4, Math.round(Math.abs(x) / mx * 90)), last = j === 5; out += '<g data-bm="' + ks[j] + '" style="cursor:pointer"><rect x="' + (6 + j * 54) + '" y="0" width="54" height="142" fill="transparent"/><rect x="' + (14 + j * 54) + '" y="' + (120 - h) + '" width="40" height="' + h + '" rx="8" fill="' + (x < 0 ? '#C0392B' : last ? '#1F9D55' : '#C9D0DC') + '"/><text x="' + (34 + j * 54) + '" y="136" font-size="10" text-anchor="middle" fill="' + (last ? '#17202E' : '#5A6472') + '"' + (last ? ' font-weight="700"' : '') + '>' + U.MON[+ks[j].split('-')[1] - 1] + '</text></g>'; });
    out += '<text x="304" y="' + (120 - Math.max(4, Math.round(Math.abs(v[5]) / mx * 90)) - 6) + '" font-size="10" font-weight="700" text-anchor="middle" fill="#13794A">' + Math.round(v[5] / 1000) + 'k</text>';
    return '<svg viewBox="0 0 342 142" width="100%" role="img" aria-label="Net profit for the last 6 months"><line x1="0" y1="120" x2="342" y2="120" stroke="#ECE8DF"/>' + out + '</svg>';
  }
  var HB = ['#6A3FC0', '#2F6FDE', '#0E8A9B', '#C24E00', '#9A5B00'];
  function repOver(key) {
    var m = O.month(key), p = O.month(O.prevMonth(key)), h = '';
    h += '<div><div class="k">Net profit · ' + U.monthLabel(key) + '</div><div class="big' + (m.profit < 0 ? ' neg' : '') + '">KSh ' + why('profit', O.monthRange(key)[0], O.monthRange(key)[1], U.monthLabel(key), K(m.profit)) + '</div>' + (p.sales || p.profit ? '<div class="coach' + (m.profit < p.profit ? ' down' : '') + '">' + arrow(m.profit - p.profit) + (m.profit >= p.profit ? ' more' : ' less') + ' than ' + U.MONTHS[+O.prevMonth(key).split('-')[1] - 1] + '</div>' : '') + '</div>';
    h += '<div class="two2"><div class="card"><div class="k">Sales</div><div class="n">' + why('sales', O.monthRange(key)[0], O.monthRange(key)[1], U.monthLabel(key), K(m.sales)) + '</div><div class="k up">' + chg(m.sales, p.sales) + '</div></div><div class="card"><div class="k">Gross profit</div><div class="n">' + why('gross', O.monthRange(key)[0], O.monthRange(key)[1], U.monthLabel(key), K(m.gross)) + '</div><div class="k up">' + chg(m.gross, p.gross) + '</div></div></div>';
    h += '<div class="card"><div class="ct">Sales each week</div>' + lineChart(weeks(key), weeks(O.prevMonth(key))) + '<div class="leg"><span><i style="background:#1F9D55"></i>This month</span><span><i style="background:#9AA3B2"></i>Last month</span></div></div>';
    h += '<div class="card"><div class="ct">Net profit, last 6 months</div>' + bars6(key) + '<p class="hint" style="margin:4px 0 0">Tap a bar to open that month.' + (st.repMonth && st.repMonth !== U.monthKey(U.todayISO()) ? ' <button class="lnk" id="bm-now">Back to this month</button>' : '') + '</p></div>';
    var cats = Object.keys(m.cats).sort(function (a, b) { return m.cats[b] - m.cats[a]; }).slice(0, 4), cm = cats.length ? m.cats[cats[0]] : 1;
    if (cats.length) h += '<div class="card"><div class="ct">Where your money went</div>' + cats.map(function (c, i) { return '<div class="hb"><span>' + U.esc(c) + '</span><div><i style="width:' + Math.round(m.cats[c] / cm * 100) + '%;background:' + HB[i] + '"></i></div><b>' + K(m.cats[c]) + '</b></div>'; }).join('') + '<div class="say">' + U.esc(cats[0]) + ' is your biggest cost: ' + Math.round(m.cats[cats[0]] / m.exp * 100) + '% of what you spent.</div></div>';
    h += '<div class="two2"><div class="card"><div class="k">Gross margin</div><div class="n">' + (m.sales ? (m.gross / m.sales * 100).toFixed(1) : '0') + '%</div></div><div class="card"><div class="k">Net margin</div><div class="n">' + (m.sales ? (m.profit / m.sales * 100).toFixed(1) : '0') + '%</div></div></div>';
    return h;
  }
  function cmpRow(lab, a, b, prevR, best) {
    var d = O.range(a, b), mx = best || 1, w = Math.round(Math.abs(d.profit) / mx * 100), c = prevR ? chg(d.profit, prevR.profit) : '';
    var top = Object.keys(d.cats).sort(function (x, y) { return d.cats[y] - d.cats[x]; })[0];
    return '<details class="mrow"><summary><span class="mn">' + lab + '</span><span class="mb"><i style="width:' + w + '%;background:' + (d.profit < 0 ? '#C0392B' : '#1F9D55') + '"></i></span><b class="' + (d.profit < 0 ? 'dn' : 'up') + '">' + K(d.profit) + '</b><em>▾</em></summary><div class="mdet">' +
      '<div class="brow"><span>Sales</span><b>' + K(d.sales) + '</b></div><div class="brow"><span>Cost of goods sold</span><b>' + K(d.cogs) + '</b></div><div class="brow"><span>Gross profit</span><b>' + K(d.gross) + '</b></div><div class="brow"><span>Running costs</span><b>' + K(d.exp) + '</b></div>' +
      (d.loss ? '<div class="brow"><span>Stock lost</span><b>' + K(d.loss) + '</b></div>' : '') + (d.home ? '<div class="brow"><span>Taken for personal use</span><b>' + K(d.home) + '</b></div>' : '') +
      '<div class="brow"><span>Net margin</span><b>' + (d.sales ? (d.profit / d.sales * 100).toFixed(1) : '0') + '%</b></div>' + (top ? '<div class="brow"><span>Biggest cost</span><b>' + U.esc(top) + ' · ' + K(d.cats[top]) + '</b></div>' : '') + (c ? '<div class="brow"><span>Against the one before</span><b class="' + (prevR && d.profit >= prevR.profit ? 'up' : 'dn') + '">' + c + '</b></div>' : '') + '</div></details>';
  }
  function cmpPeriods(g) {
    var out = [], days = O.activeDays();
    if (g === 'day') days.slice().reverse().forEach(function (d) { out.push({ lab: U.fmtDayYear(d), a: d, b: d }); });
    else if (g === 'month') O.months().slice().reverse().forEach(function (k) { var r = O.monthRange(k); out.push({ lab: U.monthLabel(k), a: r[0], b: r[1] }); });
    else O.years().slice().reverse().forEach(function (y) { out.push({ lab: '' + y, a: y + '-01-01', b: y + '-12-31' }); });
    out = out.map(function (p) { p.r = O.range(p.a, p.b); return p; });
    return out.filter(function (p) { var r = p.r; return r.sales || r.exp || r.cogs || r.loss || p.keep; });
  }
  function cmpTable(g) {
    var rows = cmpPeriods(g), tot = { sales: 0, gross: 0, exp: 0, profit: 0 };
    rows.forEach(function (p) { tot.sales += p.r.sales; tot.gross += p.r.gross; tot.exp += p.r.exp; tot.profit += p.r.profit; });
    return { rows: rows, tot: tot };
  }
  function repCompare(key) {
    st.cg = st.cg || 'month';
    var g = st.cg, W = g === 'day' ? 'Day' : g === 'month' ? 'Month' : 'Year';
    var h = '<div class="seg small"><button data-g="day" class="' + (g === 'day' ? 'on' : '') + '">Days</button><button data-g="month" class="' + (g === 'month' ? 'on' : '') + '">Months</button><button data-g="year" class="' + (g === 'year' ? 'on' : '') + '">Years</button></div>';
    var T = cmpTable(g), rows = T.rows;
    if (rows.length) {
      st.cmpP = st.cmpP || {};
      var cp = st.cmpP[g]; if (!cp) { cp = st.cmpP[g] = [pKey(g, rows[0].a), rows[1] ? pKey(g, rows[1].a) : pKey(g, rows[0].a)]; }
      var ra = pRange(g, cp[0]), rb = pRange(g, cp[1]), m1 = O.range(ra[0], ra[1]), p1 = O.range(rb[0], rb[1]), lab = [pLab(g, cp[0]), pLab(g, cp[1])];
      h += '<div class="card"><div class="ct">Choose what to compare</div><div class="row" style="gap:8px;align-items:flex-end"><div class="grow"><label class="f">First</label>' + pInput(g, 'cp-a', cp[0]) + '</div><div class="grow"><label class="f">Against</label>' + pInput(g, 'cp-b', cp[1]) + '</div></div><button class="btn small ghost" id="cp-sw" style="margin-top:8px">Swap them</button></div>';
      var rr = [['Sales', m1.sales, p1.sales, 'sales'], ['Cost of goods sold', m1.cogs, p1.cogs, 'cogs'], ['Gross profit', m1.gross, p1.gross, 'gross'], ['Running costs', m1.exp, p1.exp, 'exp'], ['Stock lost', m1.loss, p1.loss, 'loss'], ['Net profit', m1.profit, p1.profit, 'profit']];
      h += '<div class="card"><div class="ct">' + lab[0] + ' against ' + lab[1] + '</div><table class="cmp"><tr><th></th><th>' + String(lab[0]).slice(0, 11) + '</th><th>' + String(lab[1]).slice(0, 11) + '</th><th></th></tr>' +
        rr.map(function (r) { var up = r[1] - r[2], good = (r[0] === 'Cost of goods sold' || r[0] === 'Running costs' || r[0] === 'Stock lost') ? up <= 0 : up >= 0; return '<tr><td>' + r[0] + '</td><td>' + why(r[3], ra[0], ra[1], lab[0], K(r[1])) + '</td><td>' + why(r[3], rb[0], rb[1], lab[1], K(r[2])) + '</td><td class="' + (up === 0 ? '' : good ? 'up' : 'dn') + '">' + (chg(r[1], r[2]) || '–') + '</td></tr>'; }).join('') + '</table><p class="hint">Tap any figure to see the records behind it.</p></div>';
      if (rows.length > 1) {
      var best = rows.slice().sort(function (a, b) { return b.r.profit - a.r.profit; })[0], worst = rows.slice().sort(function (a, b) { return a.r.profit - b.r.profit; })[0];
      h += '<div class="two2"><div class="card"><div class="k">Best ' + g + '</div><div class="n up">' + best.lab + '</div><div class="k">KSh ' + K(best.r.profit) + ' profit</div></div><div class="card"><div class="k">Weakest ' + g + '</div><div class="n">' + worst.lab + '</div><div class="k">KSh ' + K(worst.r.profit) + ' profit</div></div></div>';
      }
    }
    h += '<div class="card"><div class="ct">Every ' + g + ', newest first</div>';
    if (!rows.length) return h + '<p class="mute">Nothing entered yet.</p></div>';
    h += '<div class="row" style="margin-bottom:8px"><button class="btn small ghost grow" data-cx="pdf">Download PDF</button><button class="btn small ghost grow" data-cx="xls">Download Excel</button></div>';
    h += '<div class="tw"><table class="cmp big"><tr><th>' + W + '</th><th>Sales</th><th>Gross profit</th><th>Expenses</th><th>Net profit</th></tr>' +
      rows.map(function (p) { return '<tr><td>' + p.lab + '</td><td>' + why('sales', p.a, p.b, p.lab, K(p.r.sales)) + '</td><td>' + why('gross', p.a, p.b, p.lab, K(p.r.gross)) + '</td><td>' + why('exp', p.a, p.b, p.lab, K(p.r.exp)) + '</td><td class="' + (p.r.profit < 0 ? 'dn' : 'up') + '">' + why('profit', p.a, p.b, p.lab, K(p.r.profit)) + '</td></tr>'; }).join('') +
      '<tr class="totr"><td><b>Total</b></td><td><b>' + K(T.tot.sales) + '</b></td><td><b>' + K(T.tot.gross) + '</b></td><td><b>' + K(T.tot.exp) + '</b></td><td class="' + (T.tot.profit < 0 ? 'dn' : 'up') + '"><b>' + K(T.tot.profit) + '</b></td></tr></table></div></div>';
    return h;
  }
  function cmpFile(g, kind) {
    var T = cmpTable(g), W = g === 'day' ? 'Day' : g === 'month' ? 'Month' : 'Year', shop = S.D.settings.shopName || 'My business', nm = 'Chil-' + g + 's-' + U.todayISO();
    if (kind === 'xls') {
      var rows = [[W, 'Sales', 'Gross profit', 'Expenses', 'Net profit']];
      T.rows.forEach(function (p) { rows.push([g === 'day' ? { d: p.a } : p.lab, { m: p.r.sales }, { m: p.r.gross }, { m: p.r.exp }, { m: p.r.profit }]); });
      rows.push([]); rows.push([{ b: 'TOTAL' }, { bm: T.tot.sales }, { bm: T.tot.gross }, { bm: T.tot.exp }, { bm: T.tot.profit }]);
      U.download(nm + '.xlsx', C.Xlsx.build([{ name: W + 's', cols: [18, 14, 14, 14, 14], rows: rows }]), C.Xlsx.MIME);
    } else {
      var doc = new C.Pdf.Doc('Chil report', shop + ' - made ' + U.fmtDayYear(U.todayISO()));
      doc.title1(shop + ' - every ' + g, 'Sales, gross profit, expenses and net profit   -   Made with Chil');
      doc.table([{ h: W, w: 0.28, a: 'l' }, { h: 'Sales', w: 0.18, a: 'r' }, { h: 'Gross profit', w: 0.18, a: 'r' }, { h: 'Expenses', w: 0.18, a: 'r' }, { h: 'Net profit', w: 0.18, a: 'r' }],
        T.rows.map(function (p) { return [p.lab, K(p.r.sales), K(p.r.gross), K(p.r.exp), K(p.r.profit)]; }), ['Total', K(T.tot.sales), K(T.tot.gross), K(T.tot.exp), K(T.tot.profit)]);
      U.download(nm + '.pdf', new Blob([doc.build()], { type: 'application/pdf' }), 'application/pdf');
    }
  }
  function repBalance() {
    var cash = O.cashNow(), mp = O.mpesaBal() || 0, sh = O.shwariBal() || 0, po = O.pochiBal() || 0, bk = O.bankBal() || 0, sv = O.stockValue(), dr = O.owedToMe(), cr = O.iOwe(), a = O.all();
    var assets = U.round2(cash + mp + sh + po + bk + sv + dr), eq = U.round2(a.capital + a.profit - a.home), other = U.round2(assets - cr - eq);
    function row(l, b, c, cls, kind) { return '<div class="brow"' + (kind ? ' data-bw="' + kind + '" style="cursor:pointer"' : '') + '><span>' + (c ? '<span class="dot" style="background:' + c + '"></span>' : '') + l + '</span><b class="' + (cls || '') + '">' + K(b) + '</b></div>'; }
    var h = '<div><div class="k">What the business owns · today</div><div class="big">KSh ' + K(assets) + '</div></div>';
    h += '<div class="card"><div class="ct">Sales since you started</div>' + row('Cash sales', a.cashSales, '#13794A') + row('M-Pesa sales', a.phoneSales, '#0B7285') + row('Credit sales', a.creditSales, '#6A3FC0') + row('All sales', a.sales, null, 'up') + '</div>';
    h += '<div class="card"><div class="ct">What the business has</div>' + row('Cash in hand', cash, '#13794A', '', 'cash') + row('M-Pesa', mp, '#0B7285', '', 'mp') + (sh ? row('M-Shwari', sh, '#6A3FC0') : '') + (po ? row('Pochi', po, '#C24E00') : '') + row('Bank', bk, '#2457C5', '', 'bank') + row('Stock', sv, '#9A5B00', '', 'stock') + row('Customers owe you', dr, '#6A3FC0', '', 'owed') + row('Everything it has', assets, null, 'up') + '</div>';
    h += sellCard(sv);
    h += bizCard({ cash: cash, mp: mp, sh: sh, po: po, bk: bk, sv: sv, dr: dr, cr: cr, cap: a.capital });
    h += '<div class="card"><div class="ct">What it owes</div>' + row('You owe suppliers and others', cr, '#C0392B', '', 'owe') + '</div>';
    h += '<div class="card"><div class="ct">What is yours</div>' + row('Money you brought in', a.capital, '#13794A', '', 'capital') + row('Profit the business made', a.profit, '#13794A', '', 'profit') + row('Money you took out', -a.home, '#C24E00', '', 'home') + row('Not yet explained', other, '#9A5B00') + row('Yours in total', U.round2(assets - cr), null, 'up') +
      '<div class="say">' + (Math.abs(other) > 1 ? 'The "not yet explained" line is money Chil has not been told about, such as what you started with. Enter it as My own money (the + button) or in To confirm to bring it to zero.' : 'Everything adds up.') + '</div></div>';
    return h;
  }

  /* ---------- what the stock can sell for ---------- */
  function sellCfg() {
    var c = S.D.settings;
    if (!(c.sellF > 0)) c.sellF = 1.5;
    if (!Array.isArray(c.sellPre) || !c.sellPre.length) c.sellPre = [1.5, 2, 2.3, 2.7];
    return c;
  }
  function fx(n) { return String(+(+n).toFixed(2)); }
  function sellCard(sv) {
    var c = sellCfg(), f = +c.sellF, val = U.round2(sv * f), gain = U.round2(val - sv), pc = sv ? Math.round((f - 1) * 100) : 0, mg = f ? Math.round((f - 1) / f * 100) : 0;
    var items = S.D.ops.items.filter(function (i) { return i.qty > 0; });
    var h = '<div class="card"><div class="ct">If you sell all your stock</div><p class="mute" style="margin:0 0 8px">Pick how much you add on top of what you paid. Chil shows what the stock would sell for.</p>' +
      '<div class="chips" id="sf-chips">' + c.sellPre.map(function (x) { return '<button class="chip' + (+x === f ? ' on' : '') + '" data-sf="' + x + '">× ' + fx(x) + (st.sfEdit ? ' <i data-sfx="' + x + '" style="font-style:normal;margin-left:4px">✕</i>' : '') + '</button>'; }).join('') + '<button class="chip" id="sf-edit">' + (st.sfEdit ? 'Done' : 'Edit') + '</button></div>' +
      '<div class="row" style="margin-top:8px"><span class="mute" style="align-self:center">× </span><input class="in grow" id="sf-in" type="text" inputmode="decimal" value="' + fx(f) + '" maxlength="6"><button class="btn small" id="sf-use">Use</button><button class="btn small ghost" id="sf-add">Save as button</button></div><div class="err" id="sf-err"></div>' +
      '<div class="brow" style="margin-top:6px"><span>Stock at what you paid</span><b>' + K(sv) + '</b></div>' +
      '<div class="brow"><span>Can sell for (× ' + fx(f) + ')</span><b class="up">' + K(val) + '</b></div>' +
      '<div class="brow"><span>Profit if all sold</span><b class="' + (gain < 0 ? 'dn' : 'up') + '">' + K(gain) + '</b></div>' +
      '<div class="brow"><span>Added on top of cost · margin</span><b>' + pc + '% · ' + mg + '%</b></div>';
    if (items.length) h += '<details class="mrow" style="margin-top:8px"><summary><span class="mn" style="width:auto;flex:1">Each item</span><em>▾</em></summary><div class="mdet">' + items.slice().sort(function (x, y) { return y.qty * y.avg - x.qty * x.avg; }).map(function (i) { return '<div class="brow"><span>' + U.esc(i.name) + '<small class="mute" style="display:block">' + i.qty + ' × bought at ' + K(i.avg) + ' → sell at ' + K(i.avg * f) + '</small></span><b>' + K(i.qty * i.avg * f) + '</b></div>'; }).join('') + '</div></details>';
    return h + '<p class="hint">Not counted in "Everything it has", which already holds the stock at cost.</p></div>';
  }
  /* ---------- what the whole business could sell for ---------- */
  function valCfg() { var c = S.D.settings; if (!c.val || typeof c.val !== 'object') c.val = {}; var v = c.val; if (!Array.isArray(v.assets)) v.assets = []; v.goodwill = +v.goodwill || 0; v.startCap = +v.startCap || 0; return v; }
  function debtCounts() {
    var paid = 0, unpaid = 0, paidAmt = 0;
    (S.D.debts || []).forEach(function (d) { var inf = C.A.debtInfo(d); if (inf.key === 'paid') { paid++; paidAmt += (d.amount || 0); } else if (inf.bal > 0) unpaid++; });
    return { paid: paid, unpaid: unpaid, paidAmt: U.round2(paidAmt) };
  }
  function bizCalc(x) {
    var v = valCfg(), f = +sellCfg().sellF, stockSell = U.round2(x.sv * f), assets = U.round2(v.assets.reduce(function (t, a) { return t + (+a.value || 0); }, 0)), money = U.round2(x.cash + x.mp + x.sh + x.po + x.bk);
    var gross = U.round2(money + stockSell + assets + x.dr + v.goodwill), net = U.round2(gross - x.cr), put = U.round2(x.cap + v.startCap);
    return { v: v, f: f, stockSell: stockSell, assets: assets, money: money, gross: gross, net: net, put: put, gain: U.round2(net - put) };
  }
  function bizCard(x) {
    var z = bizCalc(x), v = z.v, dc = debtCounts();
    function row(l, b, cls, sm) { return '<div class="brow"><span>' + l + (sm ? '<small class="mute" style="display:block">' + sm + '</small>' : '') + '</span><b class="' + (cls || '') + '">' + K(b) + '</b></div>'; }
    var h = '<div class="card"><div class="ct">If you sell the whole business</div><p class="mute" style="margin:0 0 8px">Adds up what a buyer would pay: money, stock at your selling factor (× ' + fx(z.f) + ' above), your assets, what customers owe you and your goodwill, less what the business owes. Debts and money are read from your records. Assets, goodwill and starting capital are typed by you.</p>';
    h += row('Money in cash, M-Pesa and banks', z.money) + row('Stock at selling value', z.stockSell, '', 'Stock cost ' + K(x.sv) + ' × ' + fx(z.f));
    h += row('Assets you listed', z.assets, '', v.assets.length ? v.assets.length + ' item' + (v.assets.length === 1 ? '' : 's') : 'Add shelves, fridge, vehicle and so on');
    h += row('Customers owe you · loans you gave', x.dr, '', dc.unpaid ? dc.unpaid + ' unpaid in your records' : 'Nobody owes you');
    h += row('Goodwill (your customers and name)', v.goodwill, '', 'Typed by you');
    h += row('Total it is worth to a buyer', z.gross, 'up');
    h += row('Less what the business owes', -x.cr, 'dn', dc.paid ? dc.paid + ' debt' + (dc.paid === 1 ? '' : 's') + ' already paid (KSh ' + K(dc.paidAmt) + ')' : 'Unpaid debts and loans');
    h += '<div class="brow" style="border-top:1px solid var(--line)"><span><b>You could sell for</b></span><b class="' + (z.net < 0 ? 'dn' : 'up') + '" style="font-size:1.15em">KSh ' + K(z.net) + '</b></div>';
    h += row('Money you put in', z.put, '', 'Brought in (records) ' + K(x.cap) + (v.startCap ? ' + starting capital ' + K(v.startCap) : ''));
    h += row('Gain over what you put in', z.gain, z.gain < 0 ? 'dn' : 'up');
    h += '<div class="row" style="margin-top:8px"><button class="btn small grow" id="bz-as">Assets</button><button class="btn small ghost grow" id="bz-gw">Goodwill and starting capital</button></div></div>';
    return h;
  }
  function bizSheets(root) {
    var a = U.$('#bz-as', root), g = U.$('#bz-gw', root); if (!a || !g) return;
    a.onclick = function () {
      var v = valCfg();
      function draw(b) {
        U.$('#as-l', b).innerHTML = v.assets.length ? v.assets.map(function (it, i) { return '<div class="list-item"><div class="grow"><b>' + U.esc(it.name) + '</b></div><b>' + K(it.value) + '</b><button class="lnk" data-ad="' + i + '">Remove</button></div>'; }).join('') : '<p class="hint">No assets yet.</p>';
        U.$$('[data-ad]', b).forEach(function (x) { x.onclick = function () { v.assets.splice(+x.getAttribute('data-ad'), 1); S.commit('settings'); draw(b); A.refresh(); }; });
      }
      A.sheet('<h2>Assets</h2><p class="mute">Things the business owns that are not stock: shelves, fridge, vehicle, land. Type what each is worth today.</p><div id="as-l"></div><label class="f">Asset</label><input class="in" id="as-n" maxlength="40" placeholder="Fridge"><label class="f">Worth today (KSh)</label><input class="in" id="as-v" type="text" inputmode="decimal"><div class="err" id="as-e"></div><button class="btn block" id="as-go" style="margin-top:8px">Add</button>', function (b) {
        draw(b);
        U.$('#as-go', b).onclick = function () {
          var n = U.$('#as-n', b).value.trim(), val = parseFloat(String(U.$('#as-v', b).value).replace(/,/g, ''));
          if (!n || !(val >= 0)) { U.$('#as-e', b).textContent = 'Type the asset and what it is worth.'; return; }
          v.assets.push({ name: n.slice(0, 40), value: val }); S.commit('settings'); U.$('#as-n', b).value = ''; U.$('#as-v', b).value = ''; U.$('#as-e', b).textContent = ''; draw(b); A.refresh();
        };
      });
    };
    g.onclick = function () {
      var v = valCfg();
      A.sheet('<h2>Goodwill and starting capital</h2><label class="f">Goodwill (KSh)</label><input class="in" id="gw-g" type="text" inputmode="decimal" value="' + (v.goodwill || '') + '"><p class="hint">What your customers and good name are worth to a buyer.</p><label class="f">Starting capital (KSh)</label><input class="in" id="gw-s" type="text" inputmode="decimal" value="' + (v.startCap || '') + '"><p class="hint">What you started the business with, if it is not already in your records as money you brought in.</p><button class="btn block" id="gw-go">Save</button>', function (b) {
        U.$('#gw-go', b).onclick = function () {
          function n(id) { var x = parseFloat(String(U.$(id, b).value).replace(/,/g, '')); return x >= 0 ? x : 0; }
          v.goodwill = n('#gw-g'); v.startCap = n('#gw-s'); S.commit('settings'); A.closeSheet(); A.refresh();
        };
      });
    };
  }
  function wireSell(root) {
    bizSheets(root);
    var c = sellCfg();
    function set(v) { v = parseFloat(String(v).replace(',', '.')); var e = U.$('#sf-err', root); if (!(v >= 0.1 && v <= 50)) { if (e) e.textContent = 'Type a number from 0.1 to 50, for example 1.8'; return false; } c.sellF = +v.toFixed(3); S.commit('settings'); A.refresh(); return true; }
    U.$$('[data-sf]', root).forEach(function (b) { b.onclick = function (e) { var x = e.target.getAttribute && e.target.getAttribute('data-sfx'); if (x != null) { c.sellPre = c.sellPre.filter(function (y) { return +y !== +x; }); if (!c.sellPre.length) c.sellPre = [1.5]; S.commit('settings'); A.refresh(); return; } set(b.getAttribute('data-sf')); }; });
    var ed = U.$('#sf-edit', root); if (ed) ed.onclick = function () { st.sfEdit = !st.sfEdit; A.refresh(); };
    var us = U.$('#sf-use', root); if (us) us.onclick = function () { set(U.$('#sf-in', root).value); };
    var ad = U.$('#sf-add', root); if (ad) ad.onclick = function () { var v = parseFloat(String(U.$('#sf-in', root).value).replace(',', '.')); if (!(v >= 0.1 && v <= 50)) { U.$('#sf-err', root).textContent = 'Type a number from 0.1 to 50, for example 1.8'; return; } v = +v.toFixed(3); if (c.sellPre.indexOf(v) < 0 && c.sellPre.length < 8) c.sellPre.push(v); c.sellPre.sort(function (x, y) { return x - y; }); c.sellF = v; S.commit('settings'); A.refresh(); U.toast('Saved as a button', 2000); };
  }

  function det(label, total, inner, cls) { return '<details class="mrow"><summary><span class="mn" style="width:auto;flex:1">' + label + '</span><b class="' + (cls || '') + '" style="width:auto">' + total + '</b><em>▾</em></summary><div class="mdet">' + inner + '</div></details>'; }
  function brows(map) { var ks = Object.keys(map).sort(function (a, b) { return map[b] - map[a]; }); return ks.length ? ks.map(function (k) { return '<div class="brow"><span>' + U.esc(k) + '</span><b>' + K(map[k]) + '</b></div>'; }).join('') : '<p class="mute">Nothing yet.</p>'; }
  function repBooks(key) {
    var g = st.bkg || 'month', kd = st.bkd || U.todayISO(), km = st.bkm || key, ky = st.bky || key.slice(0, 4);
    var bk = g === 'day' ? kd : g === 'month' ? km : ky, r = pRange(g, bk), m = O.range(r[0], r[1]), inR = function (d) { return d >= r[0] && d <= r[1]; }, plab = pLab(g, bk);
    var phone = {}, cash = {}, buys = {}, hmap = m.hcats;
    S.D.tx.forEach(function (x) { if (inR(x.date) && x.conf === 'sale') phone[x.name] = (phone[x.name] || 0) + x.amount; });
    Object.keys(S.D.ops.days).forEach(function (d) { if (inR(d)) S.D.ops.days[d].sales.forEach(function (s) { var k = s.kind === 'credit' ? 'On credit · ' + s.name : 'Cash sales'; cash[k] = (cash[k] || 0) + s.amount; }); });
    S.D.ops.moves.forEach(function (x) { if (inR(x.date) && x.type === 'in') { var n = (O.item(x.item) || {}).name || 'Item'; buys[n] = (buys[n] || 0) + x.cost; } });
    var h = '<div class="seg small"><button data-bg="day" class="' + (g === 'day' ? 'on' : '') + '">Day</button><button data-bg="month" class="' + (g === 'month' ? 'on' : '') + '">Month</button><button data-bg="year" class="' + (g === 'year' ? 'on' : '') + '">Year</button></div><div class="card"><label class="f">Show books for</label>' + pInput(g, 'bk-p', bk) + '</div>';
    h += '<div class="two2"><div class="card"><div class="k">Money in</div><div class="n up">' + why('sales', r[0], r[1], plab, K(m.sales)) + '</div></div><div class="card"><div class="k">Money out</div><div class="n">' + why('out', r[0], r[1], plab, K(m.exp + m.bought)) + '</div></div></div>';
    var sources = {}; Object.keys(cash).forEach(function (k) { sources[k] = cash[k]; }); if (m.phoneSales) sources['M-Pesa sales'] = m.phoneSales;
    h += '<div class="card"><div class="ct">' + plab + '</div>' +
      det('Sales', K(m.sales), brows(sources) + (m.phoneSales ? det('M-Pesa sales by customer', K(m.phoneSales), brows(phone)) : ''), 'up') +
      (m.capital ? det('Money you put in', K(m.capital), '<p class="mute">Money you brought into the business.</p>') : '') +
      det('Stock bought', K(m.bought), brows(buys)) + det('Running costs', K(m.exp), brows(m.cats)) +
      (m.home ? det('Taken for personal use', K(m.home), brows(hmap)) : '') + (m.loss ? det('Stock lost', K(m.loss), '<p class="mute">Damaged stock counted as a loss.</p>') : '') + '</div>';
    return h;
  }

  /* ---------- where a number comes from ---------- */
  function inRg(d, a, b) { return d >= a && d <= b; }
  function recsFor(metric, a, b) {
    var o = S.D.ops, rows = [], rule = '', sum = null;
    function nm(id) { return (O.item(id) || {}).name || 'Item'; }
    if (metric === 'sales' || metric === 'out') { /* handled below */ }
    if (metric === 'sales') {
      rule = 'Sales = cash and credit sales you entered in Today + M-Pesa money received that you tagged as a sale.';
      Object.keys(o.days).forEach(function (d) { if (inRg(d, a, b)) o.days[d].sales.forEach(function (x) { rows.push({ d: d, n: (x.kind === 'credit' ? 'On credit · ' : 'Cash · ') + (x.name || x.item || 'Sale'), s: 'Entered in Today', v: x.amount }); }); });
      S.D.tx.forEach(function (r) { if (r.conf === 'sale' && r.dir === 'in' && inRg(r.date, a, b)) rows.push({ d: r.date, n: r.name, s: 'M-Pesa received · ' + r.code, v: r.amount }); });
    } else if (metric === 'cogs' || metric === 'loss' || metric === 'bought') {
      var ty = metric === 'cogs' ? 'finished' : metric === 'loss' ? 'damaged' : 'in';
      rule = metric === 'cogs' ? 'Cost of goods sold = what the stock you sold had cost you (stock used).' : metric === 'loss' ? 'Stock lost = the cost of stock you marked as damaged or lost.' : 'Stock bought = what you paid for stock you added to your stock list.';
      o.moves.forEach(function (m) { if (m.type === ty && inRg(m.date, a, b)) rows.push({ d: m.date, n: nm(m.item) + (m.qty ? ' × ' + m.qty : ''), s: metric === 'bought' ? 'Stock added' : 'Stock list', v: m.cost }); });
    } else if (metric === 'exp' || metric === 'out') {
      rule = metric === 'exp' ? 'Running costs = costs you entered + M-Pesa or bank money sent that you tagged as a business cost.' : 'Money out = running costs + stock you bought.';
      S.D.tx.forEach(function (r) { if (r.conf === 'expense' && r.dir === 'out' && inRg(r.date, a, b)) rows.push({ d: r.date, n: (r.tag ? r.tag + ' · ' : '') + r.name, s: 'M-Pesa sent · ' + r.code, v: r.amount }); });
      o.exp.forEach(function (e) { if (inRg(e.date, a, b)) rows.push({ d: e.date, n: (e.cat || 'Cost') + (e.note ? ' · ' + e.note : ''), s: 'Entered by you', v: e.amount }); });
      if (metric === 'out') o.moves.forEach(function (m) { if (m.type === 'in' && inRg(m.date, a, b)) rows.push({ d: m.date, n: 'Stock · ' + nm(m.item), s: 'Stock added', v: m.cost }); });
    } else if (metric === 'capital' || metric === 'home') {
      rule = metric === 'capital' ? 'Money you put in = M-Pesa received that you tagged as your own money for the business + money you entered as My own money in.' : 'Taken for personal use = money sent that you tagged as personal + cash and stock you took home.';
      S.D.tx.forEach(function (r) { if (r.conf === metric && inRg(r.date, a, b)) rows.push({ d: r.date, n: r.name, s: 'M-Pesa · ' + r.code, v: r.amount }); });
      o.own.forEach(function (e) { if (inRg(e.date, a, b) && (metric === 'capital' ? e.kind === 'in' : e.kind !== 'in')) rows.push({ d: e.date, n: 'My own money ' + (e.kind === 'in' ? 'in' : 'out'), s: 'Entered by you', v: e.amount }); });
      if (metric === 'home') o.moves.forEach(function (m) { if (m.type === 'home' && inRg(m.date, a, b)) rows.push({ d: m.date, n: 'Stock · ' + nm(m.item), s: 'Stock taken home', v: m.cost }); });
    } else if (metric === 'gross' || metric === 'profit') {
      var R = O.range(a, b);
      rule = metric === 'gross' ? 'Gross profit = Sales − Cost of goods sold.' : 'Net profit = Sales − Cost of goods sold − Stock lost − Running costs.';
      sum = [['Sales', R.sales, 1], ['Cost of goods sold', -R.cogs, 1]];
      if (metric === 'profit') sum.push(['Stock lost', -R.loss, 1], ['Running costs', -R.exp, 1]);
      sum.push([metric === 'gross' ? 'Gross profit' : 'Net profit', metric === 'gross' ? R.gross : R.profit, 0]);
    }
    rows.sort(function (x, y) { return x.d < y.d ? 1 : x.d > y.d ? -1 : 0; });
    return { rule: rule, rows: rows, sum: sum };
  }
  var WHY_T = { sales: 'Sales', cogs: 'Cost of goods sold', gross: 'Gross profit', exp: 'Running costs', loss: 'Stock lost', profit: 'Net profit', bought: 'Stock bought', capital: 'Money you put in', home: 'Taken for personal use', out: 'Money out' };
  function whySheet(metric, a, b, label) {
    var R = recsFor(metric, a, b), tot = 0, lim = 100, h;
    R.rows.forEach(function (x) { tot += x.v; });
    var pay = S.D.tx.filter(function (r) { return r.date >= a && r.date <= b; }).sort(function (x, y) { return (y.ts || y.date) < (x.ts || x.date) ? -1 : 1; });
    var ni = 0, no = 0, ai = 0, ao = 0; pay.forEach(function (r) { if (r.dir === 'in') { ni++; ai += r.amount; } else if (r.dir === 'out') { no++; ao += r.amount + (r.fee || 0); } });
    var net = U.round2(ai - ao);
    h = '<h2>' + U.esc(WHY_T[metric] || 'Where this comes from') + '</h2><p class="mute">' + U.esc(label || '') + '</p>' +
      '<div class="card"><div class="two"><div><small class="mute">Money in · ' + ni + (ni === 1 ? ' payment' : ' payments') + '</small><br><b class="pos">' + U.money(U.round2(ai)) + '</b></div><div><small class="mute">Money out · ' + no + (no === 1 ? ' payment' : ' payments') + '</small><br><b class="neg">' + U.money(U.round2(ao)) + '</b></div></div><p class="hint" style="margin:6px 0 0">Difference: <b class="' + (net >= 0 ? 'pos' : 'neg') + '">' + (net >= 0 ? '+' : '−') + U.money(Math.abs(net)) + '</b></p>' + (pay.length ? '<div id="wy-pay" style="margin-top:8px"></div>' : '<p class="hint">No M-Pesa or bank payments in this period.</p>') + '</div><div class="banner">' + U.esc(R.rule) + '</div>';
    if (R.sum) h += '<div class="card">' + R.sum.map(function (x) { return '<div class="brow"><span>' + (x[2] ? '' : '<b>') + x[0] + (x[2] ? '' : '</b>') + '</span><b class="' + (x[1] < 0 ? 'dn' : '') + '">' + K(x[1]) + '</b></div>'; }).join('') + '</div><p class="hint">Tap Sales, Running costs and the others in the table to see each record behind them.</p>';
    else if (!R.rows.length) h += '<p class="mute">No records in this period.</p>';
    else h += '<div class="brow" style="margin-top:8px"><span><b>' + R.rows.length + ' record' + (R.rows.length > 1 ? 's' : '') + '</b></span><b>KSh ' + K(tot) + '</b></div><div class="why-list">' + R.rows.slice(0, lim).map(function (x) { return '<div class="brow"><span>' + U.esc(x.n) + '<small class="mute" style="display:block">' + U.fmtDay(x.d) + ' · ' + U.esc(x.s) + '</small></span><b>' + K(x.v) + '</b></div>'; }).join('') + '</div>' + (R.rows.length > lim ? '<p class="hint">Showing the newest ' + lim + ' of ' + R.rows.length + '. Download the Excel from Compare for all of them.</p>' : '');
    A.sheet(h + '<div class="gap"></div><button class="btn ghost block" data-close="1">Close</button>', function (b) {
      var c = U.$('[data-close]', b); if (c) c.onclick = A.closeSheet;
      var box = U.$('#wy-pay', b), shown = 40;
      function drawPay() {
        if (!box) return;
        box.innerHTML = pay.slice(0, shown).map(function (r) { return '<div class="brow"><span>' + U.esc(r.name || r.code || 'Payment') + '<small class="mute" style="display:block">' + U.esc(U.fmtDayYear(r.date) + (r.time ? ' · ' + r.time : '') + (r.tag ? ' · ' + r.tag : ' · not tagged')) + '</small></span><b class="' + (r.dir === 'in' ? 'up' : 'dn') + '">' + (r.dir === 'in' ? '+' : '−') + K(r.amount) + '</b></div>'; }).join('') + (pay.length > shown ? '<button class="btn small ghost block" id="wy-more">Show 40 more (' + (pay.length - shown) + ' left)</button>' : '');
        var m = U.$('#wy-more', box); if (m) m.onclick = function () { shown += 40; drawPay(); };
      }
      drawPay();
    });
  }
  function why(metric, a, b, label, html) { return '<b class="why" data-why="' + metric + '" data-a="' + a + '" data-b="' + b + '" data-l="' + U.esc(label) + '">' + html + '</b>'; }
  function balWhy(kind) {
    var rule = '', rows = [], t;
    function bal(pred) { return S.D.tx.filter(function (r) { return r.balance != null && pred(r); }).sort(function (x, y) { return (y.ts || '') < (x.ts || '') ? -1 : 1; }); }
    if (kind === 'cash') { var lc = O.lastClose(); rule = 'Cash in hand = the cash you counted when you last closed the shop' + (lc ? ' (' + U.fmtDayYear(lc) + ')' : '') + ', plus cash sales and minus cash spent since.'; }
    else if (kind === 'mp') { var m = bal(function (r) { return !r.bank; })[0]; rule = 'M-Pesa = the balance in your latest M-Pesa message' + (m ? ': ' + U.fmtDayYear(m.date) + ', code ' + m.code + '.' : '. No message with a balance yet.'); }
    else if (kind === 'bank') { var seen = {}; bal(function (r) { return r.bank; }).forEach(function (r) { if (!seen[r.account]) { seen[r.account] = 1; rows.push({ n: r.account, s: U.fmtDayYear(r.date) + ' · message ' + r.code, v: r.balance }); } }); rule = 'Bank = the balance in the latest message from each bank you read.'; }
    else if (kind === 'stock') { rule = 'Stock = each item in your stock list: quantity × the average price you paid.'; S.D.ops.items.forEach(function (i) { if (i.qty) rows.push({ n: i.name + ' × ' + i.qty, s: 'cost ' + K(i.avg) + ' each', v: i.qty * i.avg }); }); }
    else if (kind === 'owed' || kind === 'owe') { rule = kind === 'owed' ? 'Owed to you = money customers still owe you from credit sales and debts you recorded.' : 'You owe = money you still owe suppliers and others, including loans tagged Business debt.'; S.D.debts.forEach(function (d) { if (d.kind === kind) { var inf = C.A.debtInfo(d); if (inf.key !== 'paid' && inf.bal > 0) rows.push({ n: d.name, s: 'balance left', v: inf.bal }); } }); }
    else if (kind === 'capital') rule = 'Money you brought in = your own money you put into the business (My own money in, and M-Pesa tagged I put it in the business).';
    else if (kind === 'profit') rule = 'Profit the business made = all sales − cost of goods − stock lost − running costs, since you started.';
    else if (kind === 'home') rule = 'Money you took out = money and stock you took for personal use.';
    rows.sort(function (x, y) { return y.v - x.v; }); t = rows.reduce(function (n, x) { return n + x.v; }, 0);
    A.sheet('<h2>Where this comes from</h2><div class="banner">' + U.esc(rule) + '</div>' + (rows.length ? '<div class="brow" style="margin-top:8px"><span><b>Total</b></span><b>KSh ' + K(t) + '</b></div>' + rows.slice(0, 100).map(function (x) { return '<div class="brow"><span>' + U.esc(x.n) + '<small class="mute" style="display:block">' + U.esc(x.s) + '</small></span><b>' + K(x.v) + '</b></div>'; }).join('') : '') + '<div class="gap"></div><button class="btn ghost block" data-close="1">Close</button>', function (b) { var c = U.$('[data-close]', b); if (c) c.onclick = A.closeSheet; });
  }
  function wireWhy(root) {
    U.$$('[data-why]', root).forEach(function (x) { x.onclick = function (e) { e.stopPropagation(); whySheet(x.getAttribute('data-why'), x.getAttribute('data-a'), x.getAttribute('data-b'), x.getAttribute('data-l')); }; });
    U.$$('[data-bw]', root).forEach(function (x) { x.onclick = function () { balWhy(x.getAttribute('data-bw')); }; });
  }

  /* ---------- pick any two periods ---------- */
  function pRange(g, key) { return g === 'day' ? [key, key] : g === 'month' ? O.monthRange(key) : [key + '-01-01', key + '-12-31']; }
  function pLab(g, key) { return g === 'day' ? U.fmtDayYear(key) : g === 'month' ? U.monthLabel(key) : '' + key; }
  function pKey(g, d) { return g === 'day' ? d : g === 'month' ? d.slice(0, 7) : d.slice(0, 4); }
  function pInput(g, id, val) {
    if (g === 'day') return '<input class="in" type="date" id="' + id + '" value="' + val + '" max="9999-12-31">';
    if (g === 'month') return '<input class="in" type="month" id="' + id + '" value="' + val + '">';
    var ys = O.years().map(Number), t = +U.todayISO().slice(0, 4), lo = Math.min.apply(null, ys.concat([t])) - 1, o = '', y;
    for (y = t + 1; y >= lo; y--) o += '<option' + (String(y) === String(val) ? ' selected' : '') + '>' + y + '</option>';
    return '<select class="in" id="' + id + '">' + o + '</select>';
  }

  A.V.reports = {
    html: function () {
      var key = st.repMonth || U.monthKey(U.todayISO()), tabs = [['over', 'Overview'], ['cmp', 'Compare'], ['bal', 'Balance'], ['books', 'Books']];
      var h = '<h1 class="page-title">Reports</h1><p class="sub">' + U.esc(bizName()) + '</p><div class="seg">' + tabs.map(function (t) { return '<button data-r="' + t[0] + '" class="' + (st.rep === t[0] ? 'on' : '') + '">' + t[1] + '</button>'; }).join('') + '</div><div class="stack">';
      h += st.rep === 'cmp' ? repCompare(key) : st.rep === 'bal' ? repBalance() : st.rep === 'books' ? repBooks(key) : repOver(key);
      return h + '</div>';
    },
    mount: function (root) {
      U.$$('[data-r]', root).forEach(function (b) { b.onclick = function () { st.rep = b.getAttribute('data-r'); A.refresh(); }; });
      wireWhy(root); wireSell(root);
      U.$$('[data-bm]', root).forEach(function (g) { g.onclick = function () { st.repMonth = g.getAttribute('data-bm'); A.refresh(); }; });
      var bn = U.$('#bm-now', root); if (bn) bn.onclick = function () { st.repMonth = null; A.refresh(); };
      U.$$('[data-bg]', root).forEach(function (b) { b.onclick = function () { st.bkg = b.getAttribute('data-bg'); A.refresh(); }; });
      var bp = U.$('#bk-p', root); if (bp) bp.onchange = function () { var g = st.bkg || 'month'; if (!bp.value) return; if (g === 'day') st.bkd = bp.value; else if (g === 'month') st.bkm = bp.value; else st.bky = bp.value; A.refresh(); };
      var ca = U.$('#cp-a', root), cb = U.$('#cp-b', root), cs = U.$('#cp-sw', root), cg = st.cg || 'month';
      function cset(i, v) { if (!v) return; st.cmpP = st.cmpP || {}; var cur = st.cmpP[cg] || []; cur[i] = v; st.cmpP[cg] = cur; A.refresh(); }
      if (ca) ca.onchange = function () { cset(0, ca.value); };
      if (cb) cb.onchange = function () { cset(1, cb.value); };
      if (cs) cs.onclick = function () { var cur = (st.cmpP || {})[cg]; if (cur) { st.cmpP[cg] = [cur[1], cur[0]]; A.refresh(); } };
      U.$$('[data-g]', root).forEach(function (b) { b.onclick = function () { st.cg = b.getAttribute('data-g'); A.refresh(); }; });
      U.$$('[data-cx]', root).forEach(function (b) { b.onclick = function () { cmpFile(st.cg || 'month', b.getAttribute('data-cx')); }; });
      U.$$('[data-step]', root).forEach(function (b) { b.onclick = function () {
        var s = +b.getAttribute('data-step'), key = st.repMonth || U.monthKey(U.todayISO());
        if ((st.cg || 'month') === 'day') { var mk = st.cm || key, p = mk.split('-').map(Number), d = new Date(p[0], p[1] - 1 + s, 1); st.cm = d.getFullYear() + '-' + U.pad(d.getMonth() + 1); }
        else st.cy = '' + (+(st.cy || key.slice(0, 4)) + s);
        A.refresh(); }; });
    }
  };
})();

/* settings: every card folds under its heading */
(function () {
  var C = window.Chil, U = C.U, A = C.A, V = A.V.more; if (!V || !V.mount) return;
  var om = V.mount;
  V.mount = function (root) {
    om.apply(this, arguments);
    var cards = U.$$('.card', root).filter(function (c) { return c.firstElementChild && c.firstElementChild.tagName === 'H3'; });
    cards.forEach(function (c, i) {
      var h = c.firstElementChild; h.classList.add('fold'); h.setAttribute('role', 'button'); h.setAttribute('tabindex', '0'); h.innerHTML += ' <em>▾</em>';
      var open = false; c.classList.add('folded');
      function tog() { open = !open; c.classList.toggle('folded', !open); }
      h.onclick = tog; h.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tog(); } };
    });
  };
})();
