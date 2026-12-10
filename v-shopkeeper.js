/* Chil Business: shopkeepers on their own phones. The owner types a shopkeeper's email; the shopkeeper logs in with it and runs only the shops the owner chose.
   Also: the big PIN pad with a Go button. */
(function () {
  var C = window.Chil, U = C.U, S = C.Store, A = C.A;
  var KEY = 'chil.sk', ROLE = 'chil.role', GR = 'chil.grants';
  function jget(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function jset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } }

  /* ---------- the PIN pad (big buttons, a Go button you press yourself) ---------- */
  A.pinPad = function (o) {
    var pin = '';
    A.screen('', '<div class="pad center" style="justify-content:center">' + (o.logo ? C.Logo.icon(64) : '') + '<h2 style="margin-top:10px">' + U.esc(o.title) + '</h2><p class="mute">' + U.esc(o.sub || 'Type your 4 digit PIN') + '</p>' +
      '<div class="pin-dots" id="pd"><i></i><i></i><i></i><i></i></div><div class="err" id="pin-err" style="min-height:22px"></div>' +
      '<div class="keypad big">' + ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map(function (k) { return k === '' ? '<span></span>' : '<button type="button" data-k="' + k + '" aria-label="' + (k === '⌫' ? 'Delete' : k) + '">' + k + '</button>'; }).join('') + '</div>' +
      '<button type="button" class="btn block pin-go" id="pin-go" disabled>Go</button>' +
      (o.back ? '<button type="button" class="hint" id="pin-back" style="text-decoration:underline;margin-top:6px">' + U.esc(o.back.label) + '</button>' : '') + (o.extra || '') + '</div>', function (root) {
      var dots = U.$$('#pd i', root), go = U.$('#pin-go', root), err = U.$('#pin-err', root), busy = false;
      function paint() { dots.forEach(function (d, i) { d.classList.toggle('on', i < pin.length); }); go.disabled = pin.length < 4; }
      U.$$('[data-k]', root).forEach(function (b) {
        b.onclick = function () {
          if (busy) return; err.textContent = '';
          var k = b.getAttribute('data-k'); if (k === '⌫') pin = pin.slice(0, -1); else if (pin.length < 4) pin += k;
          try { if (navigator.vibrate) navigator.vibrate(8); } catch (e) { /* ignore */ }
          paint();
        };
      });
      go.onclick = function () {
        if (pin.length < 4 || busy) return; busy = true; go.textContent = 'Checking...';
        Promise.resolve(o.submit(pin)).then(function (res) {
          busy = false; go.textContent = 'Go'; if (res === true) return;
          pin = ''; paint(); err.textContent = typeof res === 'string' ? res : 'Wrong PIN. Try again.';
        });
      };
      if (o.back) U.$('#pin-back', root).onclick = o.back.fn;
      if (o.mount) o.mount(root);
    });
  };

  /* ---------- shopkeeper state on this phone ---------- */
  function load() { return jget(KEY, null); }
  var SK = C.SK = {
    active: function () { var s = load(); return !!(s && s.on); },
    blocked: function () { var s = load(); return !!(s && s.blocked); },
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
    start: function (email) { jset(KEY, { on: true, email: String(email).toLowerCase(), shops: [], blocked: false, everJoined: false, name: '' }); try { localStorage.setItem(ROLE, 'shopkeeper'); } catch (e) { /* ignore */ } },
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
      s.shops = next; s.name = name || s.name; if (next.length) s.everJoined = true;
      s.blocked = !next.length && s.everJoined;
      jset(KEY, s);
      if (changed) { try { S.init(); } catch (e) { /* ignore */ } }
      return changed;
    },
    leave: function () {
      var s = load() || {};
      (s.shops || []).forEach(function (x) { S.dropProfile(x.local); });
      try { localStorage.removeItem(KEY); localStorage.removeItem(ROLE); } catch (e) { /* ignore */ }
      C.Cloud.signOut(); location.reload();
    }
  };

  /* ---------- who are you? (first time on a phone) ---------- */
  SK.needRole = function () {
    var r = null; try { r = localStorage.getItem(ROLE); } catch (e) { r = null; }
    if (r) return false;
    return !(S.D.settings && S.D.settings.setupDone) && !S.D.tx.length;
  };
  A.roleScreen = function (ownerNext) {
    A.screen('', '<div class="pad center" style="justify-content:center">' + C.Logo.icon(64) + '<h2 style="margin-top:14px">How will you use Chil?</h2><div style="width:100%;max-width:340px;margin-top:6px">' +
      '<button class="menu-it" data-r="owner"><span class="grow"><b>I am the Owner</b><small>I own the business</small></span><span class="chev">›</span></button>' +
      '<button class="menu-it" data-r="shopkeeper"><span class="grow"><b>I am a Shopkeeper</b><small>The owner added my email</small></span><span class="chev">›</span></button></div></div>', function (root) {
      U.$$('[data-r]', root).forEach(function (b) { b.onclick = function () { var r = b.getAttribute('data-r'); if (r === 'owner') { try { localStorage.setItem(ROLE, 'owner'); } catch (e) { /* ignore */ } ownerNext(); } else A.skLogin('in'); }; });
    });
  };

  /* ---------- shopkeeper log in ---------- */
  function field(id, label, type, ph, extra) { return '<label class="f">' + label + '</label><input class="in" id="' + id + '" type="' + type + '" ' + (extra || '') + ' placeholder="' + (ph || '') + '">'; }
  A.skLogin = function (mode) {
    var up = mode === 'up';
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
      U.$('#sk-back', root).onclick = function () { try { localStorage.removeItem(ROLE); } catch (e) { /* ignore */ } location.reload(); };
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
    var h = '<div class="card" id="sk-card"><h3>Shopkeepers on their own phones</h3><p class="hint" style="margin:0 0 8px">Type a shopkeeper\'s email. They choose "I am a Shopkeeper" on their phone, log in with it, and see only the shops you give them.</p>';
    if (!C.Cloud || !C.Cloud.enabled()) return h + '<p class="hint">The cloud is not switched on in this app yet.</p></div>';
    if (!C.Cloud.signedIn()) return h + '<button class="btn block" id="sk-login">Log in to the cloud first</button></div>';
    if (state === 'err') h += '<p class="hint">Could not reach the cloud. Showing what was saved.</p>';
    h += list.length ? list.map(function (g) {
      return '<div class="list-item" style="flex-wrap:wrap"><div class="grow"><b>' + U.esc(g.name) + (g.active ? '' : ' (paused)') + '</b><small>' + U.esc(g.email) + '</small><small>' + U.esc(shopNames(g)) + '</small></div>' +
        '<div class="row" style="gap:6px;margin-top:6px;width:100%"><button class="btn small ghost grow" data-skp="' + U.esc(g.email) + '">' + (g.active ? 'Pause' : 'Let back in') + '</button><button class="btn small ghost grow" data-sks="' + U.esc(g.email) + '">Shops</button><button class="btn small ghost grow" data-skr="' + U.esc(g.email) + '">Replace</button><button class="btn small ghost grow" data-skx="' + U.esc(g.email) + '">Remove</button></div></div>';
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
      A.sheet('<h2>Add a shopkeeper</h2>' + field('ak-n', 'Their name', 'text', 'Samson', 'maxlength="24"') + field('ak-e', 'Their email', 'email', 'samson@example.com', 'autocapitalize="off"') + '<label class="f">Shops they can run</label>' + shopBoxes([]) + '<div class="err" id="ak-err"></div><button class="btn block" id="ak-go" style="margin-top:10px">Save</button>', function (b) {
        U.$('#ak-go', b).onclick = function () {
          var n = U.$('#ak-n', b).value.trim(), e = U.$('#ak-e', b).value.trim().toLowerCase(), ids = U.$$('[data-sh]', b).filter(function (x) { return x.checked; }).map(function (x) { return x.getAttribute('data-sh'); });
          if (!n || !/^\S+@\S+\.\S+$/.test(e)) { U.$('#ak-err', b).textContent = 'Type their name and a correct email.'; return; } if (!ids.length) { U.$('#ak-err', b).textContent = 'Pick at least one shop.'; return; }
          save({ email: e, name: n, shops: ids, names: namesFor(ids), paused: [], active: true, bizName: S.D.settings.shopName }, function () { A.closeSheet(); refreshList(root); });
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
          var ng = { email: e, name: n, shops: g.shops, names: g.names, paused: g.paused || [], active: true, bizName: g.bizName };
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
    html: function () { return oh.html() + (SK.active() ? '<div class="gap"></div><button class="btn ghost block" id="sk-out">Log out of this phone</button>' : ''); },
    mount: function (root) { oh.mount(root); var o = U.$('#sk-out', root); if (o) o.onclick = function () { A.confirm('Log out?', 'Your shops are taken off this phone. They stay safe with the owner. Log in again any time.', 'Log out', function () { SK.leave(); }); }; }
  };
})();
