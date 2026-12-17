/* Chil Business: several shops under one login, the all-shops view, and staff with their own PIN. */
(function () {
  var C = window.Chil, U = C.U, S = C.Store, A = C.A, O = C.Ops, st = A.st;
  var WHO = 'chil.who';
  function K(n) { return U.money(Math.round(n)); }

  /* ---------- who is using Chil ---------- */
  function team() { return S.team(); }
  function teamOn() { var t = team(); return !!(t.ownerPin && t.staff.length); }
  function session() { try { return JSON.parse(sessionStorage.getItem(WHO) || localStorage.getItem(WHO) || 'null'); } catch (e) { return null; } }
  function setSession(x, keep) { try { if (x) { sessionStorage.setItem(WHO, JSON.stringify(x)); if (keep) localStorage.setItem(WHO, JSON.stringify(x)); } else { sessionStorage.removeItem(WHO); localStorage.removeItem(WHO); } } catch (e) { /* ignore */ } }
  A.role = function () {
    if (C.SK && C.SK.active()) return C.SK.blocked() ? 'locked' : 'staff';
    if (!teamOn()) return 'owner';
    var w = session(); if (!w) return 'locked';
    if (w.role === 'staff' && !team().staff.some(function (x) { return x.id === w.id && !x.paused; })) return 'locked';
    return w.role;
  };
  A.who = function () { if (C.SK && C.SK.active()) return { name: C.SK.name(), shops: C.SK.locals() }; var w = session() || {}; var s = team().staff.filter(function (x) { return x.id === w.id; })[0]; return s || { name: '', shops: [] }; };
  A.byName = function () { if (C.SK && C.SK.active()) return C.SK.name(); if (!teamOn()) return ''; var w = session(); return !w ? '' : w.role === 'owner' ? 'Owner' : (A.who().name || ''); };
  function shopPaused(id) { return (team().pausedShops || []).indexOf(id) >= 0; }
  A.lockNow = function () { setSession(null); A.whoScreen(); };
  A.needWho = function () { return teamOn() && !session(); };
  function sha(txt) {
    var b = new TextEncoder().encode(txt);
    return crypto.subtle.digest('SHA-256', b).then(function (d) { return Array.prototype.map.call(new Uint8Array(d), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); });
  }
  function hashPin(pin) { var salt = U.uid(); return sha(salt + ':' + pin).then(function (h) { return salt + ':' + h; }); }
  function checkPin(pin, stored) { if (!stored) return Promise.resolve(false); var p = stored.split(':'); return sha(p[0] + ':' + pin).then(function (h) { return h === p[1]; }); }

  // keep a scrambled copy of the email password on this phone, so the owner can unlock with no internet
  A.pwStore = function (email, pw) { return hashPin(pw).then(function (h) { try { localStorage.setItem('chil.pwh', JSON.stringify({ e: String(email).toLowerCase(), h: h })); } catch (e) { /* ignore */ } }); };
  A.whoScreen = function (done) {
    var t = team(), pick = null, pin = '';
    function afterLogin(w, keep) {
      setSession(w, keep); var sh = w.role === 'staff' ? A.who().shops.filter(function (id) { return !shopPaused(id); }) : null;
      if (w.role === 'staff' && !sh.length) { setSession(null); A.screen('', '<div class="pad center" style="justify-content:center"><h2>Shop paused</h2><p class="mute">Your shop is paused by the owner. Please talk to the owner.</p><button class="btn" id="b">Back</button></div>', function (r) { U.$('#b', r).onclick = function () { A.whoScreen(); }; }); return; }
      // staff land in one of their shops
      if (sh && sh.length && sh.indexOf(S.profiles().active) < 0) { if (S.switchTo(sh[0])) { try { sessionStorage.removeItem('chil.last'); } catch (e) { /* ignore */ } location.reload(); return; } }
      A.clearScreen(); A.shell(); A.go('home', true); if (done) done();
    }
    function list() {
      A.screen('', '<div class="pad center" style="justify-content:center">' + C.Logo.icon(64) + '<h2 style="margin-top:14px">Who is using Chil?</h2><div style="width:100%;max-width:320px">' +
        '<button class="menu-it" data-w="owner"><span class="grow"><b>I am the Business owner</b><small>Sees everything</small></span><span class="chev">›</span></button>' +
        '<button class="menu-it" data-w="staff"><span class="grow"><b>I am Staff</b><small>Enters sales, cash used and stock</small></span><span class="chev">›</span></button></div></div>', function (root) {
        U.$$('[data-w]', root).forEach(function (b) { b.onclick = function () { if (b.getAttribute('data-w') === 'owner') { pick = 'owner'; pin = ''; keypad(''); } else names(); }; });
      });
    }
    function names() {
      A.screen('', '<div class="pad center" style="justify-content:center"><h2>Pick your name</h2><div style="width:100%;max-width:320px">' +
        t.staff.map(function (s) { return '<button class="menu-it" data-w="' + s.id + '"' + (s.paused ? ' disabled' : '') + '><span class="grow"><b>' + U.esc(s.name) + '</b><small>' + (s.paused ? 'Paused by the owner' : 'Staff') + '</small></span><span class="chev">›</span></button>'; }).join('') + '</div><button class="hint" id="back" style="text-decoration:underline">Back</button></div>', function (root) {
        U.$('#back', root).onclick = list;
        U.$$('[data-w]', root).forEach(function (b) { b.onclick = function () { pick = b.getAttribute('data-w'); pin = ''; keypad(''); }; });
      });
    }
    function ownerPass(msg) {
      var em = ((C.Cloud.user() || {}).email || '').toLowerCase();
      A.screen('', '<div class="pad center" style="justify-content:center">' + C.Logo.icon(64) + '<h2 style="margin-top:14px">Business owner</h2><p class="mute">' + U.esc(em) + '</p><div style="width:100%;max-width:340px;text-align:left"><label class="f">Your email password</label><input class="in" id="op-pw" type="password" autocomplete="current-password" maxlength="60"><label class="chk"><input type="checkbox" id="op-show"> Show password</label><div class="err" id="op-err" style="min-height:20px">' + U.esc(msg || '') + '</div><button type="button" class="btn green block" id="op-go" style="min-height:52px">Log in</button><div class="gap"></div><button type="button" class="btn ghost block" id="op-fg" style="min-height:52px">I forgot my password</button><div class="gap"></div><button type="button" class="hint" id="op-back" style="padding:10px">‹ Back</button></div></div>', function (root) {
        var pw = U.$('#op-pw', root), err = U.$('#op-err', root);
        U.$('#op-show', root).onchange = function () { pw.type = this.checked ? 'text' : 'password'; };
        U.$('#op-back', root).onclick = list;
        U.$('#op-fg', root).onclick = function () { C.Cloud.reset(em).then(function () { err.style.color = 'inherit'; err.textContent = 'We sent a reset link to ' + em + '.'; }, function (e) { err.style.color = ''; err.textContent = C.Cloud.friendly(e); }); };
        function ok() { afterLogin({ role: 'owner', id: 'owner' }, true); }
        function online() {
          var btn = U.$('#op-go', root); btn.textContent = 'Please wait...';
          C.Cloud.signIn(em, pw.value).then(function () { A.pwStore(em, pw.value); ok(); }, function (e) { btn.disabled = false; btn.textContent = 'Log in'; err.style.color = ''; err.textContent = C.Cloud.friendly(e); });
        }
        function go() {
          err.style.color = ''; err.textContent = ''; if (!pw.value) { err.textContent = 'Please type your password.'; return; }
          var btn = U.$('#op-go', root); btn.disabled = true;
          var st = null; try { st = JSON.parse(localStorage.getItem('chil.pwh') || 'null'); } catch (e) { st = null; }
          if (st && st.e === em && st.h) checkPin(pw.value, st.h).then(function (good) { if (good) ok(); else online(); }); else online();
        }
        U.$('#op-go', root).onclick = go; pw.onkeydown = function (e) { if (e.key === 'Enter') go(); };
      });
    }
    function keypad(msg) {
      if (pick === 'owner' && C.Cloud && C.Cloud.signedIn && C.Cloud.signedIn()) { ownerPass(msg); return; }
      var nm = pick === 'owner' ? 'Business owner' : (t.staff.filter(function (x) { return x.id === pick; })[0] || {}).name;
      A.pinPad({
        title: nm, sub: msg || 'Type your password, then press Go', back: { label: 'Back', fn: list },
        extra: (pick === 'owner' && C.Cloud && C.Cloud.signedIn && C.Cloud.signedIn() ? '<button type="button" class="btn ghost block" id="pin-mail" style="min-height:52px">Forgot it? Log in with my email</button>' : ''),
        mount: function (root) {
          var m = U.$('#pin-mail', root); if (!m) return;
          m.onclick = function () {
            var em = (C.Cloud.user() || {}).email || '';
            A.sheet('<h2>Log in with your email</h2><p class="mute">' + U.esc(em) + '</p><label class="f">Your cloud password</label><input class="in" id="ml-pw" type="password" autocomplete="current-password" maxlength="60"><label class="chk"><input type="checkbox" id="ml-show"> Show password</label><div class="err" id="ml-err"></div><button type="button" class="btn block" id="ml-go" style="min-height:52px">Go</button>', function (b) {
              U.$('#ml-show', b).onchange = function () { U.$('#ml-pw', b).type = this.checked ? 'text' : 'password'; };
              U.$('#ml-go', b).onclick = function () {
                var btn = U.$('#ml-go', b); btn.disabled = true; btn.textContent = 'Please wait...';
                C.Cloud.signIn(em, U.$('#ml-pw', b).value).then(function () { A.closeSheet(); afterLogin({ role: 'owner', id: 'owner' }); }, function (e) { btn.disabled = false; btn.textContent = 'Go'; U.$('#ml-err', b).textContent = C.Cloud.friendly(e); });
              };
            });
          };
        },
        keep: true,
        submit: function (pin, keep) {
          var stored = pick === 'owner' ? t.ownerPin : (t.staff.filter(function (x) { return x.id === pick; })[0] || {}).pin;
          return checkPin(pin, stored).then(function (ok) { if (ok) { afterLogin({ role: pick === 'owner' ? 'owner' : 'staff', id: pick }, keep); return true; } return 'Wrong password. Try again.'; });
        }
      });
    }
    list();
  };

  /* ---------- the staff home ---------- */
  var ownHome = A.V.home;
  function moneyCard() {
    var tx = S.D.tx; if (!tx.length) return '';
    var t = U.todayISO(), mk = U.monthKey(t);
    function sm(f) { var s = A.summarize(tx.filter(f)); return { i: s.inn, o: s.spent + s.saved, l: s.left }; }
    var rows = [['Today', sm(function (r) { return r.date === t; })], ['This month', sm(function (r) { return U.monthKey(r.date) === mk; })], ['All time', sm(function () { return true; })]];
    return '<div class="card"><div class="ct">Money in the phone</div><table class="cmp"><tr><th></th><th>In</th><th>Out</th><th>Made</th></tr>' + rows.map(function (r) { return '<tr><td>' + r[0] + '</td><td><b>' + K(r[1].i) + '</b></td><td>' + K(r[1].o) + '</td><td class="' + (r[1].l < 0 ? 'dn' : 'up') + '">' + K(r[1].l) + '</td></tr>'; }).join('') + '</table><button class="link" data-gomoney="1">Open the money list ›</button></div>';
  }
  A.V.home = {
    html: function () {
      if (A.role() !== 'staff') {
        var fl = O.unseenAlerts().filter(function (a) { return a.type === 'flag'; }), fc = fl.length ? '<div class="card need" style="border-left:4px solid #d32f2f"><b style="color:#d32f2f">' + fl.length + ' received payment' + (fl.length > 1 ? 's' : '') + ' marked Not business by a shopkeeper</b><button class="go alt" data-gonotes="1">See</button></div>' : '';
        var ua = O.unseenAlerts().filter(function (a) { return a.type !== 'flag'; }), ac = ua.length ? '<div class="card need"><b>' + ua.map(function (a) { return U.esc(a.name); }).slice(0, 3).join(', ') + (ua.length > 3 ? ' and ' + (ua.length - 3) + ' more' : '') + ' finished' + (ua[0].by ? ' (' + U.esc(ua[0].by) + ' marked it)' : '') + '</b><button class="go alt" data-gonotes="1">See</button></div>' : '';
        return fc + ac + ownHome.html() + moneyCard();
      }
      var t = U.todayISO(), o = S.D.ops, d = O.day(t), n = o.days[t] ? o.days[t].sales.length : 0;
      var low = o.items.filter(function (i) { return i.qty <= 0; }).length;
      return '<div class="hero"><div class="k">' + U.fmtDayLong(t).replace(/ \d{4}$/, '') + '</div><div class="big mute" style="color:var(--ink)">Hello ' + U.esc(A.who().name) + '</div><div class="coach mute">Enter what happens in the shop today.</div></div>' +
        '<div class="card"><div class="k">Sales you entered today</div><div class="n" style="font-size:28px">KSh ' + K(d.sales) + '</div></div>' +
        '<button class="btn block" data-s="plus" style="min-height:56px">Enter sales, cash used or stock</button>' +
        (low ? '<div class="card need"><b>' + low + (low === 1 ? ' item is' : ' items are') + ' finished</b><button class="go alt" data-s="stock">See</button></div>' : '') +
        '<div class="gap"></div><button class="link" data-s="today">Everything entered today ›</button>';
    },
    mount: function (root) {
      if (A.role() !== 'staff') { ownHome.mount(root); var gn = U.$('[data-gonotes]', root); if (gn) gn.onclick = function () { A.go('notes'); }; var gm = U.$('[data-gomoney]', root); if (gm) gm.onclick = function () { A.go('money'); }; return; }
      U.$$('[data-s]', root).forEach(function (b) { b.onclick = function () { var g = b.getAttribute('data-s'); if (g === 'plus') A.plusSheet(); else A.go(g); }; });
    }
  };

  /* ---------- the shops list (switcher) ---------- */
  function typeName(t) { return t === 'chama' ? 'Merry-go-round' : t === 'savings' ? 'Savings group' : 'Shop'; }
  A.accountsSheet = function () {
    var P = S.profiles(), staff = A.role() === 'staff', mine = staff ? A.who().shops : null;
    var list = P.list.filter(function (p) { return !mine || mine.indexOf(p.id) >= 0; });
    var shops = P.list.filter(function (p) { return p.type === 'business'; }).length;
    A.sheet('<h2>' + (staff ? 'My shops' : 'My shops and accounts') + '</h2><p class="mute">Each one keeps its own records and reports.</p>' +
      list.map(function (p) { var on = p.id === P.active; return '<button class="menu-it" data-sw="' + p.id + '"><span class="grow"><b>' + U.esc(p.name) + (on ? ' (open now)' : '') + '</b><small>' + typeName(p.type) + '</small></span><span class="chev">' + (on ? '✓' : '›') + '</span></button>'; }).join('') +
      (staff ? '' : (shops > 1 ? '<button class="btn ghost block" id="ac-all" style="margin-top:8px">All shops together</button>' : '') + '<div class="gap"></div><button class="btn green block" id="ac-add">+ Add a shop or account</button>'), function (b) {
      U.$$('[data-sw]', b).forEach(function (x) { x.onclick = function () { var id = x.getAttribute('data-sw'); if (id === P.active) { A.closeSheet(); return; } if (S.switchTo(id)) { try { sessionStorage.removeItem('chil.last'); } catch (e) { /* ignore */ } location.reload(); } }; });
      var al = U.$('#ac-all', b); if (al) al.onclick = function () { A.closeSheet(); A.go('shops'); };
      var ad = U.$('#ac-add', b); if (ad) ad.onclick = function () { A.closeSheet(); A.go('team'); setTimeout(function () { var x = U.$('#t-addshop'); if (x) x.click(); }, 200); };
    });
  };

  /* ---------- all shops together ---------- */
  function shopData(period) {
    var t = U.todayISO(), a, b;
    if (period === 'day') { a = b = t; } else if (period === 'month') { var r = O.monthRange(U.monthKey(t)); a = r[0]; b = r[1]; } else { a = '0000-00-00'; b = '9999-12-31'; }
    return S.profiles().list.filter(function (p) { return p.type === 'business'; }).map(function (p) {
      return S.peek(p.id, function () { return { id: p.id, name: p.name, r: O.range(a, b), cash: O.cashNow(), mp: O.mpesaBal() || 0, bank: O.bankBal() || 0, stock: O.stockValue(), pend: O.pending().length, owed: O.owedToMe() }; });
    });
  }
  A.V.shops = {
    html: function () {
      var per = st.shopPer || 'month', d = shopData(per), tot = { sales: 0, profit: 0, cash: 0, mp: 0, bank: 0, stock: 0, pend: 0 };
      d.forEach(function (x) { tot.sales += x.r.sales; tot.profit += x.r.profit; tot.cash += x.cash; tot.mp += x.mp; tot.bank += x.bank; tot.stock += x.stock; tot.pend += x.pend; });
      var mx = Math.max.apply(null, d.map(function (x) { return Math.abs(x.r.profit); }).concat([1])), best = d.slice().sort(function (a, b) { return b.r.profit - a.r.profit; })[0];
      var h = '<h1 class="page-title">All shops</h1><p class="sub">' + d.length + (d.length === 1 ? ' shop' : ' shops') + ' together</p><div class="seg small">' + [['day', 'Today'], ['month', 'This month'], ['all', 'All time']].map(function (p) { return '<button data-p="' + p[0] + '" class="' + (per === p[0] ? 'on' : '') + '">' + p[1] + '</button>'; }).join('') + '</div>';
      h += '<div class="hero" style="padding-top:12px"><div class="k">Profit together</div><div class="big' + (tot.profit < 0 ? ' neg' : '') + '">KSh ' + K(tot.profit) + '</div><div class="est">From sales of KSh ' + K(tot.sales) + (d.length > 1 && best ? ' · ' + U.esc(best.name) + ' leads' : '') + '</div></div>';
      h += '<div class="card"><div class="ct">Shop by shop</div>' + d.map(function (x) { return '<button class="shoprow" data-sw="' + x.id + '"><div class="grow"><b>' + U.esc(x.name) + '</b><small>Sales ' + K(x.r.sales) + (x.pend ? ' · ' + x.pend + ' to confirm' : '') + '</small><span class="mb"><i style="width:' + Math.round(Math.abs(x.r.profit) / mx * 100) + '%;background:' + (x.r.profit < 0 ? '#C0392B' : '#1F9D55') + '"></i></span></div><b class="' + (x.r.profit < 0 ? 'dn' : 'up') + '">' + K(x.r.profit) + '</b><span class="chev">›</span></button>'; }).join('') + '</div>';
      h += '<div class="card"><div class="ct">Money across all shops</div><div class="brow"><span>Cash</span><b>' + K(tot.cash) + '</b></div><div class="brow"><span>M-Pesa</span><b>' + K(tot.mp) + '</b></div><div class="brow"><span>Bank</span><b>' + K(tot.bank) + '</b></div><div class="brow"><span>Stock</span><b>' + K(tot.stock) + '</b></div></div>';
      return h + '<p class="hint center">Tap a shop to open it.</p>';
    },
    mount: function (root) {
      U.$$('[data-p]', root).forEach(function (b) { b.onclick = function () { st.shopPer = b.getAttribute('data-p'); A.refresh(); }; });
      U.$$('[data-sw]', root).forEach(function (b) { b.onclick = function () { var id = b.getAttribute('data-sw'); if (id === S.profiles().active) { A.go('home'); return; } if (S.switchTo(id)) { try { sessionStorage.removeItem('chil.last'); } catch (e) { /* ignore */ } location.reload(); } }; });
    }
  };

  /* ---------- team and shops (owner) ---------- */
  function pinFields(id) { return '<input class="in" id="' + id + '" type="password" maxlength="40" autocomplete="off" placeholder="Password (4 or more characters)" autocomplete="off">'; }
  A.V.team = {
    html: function () {
      var t = team(), P = S.profiles(), h = '<h1 class="page-title">Team and shops</h1>';
      h += '<div class="card"><h3>Your shops</h3>' + P.list.map(function (p) { return '<div class="list-item"><div class="grow"><b>' + U.esc(p.name) + (p.id === P.active ? ' (open now)' : '') + '</b><small>' + typeName(p.type) + '</small></div></div>'; }).join('') + '<button class="btn ghost block" id="t-addshop" style="margin-top:8px">+ Add a shop</button></div>';
      h += '<div class="card"><h3>Owner PIN</h3><p class="hint" style="margin:0 0 8px">' + (t.ownerPin ? 'Set. You need it when your staff are on this phone.' : 'Set a PIN first. Only you can add shops and staff, and see profit and reports.') + '</p><button class="btn ghost block" id="t-opin">' + (t.ownerPin ? 'Change owner PIN' : 'Set owner PIN') + '</button></div>';
      h += '<div class="card"><h3>Staff</h3>' + (t.staff.length ? t.staff.map(function (s) {
        var nm = s.shops.map(function (id) { var p = P.list.filter(function (x) { return x.id === id; })[0]; return p ? p.name : ''; }).filter(Boolean).join(', ');
        return '<div class="list-item" style="flex-wrap:wrap"><div class="grow"><b>' + U.esc(s.name) + (s.paused ? ' (paused)' : '') + '</b><small>' + U.esc(nm || 'No shop yet') + '</small></div><div class="row" style="gap:6px;margin-top:6px;width:100%"><button class="btn small ghost grow" data-ps="' + s.id + '">' + (s.paused ? 'Let back in' : 'Pause') + '</button><button class="btn small ghost grow" data-cp="' + s.id + '">New PIN</button><button class="btn small ghost grow" data-rp="' + s.id + '">Replace</button><button class="btn small ghost grow" data-rs="' + s.id + '">Remove</button></div></div>';
      }).join('') : '<p class="hint">No staff yet. Staff only enter sales, cash used and stock in the shops you give them. They cannot see profit, reports or other shops.</p>') +
        '<button class="btn block" id="t-addstaff"' + (t.ownerPin ? '' : ' disabled') + ' style="margin-top:8px">+ Add a staff member</button>' + (t.ownerPin ? '' : '<p class="hint">Set your owner PIN first.</p>') + '</div>';
      if (teamOn()) h += '<button class="btn ghost block" id="t-lock">Switch user (lock)</button>';
      h += '<p class="hint">Staff PINs keep staff out of the owner screens on a shared phone. They do not stop a technical person who has full access to the phone. For that, give each staff member their own login (planned).</p>';
      return h;
    },
    mount: function (root) {
      var t = team();
      U.$('#t-addshop', root).onclick = function () {
        A.sheet('<h2>Add a shop</h2><label class="f">Shop name</label><input class="in" id="n-name" maxlength="30" placeholder="e.g. Kitengela branch"><div class="err" id="e"></div><button class="btn block" id="n-go" style="margin-top:10px">Create and open</button>', function (b) {
          U.$('#n-go', b).onclick = function () { var n = U.$('#n-name', b).value.trim(); if (!n) { U.$('#e', b).textContent = 'Give the shop a name.'; return; } var id = S.addProfile(n, 'business'); if (!id) { U.$('#e', b).textContent = 'Could not save. Phone storage may be full.'; return; } S.switchTo(id); try { sessionStorage.removeItem('chil.last'); } catch (e) { /* ignore */ } location.reload(); };
        });
      };
      U.$('#t-opin', root).onclick = function () {
        A.sheet('<h2>Owner PIN</h2><p class="mute">Choose a password you will remember (4 or more characters). Staff must not know it.</p>' + pinFields('p1') + '<div class="gap"></div>' + pinFields('p2').replace('4-digit PIN', 'Type it again') + '<div class="err" id="e"></div><button class="btn block" id="p-go" style="margin-top:10px">Save PIN</button>', function (b) {
          U.$('#p-go', b).onclick = function () {
            var a = U.$('#p1', b).value, c = U.$('#p2', b).value;
            if (a.length < 4) { U.$('#e', b).textContent = 'Use at least 4 characters.'; return; } if (a !== c) { U.$('#e', b).textContent = 'The two PINs are different.'; return; }
            hashPin(a).then(function (h) { var tt = team(); tt.ownerPin = h; S.setTeam(tt); A.closeSheet(); A.refresh(); U.toast('Owner PIN saved'); });
          };
        });
      };
      U.$('#t-addstaff', root).onclick = function () {
        var P = S.profiles().list.filter(function (p) { return p.type === 'business'; });
        A.sheet('<h2>Add a staff member</h2><label class="f">Name</label><input class="in" id="s-name" maxlength="24" placeholder="e.g. Wanjiru"><label class="f">Their PIN</label>' + pinFields('s-pin') + '<label class="f">Which shops can they work in?</label>' +
          P.map(function (p) { return '<label class="always"><input type="checkbox" class="s-sh" value="' + p.id + '"' + (p.id === S.profiles().active ? ' checked' : '') + '> <span>' + U.esc(p.name) + '</span></label>'; }).join('') + '<div class="err" id="e"></div><button class="btn block" id="s-go" style="margin-top:10px">Save</button>', function (b) {
          U.$('#s-go', b).onclick = function () {
            var n = U.$('#s-name', b).value.trim(), pin = U.$('#s-pin', b).value, sh = U.$$('.s-sh', b).filter(function (x) { return x.checked; }).map(function (x) { return x.value; });
            if (!n) { U.$('#e', b).textContent = 'Type their name.'; return; } if (pin.length < 4) { U.$('#e', b).textContent = 'The password needs at least 4 characters.'; return; } if (!sh.length) { U.$('#e', b).textContent = 'Pick at least one shop.'; return; }
            hashPin(pin).then(function (h) { var tt = team(); tt.staff.push({ id: U.uid(), name: n, pin: h, shops: sh }); S.setTeam(tt); A.closeSheet(); A.refresh(); U.toast(n + ' added'); });
          };
        });
      };
      U.$$('[data-rs]', root).forEach(function (b) { b.onclick = function () { A.confirm('Remove this staff member?', 'They will no longer be able to open Chil on this or any phone using your login.', 'Remove', function () { var tt = team(); tt.staff = tt.staff.filter(function (x) { return x.id !== b.getAttribute('data-rs'); }); S.setTeam(tt); A.refresh(); }, true); }; });
      U.$$('[data-pp]', root).forEach(function (b) { b.onclick = function () { var id = b.getAttribute('data-pp'), tt = team(); tt.pausedShops = tt.pausedShops || []; var i = tt.pausedShops.indexOf(id); if (i >= 0) tt.pausedShops.splice(i, 1); else tt.pausedShops.push(id); S.setTeam(tt); A.refresh(); U.toast(i >= 0 ? 'Shop open for staff' : 'Shop paused for staff'); }; });
      U.$$('[data-ps]', root).forEach(function (b) { b.onclick = function () { var tt = team(), s = tt.staff.filter(function (x) { return x.id === b.getAttribute('data-ps'); })[0]; if (s) { s.paused = !s.paused; S.setTeam(tt); A.refresh(); U.toast(s.paused ? s.name + ' paused' : s.name + ' can work again'); } }; });
      function pinSheet(id, replace) {
        var s = team().staff.filter(function (x) { return x.id === id; })[0]; if (!s) return;
        A.sheet('<h2>' + (replace ? 'Replace ' + U.esc(s.name) : 'New PIN for ' + U.esc(s.name)) + '</h2>' + (replace ? '<p class="mute">Their old entries stay in the books with the old name. The new person starts fresh.</p><label class="f">New person\'s name</label><input class="in" id="r-name" maxlength="24">' : '') + '<label class="f">New PIN</label>' + pinFields('r-pin') + '<div class="err" id="e"></div><button class="btn block" id="r-go" style="margin-top:10px">Save</button>', function (b) {
          U.$('#r-go', b).onclick = function () {
            var pin = U.$('#r-pin', b).value, n = replace ? U.$('#r-name', b).value.trim() : ''; if (replace && !n) { U.$('#e', b).textContent = 'Type the new name.'; return; } if (pin.length < 4) { U.$('#e', b).textContent = 'The password needs at least 4 characters.'; return; }
            hashPin(pin).then(function (h) { var tt = team(), x = tt.staff.filter(function (y) { return y.id === id; })[0]; x.pin = h; if (replace) { x.name = n; x.paused = false; } S.setTeam(tt); A.closeSheet(); A.refresh(); U.toast('Saved'); });
          };
        });
      }
      U.$$('[data-cp]', root).forEach(function (b) { b.onclick = function () { pinSheet(b.getAttribute('data-cp'), false); }; });
      U.$$('[data-rp]', root).forEach(function (b) { b.onclick = function () { pinSheet(b.getAttribute('data-rp'), true); }; });
      var lk = U.$('#t-lock', root); if (lk) lk.onclick = function () { setSession(null); A.whoScreen(); };
    }
  };
})();
