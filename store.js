/* Chil storage: everything lives on this phone, in localStorage. */
(function () {
  var C = window.Chil;
  var KEYS = { settings: 'settings', tx: 'tx', rules: 'rules', biz: 'biz', debts: 'debts', cash: 'cash', personal: 'personal', ops: 'ops' };
  // Accounts (profiles). The first account keeps the old key names, so nothing changes for existing users.
  var PROF_KEY = 'chil.profiles', active = 'p1';
  function keyOf(k, id) { id = id || active; return id === 'p1' ? 'chil.' + KEYS[k] : 'chil.' + id + '.' + KEYS[k]; }
  function readReg() { try { var r = JSON.parse(localStorage.getItem(PROF_KEY) || 'null'); if (r && Array.isArray(r.list) && r.list.length) return r; } catch (e) { /* ignore */ } return null; }
  function writeReg(r) { try { localStorage.setItem(PROF_KEY, JSON.stringify(r)); } catch (e) { /* ignore */ } }
  var DEFAULT_SETTINGS = {
    shopName: '', openAt: '', closeAt: '', days: [1, 2, 3, 4, 5, 6],
    openMsg: "Let's get to work. Make the day fruitful.",
    simNames: { 1: 'SIM 1', 2: 'SIM 2' }, simReasons: {}, banks: [],
    pin: null, autoLockMin: 2,
    recipients: [], selRecipient: null,
    reportOpts: { split: true, cat: true, work: true, debts: true },
    setupDone: false, lastBackup: null, customTags: [],
    closedDate: null, greetedDate: null, lastImportAt: null, installedAt: null, backupSnoozeUntil: null, v2: false, v3: false, hidden: [], mode: 'business', members: [], pledges: [], chama: null, savings: null
  };
  var D = { settings: null, tx: [], rules: {}, biz: { capital: null, rows: [], stockSnaps: [], equip: [], mpesaBal: null }, debts: [], personal: [], cash: { days: {}, used: [], banked: [], bankBal: {}, v4: true }, ops: null };
  var warned = false, spaceOK = function () { return true; }, INBOX = 'chil.sk.inbox';

  function read(k, def) {
    try {
      var v = localStorage.getItem(keyOf(k));
      return v ? JSON.parse(v) : def;
    } catch (e) { return def; }
  }
  function write(k, v) {
    try { localStorage.setItem(keyOf(k), JSON.stringify(v)); return true; }
    catch (e) {
      if (!warned) { warned = true; C.U.toast('Could not save. Phone storage may be full or blocked.', 5000); }
      return false;
    }
  }

  function mergeSettings(s) {
    var out = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
    Object.keys(s || {}).forEach(function (k) { out[k] = s[k]; });
    out.simNames = Object.assign({}, DEFAULT_SETTINGS.simNames, (s && s.simNames) || {});
    out.simReasons = Object.assign({}, (s && s.simReasons) || {});
    out.banks = Array.isArray(s && s.banks) ? s.banks.filter(function (b) { return b && b.name; }) : [];
    out.reportOpts = Object.assign({}, DEFAULT_SETTINGS.reportOpts, (s && s.reportOpts) || {});
    return out;
  }

  function num(v) { v = parseFloat(v); return isFinite(v) ? v : null; }
  function cleanBiz(b) {
    var out = { capital: null, rows: [], stockSnaps: [], equip: [], mpesaBal: null };
    if (b && typeof b === 'object') {
      if (typeof b.capital === 'number' && isFinite(b.capital) && b.capital > 0) out.capital = b.capital;
      if (Array.isArray(b.stockSnaps)) out.stockSnaps = b.stockSnaps.filter(function (x) { return x && x.id && x.date && typeof x.value === 'number' && x.value >= 0; });
      if (typeof b.mpesaBal === 'number' && isFinite(b.mpesaBal)) out.mpesaBal = b.mpesaBal;
      if (Array.isArray(b.equip)) out.equip = b.equip.filter(function (e) { return e && e.id && typeof e.value === 'number'; });
      if (Array.isArray(b.rows)) out.rows = b.rows.filter(function (r) { return r && typeof r === 'object' && r.id && r.date; });
    }
    return out;
  }
  function cleanPersonal(l) { return Array.isArray(l) ? l.filter(function (x) { return x && x.id && x.date && typeof x.amount === 'number' && isFinite(x.amount) && (x.kind === 'in' || x.kind === 'out'); }) : []; }
  function cleanCash(c) {
    var out = { days: {}, used: [], banked: [], bankBal: {}, v4: true };
    if (c && typeof c === 'object') {
      if (c.days && typeof c.days === 'object') {
        Object.keys(c.days).forEach(function (d) {
          var o = c.days[d] || {};
          out.days[d] = { in: num(o.in) || 0, open: c.v4 ? num(o.open) : null, close: c.v4 ? num(o.close) : null };
          // Before 1.0.7 "cash used" was one number a day. It becomes one entry.
          if (!c.v4 && num(o.used) > 0) out.used.push({ id: 'u' + d, date: d, amount: num(o.used), tag: 'Cash used', bucket: null, note: '' });
        });
      }
      if (c.v4 && Array.isArray(c.used)) out.used = out.used.concat(c.used.filter(function (x) { return x && x.id && x.date && num(x.amount) > 0; }));
      if (c.v4 && Array.isArray(c.banked)) out.banked = c.banked.filter(function (x) { return x && x.id && x.date && num(x.amount) > 0; });
      if (c.v4 && c.bankBal && typeof c.bankBal === 'object') Object.keys(c.bankBal).forEach(function (k) { if (num(c.bankBal[k]) != null) out.bankBal[k] = num(c.bankBal[k]); });
    }
    return out;
  }
  // 1.0.1: money received is Business and money sent is Personal unless the owner changes it. Applies once to older records.
  function migrate() {
    if (D.settings.v2) return;
    D.tx.forEach(function (r) {
      if (r.dir === 'in' && !r.bucket) { r.bucket = 'business'; r.auto = true; }
      else if (r.dir === 'out' && !r.bucket && r.tag !== 'Savings') { r.bucket = 'personal'; r.auto = true; }
    });
    D.settings.v2 = true;
    write('tx', D.tx); write('settings', D.settings);
  }

  // 1.0.2: Business rows are now Stock or Expense lines with one amount. Old Stock | Sales | Profit rows become stock lines.
  function migrate3() {
    if (D.settings.v3) return;
    var E = C.Calc;
    D.biz.rows = D.biz.rows.map(function (r) {
      if (r.kind) return r;
      var v = E && r.stock != null && String(r.stock).trim() !== '' ? E.evalExpr(r.stock) : null;
      return v == null ? null : { id: r.id, date: r.date, kind: 'stock', item: r.item || '', amount: v };
    }).filter(Boolean);
    D.settings.v3 = true;
    write('biz', D.biz); write('settings', D.settings);
  }

  function uniqBy(a, b, keyf) { var seen = {}, out = []; a.concat(b).forEach(function (x) { var k = keyf(x); if (k == null || !seen[k]) { if (k != null) seen[k] = 1; out.push(x); } }); return out; }
  function mergeKeyRaw(key, localRaw, remoteRaw) {
    var L, R; try { L = JSON.parse(localRaw); R = JSON.parse(remoteRaw); } catch (e) { return null; }
    if (key === 'tx' && Array.isArray(L) && Array.isArray(R)) {
      var rm = {}; R.forEach(function (r) { rm[r.code + '|' + r.sim] = r; });
      L.forEach(function (r) { var o = rm[r.code + '|' + r.sim]; if (o && !r.conf && o.conf) { ['conf', 'tag', 'bucket', 'xfer', 'dir', 'kind', 'dir0', 'kind0'].forEach(function (f) { if (o[f] !== undefined) r[f] = o[f]; }); } });
      var out = uniqBy(L, R, function (r) { return r.code ? r.code + '|' + r.sim : r.date + '|' + r.time + '|' + r.amount + '|' + r.dir + '|' + r.name; });
      return JSON.stringify(out);
    }
    if (key === 'debts' && Array.isArray(L) && Array.isArray(R)) {
      var rd = {}; R.forEach(function (d) { rd[d.id] = d; });
      L.forEach(function (d) { var o = rd[d.id]; if (o) d.payments = uniqBy(d.payments || [], o.payments || [], function (p) { return p.id; }); });
      return JSON.stringify(uniqBy(L, R, function (d) { return d.id; }));
    }
    if (key === 'ops' && L && R) {
      var m = C.Ops.clean(L), r2 = C.Ops.clean(R);
      ['exp', 'moves', 'own'].forEach(function (k) { m[k] = uniqBy(m[k], r2[k], function (x) { return x.id; }); });
      var im = {}; m.items.forEach(function (i) { im[i.id] = i; }); r2.items.forEach(function (i) { if (!im[i.id]) m.items.push(i); });
      Object.keys(r2.days).forEach(function (d) { var x = m.days[d] = m.days[d] || { sales: [] }; x.sales = uniqBy(x.sales, r2.days[d].sales, function (s) { return s.id; }); });
      Object.keys(r2.closes).forEach(function (d) { if (!m.closes[d]) m.closes[d] = r2.closes[d]; });
      var am = {}; (m.alerts || []).forEach(function (x) { am[x.id] = x; }); (r2.alerts || []).forEach(function (x) { if (!am[x.id]) { m.alerts = m.alerts || []; m.alerts.push(x); } else if (x.seen) am[x.id].seen = true; });
      // stock counts are whatever the entries add up to
      m.items.forEach(function (it) {
        var q = 0, a = 0; m.moves.filter(function (v) { return v.item === it.id; }).sort(function (x, y) { return (x.ts || 0) - (y.ts || 0); }).forEach(function (v) {
          if (v.type === 'in') { var t = q * a + v.cost; q += v.qty; a = q > 0 ? t / q : 0; } else if (v.type === 'fix') { q += v.qty; if (v.avg != null) a = v.avg; } else q -= v.qty; if (q < 0) q = 0;
        });
        it.qty = Math.round(q * 100) / 100; it.avg = a;
      });
      return JSON.stringify(m);
    }
    if (key === 'rules' && L && R && !Array.isArray(L)) { var o2 = {}; Object.keys(R).forEach(function (k) { o2[k] = R[k]; }); Object.keys(L).forEach(function (k) { o2[k] = L[k]; }); return JSON.stringify(o2); }
    return null;   // other keys: newest copy wins
  }

  var Store = {
    D: D,
    mergeKeyRaw: mergeKeyRaw,
    init: function () {
      var reg = readReg();
      if (!reg) {
        var old = {}; try { old = JSON.parse(localStorage.getItem('chil.settings') || '{}') || {}; } catch (e) { old = {}; }
        var t = old.mode === 'chama' ? 'chama' : 'business';
        reg = { active: 'p1', list: [{ id: 'p1', name: old.shopName || (t === 'chama' ? 'My group' : 'My shop'), type: t }] };
        // Version 1.0.9 and 1.0.10 had a "Both" mode. Move the merry-go-round into its own account.
        if (old.mode === 'both' && old.chama) {
          var ns = JSON.parse(JSON.stringify(DEFAULT_SETTINGS)); ns.mode = 'chama'; ns.shopName = old.chama.name || 'Merry-go-round'; ns.setupDone = true; ns.chama = old.chama;
          try { localStorage.setItem('chil.p2.settings', JSON.stringify(ns)); } catch (e) { /* ignore */ }
          delete old.chama; old.mode = 'business';
          try { localStorage.setItem('chil.settings', JSON.stringify(old)); } catch (e) { /* ignore */ }
          reg.list.push({ id: 'p2', name: ns.shopName, type: 'chama' });
        }
        writeReg(reg);
      }
      active = reg.list.some(function (x) { return x.id === reg.active; }) ? reg.active : reg.list[0].id;
      D.settings = mergeSettings(read('settings', {}));
      var pr = reg.list.filter(function (x) { return x.id === active; })[0];
      if (pr && pr.type && D.settings.mode !== pr.type) D.settings.mode = pr.type;
      D.tx = read('tx', []);
      D.rules = read('rules', {});
      D.biz = cleanBiz(read('biz', null));
      try { localStorage.removeItem('chil.work'); } catch (e) { /* the old Workings page was removed in 1.0.1 */ }
      D.debts = read('debts', []);
      D.personal = cleanPersonal(read('personal', []));
      D.cash = cleanCash(read('cash', null));
      D.ops = C.Ops.clean(read('ops', null));
      migrate();
      migrate3();
      try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* optional */ }
    },
    commit: function () {
      var ks = arguments.length ? Array.prototype.slice.call(arguments) : Object.keys(KEYS);
      var ok = true;
      ks.forEach(function (k) { ok = write(k, D[k]) && ok; });
      return ok;
    },
    exportAll: function () {
      return {
        app: 'chil', version: 1, source: window.ChilApp ? 'app' : 'web', exportedAt: new Date().toISOString(), account: (Store.profiles().list.filter(function (x) { return x.id === active; })[0] || {}).name,
        settings: D.settings, tx: D.tx, rules: D.rules, biz: D.biz, debts: D.debts, cash: D.cash, personal: D.personal, ops: D.ops, habits: (C.Habits && C.Habits.dump()) || {}
      };
    },
    // Returns {ok, message, counts}. mode: 'replace' only (simple and predictable).
    importAll: function (obj) {
      if (!obj || obj.app !== 'chil' || !Array.isArray(obj.tx) || !Array.isArray(obj.debts)) {
        return { ok: false, message: 'This file is not a Chil backup.' };
      }
      D.settings = mergeSettings(obj.settings || {});
      D.tx = obj.tx;
      D.rules = obj.rules || {};
      D.biz = cleanBiz(obj.biz);
      D.debts = obj.debts;
      D.cash = cleanCash(obj.cash);
      D.personal = cleanPersonal(obj.personal);
      D.ops = C.Ops.clean(obj.ops);
      if (obj.habits && C.Habits) C.Habits.load(obj.habits, false);
      migrate();
      migrate3();
      Store.commit();
      return { ok: true, counts: { tx: D.tx.length, debts: D.debts.length } };
    },
    // Keep a copy of what is on the phone now, so a restore can be undone.
    saveUndo: function () {
      try { localStorage.setItem('chil.undo', JSON.stringify({ at: new Date().toISOString(), data: Store.exportAll() })); return true; } catch (e) { return false; }
    },
    undoInfo: function () { try { var u = JSON.parse(localStorage.getItem('chil.undo') || 'null'); return u && u.data ? { at: u.at, tx: (u.data.tx || []).length, debts: (u.data.debts || []).length } : null; } catch (e) { return null; } },
    undoRestore: function () {
      var u = null; try { u = JSON.parse(localStorage.getItem('chil.undo') || 'null'); } catch (e) { u = null; }
      if (!u || !u.data) return { ok: false, message: 'Nothing to undo.' };
      var r = Store.importAll(u.data); if (r.ok) { try { localStorage.removeItem('chil.undo'); } catch (e) { /* ignore */ } } return r;
    },
    // Add a backup's records to what is already here. Nothing is deleted and nothing is counted twice.
    mergeAll: function (obj) {
      if (!obj || obj.app !== 'chil' || !Array.isArray(obj.tx) || !Array.isArray(obj.debts)) return { ok: false, message: 'This file is not a Chil backup.' };
      var add = { tx: 0, debts: 0, other: 0 };
      if (obj.habits && C.Habits) C.Habits.load(obj.habits, true);
      function key(x) { return x && x.id ? 'id:' + x.id : JSON.stringify(x); }
      function union(mine, theirs, kf, counter) {
        var seen = {}; mine.forEach(function (x) { seen[kf(x)] = 1; });
        theirs.forEach(function (x) { var k = kf(x); if (!seen[k]) { seen[k] = 1; mine.push(x); if (counter) add[counter]++; } });
        return mine;
      }
      D.tx = union(D.tx, obj.tx, function (x) { return x.code ? 'c:' + x.code + (x.sim || '') : [x.date, x.time, x.amount, x.dir, x.name].join('|'); }, 'tx');
      D.debts = union(D.debts, obj.debts, function (x) { return x.id ? 'id:' + x.id : [x.kind, x.name, x.amount, x.date].join('|'); }, 'debts');
      var ob = cleanBiz(obj.biz);
      D.biz.rows = union(D.biz.rows, ob.rows, key, 'other'); D.biz.stockSnaps = union(D.biz.stockSnaps, ob.stockSnaps, key, 'other'); D.biz.equip = union(D.biz.equip, ob.equip, key, 'other');
      if (D.biz.capital == null && ob.capital != null) D.biz.capital = ob.capital;
      D.personal = union(D.personal, cleanPersonal(obj.personal), key, 'other');
      Object.keys(obj.rules || {}).forEach(function (k) { if (!(k in D.rules)) D.rules[k] = obj.rules[k]; });
      var oc = cleanCash(obj.cash);
      Object.keys(oc.days).forEach(function (d) { if (!D.cash.days[d]) D.cash.days[d] = oc.days[d]; });
      D.cash.used = union(D.cash.used, oc.used, key, 'other'); D.cash.banked = union(D.cash.banked, oc.banked, key, 'other');
      Object.keys(oc.bankBal || {}).forEach(function (k) { if (!(k in D.cash.bankBal)) D.cash.bankBal[k] = oc.bankBal[k]; });
      var bm = {}; (obj.tx || []).forEach(function (r) { bm[r.code + '|' + r.sim] = r; });
      D.tx.forEach(function (r) { var o = bm[r.code + '|' + r.sim]; if (o && !r.conf && o.conf) { ['conf', 'tag', 'bucket', 'xfer', 'dir', 'kind', 'dir0', 'kind0'].forEach(function (f) { if (o[f] !== undefined) r[f] = o[f]; }); } });
      var oo = C.Ops.clean(obj.ops);
      oo.exp.forEach(function (x) { if (!D.ops.exp.some(function (y) { return y.id === x.id; })) { D.ops.exp.push(x); add.other++; } });
      oo.own.forEach(function (x) { if (!D.ops.own.some(function (y) { return y.id === x.id; })) { D.ops.own.push(x); add.other++; } });
      oo.items.forEach(function (x) { if (!D.ops.items.some(function (y) { return y.id === x.id; })) { D.ops.items.push(x); add.other++; } });
      oo.moves.forEach(function (x) { if (!D.ops.moves.some(function (y) { return y.id === x.id; })) { D.ops.moves.push(x); add.other++; } });
      Object.keys(oo.days).forEach(function (d) { var m = D.ops.days[d] = D.ops.days[d] || { sales: [] }; oo.days[d].sales.forEach(function (x) { if (!m.sales.some(function (y) { return y.id === x.id; })) { m.sales.push(x); add.other++; } }); });
      Object.keys(oo.closes).forEach(function (d) { if (!D.ops.closes[d]) D.ops.closes[d] = oo.closes[d]; });
      C.Ops.recompute();
      D.tx.sort(function (a, b) { return (a.ts || '') < (b.ts || '') ? 1 : (a.ts || '') > (b.ts || '') ? -1 : 0; });
      migrate(); migrate3(); Store.commit();
      return { ok: true, added: add };
    },
    // ----- accounts -----
    rawKey: function (k, id) { return keyOf(k, id); },
    keyNames: function () { return Object.keys(KEYS); },
    regKey: PROF_KEY,
    profiles: function () { var r = readReg() || { active: active, list: [{ id: active, name: 'My shop', type: 'business' }] }; return { active: active, list: r.list.filter(spaceOK) }; },
    allProfiles: function () { var r = readReg() || { active: active, list: [] }; return r.list.slice(); },
    setSpaceFilter: function (fn) { spaceOK = fn; },
    // Money messages read on a shopkeeper's phone wait here, on that phone only, until he tags them.
    inbox: function () { try { var v = JSON.parse(localStorage.getItem(INBOX) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } },
    setInbox: function (l) { try { localStorage.setItem(INBOX, JSON.stringify(l)); } catch (e) { /* ignore */ } },
    clearInbox: function () { try { localStorage.removeItem(INBOX); } catch (e) { /* ignore */ } },
    profileType: function () { var p = Store.profiles().list.filter(function (x) { return x.id === active; })[0]; return p ? p.type : 'business'; },
    setProfileType: function (t) {
      var r = readReg(); if (!r) return; r.list.forEach(function (x) { if (x.id === active) x.type = t; }); writeReg(r);
      D.settings.mode = t; Store.commit('settings');
    },
    setProfileName: function (n, id) { var r = readReg(); if (!r) return; r.list.forEach(function (x) { if (x.id === (id || active)) x.name = n; }); writeReg(r); },
    addProfile: function (name, type) {
      var r = readReg() || { active: active, list: [{ id: active, name: 'My shop', type: 'business' }] }, n = 2; while (r.list.some(function (x) { return x.id === 'p' + n; })) n++;
      var id = 'p' + n, ns = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
      ns.mode = type; ns.shopName = name; ns.setupDone = type !== 'business'; if (type !== 'business') { ns.installedAt = new Date().toISOString(); }
      try { localStorage.setItem(keyOf('settings', id), JSON.stringify(ns)); } catch (e) { return null; }
      r.list.push({ id: id, name: name, type: type }); writeReg(r); return id;
    },
    team: function () { var r = readReg(); var t = r && r.team; return t && typeof t === 'object' ? { ownerPin: t.ownerPin || null, staff: Array.isArray(t.staff) ? t.staff : [], pausedShops: Array.isArray(t.pausedShops) ? t.pausedShops : [] } : { ownerPin: null, staff: [] }; },
    setTeam: function (t) { var r = readReg(); if (!r) return; r.team = { ownerPin: t.ownerPin || null, staff: t.staff || [], pausedShops: t.pausedShops || [] }; writeReg(r); },
    // Look at another shop's records for a moment (for the "all shops" view), then put everything back.
    peek: function (id, fn) {
      var sa = active, sv = {}; Object.keys(KEYS).forEach(function (k) { sv[k] = D[k]; });
      try {
        active = id;
        D.settings = mergeSettings(read('settings', {})); D.tx = read('tx', []); D.rules = read('rules', {}); D.debts = read('debts', []);
        D.cash = cleanCash(read('cash', null)); D.ops = C.Ops.clean(read('ops', null));
        return fn();
      } finally { active = sa; Object.keys(sv).forEach(function (k) { D[k] = sv[k]; }); }
    },
    // A shop that belongs to an owner and is run from this phone by a shopkeeper (records come from the cloud).
    addProfileAs: function (id, name) {
      var r = readReg() || { active: active, list: [{ id: active, name: 'My shop', type: 'business' }] };
      if (r.list.some(function (x) { return x.id === id; })) return false;
      var ns = JSON.parse(JSON.stringify(DEFAULT_SETTINGS)); ns.mode = 'business'; ns.shopName = name; ns.setupDone = true; ns.installedAt = new Date().toISOString();
      try { localStorage.setItem(keyOf('settings', id), JSON.stringify(ns)); } catch (e) { return false; }
      r.list.push({ id: id, name: name, type: 'business', remote: true }); writeReg(r); return true;
    },
    // Remove a shop and all its records from this phone (used when a shopkeeper's access ends).
    dropProfile: function (id) {
      var r = readReg(); if (!r) return false;
      Object.keys(KEYS).forEach(function (k) { try { localStorage.removeItem(keyOf(k, id)); } catch (e) { /* ignore */ } });
      r.list = r.list.filter(function (x) { return x.id !== id; });
      if (r.active === id && r.list.length) r.active = r.list[0].id;
      writeReg(r); return true;
    },
    switchTo: function (id) { var r = readReg(); if (!r || !r.list.some(function (x) { return x.id === id; })) return false; r.active = id; writeReg(r); return true; },
    deleteProfile: function (id) {
      var r = readReg(); if (!r || r.list.length < 2 || id === active) return false;
      Object.keys(KEYS).forEach(function (k) { try { localStorage.removeItem(keyOf(k, id)); } catch (e) { /* ignore */ } });
      r.list = r.list.filter(function (x) { return x.id !== id; }); writeReg(r); return true;
    },
    wipe: function () {
      Object.keys(KEYS).forEach(function (k) { try { localStorage.removeItem(keyOf(k)); } catch (e) { /* ignore */ } });
      Store.init();
    },
    // Tags the user can pick from.
    IN_TAGS: ['Sales', 'Refund', 'Gift', 'Loan repaid', 'Business debt', 'Interest', 'Other'],
    OUT_TAGS: ['Food', 'Transport', 'Stock', 'Savings', 'Rent', 'Airtime', 'Family', 'School fees', 'Utilities', 'Business debt', 'Bank charges', 'Other']
  };
  C.Store = Store;
})();
