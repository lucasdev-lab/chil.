/* Chil start-up: splash, activation, setup, lock, then the app. */
(function () {
  var C = window.Chil, U = C.U, S = C.Store, A = C.A, Act = C.Act;
  var hiddenAt = 0;

  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function splash(first) {
    var s = S.D.settings, today = U.todayISO();
    var morning = !first && s.setupDone && s.greetedDate !== today;
    A.screen('splash', '<div class="scene">' + C.Logo.SUNRISE + '</div><div class="below">' + C.Logo.lockup(48, 34) +
      (morning ? '<div class="msg">' + U.esc(s.openMsg) + '</div>' : '<div class="tag">Your money, sorted.</div>') + '<div class="dots"><i></i><i></i><i></i></div></div>');
    if (morning) { s.greetedDate = today; S.commit('settings'); }
  }

  function start() {
    A.clearScreen();
    U.$('#app').classList.remove('hide');
    A.nav.start();
    var last = 'home';
    try { last = sessionStorage.getItem('chil.last') || 'home'; } catch (e) { /* ignore */ }
    if (!A.V[last] || last === 'add') last = 'home';
    if (A.needWho && A.needWho()) { A.whoScreen(function () { A.go('home', true); }); return; }
    A.go(last, true);
    try {
      var cl = C.Cloud;
      if (cl && cl.enabled() && cl.signedIn() && !(C.SK && C.SK.active())) {
        if (!localStorage.getItem('chil.cloud.init')) setTimeout(function () { cl.firstSync(); }, 1500);
        setTimeout(function () { cl.actPull().then(function (ch) { if (ch) location.reload(); }); }, 2500);
      }
    } catch (e) { /* ignore */ }
  }

  function afterActivation() {
    var s = S.D.settings;
    function lockThen() {
      if (s.pin) A.lock(start); else start();
    }
    if (!s.setupDone) A.setup(lockThen); else lockThen();
  }

  function fatal(e) {
    try { console.error(e); } catch (x) { /* ignore */ }
    document.body.innerHTML = '<div style="padding:28px;font:16px system-ui"><h2>Chil could not start</h2><p>Please close the app and open it again. If this keeps happening, contact the seller.</p></div>';
  }

  async function boot() {
    try {
      S.init();
      splash(false);
      var t0 = Date.now();
      await Act.load();
      var sub = Act.state();
      var left = 1500 - (Date.now() - t0);
      if (left > 0) await wait(left);
      function ownerPath() {
        var k = Act.state();
        if (k.kind === 'none') A.activationScreen(afterActivation);
        else if (k.kind === 'blocked' || k.kind === 'clock' || k.kind === 'expired') A.subLock(k);
        else afterActivation();
      }
      function gate() {
        var SK = C.SK; if (SK && SK.align) { try { SK.align(); } catch (e) { /* ignore */ } }
        if (SK && SK.active()) { if (SK.blocked()) A.skBlocked(); else if (SK.status() !== 'ok') A.skWaiting(); else start(); return; }
        if (SK && SK.needRole()) { A.roleScreen(ownerPath); return; }
        try { if (C.Cloud && C.Cloud.signedIn() && localStorage.getItem('chil.keep') === '0' && !sessionStorage.getItem('chil.sess') && !(SK && (SK.space() === 'shopkeeper' || SK.active()))) C.Cloud.signOut(); } catch (e) { /* ignore */ }
        if (C.Cloud && C.Cloud.enabled() && !C.Cloud.signedIn() && !(SK && SK.space() === 'shopkeeper')) { A.loginGate(); return; }
        ownerPath();
      }
      if (!A.privacy.accepted()) { A.privacy.screen(gate); return; }
      gate();
    } catch (e) { fatal(e); }
  }

  // If the end date passes while the app is open, lock it.
  document.addEventListener('chil-subchanged', function () { var k = Act.state().kind; if (k === 'expired' || k === 'blocked' || k === 'clock' || window.__locked) location.reload(); });
  function subWatch() { var k = Act.state().kind; if (k === 'expired' || k === 'blocked' || k === 'clock') location.reload(); }
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) subWatch();
    var s = S.D.settings;
    if (!s || !s.pin) return;
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (hiddenAt && U.$('#app') && !U.$('#app').classList.contains('hide') && !U.$('#screen-host .screen')) {
      var away = (Date.now() - hiddenAt) / 60000;
      if (away >= s.autoLockMin) { A.closeSheet(); A.lock(function () { A.refresh(); }); }
    }
  });

  // Keep the "closing time" banner fresh while the app is open.
  setInterval(subWatch, 60000);
  setInterval(function () { if (A.st.tab === 'home' && !document.hidden && !U.$('#sheet.open')) { var m = U.$('#main'); if (m && !U.$('#screen-host .screen')) A.refresh(); } }, 60000);

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && (!window.ChilApp || C.REMOTE)) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { /* offline use is optional */ }); });
  }
  boot();
})();
