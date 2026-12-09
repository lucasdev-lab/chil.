/* Chil cloud: optional login + backup + sync to your Firebase project, over plain web requests (no libraries).
   Chil still works fully offline. When online and logged in, changed records are copied up and other phones get them. */
(function () {
  var C = window.Chil, U = C.U, S = C.Store, A = C.A, CFG = window.CHIL_CONFIG || {};
  var AUTH = 'chil.cloud', TS = 'chil.cloud.ts', SY = 'chil.cloud.sy', RH = 'chil.cloud.rh', CHUNK = 200000;
  var busy = false, timer = null, last = { at: 0, msg: '' };

  function fb() { var f = CFG.FIREBASE || {}; return f.apiKey && f.projectId ? f : null; }
  function get(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function put(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } }
  function auth() { return get(AUTH, null); }
  var Cloud = C.Cloud = { enabled: function () { return !!fb(); }, user: function () { var a = auth(); return a ? { uid: a.uid, email: a.email } : null; }, lastSync: function () { return last; } };

  function post(url, body, form) {
    return fetch(url, { method: 'POST', headers: { 'Content-Type': form ? 'application/x-www-form-urlencoded' : 'application/json' }, body: form ? body : JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) { var e = new Error((j.error && j.error.message) || 'ERROR'); e.code = (j.error && j.error.message) || ''; throw e; } return j; }); });
  }
  function save(j, email) {
    var a = { uid: j.localId || j.user_id, email: email || (auth() || {}).email, idToken: j.idToken || j.id_token, refreshToken: j.refreshToken || j.refresh_token, exp: Date.now() + ((+j.expiresIn || +j.expires_in || 3600) - 120) * 1000 };
    put(AUTH, a); return a;
  }
  function friendly(e) {
    var c = String(e && e.code || e && e.message || '');
    if (/EMAIL_EXISTS/.test(c)) return 'This email already has an account. Tap Log in instead.';
    if (/INVALID_LOGIN|INVALID_PASSWORD|EMAIL_NOT_FOUND|INVALID_CREDENTIAL/.test(c)) return 'Wrong email or password.';
    if (/WEAK_PASSWORD/.test(c)) return 'Use a password with at least 6 characters.';
    if (/INVALID_EMAIL|MISSING_EMAIL/.test(c)) return 'Please type a correct email.';
    if (/TOO_MANY/.test(c)) return 'Too many tries. Wait a few minutes and try again.';
    if (/Failed to fetch|NetworkError|Load failed/i.test(c)) return 'No internet. Try again when you are online.';
    return 'Something went wrong. Please try again.';
  }
  Cloud.signUp = function (email, pw) { var f = fb(); return post('https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=' + f.apiKey, { email: email, password: pw, returnSecureToken: true }).then(function (j) { return save(j, email); }); };
  Cloud.signIn = function (email, pw) { var f = fb(); return post('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' + f.apiKey, { email: email, password: pw, returnSecureToken: true }).then(function (j) { return save(j, email); }); };
  Cloud.reset = function (email) { var f = fb(); return post('https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=' + f.apiKey, { requestType: 'PASSWORD_RESET', email: email }); };
  Cloud.signOut = function () { try { localStorage.removeItem(AUTH); localStorage.removeItem(SY); localStorage.removeItem(RH); localStorage.removeItem('chil.cloud.init'); } catch (e) { /* ignore */ } };
  function token() {
    var a = auth(); if (!a) return Promise.reject(new Error('NOT_SIGNED_IN'));
    if (Date.now() < a.exp) return Promise.resolve(a);
    return post('https://securetoken.googleapis.com/v1/token?key=' + fb().apiKey, 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(a.refreshToken), true).then(function (j) { return save(j, a.email); });
  }

  /* ---- Firestore (REST) ---- */
  function base(a) { return 'https://firestore.googleapis.com/v1/projects/' + fb().projectId + '/databases/(default)/documents/users/' + a.uid + '/data'; }
  function fs(a, method, path, body) {
    return fetch(base(a) + path, { method: method, headers: { 'Authorization': 'Bearer ' + a.idToken, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { if (r.status === 404 && method !== 'PATCH') return null; return r.json().then(function (j) { if (!r.ok) { var e = new Error((j.error && j.error.message) || 'ERROR'); e.code = (j.error && j.error.status) || ''; throw e; } return j; }, function () { return {}; }); });
  }
  function listRemote(a) {
    var out = {}, tok = '';
    function page() {
      return fs(a, 'GET', '?pageSize=300&mask.fieldPaths=t&mask.fieldPaths=n&mask.fieldPaths=i' + (tok ? '&pageToken=' + encodeURIComponent(tok) : '')).then(function (j) {
        ((j && j.documents) || []).forEach(function (d) {
          var id = d.name.split('/').pop(), m = /^(.*)__(\d+)$/.exec(id); if (!m) return;
          var f = d.fields || {}, t = +((f.t || {}).integerValue || 0), n = +((f.n || {}).integerValue || 1), o = out[m[1]] || (out[m[1]] = { t: 0, n: n, docs: {} });
          o.docs[m[2]] = t; o.n = Math.max(o.n, n); o.t = Math.max(o.t, t);
        });
        tok = (j && j.nextPageToken) || ''; return tok ? page() : out;
      });
    }
    return page();
  }
  function pushItem(a, id, raw, t, remoteInfo) {
    var parts = []; for (var i = 0; i < raw.length; i += CHUNK) parts.push(raw.slice(i, i + CHUNK)); if (!parts.length) parts.push('');
    var seq = Promise.resolve();
    parts.forEach(function (p, i) { seq = seq.then(function () { return fs(a, 'PATCH', '/' + id + '__' + i, { fields: { v: { stringValue: p }, t: { integerValue: String(t) }, n: { integerValue: String(parts.length) }, i: { integerValue: String(i) } } }); }); });
    seq = seq.then(function () {
      var extra = remoteInfo ? Object.keys(remoteInfo.docs).filter(function (k) { return +k >= parts.length; }) : [];
      return Promise.all(extra.map(function (k) { return fs(a, 'DELETE', '/' + id + '__' + k); }));
    });
    return seq;
  }
  function pullItem(a, id, info) {
    var ks = Object.keys(info.docs).sort(function (x, y) { return x - y; }), parts = [], t0 = info.t;
    return Promise.all(ks.map(function (k) { return fs(a, 'GET', '/' + id + '__' + k); })).then(function (docs) {
      var ok = docs.length === info.n && docs.every(function (d) { return d && +((d.fields.t || {}).integerValue) === t0; });
      if (!ok) return null;
      docs.forEach(function (d, i) { parts[i] = (d.fields.v || {}).stringValue || ''; }); return parts.join('');
    });
  }

  /* ---- what is on this phone ---- */
  function profIds() { return S.profiles().list.map(function (p) { return p.id; }); }
  function regSig(raw) { try { var o = JSON.parse(raw) || {}; return JSON.stringify([o.list || [], o.team || null]); } catch (e) { return raw; } }
  function localItems() {
    var items = [], ts = get(TS, {});
    var reg = ''; try { reg = localStorage.getItem(S.regKey) || ''; } catch (e) { reg = ''; }
    if (reg) { var changed = get(RH, '') !== regSig(reg); items.push({ id: 'reg__profiles', raw: reg, lt: changed ? (ts['reg'] || Date.now()) : (ts['reg'] || 0), reg: true }); }
    profIds().forEach(function (pid) {
      S.keyNames().forEach(function (k) {
        var raw = null; try { raw = localStorage.getItem(S.rawKey(k, pid)); } catch (e) { raw = null; }
        if (raw != null) items.push({ id: pid + '__' + k, raw: raw, lt: ts[pid + '__' + k] || 0, pid: pid, key: k });
      });
    });
    return items;
  }
  function hasData() { try { return (S.D.tx && S.D.tx.length > 0) || !!(S.D.settings && S.D.settings.shopName); } catch (e) { return false; } }
  function mark(id) { var ts = get(TS, {}); ts[id] = Date.now(); put(TS, ts); }
  var origCommit = S.commit;
  S.commit = function () {
    var r = origCommit.apply(S, arguments), ks = arguments.length ? Array.prototype.slice.call(arguments) : S.keyNames(), pid = S.profiles().active;
    ks.forEach(function (k) { mark(pid + '__' + k); });
    Cloud.schedule(); return r;
  };
  ['addProfile', 'deleteProfile', 'setProfileName', 'setProfileType', 'setTeam'].forEach(function (fn) {
    var o = S[fn]; if (!o) return;
    S[fn] = function () { var r = o.apply(S, arguments); mark('reg'); Cloud.schedule(); return r; };
  });

  /* ---- sync ---- */
  Cloud.schedule = function () {
    if (!auth() || !fb()) return; clearTimeout(timer);
    timer = setTimeout(function () { Cloud.sync(false); }, 8000);
  };
  function setStatus(m) { last = { at: Date.now(), msg: m }; }
  // mode 'auto' decides by time; 'cloud' = take everything from the cloud; 'phone' = send everything from this phone
  Cloud.sync = function (manual, force) {
    if (busy || !auth() || !fb()) return Promise.resolve(null);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) { if (manual) U.toast('No internet. Chil will sync when you are online.', 3500); return Promise.resolve(null); }
    busy = true;
    return token().then(function (a) {
      return listRemote(a).then(function (remote) {
        var items = localItems(), synced = get(SY, {}), pulled = 0, pushed = 0, seq = Promise.resolve(), ts = get(TS, {});
        var firstTime = !get('chil.cloud.init', false);
        if (firstTime && !force) {
          var hasRemote = Object.keys(remote).length > 0;
          if (hasRemote && hasData()) { busy = false; return { ask: true }; }
          force = hasRemote ? 'cloud' : 'phone';
        }
        function doPull(id) {
          return pullItem(a, id, remote[id]).then(function (raw) {
            if (raw == null) return;
            var m = /^(.*?)__(.*)$/.exec(id), pid = m[1], key = m[2];
            if (pid === 'reg') { try { var ro = JSON.parse(raw); ro.active = S.profiles().active; if (!ro.list.some(function (x) { return x.id === ro.active; })) ro.active = ro.list[0].id; raw = JSON.stringify(ro); } catch (e) { return; } }
            try { localStorage.setItem(pid === 'reg' ? S.regKey : S.rawKey(key, pid), raw); } catch (e) { return; }
            synced[id] = remote[id].t; ts[id === 'reg__profiles' ? 'reg' : id] = remote[id].t; pulled++;
            if (id === 'reg__profiles') put(RH, regSig(raw));
          });
        }
        function doPush(it) {
          var t = Date.now();
          return pushItem(a, it.id, it.raw, t, remote[it.id]).then(function () {
            synced[it.id] = t; ts[it.reg ? 'reg' : it.id] = t; pushed++; if (it.reg) put(RH, regSig(it.raw));
          });
        }
        // both phone and cloud changed since the last sync: join the two, never overwrite
        function doMerge(it) {
          return pullItem(a, it.id, remote[it.id]).then(function (rraw) {
            var merged = rraw == null ? null : S.mergeKeyRaw(it.key, it.raw, rraw);
            if (merged == null) { return it.lt >= remote[it.id].t ? doPush(it) : doPull(it.id); }
            try { localStorage.setItem(S.rawKey(it.key, it.pid), merged); } catch (e) { return; }
            pulled++; return doPush({ id: it.id, raw: merged, reg: false });
          });
        }
        // registry first, so pulled accounts exist before their data
        var ordered = items.slice().sort(function (x, y) { return (y.reg ? 1 : 0) - (x.reg ? 1 : 0); });
        var seen = {};
        ordered.forEach(function (it) {
          seen[it.id] = 1;
          var info = remote[it.id], rt = info ? info.t : 0, sy = synced[it.id] || 0, lt = it.lt;
          if (force === 'cloud') { if (info) seq = seq.then(function () { return doPull(it.id); }); else if (lt > sy) seq = seq.then(function () { return doPush(it); }); }
          else if (force === 'phone') seq = seq.then(function () { return doPush(it); });
          else if (!info && !sy) seq = seq.then(function () { return doPush(it); });
          else if (lt > sy && rt > sy && !it.reg && it.key && S.mergeKeyRaw) seq = seq.then(function () { return doMerge(it); });
          else if (lt > sy && lt >= rt) seq = seq.then(function () { return doPush(it); });
          else if (rt > sy && rt > lt) seq = seq.then(function () { return doPull(it.id); });
        });
        Object.keys(remote).forEach(function (id) { if (!seen[id] && force !== 'phone') seq = seq.then(function () { return doPull(id); }); });
        return seq.then(function () {
          put(SY, synced); put(TS, ts); try { localStorage.setItem('chil.cloud.init', '1'); } catch (e) { /* ignore */ }
          setStatus(pulled || pushed ? 'Synced' : 'Up to date'); busy = false;
          if (manual) U.toast(pulled ? 'Records updated from the cloud' : pushed ? 'Saved to the cloud' : 'Everything is up to date', 3000);
          if (pulled) { setTimeout(function () { if (U.$('#sheet.open')) { try { sessionStorage.setItem('chil.reloadSoon', '1'); } catch (e) { /* ignore */ } } else location.reload(); }, 900); }
          return { pulled: pulled, pushed: pushed };
        });
      });
    }).catch(function (e) {
      busy = false; var c = String(e && (e.code || e.message) || '');
      if (/INVALID_REFRESH|TOKEN_EXPIRED|USER_NOT_FOUND|USER_DISABLED|NOT_SIGNED_IN|UNAUTHENTICATED/.test(c)) { Cloud.signOut(); setStatus('Please log in again'); if (manual) U.toast('Please log in again', 3500); }
      else { setStatus(/PERMISSION_DENIED/.test(c) ? 'Cloud rules are not set up' : 'Could not sync'); if (manual) U.toast(/PERMISSION_DENIED/.test(c) ? 'The cloud rules are not set up. See the guide.' : friendly(e), 4000); }
      return null;
    });
  };

  /* ---- screens ---- */
  function authSheet(mode) {
    var up = mode === 'up';
    A.sheet('<h2>' + (up ? 'Create your Chil account' : 'Log in to Chil') + '</h2><p class="mute">Your records are copied to the cloud so you can restore them on a new phone. Chil still works with no internet.</p>' +
      '<label class="f">Email</label><input class="in" id="cl-em" type="email" autocomplete="email" placeholder="you@example.com"><label class="f">Password</label><input class="in" id="cl-pw" type="password" autocomplete="' + (up ? 'new-password' : 'current-password') + '" placeholder="At least 6 characters">' +
      '<div class="err" id="cl-err"></div><button class="btn green block" id="cl-go">' + (up ? 'Create account' : 'Log in') + '</button><div class="gap"></div>' +
      '<button class="btn ghost block" id="cl-sw">' + (up ? 'I already have an account' : 'Create a new account') + '</button>' + (up ? '' : '<div class="gap"></div><button class="btn ghost block" id="cl-fg">I forgot my password</button>') +
      '<p class="hint">Your records are stored on Google Firebase servers. Only you can open them.</p>', function (b) {
      var err = U.$('#cl-err', b);
      U.$('#cl-sw', b).onclick = function () { authSheet(up ? 'in' : 'up'); };
      var fg = U.$('#cl-fg', b); if (fg) fg.onclick = function () { var em = U.$('#cl-em', b).value.trim(); if (!em) { err.textContent = 'Type your email first.'; return; } Cloud.reset(em).then(function () { err.style.color = 'inherit'; err.textContent = 'We sent a reset link to ' + em + '.'; }, function (e) { err.textContent = friendly(e); }); };
      U.$('#cl-go', b).onclick = function () {
        var em = U.$('#cl-em', b).value.trim(), pw = U.$('#cl-pw', b).value; err.textContent = '';
        if (!em || !pw) { err.textContent = 'Please type your email and password.'; return; }
        var btn = U.$('#cl-go', b); btn.disabled = true; btn.textContent = 'Please wait...';
        (up ? Cloud.signUp(em, pw) : Cloud.signIn(em, pw)).then(function () { A.closeSheet(); return firstSync(); }, function (e) { btn.disabled = false; btn.textContent = up ? 'Create account' : 'Log in'; err.textContent = friendly(e); });
      };
    });
  }
  function firstSync() {
    return Cloud.sync(true).then(function (r) {
      if (r && r.ask) {
        A.sheet('<h2>You already have records on both</h2><p class="mute">The cloud has records from another phone, and this phone has records too. Which should Chil keep?</p><button class="btn green block" id="cl-c">Use the cloud records (replaces this phone)</button><div class="gap"></div><button class="btn ghost block" id="cl-p">Keep this phone (replaces the cloud)</button>', function (b) {
          U.$('#cl-c', b).onclick = function () { A.closeSheet(); Cloud.sync(true, 'cloud'); };
          U.$('#cl-p', b).onclick = function () { A.closeSheet(); Cloud.sync(true, 'phone'); };
        });
      } else if (A.st && A.st.tab === 'more') A.refresh();
      return r;
    });
  }
  Cloud.authSheet = authSheet;

  var origHtml = A.V.more.html, origMount = A.V.more.mount;
  A.V.more.html = function () {
    var h = origHtml(); if (!fb()) return h;
    var u = Cloud.user(), i = h.indexOf('<div class="card"><h3>Updates</h3>'), card;
    if (!u) card = '<div class="card" id="cl-card"><h3>Cloud backup</h3><p class="mute" style="margin:0 0 8px">Log in to copy your records to the cloud and restore them on a new phone. Chil still works with no internet.</p><div class="row"><button class="btn grow" id="cl-in">Log in</button><button class="btn ghost grow" id="cl-up">Create account</button></div></div>';
    else card = '<div class="card" id="cl-card"><h3>Cloud backup</h3><div class="list-item"><div class="grow"><b>' + U.esc(u.email) + '</b><small id="cl-st">' + U.esc(last.msg || 'Logged in') + '</small></div></div><div class="row"><button class="btn grow" id="cl-now">Sync now</button><button class="btn ghost grow" id="cl-out">Log out</button></div></div>';
    return i < 0 ? h + card : h.slice(0, i) + card + h.slice(i);
  };
  A.V.more.mount = function (root) {
    origMount(root);
    var a = U.$('#cl-in', root); if (a) a.onclick = function () { authSheet('in'); };
    a = U.$('#cl-up', root); if (a) a.onclick = function () { authSheet('up'); };
    a = U.$('#cl-now', root); if (a) a.onclick = function () { Cloud.sync(true).then(function () { if (A.st.tab === 'more') A.refresh(); }); };
    a = U.$('#cl-out', root); if (a) a.onclick = function () { A.confirm('Log out?', 'Your records stay on this phone. They just stop syncing until you log in again.', 'Log out', function () { Cloud.signOut(); A.refresh(); }); };
  };

  // sync at start, when the app comes back, and when the internet returns
  setTimeout(function () { Cloud.sync(false); }, 6000);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) return;
    try { if (sessionStorage.getItem('chil.reloadSoon')) { sessionStorage.removeItem('chil.reloadSoon'); location.reload(); return; } } catch (e) { /* ignore */ }
    setTimeout(function () { Cloud.sync(false); }, 1500);
  });
  window.addEventListener('online', function () { Cloud.schedule(); });
})();
