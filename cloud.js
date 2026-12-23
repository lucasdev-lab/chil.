/* Chil cloud: optional login + backup + sync to your Firebase project, over plain web requests (no libraries).
   Chil still works fully offline. When online and logged in, changed records are copied up and other phones get them. */
(function () {
  var C = window.Chil, U = C.U, S = C.Store, A = C.A, CFG = window.CHIL_CONFIG || {};
  var AUTH = 'chil.cloud', TS = 'chil.cloud.ts', SY = 'chil.cloud.sy', RH = 'chil.cloud.rh', CHUNK = 200000;
  var busy = false, timer = null, last = { at: 0, msg: '' };

  function fb() { var f = CFG.FIREBASE || {}; return f.apiKey && f.projectId ? f : null; }
  function get(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function put(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } }
  function AK() { return C.SK && (C.SK.logging || (C.SK.active && C.SK.active())) ? AUTH + '.sk' : AUTH; }
  function auth() { return get(AK(), null); }
  var Cloud = C.Cloud = { enabled: function () { return !!fb(); }, user: function () { var a = auth(); return a ? { uid: a.uid, email: a.email } : null; }, lastSync: function () { return last; } };

  function post(url, body, form) {
    var ctl = (typeof AbortController !== 'undefined') ? new AbortController() : null, tm = ctl ? setTimeout(function () { try { ctl.abort(); } catch (e) { /* ignore */ } }, 20000) : 0;
    return fetch(url, { method: 'POST', headers: { 'Content-Type': form ? 'application/x-www-form-urlencoded' : 'application/json' }, body: form ? body : JSON.stringify(body), signal: ctl ? ctl.signal : undefined })
      .then(function (r) { clearTimeout(tm); return r.json().then(function (j) { if (!r.ok) { var e = new Error((j.error && j.error.message) || 'ERROR'); e.code = (j.error && j.error.message) || ''; throw e; } return j; }); }, function (e) { clearTimeout(tm); if (e && e.name === 'AbortError') { var t = new Error('TIMEOUT'); t.code = 'TIMEOUT'; throw t; } throw e; });
  }
  function save(j, email) {
    var a = { uid: j.localId || j.user_id, email: email || (auth() || {}).email, idToken: j.idToken || j.id_token, refreshToken: j.refreshToken || j.refresh_token, exp: Date.now() + ((+j.expiresIn || +j.expires_in || 3600) - 120) * 1000 };
    put(AK(), a); try { sessionStorage.setItem('chil.sess', '1'); } catch (e) { /* ignore */ } return a;
  }
  function friendly(e) {
    var c = String(e && e.code || e && e.message || '');
    if (/EMAIL_EXISTS/.test(c)) return 'This email already has an account. Tap Log in instead.';
    if (/INVALID_LOGIN|INVALID_PASSWORD|EMAIL_NOT_FOUND|INVALID_CREDENTIAL/.test(c)) return 'Wrong email or password.';
    if (/WEAK_PASSWORD/.test(c)) return 'Use a password with at least 6 characters.';
    if (/INVALID_EMAIL|MISSING_EMAIL/.test(c)) return 'Please type a correct email.';
    if (/TOO_MANY/.test(c)) return 'Too many tries. Wait a few minutes and try again.';
    if (/Failed to fetch|NetworkError|Load failed/i.test(c)) return 'No internet. Try again when you are online.';
    if (/TIMEOUT/.test(c)) return 'The network is slow. Please try again.';
    return 'Something went wrong. Please try again.';
  }
  Cloud.signUp = function (email, pw) { var f = fb(); return post('https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=' + f.apiKey, { email: email, password: pw, returnSecureToken: true }).then(function (j) { return save(j, email); }); };
  Cloud.signIn = function (email, pw) { var f = fb(); return post('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' + f.apiKey, { email: email, password: pw, returnSecureToken: true }).then(function (j) { return save(j, email); }); };
  Cloud.reset = function (email) { var f = fb(); return post('https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=' + f.apiKey, { requestType: 'PASSWORD_RESET', email: email }); };
  Cloud.signOut = function () { try { localStorage.removeItem(AK()); if (AK() === AUTH) { localStorage.removeItem(SY); localStorage.removeItem(RH); localStorage.removeItem('chil.cloud.init'); localStorage.removeItem('chil.pwh'); } } catch (e) { /* ignore */ } };
  function token() {
    var a = auth(); if (!a) return Promise.reject(new Error('NOT_SIGNED_IN'));
    if (Date.now() < a.exp) return Promise.resolve(a);
    return post('https://securetoken.googleapis.com/v1/token?key=' + fb().apiKey, 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(a.refreshToken), true).then(function (j) { return save(j, a.email); });
  }

  /* ---- Firestore (REST) ---- */
  var OWN = null;   // set while a shopkeeper's phone is talking to an owner's records
  function DOCS() { return 'https://firestore.googleapis.com/v1/projects/' + fb().projectId + '/databases/(default)/documents'; }
  function base(a) { return DOCS() + '/users/' + (OWN || a.uid) + '/data'; }
  /* Count this phone's reads, writes and deletes per day, so the seller can see what each person costs. Only numbers are kept. */
  var USE = 'chil.use';
  function today() { return new Date().toISOString().slice(0, 10); }
  function tally(k, n) {
    try {
      var u = JSON.parse(localStorage.getItem(USE) || '{}'), t = today(), ds = u.days || (u.days = {}), d = ds[t] || (ds[t] = { r: 0, w: 0, x: 0 }), ks;
      d[k] += n || 1; u.t = u.t || { r: 0, w: 0, x: 0 }; u.t[k] += n || 1;
      ks = Object.keys(ds).sort(); while (ks.length > 35) delete ds[ks.shift()];
      localStorage.setItem(USE, JSON.stringify(u));
    } catch (e) { /* counting never stops the app */ }
  }
  Cloud.usage = function () {
    var u = {}; try { u = JSON.parse(localStorage.getItem(USE) || '{}'); } catch (e) { u = {}; }
    var ds = u.days || {}, t = today(), d = ds[t] || { r: 0, w: 0, x: 0 }, c = { r: 0, w: 0, x: 0 }, lim = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10), tt = u.t || { r: 0, w: 0, x: 0 };
    Object.keys(ds).forEach(function (k) { if (k > lim) { c.r += ds[k].r; c.w += ds[k].w; c.x += ds[k].x; } });
    return { ur: d.r, uw: d.w, ux: d.x, r30: c.r, w30: c.w, x30: c.x, rt: tt.r, wt: tt.w, xt: tt.x };
  };
  function fs(a, method, path, body) {
    return fs0(a, method, path, body).then(function (j) { tally(method === 'GET' ? 'r' : method === 'DELETE' ? 'x' : 'w', method === 'GET' ? Math.max(1, (j && j.documents && j.documents.length) || 1) : 1); return j; }, function (e) { tally(method === 'GET' ? 'r' : method === 'DELETE' ? 'x' : 'w', 1); throw e; });
  }
  function fs0(a, method, path, body) {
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

  /* ---- people who may run a shop (grants) ---- */
  function toFS(v) {
    if (typeof v === 'string') return { stringValue: v };
    if (typeof v === 'boolean') return { booleanValue: v };
    if (typeof v === 'number') return { integerValue: String(Math.round(v)) };
    if (Array.isArray(v)) return { arrayValue: { values: v.map(toFS) } };
    var f = {}; Object.keys(v || {}).forEach(function (k) { f[k] = toFS(v[k]); }); return { mapValue: { fields: f } };
  }
  function fromFS(x) {
    if (!x) return null;
    if ('stringValue' in x) return x.stringValue; if ('booleanValue' in x) return x.booleanValue; if ('integerValue' in x) return +x.integerValue;
    if ('arrayValue' in x) return (x.arrayValue.values || []).map(fromFS);
    if ('mapValue' in x) { var o = {}, f = x.mapValue.fields || {}; Object.keys(f).forEach(function (k) { o[k] = fromFS(f[k]); }); return o; }
    return null;
  }
  function gfetch(a, method, path, body) {
    var q = /:runQuery$/.test(path), cm = /:commit$/.test(path);
    return gfetch0(a, method, path, body).then(function (j) {
      if (q) tally('r', Math.max(1, (j || []).filter(function (r) { return r.document; }).length)); else if (cm) tally('w', (body && body.writes && body.writes.length) || 1);
      else if (method === 'GET') tally('r', 1); else if (method === 'DELETE') tally('x', 1); else tally('w', 1);
      return j;
    }, function (e) { tally(q || method === 'GET' ? 'r' : method === 'DELETE' ? 'x' : 'w', 1); throw e; });
  }
  function gfetch0(a, method, path, body) {
    return fetch(DOCS() + path, { method: method, headers: { 'Authorization': 'Bearer ' + a.idToken, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) { var e = new Error((j.error && j.error.message) || 'ERROR'); e.code = (j.error && j.error.status) || ''; throw e; } return j; }); });
  }
  function gdoc(d) { var o = {}, f = d.fields || {}; Object.keys(f).forEach(function (k) { o[k] = fromFS(f[k]); }); o.id = d.name.split('/').pop(); return o; }
  function gquery(a, field, value, coll) {
    return gfetch(a, 'POST', ':runQuery', { structuredQuery: { from: [{ collectionId: coll || 'grants' }], where: { fieldFilter: { field: { fieldPath: field }, op: 'EQUAL', value: { stringValue: value } } } } })
      .then(function (rows) { return (rows || []).filter(function (r) { return r.document; }).map(function (r) { return gdoc(r.document); }); });
  }
  function gid(owner, email) { return owner + '__' + String(email).trim().toLowerCase(); }
  Cloud.ownerGrants = function () { return token().then(function (a) { return gquery(a, 'owner', a.uid); }); };
  Cloud.saveGrant = function (g) {
    return token().then(function (a) {
      var d = { owner: a.uid, email: String(g.email).trim().toLowerCase(), name: g.name, bizName: g.bizName || '', shops: g.shops || [], names: g.names || {}, paused: g.paused || [], active: g.active !== false, pending: !!g.pending, ans: g.ans || '', exec: !!g.exec, at: Date.now() };
      return gfetch(a, 'PATCH', '/grants/' + encodeURIComponent(gid(a.uid, d.email)), { fields: toFS(d).mapValue.fields });
    });
  };
  Cloud.deleteGrant = function (email) { return token().then(function (a) { return gfetch(a, 'DELETE', '/grants/' + encodeURIComponent(gid(a.uid, email))); }); };
  Cloud.myGrants = function (a0) {
    return (a0 ? Promise.resolve(a0) : token()).then(function (a) { return gquery(a, 'email', String(a.email || '').toLowerCase()); });
  };
  // Refer a friend: the code is the first 8 characters of the account id. A claim is one small record per friend.
  Cloud.refCode = function () { var a = auth(); return a ? String(a.uid).slice(0, 8) : ''; };
  Cloud.refClaims = function () { return token().then(function (a) { return gquery(a, 'code', String(a.uid).slice(0, 8), 'referrals'); }); };
  Cloud.refClaim = function (code) {
    return token().then(function (a) {
      if (!code || code === String(a.uid).slice(0, 8)) return false;
      return gfetch(a, 'PATCH', '/referrals/' + encodeURIComponent(code + '__' + a.uid), { fields: toFS({ code: code, friend: a.uid, at: Date.now() }).mapValue.fields }).then(function () { return true; });
    });
  };
  Cloud.sendVerify = function () { return token().then(function (a) { return post('https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=' + fb().apiKey, { requestType: 'VERIFY_EMAIL', idToken: a.idToken }); }); };
  Cloud.checkVerified = function () {
    return token().then(function (a) {
      return post('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + fb().apiKey, { idToken: a.idToken }).then(function (j) {
        var v = !!(j.users && j.users[0] && j.users[0].emailVerified);
        if (!v) return false;
        var x = auth(); x.exp = 0; put(AK(), x);   // fetch a fresh pass that says "verified"
        return token().then(function () { return true; });
      });
    });
  };
  Cloud.friendly = friendly;

  // A shopkeeper's phone cannot list the owner's records, so it asks for each record by name.
  function probeRemote(a, shops) {
    var out = {}, ps = [];
    shops.forEach(function (sh) {
      S.keyNames().forEach(function (k) {
        ps.push(fs(a, 'GET', '/' + sh.pid + '__' + k + '__0?mask.fieldPaths=t&mask.fieldPaths=n').then(function (d) {
          if (!d || !d.fields) return;
          var f = d.fields, t = +((f.t || {}).integerValue || 0), n = +((f.n || {}).integerValue || 1), docs = {};
          for (var i = 0; i < n; i++) docs[i] = t;
          out[sh.pid + '__' + k] = { t: t, n: n, docs: docs };
        }));
      });
    });
    return Promise.all(ps).then(function () { return out; });
  }
  function staffItems(shops) {
    var ts = get(TS, {}), items = [];
    shops.forEach(function (sh) {
      S.keyNames().forEach(function (k) {
        var raw = null; try { raw = localStorage.getItem(S.rawKey(k, sh.local)); } catch (e) { raw = null; }
        items.push({ id: sh.local + '__' + k, cid: sh.pid + '__' + k, raw: raw, lt: ts[sh.local + '__' + k] || 0, pid: sh.local, key: k });
      });
    });
    return items;
  }

  /* ---- what is on this phone ---- */
  function profIds() { return S.profiles().list.map(function (p) { return p.id; }); }
  function regSig(raw) { try { var o = JSON.parse(raw) || {}; return JSON.stringify([o.list || [], o.team || null]); } catch (e) { return raw; } }
  function localItems() {
    var items = [], ts = get(TS, {});
    var reg = ''; try { reg = localStorage.getItem(S.regKey) || ''; } catch (e) { reg = ''; }
    try { var rj = JSON.parse(reg); rj.list = rj.list.filter(function (p) { return !p.remote; }); reg = JSON.stringify(rj); } catch (e) { /* keep as is */ }
    if (reg) { var changed = get(RH, '') !== regSig(reg); items.push({ id: 'reg__profiles', cid: 'reg__profiles', raw: reg, lt: changed ? (ts['reg'] || Date.now()) : (ts['reg'] || 0), reg: true }); }
    profIds().forEach(function (pid) {
      S.keyNames().forEach(function (k) {
        var raw = null; try { raw = localStorage.getItem(S.rawKey(k, pid)); } catch (e) { raw = null; }
        if (raw != null) items.push({ id: pid + '__' + k, cid: pid + '__' + k, raw: raw, lt: ts[pid + '__' + k] || 0, pid: pid, key: k });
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

  /* ---- the light check every 90 seconds ---- */
  function pingKey(pre) { return (OWN || (auth() || {}).uid || '') + '/' + pre; }
  function setPing(pre, t) { var m = get('chil.cloud.pings', {}); m[pingKey(pre)] = t; put('chil.cloud.pings', m); }
  var polls = 0;
  Cloud.light = function () {
    if (busy || document.hidden || !auth() || !fb()) return Promise.resolve(null);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return Promise.resolve(null);
    polls++; if (polls % 20 === 0) return Cloud.sync(false, null, true);
    var SK = C.SK && C.SK.active() ? C.SK : null, jobs;
    try { jobs = SK ? SK.jobs() : [{ owner: null, ids: ['reg'].concat(profIds()) }]; } catch (e) { return Cloud.sync(false, null, true); }
    if (SK && SK.blocked && SK.blocked()) return Promise.resolve(null);
    return token().then(function (a) {
      var changed = false, seq = Promise.resolve(), m = get('chil.cloud.pings', {}), seen = {};
      jobs.forEach(function (job) {
        var ids = job.owner ? (job.shops || []).map(function (s) { return s.pid; }) : job.ids;
        ids.forEach(function (id) {
          seq = seq.then(function () {
            OWN = job.owner || null; var k = pingKey(id);
            return fs(a, 'GET', '/' + id + '__ping').then(function (d) { var t = d && d.fields && d.fields.t ? +d.fields.t.integerValue : 0; if (t) { seen[k] = t; if (t !== m[k]) changed = true; } }, function () { changed = true; });
          });
        });
      });
      return seq.then(function () {
        OWN = null; if (!changed) return null;
        return Cloud.sync(false, null, true).then(function (r) { if (r && !r.ask) { var m2 = get('chil.cloud.pings', {}); Object.keys(seen).forEach(function (k) { if (!(m2[k] >= seen[k])) m2[k] = seen[k]; }); put('chil.cloud.pings', m2); } return r; });
      });
    }).catch(function () { OWN = null; return null; });
  };

  /* ---- sync ---- */
  Cloud.schedule = function () {
    if (!auth() || !fb()) return; clearTimeout(timer);
    timer = setTimeout(function () { Cloud.sync(false); }, 8000);
  };
  function setStatus(m) { last = { at: Date.now(), msg: m }; }
  // mode 'auto' decides by time; 'cloud' = take everything from the cloud; 'phone' = send everything from this phone
  // Bring the phone and the cloud together for one set of records (the owner's own, or one owner's shops on a shopkeeper's phone).
  function one(a, job, force) {
    var staff = !!job.owner;
    return (staff ? probeRemote(a, job.shops) : listRemote(a)).then(function (remote) {
      var pushedCids = {}, items = staff ? staffItems(job.shops) : localItems(), synced = get(SY, {}), pulled = 0, pushed = 0, seq = Promise.resolve(), ts = get(TS, {});
      if (!staff) {
        var firstTime = !get('chil.cloud.init', false);
        if (firstTime && !force) {
          var hasRemote = Object.keys(remote).length > 0;
          if (hasRemote && hasData()) return { ask: true, pulled: 0, pushed: 0 };
          force = hasRemote ? 'cloud' : 'phone';
        }
      } else if (job.fresh && !force) force = 'cloud';
      function doPull(it) {
        var info = remote[it.cid];
        return pullItem(a, it.cid, info).then(function (raw) {
          if (raw == null) return;
          if (it.reg) { try { var ro = JSON.parse(raw); var mine = S.allProfiles().filter(function (p) { return p.remote; }); ro.list = ro.list.filter(function (p) { return !p.remote; }).concat(mine); ro.active = S.profiles().active; if (!ro.list.some(function (x) { return x.id === ro.active; })) ro.active = ro.list[0].id; raw = JSON.stringify(ro); } catch (e) { return; } }
          try { localStorage.setItem(it.reg ? S.regKey : S.rawKey(it.key, it.pid), raw); } catch (e) { return; }
          synced[it.id] = info.t; ts[it.reg ? 'reg' : it.id] = info.t; pulled++;
          if (it.reg) put(RH, regSig(raw));
        });
      }
      function doPush(it) {
        var t = Date.now();
        return pushItem(a, it.cid, it.raw, t, remote[it.cid]).then(function () {
          synced[it.id] = t; ts[it.reg ? 'reg' : it.id] = t; pushed++; pushedCids[it.cid] = 1; if (it.reg) put(RH, regSig(it.raw));
        });
      }
      // both phone and cloud changed since the last sync: join the two, never overwrite
      function doMerge(it) {
        return pullItem(a, it.cid, remote[it.cid]).then(function (rraw) {
          var merged = rraw == null ? null : S.mergeKeyRaw(it.key, it.raw, rraw);
          if (merged == null) { return it.lt >= remote[it.cid].t ? doPush(it) : doPull(it); }
          try { localStorage.setItem(S.rawKey(it.key, it.pid), merged); } catch (e) { return; }
          pulled++; return doPush({ id: it.id, cid: it.cid, raw: merged, reg: false });
        });
      }
      var ordered = items.slice().sort(function (x, y) { return (y.reg ? 1 : 0) - (x.reg ? 1 : 0); }), seen = {};
      ordered.forEach(function (it) {
        seen[it.cid] = 1;
        var info = remote[it.cid], rt = info ? info.t : 0, sy = synced[it.id] || 0, lt = it.lt;
        if (it.raw == null && !info) return;
        if (force === 'cloud') { if (info) seq = seq.then(function () { return doPull(it); }); else if (lt > sy && it.raw != null) seq = seq.then(function () { return doPush(it); }); }
        else if (force === 'phone') { if (it.raw != null) seq = seq.then(function () { return doPush(it); }); }
        else if (!info && !sy) seq = seq.then(function () { return doPush(it); });
        else if (it.raw != null && lt > sy && rt > sy && !it.reg && it.key && S.mergeKeyRaw) seq = seq.then(function () { return doMerge(it); });
        else if (it.raw != null && lt > sy && lt >= rt) seq = seq.then(function () { return doPush(it); });
        else if (rt > sy && rt > lt) seq = seq.then(function () { return doPull(it); });
      });
      if (!staff) Object.keys(remote).forEach(function (cid) {
        if (seen[cid] || force === 'phone') return;
        var m = /^(.*?)__(.*)$/.exec(cid); if (!m) return;
        seq = seq.then(function () { return doPull({ id: cid, cid: cid, pid: m[1], key: m[2], reg: m[1] === 'reg' }); });
      });
      // leave a tiny "something changed" note per set of records, so other phones need only one small read to know
      seq = seq.then(function () {
        var pinged = {}, ps = [];
        Object.keys(pushedCids).forEach(function (cid) { var pre = cid.split('__')[0]; if (pinged[pre]) return; pinged[pre] = 1; var t = Date.now(); ps.push(fs(a, 'PATCH', '/' + pre + '__ping', { fields: { t: { integerValue: String(t) } } }).then(function () { setPing(pre, t); }, function () { /* ignore */ })); });
        return Promise.all(ps);
      });
      return seq.then(function () { put(SY, synced); put(TS, ts); if (!staff) { try { localStorage.setItem('chil.cloud.init', '1'); } catch (e) { /* ignore */ } } return { pulled: pulled, pushed: pushed }; });
    });
  }
  function applyPulled(hard) {
    if (hard) { setTimeout(function () { if (U.$('#sheet.open')) { try { sessionStorage.setItem('chil.reloadSoon', '1'); } catch (e) { /* ignore */ } } else location.reload(); }, 900); return; }
    // quiet update while someone is working: only when nothing is open
    if (U.$('#sheet.open') || U.$('#screen-host .screen') || document.hidden) { try { sessionStorage.setItem('chil.reloadSoon', '1'); } catch (e) { /* ignore */ } return; }
    try { S.init(); A.shell(); A.refresh(); } catch (e) { location.reload(); }
  }
  // mode: auto decides by time; 'cloud' = take everything from the cloud; 'phone' = send everything from this phone
  Cloud.sync = function (manual, force, quiet) {
    if (busy || !auth() || !fb()) return Promise.resolve(null);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) { if (manual) U.toast('No internet. Chil will sync when you are online.', 3500); return Promise.resolve(null); }
    busy = true;
    var SK = C.SK && C.SK.active() ? C.SK : null;
    return token().then(function (a) {
      var pre = SK ? Cloud.myGrants(a).then(function (gs) { return SK.apply(gs); }) : Promise.resolve();
      return pre.then(function () {
        if (SK && SK.blocked()) { busy = false; setStatus('Not allowed to run a shop'); if (A.st && A.skBlocked) A.skBlocked(); return null; }
        var jobs = SK ? SK.jobs() : [{ owner: null }], tot = { pulled: 0, pushed: 0 }, ask = false, seq = Promise.resolve();
        jobs.forEach(function (job) {
          seq = seq.then(function () { OWN = job.owner; return one(a, job, force).then(function (r) { if (r.ask) ask = true; tot.pulled += r.pulled; tot.pushed += r.pushed; if (job.fresh && !r.ask) SK.joined(job); }); });
        });
        return seq.then(function () {
          OWN = null; busy = false;
          if (ask) return { ask: true };
          setStatus(tot.pulled || tot.pushed ? 'Synced' : 'Up to date');
          if (manual) U.toast(tot.pulled ? 'Records updated from the cloud' : tot.pushed ? 'Saved to the cloud' : 'Everything is up to date', 3000);
          if (tot.pulled) applyPulled(!quiet);
          return tot;
        });
      });
    }).catch(function (e) {
      OWN = null; busy = false; var c = String(e && (e.code || e.message) || '');
      if (/INVALID_REFRESH|TOKEN_EXPIRED|USER_NOT_FOUND|USER_DISABLED/.test(c)) { Cloud.signOut(); setStatus('Please log in again'); if (manual) U.toast('Please log in again', 3500); document.dispatchEvent(new Event('chil-loggedout')); }
      else if (/NOT_SIGNED_IN/.test(c)) { setStatus('Please log in again'); document.dispatchEvent(new Event('chil-loggedout')); }
      else if (/UNAUTHENTICATED/.test(c)) { var ua = auth(); if (ua) { ua.exp = 0; put(AK(), ua); } setStatus('Trying again'); }
      else if (SK && /PERMISSION_DENIED/.test(c)) {
        setStatus('Not allowed');
        Cloud.myGrants().then(function (gs) { SK.apply(gs); if (SK.blocked() && A.skBlocked) A.skBlocked(); }, function () { /* ignore */ });
        if (manual) U.toast('The owner has paused this shop, or the cloud rules are not set up.', 4500);
      }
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
  Cloud.firstSync = firstSync;
  Cloud.friendly = friendly;
  Cloud.hasData = hasData;
  // the plan follows the account: keep the activation code in the account so a new phone picks it up
  // short activation codes live in the `codes` collection
  Cloud.codeGet = function (code) {
    return token().then(function (a) { return fetch(DOCS() + '/codes/' + encodeURIComponent(code), { headers: { 'Authorization': 'Bearer ' + a.idToken } }); })
      .then(function (r) { if (r.status === 404) return null; return r.json().then(function (j) { if (!r.ok) throw new Error('ERROR'); return j; }); });
  };
  Cloud.codeRedeem = function (code, uid, end) {
    var q = ['status', 'owner', 'usedAt', 'end'].map(function (k) { return 'updateMask.fieldPaths=' + k; }).join('&');
    return token().then(function (a) { return fetch(DOCS() + '/codes/' + encodeURIComponent(code) + '?' + q, { method: 'PATCH', headers: { 'Authorization': 'Bearer ' + a.idToken, 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: { status: { stringValue: 'used' }, owner: { stringValue: uid }, usedAt: { integerValue: String(Date.now()) }, end: { stringValue: end || '' } } }) }); })
      .then(function (r) { if (!r.ok) throw new Error('ERROR'); return r.json(); });
  };
  Cloud.actSave = function () {
    if (!auth() || !fb() || (C.SK && C.SK.active())) return Promise.resolve();
    var code = C.Act.code(), free = C.Act.isFree(); if (!code && !free) return Promise.resolve();
    return token().then(function (a) { return fs(a, 'PATCH', '/activation', { fields: { code: { stringValue: code }, free: { booleanValue: free }, at: { integerValue: String(Date.now()) } } }); }).catch(function () { /* ignore */ });
  };
  Cloud.actPull = function () {
    if (!auth() || !fb() || (C.SK && C.SK.active())) return Promise.resolve(false);
    if (C.Act.code() || C.Act.isFree()) return Cloud.actSave().then(function () { return false; });
    return token().then(function (a) { return fs(a, 'GET', '/activation'); }).then(function (d) {
      var f = d && d.fields; if (!f) return false;
      var code = (f.code || {}).stringValue || '';
      if (code) return C.Act.activate(code).then(function (r) { return !!r.ok; });
      if ((f.free || {}).booleanValue) { C.Act.useFree(); return true; }
      return false;
    }).catch(function () { return false; });
  };

  /* ---- shared records for Socials, Jobs and hiring (plain Firestore, outside the owner's private data) ---- */
  function venc(v) {
    if (v === null || v === undefined) return { nullValue: null };
    if (typeof v === 'string') return { stringValue: v };
    if (typeof v === 'boolean') return { booleanValue: v };
    if (typeof v === 'number') return Math.floor(v) === v ? { integerValue: String(v) } : { doubleValue: v };
    if (Array.isArray(v)) return { arrayValue: { values: v.map(venc) } };
    var f = {}; Object.keys(v).forEach(function (k) { f[k] = venc(v[k]); }); return { mapValue: { fields: f } };
  }
  function vdec(x) {
    if (!x) return null;
    if ('stringValue' in x) return x.stringValue; if ('booleanValue' in x) return x.booleanValue; if ('integerValue' in x) return +x.integerValue; if ('doubleValue' in x) return +x.doubleValue;
    if ('arrayValue' in x) return (x.arrayValue.values || []).map(vdec);
    if ('mapValue' in x) { var o = {}, f = x.mapValue.fields || {}; Object.keys(f).forEach(function (k) { o[k] = vdec(f[k]); }); return o; }
    return null;
  }
  function ddoc(d) { var o = {}, f = d.fields || {}; Object.keys(f).forEach(function (k) { o[k] = vdec(f[k]); }); o.id = d.name.split('/').pop(); return o; }
  function fields(o) { var f = {}; Object.keys(o).forEach(function (k) { f[k] = venc(o[k]); }); return f; }
  var DB = Cloud.db = {
    get: function (path) {
      tally('r', 1);
      return token().then(function (a) { return fetch(DOCS() + '/' + path, { headers: { 'Authorization': 'Bearer ' + a.idToken } }); })
        .then(function (r) { if (r.status === 404) return null; return r.json().then(function (j) { if (!r.ok) { var e = new Error('ERROR'); e.code = (j.error && j.error.status) || ''; throw e; } return ddoc(j); }); });
    },
    // where: [[field, 'EQUAL', value]], order: ['at', true(desc)]
    query: function (parent, coll, where, order, limit) {
      var q = { from: [{ collectionId: coll }] };
      if (where && where.length) { var fl = where.map(function (w) { return { fieldFilter: { field: { fieldPath: w[0] }, op: w[1] || 'EQUAL', value: venc(w[2]) } }; }); q.where = fl.length === 1 ? fl[0] : { compositeFilter: { op: 'AND', filters: fl } }; }
      if (order) q.orderBy = [{ field: { fieldPath: order[0] }, direction: order[1] ? 'DESCENDING' : 'ASCENDING' }];
      if (limit) q.limit = limit;
      return token().then(function (a) { return gfetch(a, 'POST', (parent ? '/' + parent : '') + ':runQuery', { structuredQuery: q }); })
        .then(function (rows) { return (rows || []).filter(function (r) { return r.document; }).map(function (r) { return ddoc(r.document); }); });
    },
    // creates the record; fails if it exists
    create: function (coll, id, obj) {
      return token().then(function (a) { return gfetch(a, 'POST', '/' + coll + (id ? '?documentId=' + encodeURIComponent(id) : ''), { fields: fields(obj) }); });
    },
    // writes only these fields (creates the record if missing)
    patch: function (path, obj) {
      var q = Object.keys(obj).map(function (k) { return 'updateMask.fieldPaths=' + encodeURIComponent(k); }).join('&');
      return token().then(function (a) { return gfetch(a, 'PATCH', '/' + path + '?' + q, { fields: fields(obj) }); });
    },
    set: function (path, obj) { return token().then(function (a) { return gfetch(a, 'PATCH', '/' + path, { fields: fields(obj) }); }); },
    del: function (path) { return token().then(function (a) { return gfetch(a, 'DELETE', '/' + path); }); },
    // add to counters; writes: [{path, inc:{field:n}, set:{field:v}}]
    commit: function (writes) {
      return token().then(function (a) {
        var base = 'projects/' + fb().projectId + '/databases/(default)/documents/';
        var w = writes.map(function (x) {
          if (x.create) return { update: { name: base + x.path, fields: fields(x.create) }, currentDocument: { exists: false } };
          if (x.set) { var o = { update: { name: base + x.path, fields: fields(x.set) }, updateMask: { fieldPaths: Object.keys(x.set) } }; if (x.inc) o.updateTransforms = Object.keys(x.inc).map(function (k) { return { fieldPath: k, increment: venc(x.inc[k]) }; }); return o; }
          return { update: { name: base + x.path }, updateMask: { fieldPaths: [] }, updateTransforms: Object.keys(x.inc).map(function (k) { return { fieldPath: k, increment: venc(x.inc[k]) }; }) };
        });
        return gfetch(a, 'POST', ':commit', { writes: w });
      });
    }
  };
  Cloud.ADMIN = 'joviclucas777@gmail.com';
  Cloud.isAdmin = function () { var a = auth(); return !!(a && String(a.email || '').toLowerCase() === Cloud.ADMIN); };
  Cloud.auth = auth;
  /* Extra admins ("editors") and chosen posters are listed by you in Admin. Each phone asks once in a while whether its email is on a list. */
  function permsRead() { try { return JSON.parse(localStorage.getItem('chil.perm') || 'null'); } catch (e) { return null; } }
  Cloud.perms = function () { var a = auth(), p = permsRead(); return p && a && p.e === String(a.email || '').toLowerCase() ? p : { ed: false, po: false }; };
  Cloud.refreshPerms = function (force) {
    var a = auth(); if (!a || !a.email) return Promise.resolve(Cloud.perms());
    var em = String(a.email).toLowerCase(), p = permsRead();
    if (!force && p && p.e === em && Date.now() - p.at < 600000) return Promise.resolve(p);
    var DB = Cloud.db;
    return Promise.all([DB.get('editors/' + em).catch(function () { return null; }), DB.get('posters/' + em).catch(function () { return null; })]).then(function (r) {
      var o = { e: em, ed: !!r[0], po: !!r[1], at: Date.now() }; try { localStorage.setItem('chil.perm', JSON.stringify(o)); } catch (e) { /* ignore */ } return o;
    });
  };
  Cloud.isMod = function () { return Cloud.isAdmin() || !!Cloud.perms().ed; };
  Cloud.canPost = function () { return true; };   // everyone who is logged in can post; admins can remove any post
  Cloud.signedIn = function () { return !!auth(); };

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
    var a = U.$('#cl-in', root); if (a) a.onclick = function () { A.loginGate(false); };
    a = U.$('#cl-up', root); if (a) a.onclick = function () { A.loginGate(true); };
    a = U.$('#cl-now', root); if (a) a.onclick = function () { Cloud.sync(true).then(function () { if (A.st.tab === 'more') A.refresh(); }); };
    a = U.$('#cl-out', root); if (a) a.onclick = function () { A.confirm('Log out?', 'Your records stay on this phone. They just stop syncing until you log in again.', 'Log out', function () { Cloud.signOut(); location.reload(); }); };
  };

  // sync at start, when the app comes back, and when the internet returns
  setTimeout(function () { Cloud.sync(false); }, 6000);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) return;
    try { if (sessionStorage.getItem('chil.reloadSoon')) { sessionStorage.removeItem('chil.reloadSoon'); location.reload(); return; } } catch (e) { /* ignore */ }
    setTimeout(function () { Cloud.sync(false); }, 1500);
  });
  window.addEventListener('online', function () { Cloud.schedule(); });
  // while the app is open, look for new entries from other phones every minute and a half
  setInterval(function () { Cloud.light(); }, 90000);
})();
