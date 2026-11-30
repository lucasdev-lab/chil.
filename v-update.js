/* Chil: new version notice. Checks the published config.js now and then (needs internet) and tells the user when a newer version exists. */
(function () {
  var C = window.Chil, U = C.U, S = C.Store, A = C.A, CFG = window.CHIL_CONFIG;
  C.BUILD = '1.0.13';   // the version of the code that is running right now
  var KEY = 'chil.vchk', GAP = 6 * 3600 * 1000;

  function cmp(a, b) {
    var x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
    for (var i = 0; i < Math.max(x.length, y.length); i++) { var d = (x[i] || 0) - (y[i] || 0); if (d) return d > 0 ? 1 : -1; }
    return 0;
  }
  C.cmpVersion = cmp;
  function url() {
    var base = window.ChilApp ? (CFG.SITE_URL || '') : '';
    if (window.ChilApp && !base) return '';
    var sc = document.querySelector('script[src*="config.js"]'), rel = sc ? sc.getAttribute('src').split('?')[0] : 'js/config.js';
    return base + rel + '?x=' + Date.now();
  }
  A.checkUpdate = function (manual) {
    var u = url();
    if (!u || typeof fetch !== 'function') { if (manual) U.toast('Could not check right now'); return Promise.resolve(null); }
    if (!manual) { try { if (Date.now() - (+localStorage.getItem(KEY) || 0) < GAP) return Promise.resolve(null); } catch (e) { /* ignore */ } }
    return fetch(u, { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : Promise.reject(); }).then(function (t) {
      try { localStorage.setItem(KEY, String(Date.now())); } catch (e) { /* ignore */ }
      var m = /VERSION:\s*'([0-9.]+)'/.exec(t); if (!m) return null;
      var latest = m[1];
      A.st.newVer = cmp(latest, C.BUILD) > 0 ? latest : null;
      if (manual) U.toast(A.st.newVer ? 'New version ' + latest + ' is ready' : 'You have the latest version', 3000);
      if (A.st.newVer && A.st.tab === 'money' && !U.$('#sheet.open') && !U.$('#screen-host .screen')) A.refresh();
      return latest;
    }).catch(function () { if (manual) U.toast('No internet. Try again when you are online.', 3500); return null; });
  };
  function sellerLink() {
    var n = String(CFG.SELLER_WHATSAPP || '').replace(/\D/g, '');
    return n ? 'https://wa.me/' + n + '?text=' + encodeURIComponent('Hello, I need the new Chil version ' + (A.st.newVer || '') + '. My Device ID is ' + (C.Act && C.Act.shownId ? C.Act.shownId() : '') + '.') : '';
  }
  A.doUpdate = function () {
    if (window.ChilApp) {
      var link = CFG.APK_URL || '';
      if (link) { var a = document.createElement('a'); a.href = link; a.target = '_blank'; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove(); return; }
      var wa = sellerLink();
      A.sheet('<h2>New version ' + U.esc(A.st.newVer || '') + '</h2><p class="mute">Get the new Chil.apk from your seller. Tap it and tap Install. Your records stay on your phone.</p>' + (wa ? '<a class="btn green block" href="' + wa + '" target="_blank" rel="noopener">Ask my seller on WhatsApp</a><div class="gap"></div>' : '') + '<button class="btn ghost block" id="uv-ok">OK</button>', function (b) { U.$('#uv-ok', b).onclick = A.closeSheet; });
      return;
    }
    U.toast('Updating...', 2500);
    var done = function () { location.reload(); };
    var p = Promise.resolve();
    if ('serviceWorker' in navigator) p = navigator.serviceWorker.getRegistrations().then(function (rs) { return Promise.all(rs.map(function (r) { return r.unregister(); })); });
    p.then(function () { return window.caches ? caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); }) : null; }).then(done, done);
  };
  A.updateBanner = function () {
    if (!A.st.newVer) return '';
    return '<div class="banner green">New version ' + U.esc(A.st.newVer) + ' is ready. <button data-act="upd">' + (window.ChilApp ? 'Get it' : 'Update now') + '</button></div>';
  };

  var origHtml = A.V.more.html, origMount = A.V.more.mount;
  A.V.more.html = function () {
    var h = origHtml(), i = h.indexOf('<div class="card"><h3>About</h3>');
    var card = '<div class="card"><h3>Updates</h3><div class="list-item"><div class="grow"><b>Version ' + C.BUILD + '</b><small>' + (A.st.newVer ? 'New version ' + A.st.newVer + ' is ready' : 'Checks by itself when you are online') + '</small></div><button class="btn small' + (A.st.newVer ? '' : ' ghost') + '" id="s-upd">' + (A.st.newVer ? (window.ChilApp ? 'Get it' : 'Update now') : 'Check now') + '</button></div></div>';
    return i < 0 ? h + card : h.slice(0, i) + card + h.slice(i);
  };
  A.V.more.mount = function (root) {
    origMount(root);
    var b = U.$('#s-upd', root); if (b) b.onclick = function () { if (A.st.newVer) A.doUpdate(); else A.checkUpdate(true).then(function () { if (A.st.tab === 'more') A.refresh(); }); };
  };
  setTimeout(function () {
    try { if (!localStorage.getItem('chil.hint13') && S.D.settings.setupDone) { localStorage.setItem('chil.hint13', '1'); U.toast('Tip: tap the orange name at the top to switch or add accounts', 6000); } } catch (e) { /* ignore */ }
  }, 3500);
  setTimeout(function () { A.checkUpdate(false); }, 5000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) setTimeout(function () { A.checkUpdate(false); }, 1500); });
})();
