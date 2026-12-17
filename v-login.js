/* Everyone logs in with an email. The phone keeps a copy so Chil still works with no internet. */
(function () {
  'use strict';
  var C = window.Chil, A = C.A, U = C.U;
  A.loginGate = function (startUp) {
    var up = !!startUp;
    function keepOn() { try { return localStorage.getItem('chil.keep') !== '0'; } catch (e) { return true; } }
    function draw() {
      A.screen('', '<div class="pad center" style="justify-content:center">' + C.Logo.icon(64) + '<h2 style="margin-top:14px">' + (up ? 'Create your Chil account' : 'Log in to Chil') + '</h2>' +
        '<p class="mute" style="max-width:320px">' + (up ? 'Use your email. Your records are kept safely in your account, so a new phone needs only your email and password.' : 'Type your email and password. Your records are in your account.') + '</p>' +
        '<div style="width:100%;max-width:340px;margin-top:8px;text-align:left"><label class="f">Email</label><input class="in" id="lg-em" type="email" autocomplete="email" placeholder="you@example.com">' +
        '<label class="f">Password</label><input class="in" id="lg-pw" type="password" autocomplete="' + (up ? 'new-password' : 'current-password') + '" placeholder="At least 6 characters">' +
        '<label class="chk"><input type="checkbox" id="lg-show"> Show password</label><label class="chk"><input type="checkbox" id="lg-keep"' + (keepOn() ? ' checked' : '') + '> Remember me on this phone</label><div class="err" id="lg-err" style="min-height:20px"></div>' +
        '<button class="btn green block" id="lg-go" style="min-height:52px">' + (up ? 'Create account' : 'Log in') + '</button><div class="gap"></div>' +
        '<button class="btn ghost block" id="lg-sw" style="min-height:52px">' + (up ? 'I already have an account' : 'Create a new account') + '</button>' +
        (up ? '' : '<div class="gap"></div><button class="btn ghost block" id="lg-fg" style="min-height:52px">I forgot my password</button>') +
        '</div></div>', function (root) {
        var err = U.$('#lg-err', root), em = U.$('#lg-em', root), pw = U.$('#lg-pw', root);
        U.$('#lg-show', root).onchange = function () { pw.type = this.checked ? 'text' : 'password'; };
        U.$('#lg-sw', root).onclick = function () { up = !up; draw(); };
        var fg = U.$('#lg-fg', root);
        if (fg) fg.onclick = function () { if (!em.value.trim()) { err.textContent = 'Type your email first.'; return; } C.Cloud.reset(em.value.trim()).then(function () { err.style.color = 'inherit'; err.textContent = 'We sent a reset link to ' + em.value.trim() + '.'; }, function (e) { err.style.color = ''; err.textContent = C.Cloud.friendly(e); }); };
        function go() {
          err.style.color = ''; err.textContent = '';
          if (!em.value.trim() || !pw.value) { err.textContent = 'Please type your email and password.'; return; }
          var btn = U.$('#lg-go', root); btn.disabled = true; btn.textContent = 'Please wait...';
          (up ? C.Cloud.signUp(em.value.trim(), pw.value) : C.Cloud.signIn(em.value.trim(), pw.value)).then(function () {
            try { localStorage.setItem('chil.keep', U.$('#lg-keep', root).checked ? '1' : '0'); } catch (e) { /* ignore */ }
            if (A.pwStore) A.pwStore(em.value.trim(), pw.value);
            var done = false, next = function () { if (done) return; done = true; C.Cloud.actPull().then(function () { location.reload(); }, function () { location.reload(); }); };
            var first = true; try { first = !localStorage.getItem('chil.cloud.init'); } catch (e) { first = true; }
            // phone already has records: save a backup file first, so nothing can be lost
            if (first && C.Cloud.hasData() && A.doBackup) { btn.textContent = 'Saving a backup of this phone...'; setTimeout(next, 6000); try { A.doBackup(next); } catch (e) { next(); } }
            else next();
          }, function (e) { btn.disabled = false; btn.textContent = up ? 'Create account' : 'Log in'; err.textContent = C.Cloud.friendly(e); });
        }
        U.$('#lg-go', root).onclick = go;
        pw.onkeydown = function (e) { if (e.key === 'Enter') go(); };
      });
    }
    draw();
  };

  // If the login ends while Chil is open (or the phone was logged out), go back to the login screen. Never stay inside.
  var shown = false;
  function needGate() {
    var SK = C.SK;
    return C.Cloud && C.Cloud.enabled() && !C.Cloud.signedIn() && !(SK && ((SK.space && SK.space() === 'shopkeeper') || (SK.active && SK.active()))) && A.privacy && A.privacy.accepted();
  }
  function check() { if (!shown && needGate()) { shown = true; A.loginGate(); } }
  document.addEventListener('chil-loggedout', function () { setTimeout(check, 50); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) setTimeout(check, 300); });
})();
