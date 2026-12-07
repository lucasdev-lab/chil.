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
      out += '<rect x="' + (6 + k * (W + G)) + '" y="' + (72 - h) + '" width="' + W + '" height="' + h + '" rx="6" fill="' + (last ? '#1F9D55' : '#D5D9E0') + '"/>' +
        '<text x="' + (21 + k * (W + G)) + '" y="84" font-size="10" text-anchor="middle" fill="' + (last ? '#17202E' : '#5A6472') + '"' + (last ? ' font-weight="700"' : '') + '>' + (last ? 'Today' : U.DAYS[U.parseISO(x.d).getDay()].slice(0, 3)) + '</text>';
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
      var t = U.todayISO(), td = O.day(t), lw = O.day(U.addDays(t, -7)), cl = S.D.ops.closes[t], np = O.pending().length;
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
      U.$$('[data-go]', root).forEach(function (b) { b.onclick = function () { var g = b.getAttribute('data-go'); if (g === 'plus') plusSheet(); else if (g === 'close') closeSheet(); else A.go(g); }; });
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
    var cl = closedToday();
    A.sheet('<h2>Enter today</h2><div class="menu-list">' +
      (cl ? '<p class="mute">Today is closed. New entries will count for tomorrow.</p>' : '') +
      '<button class="pick" data-p="cash"><b>Cash sales</b><small>Total sold for cash</small></button>' +
      '<button class="pick" data-p="credit"><b>A sale on credit</b><small>Someone will pay later</small></button>' +
      '<button class="pick" data-p="used"><b>Cash used</b><small>Rent, transport, wages…</small></button>' +
      '<button class="pick" data-p="stock"><b>Stock came in</b><small>Restock an item</small></button>' +
      '<button class="pick" data-p="msg"><b>M-Pesa and bank messages</b><small>Paste or share messages</small></button></div>',
      function (b) { U.$$('[data-p]', b).forEach(function (x) { x.onclick = function () { var p = x.getAttribute('data-p'); if (p === 'cash') salesSheet('cash'); else if (p === 'credit') salesSheet('credit'); else if (p === 'used') usedSheet(); else if (p === 'stock') { A.closeSheet(); A.go('stock'); } else { A.closeSheet(); A.V.add.open(); } }; }); });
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
  A.plusSheet = plusSheet;

  /* ---------- Stock ---------- */
  A.V.stock = {
    html: function () {
      var its = S.D.ops.items, h = '<h1 class="page-title">Stock</h1><p class="sub">' + (its.length ? 'Tap − when something is finished or lost. Tap + when new stock comes in.' : 'List the items you sell. Then use + and − to keep your stock true.') + '</p>';
      var mx = Math.max.apply(null, its.map(function (i) { return i.max || i.qty; }).concat([1]));
      h += its.map(function (i) {
        var low = i.qty <= 0 || (i.low && i.qty <= i.low);
        return '<div class="it"><div class="g"><button class="nm" data-edit="' + i.id + '">' + U.esc(i.name) + ' <span class="mute">edit</span></button><div class="left' + (low ? ' low' : '') + '">' + (i.qty <= 0 ? 'Finished' : K(i.qty) + (i.unit ? ' ' + U.esc(i.unit) : '') + ' left') + '</div><div class="bar"><i style="width:' + Math.min(100, Math.round(i.qty / (i.max || mx) * 100)) + '%;' + (low ? 'background:#E08A00' : '') + '"></i></div></div>' +
          '<button class="minus" data-out="' + i.id + '" aria-label="Take ' + U.esc(i.name) + ' out">−</button><button class="plus-s" data-in="' + i.id + '" aria-label="Restock ' + U.esc(i.name) + '">' + ic('<path d="M12 5v14M5 12h14"/>', 24) + '</button></div>';
      }).join('');
      h += '<button class="btn ghost block" data-add="1" style="margin-top:8px">' + (its.length ? 'Add another item' : 'Add your first item') + '</button>';
      if (its.length) h += '<p class="hint center">Stock worth about KSh ' + K(O.stockValue()) + ' at what you paid.</p>';
      return h;
    },
    mount: function (root) {
      U.$$('[data-in]', root).forEach(function (b) { b.onclick = function () { restockSheet(b.getAttribute('data-in')); }; });
      U.$$('[data-out]', root).forEach(function (b) { b.onclick = function () { outSheet(b.getAttribute('data-out')); }; });
      U.$$('[data-edit]', root).forEach(function (b) { b.onclick = function () { editItemSheet(b.getAttribute('data-edit')); }; });
      U.$('[data-add]', root).onclick = addItemSheet;
    }
  };
  function editItemSheet(id) {
    var it = O.item(id), mv = S.D.ops.moves.filter(function (m) { return m.item === id; }).sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); }).slice(0, 8);
    var lab = { 'in': 'came in', finished: 'finished', damaged: 'damaged', home: 'for home', fix: 'corrected' };
    A.sheet('<h2>Fix ' + U.esc(it.name) + '</h2><label class="f">Name</label><input class="in" id="e-n" value="' + U.esc(it.name) + '">' +
      '<div class="two"><div><label class="f">In stock now</label><input class="in big-in" id="e-q" inputmode="decimal" value="' + it.qty + '"></div><div><label class="f">Cost each (KSh)</label><input class="in big-in" id="e-a" inputmode="decimal" value="' + Math.round(it.avg * 100) / 100 + '"></div></div>' +
      '<div class="hint">Changing the count only fixes your stock. It does not count as a sale or a loss.</div><div class="err" id="e"></div><button class="btn block" id="e-s">Save</button>' +
      (mv.length ? '<label class="f" style="margin-top:14px">Recent entries. Tap ✕ to undo one.</label>' + mv.map(function (m) { return '<div class="brow"><span>' + U.fmtDay(m.date) + ' · ' + (lab[m.type] || m.type) + ' ' + K(Math.abs(m.qty)) + (m.type === 'in' ? ' · KSh ' + K(m.cost) : '') + '</span><button class="x" data-u="' + m.id + '" aria-label="Undo">✕</button></div>'; }).join('') : '') +
      '<button class="btn ghost block" id="e-d" style="margin-top:14px;color:var(--red)">Delete this item</button>',
      function (b) {
        U.$('#e-s', b).onclick = function () {
          var n = U.$('#e-n', b).value.trim(), q = C.Calc.evalExpr(U.$('#e-q', b).value), a = C.Calc.evalExpr(U.$('#e-a', b).value);
          if (!n) { U.$('#e', b).textContent = 'Give the item a name.'; return; } if (q == null || q < 0) { U.$('#e', b).textContent = 'How many are in stock now?'; return; }
          it.name = n; O.fixStock(id, q, a != null && a >= 0 ? a : null); A.closeSheet(); U.toast('Stock fixed'); A.refresh();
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
  function confirmSheet(r) {
    var inn = r.dir === 'in', sel = null, last = S.D.rules['conf|' + r.dir + '|' + U.key(r.name)];
    var opts = inn ? [['sale', 'A sale', 'A customer paid me'], ['debt', 'Paid an old debt', 'Credit they owed me'], ['own', 'My own money', 'Moving my money'], ['other', 'Something else', 'Loan, gift, other']]
      : [['expense', 'A business cost', 'Rent, transport, wages…'], ['stock', 'Stock I bought', 'Already in my stock list'], ['home', 'Took for home', 'Drawings'], ['own', 'My own money', 'Moving my money']];
    var guess = last && last.conf; if (!guess && !inn && S.D.ops.moves.some(function (m) { return m.type === 'in' && m.paid === 'mpesa' && m.date === r.date && Math.abs(m.cost - r.amount) < 1; })) guess = 'stock';
    A.sheet('<h2>' + U.esc(r.name) + '</h2><p class="mute">' + (inn ? 'Received' : 'Sent') + ' KSh ' + U.money2(r.amount) + ' · ' + U.fmtDay(r.date) + ' ' + U.time12(r.time) + '</p><label class="f">' + (inn ? 'What was this?' : 'What was this for?') + '</label>' +
      '<div class="picks">' + opts.map(function (o) { return '<button class="pick' + (guess === o[0] ? ' on' : '') + '" data-o="' + o[0] + '"><b>' + o[1] + '</b><small>' + o[2] + '</small></button>'; }).join('') + '</div>' +
      '<div id="cats" class="hide"><label class="f">Category</label><div class="chips">' + O.EXP_CATS.map(function (c) { return '<button class="chip" data-c="' + c + '">' + c + '</button>'; }).join('') + '</div></div>',
      function (b) {
        function done(conf, tag) { O.confirm(r, conf, tag); if (conf !== 'own') { S.D.rules['conf|' + r.dir + '|' + U.key(r.name)] = { conf: conf }; S.commit('rules'); } A.closeSheet(); A.shell(); A.refresh(); }
        U.$$('[data-o]', b).forEach(function (x) { x.onclick = function () { var o = x.getAttribute('data-o'); if (o === 'expense') { U.$('#cats', b).classList.remove('hide'); U.$('#cats', b).scrollIntoView({ block: 'nearest' }); } else done(o); }; });
        U.$$('[data-c]', b).forEach(function (x) { x.onclick = function () { done('expense', x.getAttribute('data-c')); }; });
      });
  }
  A.V.confirm = {
    html: function () {
      var l = O.pending().sort(function (a, b) { return (b.ts || '') < (a.ts || '') ? -1 : 1; });
      var h = '<h1 class="page-title">To confirm</h1>';
      if (!l.length) return h + '<div class="empty"><b>All confirmed</b>Nothing is waiting. New M-Pesa and bank messages show here first.</div>';
      h += '<p class="sub">Chil never counts a payment as business on its own. Tell it what each one was.</p>';
      var ins = l.filter(function (r) { return r.dir === 'in'; });
      if (ins.length > 1) h += '<button class="btn ghost block small" data-all="1" style="margin-bottom:8px">All ' + ins.length + ' received are sales</button>';
      h += l.slice(0, 60).map(function (r) {
        return '<button class="list-item" data-t="' + r.code + '" style="width:100%;text-align:left"><div class="grow"><b>' + U.esc(r.name) + '</b><small>' + U.fmtDay(r.date) + ' · ' + (r.dir === 'in' ? 'received' : 'sent') + '</small></div><b class="num ' + (r.dir === 'in' ? 'pos' : 'neg') + '">' + (r.dir === 'in' ? '+' : '−') + U.money2(r.amount) + '</b></button>';
      }).join('');
      if (l.length > 60) h += '<p class="hint">Showing 60. The rest appear as you confirm these.</p>';
      return h;
    },
    mount: function (root) {
      U.$$('[data-t]', root).forEach(function (b) { b.onclick = function () { A.tagSheet(b.getAttribute('data-t')); }; });
      var a = U.$('[data-all]', root); if (a) a.onclick = function () {
        var ins = O.pending().filter(function (r) { return r.dir === 'in'; });
        A.confirm('Mark them all as sales?', ins.length + ' payments received will count as sales. You can still change any one later.', 'Yes, sales', function () { ins.forEach(function (r) { O.confirm(r, 'sale'); }); A.shell(); A.refresh(); });
      };
    }
  };

  /* ---------- Today: everything entered ---------- */
  A.V.today = {
    html: function () {
      var t = U.todayISO(), o = S.D.ops, rows = [];
      (o.days[t] ? o.days[t].sales : []).forEach(function (s) { rows.push({ at: s.at, type: 'sale', id: s.id, t: s.kind === 'credit' ? 'Credit sale · ' + s.name : 'Cash sales', v: s.amount, pos: 1 }); });
      o.exp.filter(function (e) { return e.date === t; }).forEach(function (e) { rows.push({ at: 0, type: 'exp', id: e.id, t: 'Cash used · ' + e.cat, v: e.amount }); });
      o.moves.filter(function (m) { return m.date === t; }).forEach(function (m) { var it = O.item(m.item); rows.push({ at: m.ts, type: 'move', id: m.id, t: (it ? it.name : 'Item') + ' · ' + ({ in: 'came in', finished: 'finished', damaged: 'damaged', home: 'for home' })[m.type] + ' ' + K(m.qty), v: m.cost, none: m.type !== 'in' }); });
      var cl = o.closes[t];
      var h = '<h1 class="page-title">Today</h1>' + (cl ? '<p class="sub">Today is closed. Entries are locked. Fix a mistake by adding a correcting entry.</p>' : '');
      if (!rows.length) return h + '<div class="empty"><b>Nothing entered yet</b>Tap the orange + to add sales, cash used or stock.</div>';
      return h + rows.map(function (r) { return '<div class="list-item"><div class="grow"><b>' + U.esc(r.t) + '</b></div><b class="num">' + (r.none ? '' : (r.pos ? '+' : '−') + K(r.v)) + '</b>' + (cl ? '' : '<button class="x" data-rm="' + r.type + ':' + r.id + '" aria-label="Remove">✕</button>') + '</div>'; }).join('');
    },
    mount: function (root) { U.$$('[data-rm]', root).forEach(function (b) { b.onclick = function () { var p = b.getAttribute('data-rm').split(':'); A.confirm('Remove this entry?', 'It will be taken out of your numbers.', 'Remove', function () { O.removeEntry(p[0], p[1]); A.refresh(); }, true); }; }); }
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
    v.forEach(function (x, j) { var h = Math.max(4, Math.round(Math.abs(x) / mx * 90)), last = j === 5; out += '<rect x="' + (14 + j * 54) + '" y="' + (120 - h) + '" width="40" height="' + h + '" rx="8" fill="' + (x < 0 ? '#C0392B' : last ? '#1F9D55' : '#C9D0DC') + '"/><text x="' + (34 + j * 54) + '" y="136" font-size="10" text-anchor="middle" fill="' + (last ? '#17202E' : '#5A6472') + '"' + (last ? ' font-weight="700"' : '') + '>' + U.MON[+ks[j].split('-')[1] - 1] + '</text>'; });
    out += '<text x="304" y="' + (120 - Math.max(4, Math.round(Math.abs(v[5]) / mx * 90)) - 6) + '" font-size="10" font-weight="700" text-anchor="middle" fill="#13794A">' + Math.round(v[5] / 1000) + 'k</text>';
    return '<svg viewBox="0 0 342 142" width="100%" role="img" aria-label="Net profit for the last 6 months"><line x1="0" y1="120" x2="342" y2="120" stroke="#ECE8DF"/>' + out + '</svg>';
  }
  var HB = ['#6A3FC0', '#2F6FDE', '#0E8A9B', '#C24E00', '#9A5B00'];
  function repOver(key) {
    var m = O.month(key), p = O.month(O.prevMonth(key)), h = '';
    h += '<div><div class="k">Net profit · ' + U.monthLabel(key) + '</div><div class="big' + (m.profit < 0 ? ' neg' : '') + '">KSh ' + K(m.profit) + '</div>' + (p.sales || p.profit ? '<div class="coach' + (m.profit < p.profit ? ' down' : '') + '">' + arrow(m.profit - p.profit) + (m.profit >= p.profit ? ' more' : ' less') + ' than ' + U.MONTHS[+O.prevMonth(key).split('-')[1] - 1] + '</div>' : '') + '</div>';
    h += '<div class="two2"><div class="card"><div class="k">Sales</div><div class="n">' + K(m.sales) + '</div><div class="k up">' + chg(m.sales, p.sales) + '</div></div><div class="card"><div class="k">Gross profit</div><div class="n">' + K(m.gross) + '</div><div class="k up">' + chg(m.gross, p.gross) + '</div></div></div>';
    h += '<div class="card"><div class="ct">Sales each week</div>' + lineChart(weeks(key), weeks(O.prevMonth(key))) + '<div class="leg"><span><i style="background:#1F9D55"></i>This month</span><span><i style="background:#9AA3B2"></i>Last month</span></div></div>';
    h += '<div class="card"><div class="ct">Net profit, last 6 months</div>' + bars6(key) + '</div>';
    var cats = Object.keys(m.cats).sort(function (a, b) { return m.cats[b] - m.cats[a]; }).slice(0, 4), cm = cats.length ? m.cats[cats[0]] : 1;
    if (cats.length) h += '<div class="card"><div class="ct">Where your money went</div>' + cats.map(function (c, i) { return '<div class="hb"><span>' + U.esc(c) + '</span><div><i style="width:' + Math.round(m.cats[c] / cm * 100) + '%;background:' + HB[i] + '"></i></div><b>' + K(m.cats[c]) + '</b></div>'; }).join('') + '<div class="say">' + U.esc(cats[0]) + ' is your biggest cost: ' + Math.round(m.cats[cats[0]] / m.exp * 100) + '% of what you spent.</div></div>';
    h += '<div class="two2"><div class="card"><div class="k">Gross margin</div><div class="n">' + (m.sales ? (m.gross / m.sales * 100).toFixed(1) : '0') + '%</div></div><div class="card"><div class="k">Net margin</div><div class="n">' + (m.sales ? (m.profit / m.sales * 100).toFixed(1) : '0') + '%</div></div></div>';
    return h;
  }
  function repCompare(key) {
    var m = O.month(key), p = O.month(O.prevMonth(key)), pl = U.MONTHS[+O.prevMonth(key).split('-')[1] - 1];
    var rows = [['Sales', m.sales, p.sales], ['Cost of goods sold', m.cogs, p.cogs], ['Gross profit', m.gross, p.gross], ['Running costs', m.exp, p.exp], ['Stock lost', m.loss, p.loss], ['Net profit', m.profit, p.profit]];
    var h = '<div class="card"><div class="ct">' + U.monthLabel(key) + ' against ' + pl + '</div><table class="cmp"><tr><th></th><th>' + U.MON[+key.split('-')[1] - 1] + '</th><th>' + pl.slice(0, 3) + '</th><th></th></tr>' +
      rows.map(function (r) { var up = r[1] - r[2], good = (r[0] === 'Cost of goods sold' || r[0] === 'Running costs' || r[0] === 'Stock lost') ? up <= 0 : up >= 0; return '<tr><td>' + r[0] + '</td><td><b>' + K(r[1]) + '</b></td><td>' + K(r[2]) + '</td><td class="' + (up === 0 ? '' : good ? 'up' : 'dn') + '">' + (chg(r[1], r[2]) || '–') + '</td></tr>'; }).join('') + '</table></div>';
    var ms = O.months(), data = ms.map(function (k) { return { k: k, r: O.month(k), b: O.bestDay(k) }; });
    var withData = data.filter(function (x) { return x.r.sales || x.r.exp || x.r.cogs; });
    if (withData.length > 1) {
      var best = withData.slice().sort(function (a, b) { return b.r.profit - a.r.profit; })[0], worst = withData.slice().sort(function (a, b) { return a.r.profit - b.r.profit; })[0];
      var bd = null; withData.forEach(function (x) { if (x.b && (!bd || x.b.v > bd.v)) bd = x.b; });
      h += '<div class="two2"><div class="card"><div class="k">Best month</div><div class="n up">' + U.monthLabel(best.k).replace(/ \d{4}$/, '') + '</div><div class="k">KSh ' + K(best.r.profit) + ' profit</div></div><div class="card"><div class="k">Weakest month</div><div class="n">' + U.monthLabel(worst.k).replace(/ \d{4}$/, '') + '</div><div class="k">KSh ' + K(worst.r.profit) + ' profit</div></div></div>';
      if (bd) h += '<div class="card"><div class="k">Best day so far</div><div class="n up">' + U.fmtDayLong(bd.d) + '</div><div class="k">Sales of KSh ' + K(bd.v) + '</div></div>';
    }
    var mx = Math.max.apply(null, withData.map(function (x) { return Math.abs(x.r.profit); }).concat([1]));
    h += '<div class="card"><div class="ct">Every month</div><div class="hint">Tap a month to see the details.</div>' + data.slice().reverse().map(function (x, i, arr) {
      var prev = O.month(O.prevMonth(x.k)), d = x.r, w = Math.round(Math.abs(d.profit) / mx * 100), c = chg(d.profit, prev.profit);
      var cats = Object.keys(d.cats).sort(function (a, b) { return d.cats[b] - d.cats[a]; })[0];
      return '<details class="mrow"><summary><span class="mn">' + U.monthLabel(x.k) + '</span><span class="mb"><i style="width:' + w + '%;background:' + (d.profit < 0 ? '#C0392B' : '#1F9D55') + '"></i></span><b class="' + (d.profit < 0 ? 'dn' : 'up') + '">' + K(d.profit) + '</b><em>▾</em></summary>' +
        '<div class="mdet"><div class="brow"><span>Sales</span><b>' + K(d.sales) + '</b></div><div class="brow"><span>Cost of goods sold</span><b>' + K(d.cogs) + '</b></div><div class="brow"><span>Gross profit</span><b>' + K(d.gross) + '</b></div><div class="brow"><span>Running costs</span><b>' + K(d.exp) + '</b></div>' + (d.loss ? '<div class="brow"><span>Stock lost</span><b>' + K(d.loss) + '</b></div>' : '') + (d.home ? '<div class="brow"><span>Taken for home</span><b>' + K(d.home) + '</b></div>' : '') +
        '<div class="brow"><span>Net margin</span><b>' + (d.sales ? (d.profit / d.sales * 100).toFixed(1) : '0') + '%</b></div>' + (x.b && x.b.v ? '<div class="brow"><span>Best day</span><b>' + U.fmtDay(x.b.d) + ' · ' + K(x.b.v) + '</b></div>' : '') + (cats ? '<div class="brow"><span>Biggest cost</span><b>' + U.esc(cats) + ' · ' + K(d.cats[cats]) + '</b></div>' : '') + (c ? '<div class="brow"><span>Against last month</span><b class="' + (d.profit >= prev.profit ? 'up' : 'dn') + '">' + c + '</b></div>' : '') + '</div></details>';
    }).join('') + '</div>';
    return h;
  }
  function repBalance() {
    var cash = O.cashNow(), mp = O.mpesaBal() || 0, bk = O.bankBal() || 0, sv = O.stockValue(), dr = O.owedToMe(), cr = O.iOwe();
    var assets = U.round2(cash + mp + bk + sv + dr), mine = U.round2(assets - cr);
    function row(a, b, c) { return '<div class="brow"><span><span class="dot" style="background:' + c + '"></span>' + a + '</span><b>' + K(b) + '</b></div>'; }
    return '<div><div class="k">What the business owns · today</div><div class="big">KSh ' + K(assets) + '</div></div>' +
      '<div class="card"><div class="ct">What the business has</div>' + row('Cash', cash, '#13794A') + row('M-Pesa', mp, '#0B7285') + row('Bank', bk, '#2457C5') + row('Stock', sv, '#9A5B00') + row('Customers owe you', dr, '#6A3FC0') + '</div>' +
      '<div class="card"><div class="ct">Where it came from</div>' + row('You owe suppliers and others', cr, '#C0392B') + row('Yours (the rest)', mine, '#13794A') + '<div class="say">Of everything the business has, KSh ' + K(mine) + ' is yours and KSh ' + K(cr) + ' is owed to others.</div></div>';
  }
  function repBooks(key) {
    var r = O.monthRange(key), m = O.month(key), l = [];
    Object.keys(S.D.ops.days).forEach(function (d) { if (d >= r[0] && d <= r[1]) S.D.ops.days[d].sales.forEach(function (s) { l.push([d, s.kind === 'credit' ? 'Credit sale · ' + s.name : 'Cash sales', s.amount, 1]); }); });
    S.D.tx.forEach(function (x) { if (x.date >= r[0] && x.date <= r[1] && x.conf === 'sale') l.push([x.date, 'M-Pesa sale · ' + x.name, x.amount, 1]); if (x.date >= r[0] && x.date <= r[1] && x.conf === 'expense') l.push([x.date, (x.tag || 'Cost') + ' · ' + x.name, x.amount, 0]); });
    S.D.ops.exp.forEach(function (e) { if (e.date >= r[0] && e.date <= r[1]) l.push([e.date, 'Cash used · ' + e.cat, e.amount, 0]); });
    S.D.ops.moves.forEach(function (x) { if (x.date >= r[0] && x.date <= r[1] && x.type === 'in') l.push([x.date, 'Stock bought · ' + ((O.item(x.item) || {}).name || ''), x.cost, 0]); });
    l.sort(function (a, b) { return a[0] < b[0] ? 1 : -1; });
    return '<div class="two2"><div class="card"><div class="k">Money in</div><div class="n up">' + K(m.sales) + '</div></div><div class="card"><div class="k">Money out</div><div class="n">' + K(m.exp + m.bought) + '</div></div></div>' +
      '<div class="card"><div class="ct">Everything in ' + U.monthLabel(key) + '</div>' + (l.length ? l.slice(0, 80).map(function (x) { return '<div class="brow"><span>' + U.fmtDay(x[0]) + ' · ' + U.esc(x[1]) + '</span><b class="' + (x[3] ? 'up' : '') + '">' + (x[3] ? '+' : '−') + K(x[2]) + '</b></div>'; }).join('') : '<p class="mute">Nothing yet this month.</p>') + '</div>';
  }
  A.V.reports = {
    html: function () {
      var key = st.repMonth || U.monthKey(U.todayISO()), tabs = [['over', 'Overview'], ['cmp', 'Compare'], ['bal', 'Balance'], ['books', 'Books']];
      var h = '<h1 class="page-title">Reports</h1><p class="sub">' + U.esc(bizName()) + '</p><div class="seg">' + tabs.map(function (t) { return '<button data-r="' + t[0] + '" class="' + (st.rep === t[0] ? 'on' : '') + '">' + t[1] + '</button>'; }).join('') + '</div><div class="stack">';
      h += st.rep === 'cmp' ? repCompare(key) : st.rep === 'bal' ? repBalance() : st.rep === 'books' ? repBooks(key) : repOver(key);
      return h + '</div><button class="btn ghost block" data-go="menu" style="margin-top:12px">More tools: messages, debts, settings</button>';
    },
    mount: function (root) {
      U.$$('[data-r]', root).forEach(function (b) { b.onclick = function () { st.rep = b.getAttribute('data-r'); A.refresh(); }; });
      U.$('[data-go]', root).onclick = function () { A.go('menu'); };
    }
  };
})();
