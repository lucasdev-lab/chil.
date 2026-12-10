/* Chil Android app: reads M-Pesa and bank messages automatically, only from senders the user chooses.
   Active only inside the Android app (window.ChilApp is provided by the app). In a browser this file does nothing. */
(function () {
  var C = window.Chil, U = C.U, S = C.Store, A = C.A, P = C.Parser;
  if (!window.ChilApp) return;
  var App = window.ChilApp;
  var DEFAULTS = ['MPESA', 'KCB', 'EQUITY', 'COOP', 'NCBA', 'STANBIC', 'ABSA'];

  function cfg() {
    var s = S.D.settings;
    if (!s.sms) s.sms = { on: false, since: 0, sim: 1, senders: DEFAULTS.map(function (n) { return { n: n, on: true }; }) };
    return s.sms;
  }
  function hasPerm() { try { return !!App.perm(); } catch (e) { return false; } }
  function activeSenders() { return cfg().senders.filter(function (x) { return x.on; }).map(function (x) { return x.n; }); }

  /* ----- reading ----- */
  var busy = false;
  A.smsSync = function (opts) {
    opts = opts || {};
    var c = cfg();
    if (busy || !c.on || !hasPerm()) { if (opts.manual && !hasPerm()) U.toast('Allow reading messages first'); return; }
    var names = activeSenders(); if (!names.length) { if (opts.manual) U.toast('Add at least one sender first'); return; }
    busy = true;
    var out;
    try { out = JSON.parse(App.read(JSON.stringify(names), Math.max(0, (c.since || 0) - 86400000)) || '[]'); } catch (e) { out = []; }
    busy = false;
    if (!out.length) { if (opts.manual) U.toast('No new messages from your senders'); return; }
    var text = out.map(function (m) { return m.b; }).join('\n\n');
    var res = P.parseMessages(text, c.sim || 1);
    var ms = A.intakeMerge ? A.intakeMerge(res.records) : P.mergeNew(S.D.tx, res.records);
    var maxd = c.since || 0; out.forEach(function (m) { if (m.d > maxd) maxd = m.d; });
    if (!ms.added.length) { c.since = maxd; S.commit('settings'); if (opts.manual) U.toast('Nothing new. Everything is already added.'); return; }
    if (A.fairBlocked && A.fairBlocked()) return;
    if (C.SK && C.SK.active()) { var nn = A.intakeSave(ms.added); c.since = maxd; S.commit('settings'); U.toast(ms.added.length + ' new message' + (ms.added.length > 1 ? 's' : '') + ' waiting in Money', 3800); if (!U.$('#screen-host .screen') && !U.$('#sheet.open')) A.refresh(); return; }
    var n = A.applyRules(ms.added);
    S.D.tx = ms.all; S.D.settings.lastImportAt = U.todayISO(); c.since = maxd;
    S.commit('tx', 'settings');
    var lk = A.linkTransfers(ms.added);
    var today = U.todayISO(), todayN = ms.added.filter(function (r) { return r.date === today; }).length;
    if (A.fairUse) A.fairUse(todayN);
    U.toast(ms.added.length + ' new message' + (ms.added.length > 1 ? 's' : '') + ' added automatically' + (n ? ', ' + n + ' tagged by your rules' : ''), 3800);
    if (!U.$('#screen-host .screen') && !U.$('#sheet.open')) A.refresh();
  };

  /* ----- permission result from the app ----- */
  window.chilPerm = function (ok) {
    if (ok) { var c = cfg(); c.on = true; if (!c.since) c.since = Date.now() - 30 * 86400000; S.commit('settings'); U.toast('Allowed. Reading your messages...'); A.smsSync({ manual: true }); }
    else A.permHelpSheet();
    if (A.st.tab === 'more') A.refresh();
  };

  /* ----- instructions (not warnings) ----- */
  A.permHelpSheet = function () {
    A.sheet('<h2>Allow Chil to read messages</h2><p class="mute">Follow these steps once.</p>' +
      '<ol style="padding-left:20px;line-height:1.7"><li>Tap <b>Open app settings</b> below.</li><li>Tap the <b>three dots</b> at the top right and choose <b>Allow restricted settings</b>. (If you do not see it, go to the next step.)</li><li>Tap <b>Permissions</b>, then <b>SMS</b>, then choose <b>Allow</b>.</li><li>Come back to Chil and tap <b>Read now</b>.</li></ol>' +
      '<button class="btn block" id="ph-set">Open app settings</button><div class="gap"></div><button class="btn ghost block" id="ph-ok">Done</button>', function (b) {
      U.$('#ph-set', b).onclick = function () { try { App.openSettings(); } catch (e) { /* ignore */ } };
      U.$('#ph-ok', b).onclick = function () { A.closeSheet(); if (hasPerm()) window.chilPerm(true); };
    });
  };

  /* ----- choose senders ----- */
  function pickerSheet() {
    var found = [];
    try { found = JSON.parse(App.senders() || '[]'); } catch (e) { found = []; }
    var c = cfg(), have = {}; c.senders.forEach(function (x) { have[x.n.toUpperCase()] = 1; });
    var list = found.filter(function (x) { return !have[x.a.toUpperCase()]; }).slice(0, 80);
    A.sheet('<h2>Choose from my messages</h2><p class="mute">These are the senders in your Messages app. Tick the ones Chil should read, like MPESA or your bank.</p>' +
      (list.length ? '<div style="max-height:46vh;overflow:auto">' + list.map(function (x, i) { return '<label class="list-item" style="cursor:pointer"><input type="checkbox" data-p="' + i + '" style="width:22px;height:22px;margin-right:10px"><span class="grow"><b>' + U.esc(x.a) + '</b><small>' + x.n + ' message' + (x.n === 1 ? '' : 's') + '</small></span></label>'; }).join('') + '</div>' : '<p class="hint">Nothing more to add. Allow reading messages first, or type a name instead.</p>') +
      '<div class="gap"></div><button class="btn green block" id="pk-save">Add ticked senders</button>', function (b) {
      U.$('#pk-save', b).onclick = function () {
        var n = 0; U.$$('[data-p]', b).forEach(function (x) { if (x.checked) { c.senders.push({ n: list[+x.getAttribute('data-p')].a, on: true }); n++; } });
        S.commit('settings'); A.closeSheet(); if (n) U.toast(n + ' sender' + (n > 1 ? 's' : '') + ' added'); A.refresh();
      };
    });
  }
  function addNameSheet() {
    A.sheet('<h2>Add a sender</h2><p class="mute">Type the name exactly as it shows in your Messages app, for example MPESA or a bank name.</p><label class="f">Sender name</label><input class="in" id="sn-name" maxlength="30" autocapitalize="characters"><div class="err" id="sn-err"></div><button class="btn green block" id="sn-save">Add</button>', function (b) {
      U.$('#sn-save', b).onclick = function () {
        var v = U.$('#sn-name', b).value.trim(), c = cfg();
        if (v.length < 3) { U.$('#sn-err', b).textContent = 'Type at least 3 letters.'; return; }
        if (c.senders.some(function (x) { return x.n.toUpperCase() === v.toUpperCase(); })) { U.$('#sn-err', b).textContent = 'This sender is already in your list.'; return; }
        c.senders.push({ n: v, on: true }); S.commit('settings'); A.closeSheet(); A.refresh();
      };
    });
  }

  /* ----- Settings card ----- */
  A.smsCardHTML = function () {
    var c = cfg(), ok = hasPerm();
    var h = '<div class="card"><h3>Automatic reading</h3><div class="list-item"><div class="grow"><b>' + (ok ? (c.on ? 'On' : 'Off') : 'Not allowed yet') + '</b><small>' + (ok ? 'Chil reads new messages from your senders when you open it.' : 'Allow Chil to read your messages. It reads only the senders below.') + '</small></div>' +
      (ok ? '<button class="btn small ' + (c.on ? 'ghost' : '') + '" id="sm-tog">' + (c.on ? 'Turn off' : 'Turn on') + '</button>' : '<button class="btn small" id="sm-allow">Allow</button>') + '</div>';
    h += '<label class="f">Senders Chil reads</label>' + (c.senders.map(function (x, i) {
      return '<div class="list-item"><div class="grow"><b>' + U.esc(x.n) + '</b></div><button class="btn small ' + (x.on ? '' : 'ghost') + '" data-st="' + i + '">' + (x.on ? 'On' : 'Off') + '</button><button class="btn small ghost" data-sd="' + i + '" aria-label="Remove ' + U.esc(x.n) + '" style="color:var(--red)">✕</button></div>';
    }).join('') || '<p class="hint">No senders yet.</p>');
    h += '<div class="row" style="margin-top:8px"><button class="btn ghost small grow" id="sm-pick">Choose from my messages</button><button class="btn ghost small grow" id="sm-add">Add a name</button></div>';
    var sims = [1, 2, 3].map(function (n) { return '<option value="' + n + '"' + (c.sim === n ? ' selected' : '') + '>' + U.esc(S.D.settings.simNames[n] || 'SIM ' + n) + '</option>'; }).join('');
    h += '<label class="f">These messages belong to</label><select class="sel" id="sm-sim">' + sims + '</select>';
    h += '<div class="row" style="margin-top:10px"><button class="btn grow" id="sm-now">Read now</button><button class="btn ghost grow" id="sm-help">How to allow</button></div></div>';
    return h;
  };
  var origHtml = A.V.more.html, origMount = A.V.more.mount;
  A.V.more.html = function () {
    var h = origHtml(), i = h.indexOf('<div class="card"><h3>My SIM cards</h3>');
    return i < 0 ? h : h.slice(0, i) + A.smsCardHTML() + h.slice(i);
  };
  A.V.more.mount = function (root) {
    origMount(root);
    var c = cfg();
    function on(id, fn) { var el = U.$(id, root); if (el) el.onclick = fn; }
    on('#sm-allow', function () { try { App.ask(); } catch (e) { A.permHelpSheet(); } });
    on('#sm-tog', function () { c.on = !c.on; if (c.on && !c.since) c.since = Date.now() - 30 * 86400000; S.commit('settings'); A.refresh(); if (c.on) A.smsSync({ manual: true }); });
    on('#sm-now', function () { if (!hasPerm()) { try { App.ask(); } catch (e) { A.permHelpSheet(); } return; } if (!c.on) { c.on = true; if (!c.since) c.since = Date.now() - 30 * 86400000; S.commit('settings'); } A.smsSync({ manual: true }); });
    on('#sm-help', A.permHelpSheet);
    on('#sm-pick', pickerSheet);
    on('#sm-add', addNameSheet);
    U.$$('[data-st]', root).forEach(function (b) { b.onclick = function () { var x = c.senders[+b.getAttribute('data-st')]; x.on = !x.on; S.commit('settings'); A.refresh(); }; });
    U.$$('[data-sd]', root).forEach(function (b) { b.onclick = function () { var i = +b.getAttribute('data-sd'), x = c.senders[i]; A.confirm('Remove ' + x.n + '?', 'Chil stops reading this sender. Records already saved stay.', 'Remove', function () { c.senders.splice(i, 1); S.commit('settings'); A.closeSheet(); A.refresh(); }, true); }; });
    var sim = U.$('#sm-sim', root); if (sim) sim.onchange = function () { c.sim = +sim.value; S.commit('settings'); U.toast('Saved'); };
  };

  /* ----- when to read ----- */
  setTimeout(function () { if (U.$('#app') && !U.$('#app').classList.contains('hide')) A.smsSync(); }, 2500);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) setTimeout(function () { if (U.$('#app') && !U.$('#app').classList.contains('hide') && !U.$('#screen-host .screen')) A.smsSync(); }, 800); });

  /* ----- no-permission ways in: Share to Chil, and copied messages ----- */
  function looksLikeMsg(t) { return /confirmed|m-pesa|mpesa|received|sent to|paid to/i.test(t || '') && /ksh/i.test(t || ''); }
  function hash(t) { var h = 0; for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return String(h); }
  function ready() { return !!(A.st && S.D && S.D.settings && S.D.settings.setupDone !== undefined && U.$('#sheet') && !U.$('#screen-host .screen')); }
  function takeShared() {
    var t = ''; try { t = App.takeShared ? App.takeShared() : ''; } catch (e) { t = ''; }
    if (!t) return false;
    if (!U.$('#sheet') || U.$('#screen-host .screen')) { try { sessionStorage.setItem('chil.shared', t); } catch (e) { /* ignore */ } return true; }
    A.V.add.reopen(t, ''); return true;
  }
  window.chilShared = function () { takeShared(); };
  var lastClip = '';
  function checkClip() {
    if (!ready() || U.$('#sheet.open')) return;
    var t = ''; try { t = App.clip ? App.clip() : ''; } catch (e) { t = ''; }
    if (!t || !looksLikeMsg(t)) return;
    var h = hash(t), seen = ''; try { seen = localStorage.getItem('chil.clip') || ''; } catch (e) { /* ignore */ }
    if (h === seen || h === lastClip) return;
    lastClip = h;
    A.sheet('<h2>Add the messages you copied?</h2><p class="mute">Chil found M-Pesa messages on your clipboard.</p><button class="btn green block" id="cl-yes">Read them now</button><div class="gap"></div><button class="btn ghost block" id="cl-no">Not now</button>', function (b) {
      U.$('#cl-no', b).onclick = function () { try { localStorage.setItem('chil.clip', h); } catch (e) { /* ignore */ } A.closeSheet(); };
      U.$('#cl-yes', b).onclick = function () { try { localStorage.setItem('chil.clip', h); } catch (e) { /* ignore */ } A.V.add.reopen(t, ''); };
    });
  }
  setTimeout(function () { var s0 = ''; try { s0 = sessionStorage.getItem('chil.shared') || ''; sessionStorage.removeItem('chil.shared'); } catch (e) { /* ignore */ } if (s0) A.V.add.reopen(s0, ''); else if (!takeShared()) checkClip(); }, 2500);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) setTimeout(function () { if (!takeShared()) checkClip(); }, 800); });
})();
