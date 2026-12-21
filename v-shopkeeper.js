/* Chil Business: shopkeepers on their own phones. The owner types a shopkeeper's email; the shopkeeper logs in with it and runs only the shops the owner chose.
   Also: the big PIN pad with a Go button. */
(function () {
  var C = window.Chil, U = C.U, S = C.Store, A = C.A;
  var KEY = 'chil.sk', ROLE = 'chil.role', GR = 'chil.grants', SPACE = 'chil.space', REM = 'chil.remember';
  function jget(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function jset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } }

  /* ---------- the PIN pad (big buttons, a Go button you press yourself) ---------- */
  A.pinPad = function (o) {
    A.screen('', '<div class="pad" style="justify-content:center">' + (o.logo ? '<div class="center">' + C.Logo.icon(56) + '</div>' : '') + '<h2 class="center" style="margin-top:12px">' + U.esc(o.title) + '</h2><p class="mute center">' + U.esc(o.sub || 'Type your password, then press Go') + '</p>' +
      '<label class="f">Password</label><input class="in" id="pw-in" type="password" autocomplete="off" autocapitalize="off" maxlength="60">' +
      '<label class="chk"><input type="checkbox" id="pw-show"> Show password</label>' + (o.keep ? '<label class="chk"><input type="checkbox" id="pw-keep"> Keep me signed in on this phone</label>' : '') + '<div class="err" id="pin-err" style="min-height:22px"></div>' +
      '<button type="button" class="btn block pin-go" id="pin-go" style="min-height:56px">Go</button>' +
      '<div style="margin-top:14px">' + (o.back ? '<button type="button" class="btn ghost block" id="pin-back" style="min-height:52px;margin-bottom:10px">' + U.esc(o.back.label) + '</button>' : '') + (o.extra || '') + '</div></div>', function (root) {
      var inp = U.$('#pw-in', root), go = U.$('#pin-go', root), err = U.$('#pin-err', root), busy = false;
      U.$('#pw-show', root).onchange = function () { inp.type = this.checked ? 'text' : 'password'; };
      function submit() {
        if (busy) return; if (!inp.value) { err.textContent = 'Type your password first.'; return; }
        busy = true; go.textContent = 'Checking...'; err.textContent = '';
        Promise.resolve(o.submit(inp.value, !!(U.$('#pw-keep', root) && U.$('#pw-keep', root).checked))).then(function (res) {
          busy = false; go.textContent = 'Go'; if (res === true) return;
          inp.value = ''; err.textContent = typeof res === 'string' ? res : 'Wrong password. Try again.'; inp.focus();
        }, function () { busy = false; go.textContent = 'Go'; err.textContent = 'Something went wrong. Try again.'; });
      }
      go.onclick = submit;
      inp.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); submit(); } };
      if (o.back) U.$('#pin-back', root).onclick = o.back.fn;
      if (o.mount) o.mount(root);
      setTimeout(function () { try { inp.focus(); } catch (e) { /* ignore */ } }, 150);
    });
  };

  /* ---------- shopkeeper state on this phone ---------- */
  function load() { return jget(KEY, null); }
  var SK = C.SK = {
    space: function () { try { var v = localStorage.getItem(SPACE) || localStorage.getItem(ROLE) || ''; return v === 'staff' ? 'shopkeeper' : v; } catch (e) { return ''; } },
    has: function () { return !!load(); },
    active: function () { var s = load(); return !!(s && s.on && SK.space() === 'shopkeeper'); },
    blocked: function () { var s = load(); return !!(s && s.blocked); },
    exec: function () { var s = load(); return !!(s && s.exec); },
    status: function () { var s = load() || {}; return s.shops && s.shops.length ? 'ok' : s.everJoined ? 'ended' : 'waiting'; },
    name: function () { var s = load() || {}; return s.name || ''; },
    email: function () { var s = load() || {}; return s.email || ''; },
    locals: function () { return ((load() || {}).shops || []).map(function (x) { return x.local; }); },
    jobs: function () {
      var s = load() || {}, by = {};
      (s.shops || []).forEach(function (x) { var j = by[x.owner] = by[x.owner] || { owner: x.owner, shops: [], fresh: false }; j.shops.push({ pid: x.pid, local: x.local, name: x.name }); if (x.fresh) j.fresh = true; });
      return Object.keys(by).map(function (k) { return by[k]; });
    },
    joined: function (job) { var s = load(); if (!s) return; (s.shops || []).forEach(function (x) { if (x.owner === job.owner) x.fresh = false; }); jset(KEY, s); },
    start: function (email) { SK.logging = false; var o = load() || {}; jset(KEY, { on: true, email: String(email).toLowerCase(), shops: o.shops || [], blocked: false, everJoined: !!o.everJoined, name: o.name || '' }); SK.setSpace('shopkeeper'); },
    setSpace: function (sp) { try { localStorage.setItem(SPACE, sp); localStorage.setItem(ROLE, sp); } catch (e) { /* ignore */ } },
    // Take what the owners say (the list of grants) and make this phone match it. Returns true when the shops on the phone changed.
    apply: function (grants) {
      var s = load(); if (!s) return false;
      var want = [], name = '';
      grants.forEach(function (g) {
        if (!g.active) return; name = name || g.name || '';
        (g.shops || []).forEach(function (pid) {
          if ((g.paused || []).indexOf(pid) >= 0) return;
          want.push({ owner: g.owner, pid: pid, name: (g.names || {})[pid] || 'Shop', local: 's' + String(g.owner).slice(0, 5) + '_' + pid, who: g.name });
        });
      });
      var old = s.shops || [], changed = false, next = [];
      old.forEach(function (o) { if (!want.some(function (w) { return w.local === o.local; })) { S.dropProfile(o.local); changed = true; } });
      want.forEach(function (w) {
        var o = old.filter(function (x) { return x.local === w.local; })[0];
        if (o) { o.name = w.name; next.push(o); S.setProfileName(w.name, w.local); return; }
        S.addProfileAs(w.local, w.name); w.fresh = true; next.push(w); changed = true;
      });
      if (next.length) {
        var P = S.profiles();
        // the empty starter shop that every new phone has is not needed here
        if (P.list.some(function (p) { return p.id === 'p1' && !p.remote; }) && !(S.D.settings && S.D.settings.setupDone && S.D.tx.length)) {
          if (P.list.every(function (p) { return p.id === 'p1' || p.remote; })) { S.switchTo(next[0].local); S.dropProfile('p1'); changed = true; }
        }
        if (SK.locals().concat(next.map(function (x) { return x.local; })).indexOf(S.profiles().active) < 0 || !next.some(function (x) { return x.local === S.profiles().active; })) { S.switchTo(next[0].local); changed = true; }
      }
      s.shops = next; s.name = name || s.name; s.exec = grants.some(function (g) { return g.active && g.exec; }); if (next.length) s.everJoined = true;
      s.blocked = !next.length && s.everJoined;
      jset(KEY, s);
      if (changed) { try { S.init(); } catch (e) { /* ignore */ } }
      return changed;
    },
    leave: function () {
      var s = load() || {};
      (s.shops || []).forEach(function (x) { S.dropProfile(x.local); });
      try { localStorage.removeItem(KEY); localStorage.removeItem('chil.sk.inbox'); } catch (e) { /* ignore */ }
      C.Cloud.signOut();
      var hasOwner = S.allProfiles().some(function (p) { return !p.remote && p.type !== 'individual'; });
      try { if (hasOwner) localStorage.setItem(SPACE, 'owner'); else { localStorage.removeItem(SPACE); localStorage.removeItem(ROLE); } } catch (e) { /* ignore */ }
      location.reload();
    },
    // Make sure the shop that is open belongs to the space we are in.
    align: function () {
      var sp = SK.space() || 'owner';
      var P = S.allProfiles(), cur = S.profiles().active, curP = P.filter(function (p) { return p.id === cur; })[0];
      if (curP && SK.inSpace(curP, sp)) return false;
      var t = P.filter(function (p) { return SK.inSpace(p, sp); })[0]; if (!t) return false;
      S.switchTo(t.id); S.init(); return true;
    },
    switchTo: function (sp) {
      try { localStorage.setItem(SPACE, sp); localStorage.setItem(ROLE, sp); sessionStorage.removeItem('chil.last'); sessionStorage.setItem('chil.picked', '1'); } catch (e) { /* ignore */ }
      var t = S.allProfiles().filter(function (p) { return SK.inSpace(p, sp); })[0];
      if (!t && sp === 'individual') { var id = S.addProfile('My money', 'individual'); if (id) S.switchTo(id); }
      else if (t) S.switchTo(t.id);
      location.reload();
    }
  };

  SK.inSpace = function (p, sp) { sp = sp || SK.space() || 'owner'; return sp === 'shopkeeper' ? !!p.remote : sp === 'individual' ? (!p.remote && p.type === 'individual') : (!p.remote && p.type !== 'individual'); };
  S.setSpaceFilter(function (p) { return SK.inSpace(p); });

  /* ---------- who are you? (first time on a phone) ---------- */
  // Ask which space to open when this phone has none chosen yet, or the person did not tick "Remember my choice".
  SK.needRole = function () {
    var sp = SK.space(), rem = ''; try { rem = localStorage.getItem(REM); if (rem === null) rem = '1'; } catch (e) { rem = '1'; }
    if (!sp) { if (S.D.settings && S.D.settings.setupDone && !(S.allProfiles().some(function (p) { return p.remote; }))) { SK.setSpace('owner'); try { localStorage.setItem(REM, '1'); } catch (e) { /* ignore */ } return false; } return true; }
    if (rem === '1') return false;
    try { return !sessionStorage.getItem('chil.picked'); } catch (e) { return false; }
  };
  A.spaceList = function () {
    var out = [{ id: 'owner', name: 'Business owner', note: 'My own business and shops' }];
    out.push({ id: 'shopkeeper', name: 'Shopkeeper', note: SK.has() ? 'Run the shops an owner gave me' : 'Log in with the email an owner added' });
    out.push({ id: 'individual', name: 'Individual', note: 'My own money: earnings and spending' });
    return out;
  };
  A.roleScreen = function (ownerNext) {
    var rem = true; try { rem = (localStorage.getItem(REM) || '1') === '1'; } catch (e) { rem = true; }
    A.screen('', '<div class="pad center" style="justify-content:center">' + C.Logo.icon(64) + '<h2 style="margin-top:14px">How will you use Chil?</h2><div style="width:100%;max-width:340px;margin-top:6px">' +
      A.spaceList().map(function (x) { return '<button class="menu-it" data-r="' + x.id + '"><span class="grow"><b>' + x.name + '</b><small>' + x.note + '</small></span><span class="chev">›</span></button>'; }).join('') +
      '<label class="chk" style="justify-content:center;margin-top:10px"><input type="checkbox" id="rm"' + (rem ? ' checked' : '') + '> Remember my choice on this phone</label></div></div>', function (root) {
      U.$$('[data-r]', root).forEach(function (b) {
        b.onclick = function () {
          var r = b.getAttribute('data-r'); try { localStorage.setItem(REM, U.$('#rm', root).checked ? '1' : '0'); sessionStorage.setItem('chil.picked', '1'); } catch (e) { /* ignore */ }
          if (r === 'owner') { SK.setSpace('owner'); if (SK.align()) { location.reload(); return; } ownerNext(); }
          else if (r === 'individual') SK.switchTo('individual');
          else if (SK.has() && SK.status() !== 'waiting') SK.switchTo('shopkeeper');
          else A.skLogin('in');
        };
      });
    });
  };
  // Switch between the spaces kept on this phone
  A.switchSpaceSheet = function () {
    var cur = SK.space() || 'owner';
    A.sheet('<h2>Switch</h2>' + A.spaceList().map(function (x) { return '<button class="menu-it" data-sp="' + x.id + '"><span class="grow"><b>' + x.name + (x.id === cur ? ' (open now)' : '') + '</b><small>' + x.note + '</small></span><span class="chev">›</span></button>'; }).join('') +
      '<p class="hint">Each space keeps its own records and its own login. Nothing is mixed.</p>', function (b) {
      U.$$('[data-sp]', b).forEach(function (x) { x.onclick = function () { var id = x.getAttribute('data-sp'); A.closeSheet(); if (id === cur) return; if (id === 'shopkeeper' && !SK.has()) { A.skLogin('in'); return; } SK.switchTo(id); }; });
    });
  };

  /* ---------- shopkeeper log in ---------- */
  function field(id, label, type, ph, extra) { return '<label class="f">' + label + '</label><input class="in" id="' + id + '" type="' + type + '" ' + (extra || '') + ' placeholder="' + (ph || '') + '">'; }
  A.skLogin = function (mode) {
    var up = mode === 'up'; SK.logging = true;
    if (!C.Cloud || !C.Cloud.enabled()) {
      A.screen('', '<div class="pad center" style="justify-content:center"><h2>Cloud is not switched on</h2><p class="mute">This app was not set up with the cloud yet. Ask the owner.</p><button class="btn" id="b">Back</button></div>', function (r) { U.$('#b', r).onclick = function () { try { localStorage.removeItem(ROLE); } catch (e) { /* ignore */ } location.reload(); }; });
      return;
    }
    A.screen('', '<div class="pad" style="justify-content:center">' + '<div class="center">' + C.Logo.icon(56) + '</div><h2 class="center" style="margin-top:12px">' + (up ? 'Create your shopkeeper account' : 'Shopkeeper log in') + '</h2>' +
      '<p class="mute center">Use the email the owner added for you.</p>' + field('sk-em', 'Email', 'email', 'you@example.com', 'autocomplete="email" autocapitalize="off"') +
      field('sk-pw', 'Password', 'password', up ? 'At least 6 characters' : '', 'autocomplete="' + (up ? 'new-password' : 'current-password') + '"') +
      '<label class="chk"><input type="checkbox" id="sk-show"> Show password</label><div class="err" id="sk-err"></div>' +
      '<button type="button" class="btn block" id="sk-go" style="min-height:54px">Go</button><div class="gap"></div>' +
      '<button type="button" class="btn ghost block" id="sk-sw">' + (up ? 'I already have an account' : 'I am new, create my account') + '</button>' +
      (up ? '' : '<button type="button" class="hint" id="sk-fg" style="text-decoration:underline;margin-top:8px">I forgot my password</button>') +
      '<button type="button" class="hint" id="sk-back" style="margin-top:8px">Back</button></div>', function (root) {
      var err = U.$('#sk-err', root), em = U.$('#sk-em', root), pw = U.$('#sk-pw', root);
      U.$('#sk-show', root).onchange = function () { pw.type = this.checked ? 'text' : 'password'; };
      U.$('#sk-sw', root).onclick = function () { A.skLogin(up ? 'in' : 'up'); };
      U.$('#sk-back', root).onclick = function () { try { sessionStorage.removeItem('chil.picked'); if (!SK.has() && !S.allProfiles().some(function (p) { return !p.remote; })) { localStorage.removeItem(ROLE); localStorage.removeItem(SPACE); } else { SK.setSpace(SK.space() || 'owner'); } } catch (e) { /* ignore */ } location.reload(); };
      var fg = U.$('#sk-fg', root); if (fg) fg.onclick = function () { if (!em.value.trim()) { err.textContent = 'Type your email first.'; return; } C.Cloud.reset(em.value.trim()).then(function () { err.style.color = 'inherit'; err.textContent = 'We sent you an email to reset your password.'; }, function (e) { err.style.color = ''; err.textContent = C.Cloud.friendly(e); }); };
      U.$('#sk-go', root).onclick = function () {
        var e1 = em.value.trim(), p1 = pw.value; err.style.color = ''; err.textContent = '';
        if (!e1 || !p1) { err.textContent = 'Please type your email and password.'; return; }
        var b = U.$('#sk-go', root); b.disabled = true; b.textContent = 'Please wait...';
        (up ? C.Cloud.signUp(e1, p1) : C.Cloud.signIn(e1, p1)).then(function () { return up ? C.Cloud.sendVerify().catch(function () { /* ignore */ }) : null; }).then(function () { A.skAfterAuth(up); }, function (e) { b.disabled = false; b.textContent = 'Go'; err.textContent = C.Cloud.friendly(e); });
      };
    });
  };
  A.skAfterAuth = function (justCreated) {
    C.Cloud.checkVerified().then(function (v) { if (v) A.skFetch(); else A.skVerify(justCreated); }, function (e) { A.skMessage('Could not check', C.Cloud.friendly(e), 'Try again', function () { A.skAfterAuth(); }); });
  };
  A.skMessage = function (title, text, btn, fn, extra) {
    A.screen('', '<div class="pad center" style="justify-content:center"><h2>' + U.esc(title) + '</h2><p class="mute" style="max-width:320px">' + U.esc(text) + '</p><div class="err" id="m-err"></div><button type="button" class="btn" id="m-go" style="min-width:200px;min-height:52px">' + U.esc(btn) + '</button>' + (extra || '') + '<button type="button" class="hint" id="m-out" style="text-decoration:underline;margin-top:10px">Log out</button></div>', function (r) {
      U.$('#m-go', r).onclick = fn; U.$('#m-out', r).onclick = function () { SK.leave(); };
      var re = U.$('#m-re', r); if (re) re.onclick = function () { C.Cloud.sendVerify().then(function () { U.toast('Email sent again', 2500); }, function (e) { U.$('#m-err', r).textContent = C.Cloud.friendly(e); }); };
    });
  };
  A.skVerify = function (justCreated) {
    var em = (C.Cloud.user() || {}).email || '';
    A.skMessage('Check your email', (justCreated ? 'We sent a link to ' : 'Please open the link we sent to ') + em + '. Tap it, then come back here and press Go.', 'Go', function () { A.skAfterAuth(); }, '<button type="button" class="btn ghost" id="m-re" style="margin-top:10px">Send the email again</button>');
  };
  A.skFetch = function () {
    SK.start((C.Cloud.user() || {}).email || '');
    A.screen('', '<div class="pad center" style="justify-content:center"><h2>Looking for your shops...</h2><div class="dots"><i></i><i></i><i></i></div></div>');
    C.Cloud.myGrants().then(function (gs) {
      SK.apply(gs);
      if (SK.status() !== 'ok') { A.skWaiting(); return; }
      return C.Cloud.sync(false, 'cloud').then(function () { location.reload(); });
    }, function (e) {
      var c = String(e && (e.code || e.message) || '');
      A.skMessage(/PERMISSION/.test(c) ? 'The cloud is not ready' : 'Could not look', /PERMISSION/.test(c) ? 'Ask the owner to finish the cloud setup (the rules).' : C.Cloud.friendly(e), 'Try again', function () { A.skFetch(); });
    });
  };
  A.skWaiting = function () {
    A.skMessage('No shop yet', 'The owner has not added ' + SK.email() + ' yet. Ask the owner to add this email under Team and shops, then press Check again.', 'Check again', function () { A.skFetch(); });
  };
  // Access ended or paused
  A.skBlocked = function () {
    A.skMessage('You cannot run this shop now', 'The owner has paused it or ended your access. Your records are safe with the owner. Ask the owner, then press Check again.', 'Check again', function () { A.skFetch(); });
  };

  /* ---------- the owner's side: add, pause, replace shopkeepers ---------- */
  function cached() { return jget(GR, []); }
  function bizShops() { return S.profiles().list.filter(function (p) { return p.type === 'business' && !p.remote; }); }
  function shopNames(g) { return (g.shops || []).map(function (id) { return (g.names || {})[id] || id; }).join(', ') || 'No shop yet'; }
  function card(list, state) {
    var h = '<div class="card" id="sk-card"><h3>Shopkeepers on their own phones</h3><p class="hint" style="margin:0 0 8px">Type a shopkeeper\'s email. They get a request in their bell and must say yes. Then they log in as Shopkeeper and see only the shops you give them.</p>';
    if (!C.Cloud || !C.Cloud.enabled()) return h + '<p class="hint">The cloud is not switched on in this app yet.</p></div>';
    if (!C.Cloud.signedIn()) return h + '<button class="btn block" id="sk-login">Log in to the cloud first</button></div>';
    if (state === 'err') h += '<p class="hint">Could not reach the cloud. Showing what was saved.</p>';
    h += list.length ? list.map(function (g) {
      return '<div class="list-item" style="flex-wrap:wrap"><div class="grow"><b>' + U.esc(g.name) + (g.exec ? ' <span class="pill">Executive</span>' : '') + (g.pending ? ' (waiting for their answer)' : g.ans === 'no' && !g.active ? ' (said no)' : g.active ? '' : ' (paused)') + '</b><small>' + U.esc(g.email) + '</small><small>' + U.esc(shopNames(g)) + '</small></div>' +
        (g.pending || g.ans === 'no' ? '<div class="row" style="gap:6px;margin-top:6px;width:100%"><button class="btn small ghost grow" data-skx="' + U.esc(g.email) + '">' + (g.pending ? 'Cancel request' : 'Remove') + '</button></div></div>' : '<div class="row" style="gap:6px;margin-top:6px;width:100%"><button class="btn small ghost grow" data-skp="' + U.esc(g.email) + '">' + (g.active ? 'Pause' : 'Let back in') + '</button><button class="btn small ghost grow" data-sks="' + U.esc(g.email) + '">Shops</button><button class="btn small ghost grow" data-skr="' + U.esc(g.email) + '">Replace</button><button class="btn small ghost grow" data-skx="' + U.esc(g.email) + '">Remove</button></div></div>');
    }).join('') : '<p class="hint">No shopkeepers yet.</p>';
    return h + '<button class="btn block" id="sk-add" style="margin-top:8px">+ Add a shopkeeper</button></div>';
  }
  function shopBoxes(sel) { return bizShops().map(function (p) { return '<label class="chk"><input type="checkbox" data-sh="' + p.id + '"' + (sel.indexOf(p.id) >= 0 ? ' checked' : '') + '> ' + U.esc(p.name) + '</label>'; }).join(''); }
  function namesFor(ids) { var o = {}; ids.forEach(function (id) { var p = S.profiles().list.filter(function (x) { return x.id === id; })[0]; if (p) o[id] = p.name; }); return o; }
  function save(g, done) {
    C.Cloud.saveGrant(g).then(function () { U.toast('Saved', 2000); done(); }, function (e) { U.toast(/PERMISSION/.test(String(e.code || e.message)) ? 'The cloud rules are not set up. See the guide.' : C.Cloud.friendly(e), 4000); });
  }
  function refreshList(root) {
    C.Cloud.ownerGrants().then(function (list) { jset(GR, list); var c = U.$('#sk-card', root); if (c) { c.outerHTML = card(list); wire(root, list); } }, function () { /* keep cached */ });
  }
  function find(list, email) { return list.filter(function (g) { return g.email === email; })[0]; }
  function wire(root, list) {
    var lg = U.$('#sk-login', root); if (lg) lg.onclick = function () { C.Cloud.authSheet('in'); };
    var ad = U.$('#sk-add', root); if (ad) ad.onclick = function () {
      A.sheet('<h2>Add a shopkeeper</h2>' + field('ak-n', 'Their name', 'text', 'Samson', 'maxlength="24"') + field('ak-e', 'Their email', 'email', 'samson@example.com', 'autocapitalize="off"') + '<label class="chk"><input type="checkbox" id="ak-ex"> Executive: sees all the business records and can type records too</label><p class="hint" style="margin:0">An executive gets every shop you tick. Shopkeepers only enter sales.</p><label class="f">Shops they can run</label>' + shopBoxes([]) + '<div class="err" id="ak-err"></div><button class="btn block" id="ak-go" style="margin-top:10px">Save</button>', function (b) {
        U.$('#ak-go', b).onclick = function () {
          var n = U.$('#ak-n', b).value.trim(), e = U.$('#ak-e', b).value.trim().toLowerCase(), ids = U.$$('[data-sh]', b).filter(function (x) { return x.checked; }).map(function (x) { return x.getAttribute('data-sh'); });
          if (!n || !/^\S+@\S+\.\S+$/.test(e)) { U.$('#ak-err', b).textContent = 'Type their name and a correct email.'; return; } if (!ids.length) { U.$('#ak-err', b).textContent = 'Pick at least one shop.'; return; }
          save({ email: e, name: n, shops: ids, names: namesFor(ids), paused: [], active: false, pending: true, exec: !!U.$('#ak-ex', b).checked, bizName: S.D.settings.shopName }, function () { A.closeSheet(); U.toast('Request sent. Wait for them to say yes.', 3500); refreshList(root); setTimeout(function () { A.hireEmailSheet({ email: e, name: n, bizName: S.D.settings.shopName, shopNames: ids.map(function (i) { return namesFor(ids)[i]; }).filter(Boolean) }); }, 350); });
        };
      });
    };
    U.$$('[data-skp]', root).forEach(function (b) { b.onclick = function () { var g = find(list, b.getAttribute('data-skp')); if (!g) return; g.active = !g.active; save(g, function () { refreshList(root); }); }; });
    U.$$('[data-sks]', root).forEach(function (b) { b.onclick = function () {
      var g = find(list, b.getAttribute('data-sks')); if (!g) return;
      A.sheet('<h2>Shops for ' + U.esc(g.name) + '</h2>' + shopBoxes(g.shops) + '<div class="err" id="ak-err"></div><button class="btn block" id="ak-go" style="margin-top:10px">Save</button>', function (bx) {
        U.$('#ak-go', bx).onclick = function () { var ids = U.$$('[data-sh]', bx).filter(function (x) { return x.checked; }).map(function (x) { return x.getAttribute('data-sh'); }); g.shops = ids; g.names = namesFor(ids); g.paused = (g.paused || []).filter(function (x) { return ids.indexOf(x) >= 0; }); save(g, function () { A.closeSheet(); refreshList(root); }); };
      });
    }; });
    U.$$('[data-skr]', root).forEach(function (b) { b.onclick = function () {
      var g = find(list, b.getAttribute('data-skr')); if (!g) return;
      A.sheet('<h2>Replace ' + U.esc(g.name) + '</h2><p class="mute">The old email loses access at once. Their old entries stay in the books under the old name. The new person carries on from the same records.</p>' + field('ak-n', 'New person\'s name', 'text', '', 'maxlength="24"') + field('ak-e', 'New person\'s email', 'email', '', 'autocapitalize="off"') + '<div class="err" id="ak-err"></div><button class="btn block" id="ak-go" style="margin-top:10px">Replace</button>', function (bx) {
        U.$('#ak-go', bx).onclick = function () {
          var n = U.$('#ak-n', bx).value.trim(), e = U.$('#ak-e', bx).value.trim().toLowerCase(); if (!n || !/^\S+@\S+\.\S+$/.test(e)) { U.$('#ak-err', bx).textContent = 'Type the name and a correct email.'; return; }
          var ng = { email: e, name: n, shops: g.shops, names: g.names, paused: g.paused || [], active: false, pending: true, exec: !!g.exec, bizName: g.bizName };
          C.Cloud.saveGrant(ng).then(function () { return e === g.email ? null : C.Cloud.deleteGrant(g.email); }).then(function () { A.closeSheet(); U.toast('Replaced', 2000); refreshList(root); }, function (er) { U.toast(C.Cloud.friendly(er), 4000); });
        };
      });
    }; });
    U.$$('[data-skx]', root).forEach(function (b) { b.onclick = function () { var g = find(list, b.getAttribute('data-skx')); if (!g) return; A.confirm('Remove ' + g.name + '?', 'They lose access at once. Their old entries stay in your books.', 'Remove', function () { C.Cloud.deleteGrant(g.email).then(function () { refreshList(root); }, function (e) { U.toast(C.Cloud.friendly(e), 3500); }); }, true); }; });
  }
  // pausing a whole shop also stops the cloud shopkeepers who run it
  function pauseShop(pid, paused) {
    C.Cloud.ownerGrants().then(function (list) { return Promise.all(list.filter(function (g) { return (g.shops || []).indexOf(pid) >= 0; }).map(function (g) {
      var p = (g.paused || []).filter(function (x) { return x !== pid; }); if (paused) p.push(pid); g.paused = p; return C.Cloud.saveGrant(g);
    })); }).catch(function () { /* the next try will fix it */ });
  }

  var ot = A.V.team;
  A.V.team = {
    html: function () { var h = ot.html(), i = h.indexOf('<div class="card"><h3>Owner PIN</h3>'); var c = card(cached()); return i < 0 ? h + c : h.slice(0, i) + c + h.slice(i); },
    mount: function (root) {
      ot.mount(root);
      var list = cached(); wire(root, list);
      U.$$('[data-pp]', root).forEach(function (b) { b.addEventListener('click', function () { var id = b.getAttribute('data-pp'); pauseShop(id, (S.team().pausedShops || []).indexOf(id) >= 0); }); });
      if (C.Cloud && C.Cloud.signedIn() && C.Cloud.enabled()) refreshList(root);
    }
  };

  /* ---------- the shopkeeper's own extras ---------- */
  var oh = A.V.home;
  A.V.home = {
    html: function () { return oh.html() + (SK.active() ? '<div class="gap"></div><button class="btn ghost block" id="sk-sw2">Switch space</button><div class="gap"></div><button class="btn ghost block" id="sk-out">Log out of this phone</button>' : ''); },
    mount: function (root) { oh.mount(root); var sw2 = U.$('#sk-sw2', root); if (sw2) sw2.onclick = function () { A.switchSpaceSheet(); }; var o = U.$('#sk-out', root); if (o) o.onclick = function () { A.confirm('Log out?', 'Your shops are taken off this phone. They stay safe with the owner. Log in again any time.', 'Log out', function () { SK.leave(); }); }; }
  };

  /* ---------- Money messages on a shopkeeper's phone: wait in a private inbox, tag, then go to a shop ---------- */
  var RULEK = 'chil.sk.rules';
  function rules() { return jget(RULEK, {}); }
  function rk(r) { return r.dir + '|' + U.key(r.name); }
  SK.shops = function () { return S.profiles().list; };
  function intoShop(shop, fn) { return shop === S.profiles().active ? fn() : S.peek(shop, fn); }
  A.intakeMerge = function (records) {
    var P = C.Parser;
    if (!SK.active()) return P.mergeNew(S.D.tx, records);
    var have = S.inbox().slice();
    S.profiles().list.forEach(function (p) { have = have.concat(p.id === S.profiles().active ? S.D.tx : S.peek(p.id, function () { return S.D.tx.slice(); })); });
    var ms = P.mergeNew(have, records); ms.all = null; return ms;
  };
  SK.route = function (r, conf, tag, shop) {
    var inbox = S.inbox(), i = -1;
    inbox.forEach(function (x, k) { if (x.code === r.code) i = k; });
    var who = SK.name() || 'Shopkeeper';
    if (conf === 'notbiz') {
      if (r.dir === 'in' && shop) intoShop(shop, function () { var o = S.D.ops; o.alerts = o.alerts || []; o.alerts.push({ id: U.uid(), type: 'flag', name: r.name || 'Someone', amount: r.amount, date: r.date, by: who, at: Date.now(), seen: false }); S.commit('ops'); });
      if (i >= 0) { inbox[i].conf = 'notbiz'; S.setInbox(inbox); }
      return;
    }
    var rec = JSON.parse(JSON.stringify(r)); delete rec.conf; rec.by = who;
    intoShop(shop, function () { S.D.tx.push(rec); C.Ops.confirm(rec, conf, tag); });
    if (i >= 0) { inbox.splice(i, 1); S.setInbox(inbox); }
  };
  A.intakeSave = function (added) {
    var list = added.filter(function (r) { return r.dir === 'in' || r.dir === 'out'; });
    S.setInbox(S.inbox().concat(list));
    var ru = rules(), n = 0, ids = SK.shops().map(function (x) { return x.id; });
    list.forEach(function (r) { var x = ru[rk(r)]; if (x && ids.indexOf(x.shop) >= 0) { SK.route(r, x.conf, x.tag, x.shop); n++; } });
    return n;
  };
  function waiting() { return S.inbox().filter(function (r) { return !r.conf; }).sort(function (a, b) { return (b.ts || '') < (a.ts || '') ? -1 : 1; }); }
  A.skTag = function (list) {
    var r = list[0], inn = r.dir === 'in', many = list.length > 1, shops = SK.shops(), always = false, cur = null, tg = null;
    var opts = inn ? [['sale', 'A sale', 'A customer paid'], ['debt', 'Paid an old debt', 'Credit they owed'], ['notbiz', 'Not business', 'Not for the shop. The owner is shown it.']]
      : [['expense', 'A shop cost', 'Rent, transport, wages…'], ['stock', 'Stock I bought', 'For the shop'], ['notbiz', 'Not business', 'My own. Private, nobody sees it.']];
    var tot = list.reduce(function (t, x) { return t + x.amount; }, 0);
    A.sheet('<h2>' + (many ? list.length + ' payments' : U.esc(r.name)) + '</h2><p class="mute">' + (inn ? 'Received' : 'Sent') + ' KSh ' + U.money2(tot) + '</p>' +
      (many ? '' : '<label class="always"><input type="checkbox" id="al"> <span>Always do this for <b>' + U.esc(r.name) + '</b></span></label>') +
      '<div class="picks" id="sk-pk">' + opts.map(function (o) { return '<button class="pick" data-o="' + o[0] + '"><b>' + o[1] + '</b><small>' + o[2] + '</small></button>'; }).join('') + '</div>' +
      '<div id="cats" class="hide"><label class="f">Which shop cost?</label><div class="chips" id="cats-c"></div></div>', function (b) {
      function finish(shop) {
        list.forEach(function (x) { SK.route(x, cur, tg, shop); });
        if (!many && always) { var ru = rules(); ru[rk(r)] = { conf: cur, tag: tg, shop: shop }; jset(RULEK, ru); }
        A.closeSheet(); A.shell(); A.refresh(); U.toast(many ? list.length + ' payments tagged' : 'Saved');
      }
      function after() {
        if (cur === 'notbiz' && !inn) { finish(null); return; }
        if (shops.length < 2) { finish(shops[0] && shops[0].id); return; }
        b.innerHTML = '<h2>Which shop?</h2>' + (cur === 'notbiz' ? '<p class="mute">The owner will see that KSh ' + U.money2(tot) + ' received was marked Not business.</p>' : '') +
          shops.map(function (s) { return '<button class="menu-it" data-sh="' + s.id + '"><span class="grow"><b>' + U.esc(s.name) + '</b></span><span class="chev">›</span></button>'; }).join('');
        U.$$('[data-sh]', b).forEach(function (x) { x.onclick = function () { finish(x.getAttribute('data-sh')); }; });
      }
      U.$$('[data-o]', b).forEach(function (x) {
        x.onclick = function () {
          always = !!(U.$('#al', b) && U.$('#al', b).checked); cur = x.getAttribute('data-o');
          if (cur === 'expense') {
            U.$('#cats-c', b).innerHTML = C.Ops.EXP_CATS.map(function (c) { return '<button class="chip" data-c="' + c + '">' + c + '</button>'; }).join('');
            U.$('#cats', b).classList.remove('hide');
            U.$$('[data-c]', b).forEach(function (y) { y.onclick = function () { tg = y.getAttribute('data-c'); after(); }; });
          } else after();
        };
      });
    });
  };
  var om = A.V.money, sel = {};
  A.V.money = {
    html: function () {
      if (!SK.active()) return om.html();
      var w = waiting(), h = '<h1 class="page-title">Money</h1><p class="sub">Messages read on this phone wait here, only you can see them. Tag each one, then it goes to its shop. Money received and marked Not business is shown to the owner.</p>' +
        '<button class="btn block" id="sm-add">Add messages</button><div class="gap"></div>';
      if (!w.length) return h + '<div class="empty"><b>Nothing waiting</b>New money messages show here.</div>';
      h += '<div class="row"><button class="btn small" id="sm-tag">Tag</button><button class="btn small ghost" id="sm-rest">Tag the rest</button></div><div class="gap"></div>';
      return h + w.map(function (r) { return '<div class="list-item"><label class="chk"><input type="checkbox" data-k="' + U.esc(r.code) + '"' + (sel[r.code] ? ' checked' : '') + '></label><div class="grow"><b>' + U.esc(r.name || '') + '</b><small>' + U.fmtDay(r.date) + ' ' + U.time12(r.time) + '</small></div><b class="num ' + (r.dir === 'in' ? 'pos' : 'neg') + '">' + (r.dir === 'in' ? '+' : '-') + U.money2(r.amount) + '</b></div>'; }).join('');
    },
    mount: function (root) {
      if (!SK.active()) { if (om.mount) om.mount(root); return; }
      var add = U.$('#sm-add', root); if (add) add.onclick = function () { A.V.add.open(); };
      U.$$('[data-k]', root).forEach(function (c) { c.onchange = function () { sel[c.getAttribute('data-k')] = c.checked; }; });
      function go(l) {
        if (!l.length) { U.toast('Tick the payments first'); return; }
        var ins = l.filter(function (x) { return x.dir === 'in'; }), outs = l.filter(function (x) { return x.dir === 'out'; });
        sel = {};
        if (ins.length && outs.length) { A.sheet('<h2>Which first?</h2><button class="btn block" id="a1">Money received (' + ins.length + ')</button><div class="gap"></div><button class="btn block ghost" id="a2">Money sent (' + outs.length + ')</button>', function (b) { U.$('#a1', b).onclick = function () { A.closeSheet(); setTimeout(function () { A.skTag(ins); }, 250); }; U.$('#a2', b).onclick = function () { A.closeSheet(); setTimeout(function () { A.skTag(outs); }, 250); }; }); }
        else A.skTag(l);
      }
      var t = U.$('#sm-tag', root); if (t) t.onclick = function () { go(waiting().filter(function (r) { return sel[r.code]; })); };
      var rs = U.$('#sm-rest', root); if (rs) rs.onclick = function () { go(waiting()); };
    }
  };
})();
