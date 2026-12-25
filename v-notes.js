/* Chil: Notifications. A friendly inbox (bell in the top bar): records to tag, backup, update, and messages from the seller. */
(function () {
  var C = window.Chil, U = C.U, S = C.Store, A = C.A, CFG = window.CHIL_CONFIG;
  var KR = 'chil.notes.read', KN = 'chil.notes.cache', KC = 'chil.notes.chk';
  function jget(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }
  function jset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } }

  function toTag() { return S.D.tx.filter(A.needsTag); }
  function notices() { var n = jget(KN, []); return Array.isArray(n) ? n : []; }
  function isRead(id) { return jget(KR, []).indexOf(id) >= 0; }
  function markRead(id) { var r = jget(KR, []); if (r.indexOf(id) < 0) { r.push(id); jset(KR, r.slice(-200)); } }

  // number shown on the bell
  A.notesCount = function () {
    var n = toTag().length ? 1 : 0;
    if (!A.staffUI()) n += C.Ops.unseenAlerts().length;
    notices().forEach(function (x) { if (!isRead(x.id)) n++; });
    if (A.st && A.st.newVer) n++;
    if (C.Extras) n += C.Extras.count();
    return n;
  };

  // refresh the red dot on the bell without redrawing the page
  A.updateBell = function () {
    var b = document.querySelector('.bell'); if (!b) return;
    var d = b.querySelector('.dot-n'), n = A.notesCount();
    if (d) d.parentNode.removeChild(d);
    if (n) { var i = document.createElement('i'); i.className = 'dot-n'; i.textContent = n; b.appendChild(i); }
  };

  // the seller can publish messages by editing notices.json on GitHub
  function noticesUrl() {
    var sc = document.querySelector('script[src*="config.js"]'), rel = sc ? sc.getAttribute('src').split('?')[0] : 'js/config.js';
    var base = window.ChilApp && !C.REMOTE ? (CFG.SITE_URL || '') : '';
    if (window.ChilApp && !C.REMOTE && !base) return '';
    return base + rel.replace(/(js\/)?config\.js$/, 'notices.json') + '?x=' + Date.now();
  }
  A.checkNotices = function () {
    var u = noticesUrl();
    if (!u || typeof fetch !== 'function') return;
    try { if (Date.now() - (+localStorage.getItem(KC) || 0) < 3 * 3600 * 1000) return; } catch (e) { /* ignore */ }
    fetch(u, { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : Promise.reject(); }).then(function (j) {
      try { localStorage.setItem(KC, String(Date.now())); } catch (e) { /* ignore */ }
      var list = (j && j.notices || []).filter(function (x) { return x && x.id && x.title; }).slice(0, 20)
        .map(function (x) { return { id: String(x.id), title: String(x.title).slice(0, 80), body: String(x.body || '').slice(0, 400), date: String(x.date || '') }; });
      jset(KN, list);
      if (A.st.tab === 'home' || A.st.tab === 'notes') { A.shell(); if (A.st.tab === 'notes') A.refresh(); }
    }).catch(function () { /* offline: keep what is saved */ });
  };

  A.V.notes = {
    html: function () {
      var tl = toTag(), h = '<h1 class="page-title">Notifications</h1>';
      var any = false;
      var al = (S.D.ops.alerts || []).slice().sort(function (a, b) { return b.at - a.at; }).slice(0, 20);
      if (al.length && !A.staffUI()) {
        any = true;
        h += al.map(function (a) { if (a.type === 'flag') return '<div class="note new" style="border-left:4px solid #d32f2f"><span class="nb" style="color:#d32f2f">' + A.IC.bell + '</span><div class="grow"><b style="color:#d32f2f">KSh ' + U.money2(a.amount) + ' from ' + U.esc(a.name) + ' marked Not business</b><p>' + U.esc(a.by || 'Shopkeeper') + ' tagged money received on ' + U.fmtDay(a.date) + '</p></div></div>'; return '<div class="note' + (a.seen ? '' : ' new') + '"><span class="nb">' + A.IC.bell + '</span><div class="grow"><b>' + U.esc(a.name) + ' is finished</b><p>' + (a.by ? U.esc(a.by) + ' marked it finished' : 'Marked finished') + ', ' + U.fmtDay(new Date(a.at).toISOString().slice(0, 10)) + ' ' + U.time12(new Date(a.at).toTimeString().slice(0, 5)) + '</p><button class="btn small" data-n="stk">See stock</button></div></div>'; }).join('') + '<div class="gap"></div>';
      }
      if (tl.length) {
        any = true;
        var sh = tl.slice().sort(function (a, b) { return a.ts < b.ts ? 1 : -1; }).slice(0, 25);
        h += '<div class="note new"><span class="nb">' + A.IC.bell + '</span><div class="grow"><b>' + tl.length + (tl.length === 1 ? ' payment is' : ' payments are') + ' waiting for you to confirm</b>' +
          '<p>Chil never counts a payment as business on its own. Tell it what each one was. It takes a minute.</p><button class="btn small" data-n="untag">Open only these</button></div></div>';
        h += sh.map(function (r) {
          return '<button class="list-item" data-tag="' + r.code + '" style="width:100%;text-align:left"><div class="grow"><b>' + U.esc(r.name) + '</b><small>' + U.fmtDayYear(r.date) + ' · ' + (r.dir === 'in' ? 'received' : 'sent') + '</small></div><b class="num ' + (r.dir === 'in' ? 'pos' : 'neg') + '">' + (r.dir === 'in' ? '+' : '−') + U.money2(r.amount) + '</b></button>';
        }).join('');
        if (tl.length > sh.length) h += '<p class="hint">Showing the newest ' + sh.length + '. The rest will show after you tag these.</p>';
        h += '<div class="gap"></div>';
      }
      if (A.st.newVer) { any = true; h += '<div class="note new"><span class="nb">' + A.IC.bell + '</span><div class="grow"><b>Chil ' + U.esc(A.st.newVer) + ' is ready</b><p>A newer version is available.</p><button class="btn small" data-n="upd">Update</button></div></div>'; }
      if (A.backupDue && A.backupDue()) { any = true; h += '<div class="note"><span class="nb">' + A.IC.bell + '</span><div class="grow"><b>A good time to save a backup</b><p>It keeps your records safe if your phone is lost.</p><button class="btn small" data-n="bk">Save a backup</button></div></div>'; }
      var ex = C.Extras ? C.Extras.notes() : ''; if (ex) { any = true; h += ex; }
      notices().forEach(function (x) {
        any = true;
        var nw = !isRead(x.id);
        h += '<div class="note' + (nw ? ' new' : '') + '"><span class="nb">' + A.IC.bell + '</span><div class="grow"><b>' + U.esc(x.title) + '</b>' + (x.body ? '<p>' + U.esc(x.body) + '</p>' : '') + (x.date ? '<small class="mute">' + U.esc(x.date) + '</small>' : '') + '</div></div>';
      });
      if (!any) h += '<div class="empty"><b>You are all caught up</b>Nothing needs you right now. Messages from Chil will show here.</div>';
      return h;
    },
    mount: function (root) {
      notices().forEach(function (x) { markRead(x.id); });
      if (!A.staffUI() && C.Ops.unseenAlerts().length) { setTimeout(function () { (S.D.ops.alerts || []).forEach(function (a) { a.seen = true; }); S.commit('ops'); A.updateBell(); }, 1500); }
      var sk = U.$('[data-n=stk]', root); if (sk) sk.onclick = function () { A.go('stock'); };
      if (C.Extras) C.Extras.wire(root);
      A.updateBell();
      U.$$('[data-tag]', root).forEach(function (b) { b.onclick = function () { A.tagSheet(b.getAttribute('data-tag')); }; });
      var ut = U.$('[data-n=untag]', root); if (ut) ut.onclick = function () { A.st.onlyUntagged = true; A.st.mPer = 'all'; A.st.month = 'all'; A.go('money'); };
      var u = U.$('[data-n=upd]', root); if (u) u.onclick = function () { A.doUpdate(); };
      var k = U.$('[data-n=bk]', root); if (k) k.onclick = function () { A.doBackup(function () { A.refresh(); }); };
    }
  };
  setTimeout(function () { A.checkNotices(); }, 6000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) setTimeout(A.checkNotices, 2000); });
})();
