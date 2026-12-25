/* Chil Business: "Import from Chil automatic reader" button in the + menu.
   Reads a Chil backup file made by the old tracker or Chil automatic reader and ADDS its payments (never wipes, skips ones already here). */
(function () {
  var C = window.Chil, U = C.U, S = C.Store, A = C.A, P = C.Parser;
  function readFile(file, cb) { var r = new FileReader(); r.onload = function () { cb(null, String(r.result || '')); }; r.onerror = function () { cb(new Error('read')); }; r.readAsText(file); }
  function parse(text) {
    var o; try { o = JSON.parse(text); } catch (e) { return { err: 'That file could not be read. Choose the backup file from Chil automatic reader.' }; }
    if (!o || o.app !== 'chil' || !Array.isArray(o.tx)) return { err: 'This is not a backup file from Chil automatic reader or the old tracker.' };
    var tx = o.tx.filter(function (r) { return r && r.code && (r.dir === 'in' || r.dir === 'out' || r.dir === 'own') && isFinite(+r.amount) && r.date; });
    return { obj: o, tx: tx, skipped: o.tx.length - tx.length };
  }
  A.xImportSheet = function () {
    A.sheet('<h2>Import from Chil automatic reader</h2><p class="mute">Choose the backup file made by Chil automatic reader (or the old tracker). Chil adds its payments to what is here. Nothing is deleted, and payments already here are skipped.</p>' +
      '<label class="btn block" style="margin:8px 0">Choose backup file<input type="file" id="xi-f" accept=".json,application/json,text/plain" style="display:none"></label><div id="xi-r"></div>', function (b) {
      U.$('#xi-f', b).onchange = function () {
        var f = this.files[0]; if (!f) return; var out = U.$('#xi-r', b);
        out.innerHTML = '<p class="mute">Reading…</p>';
        readFile(f, function (e, text) {
          if (e) { out.innerHTML = '<p class="err">Could not read the file.</p>'; return; }
          var p = parse(text); if (p.err) { out.innerHTML = '<p class="err">' + U.esc(p.err) + '</p>'; return; }
          var recs = JSON.parse(JSON.stringify(p.tx)).map(function (r) { delete r.conf; delete r.auto; r.amount = +r.amount; r.imported = 'x'; return r; });
          var m = P.mergeNew(S.D.tx, recs);
          out.innerHTML = '<div class="banner green">Found <b>' + p.tx.length + '</b> payments. <b>' + m.added.length + '</b> are new' + (m.duplicates ? ', ' + m.duplicates + ' already here' : '') + (p.skipped ? ', ' + p.skipped + ' could not be used' : '') + '.</div>' + (m.added.length ? '<button class="btn green block" id="xi-go">Add ' + m.added.length + ' payments</button>' : '<button class="btn ghost block" data-close="1">Close</button>');
          var go = U.$('#xi-go', b); if (!go) return;
          go.onclick = function () {
            if (S.saveUndo) S.saveUndo();
            var n = A.applyRules ? A.applyRules(m.added) : 0, os = p.obj.settings || {}, s = S.D.settings;
            S.D.tx = m.all;
            // phone lines and bank accounts the new payments belong to
            if (os.simNames) Object.keys(os.simNames).forEach(function (k) { if (!s.simNames[k] && m.added.some(function (r) { return String(r.sim) === String(k); })) s.simNames[k] = os.simNames[k]; });
            (os.banks || []).forEach(function (bk) { if (bk && bk.name && !(s.banks || []).some(function (x) { return x.name === bk.name; })) (s.banks = s.banks || []).push(bk); });
            S.commit('tx', 'settings');
            if (A.linkTransfers) A.linkTransfers(m.added);
            A.closeSheet(); A.shell();
            U.toast(m.added.length + ' payments added' + (n ? ' (' + n + ' tagged by your rules)' : '') + '. Tag them in To confirm.', 4200);
            A.go('confirm');
          };
        });
      };
    });
  };
  var o = A.plusSheet;
  A.plusSheet = function () {
    var r = o.apply(this, arguments);
    if (A.role && A.role() === 'staff') return r;
    setTimeout(function () {
      var b = document.querySelector('#sheet .body'), h = b && b.querySelector('h2');
      if (!b || !h || b.querySelector('[data-xi]') || !/^(Enter today|Add)$/.test(h.textContent.trim())) return;
      var btn = document.createElement('button'); btn.className = 'menu-it'; btn.setAttribute('data-xi', '1'); btn.style.cssText = 'flex:2;min-width:0;margin:0';
      btn.innerHTML = '<span class="grow"><b>Import from Chil automatic reader</b><small>Add payments from a backup file</small></span><span class="chev">›</span>';
      var row = document.createElement('div'); row.setAttribute('data-xi', '1'); row.style.cssText = 'display:flex;gap:8px;align-items:stretch;margin:6px 0';
      var cap = document.createElement('p'); cap.className = 'hint'; cap.style.cssText = 'margin:6px 2px 0'; cap.textContent = 'Need help installing or using X tracker (Chil automatic reader)? Contact us 👉👉';
      (b.querySelector('.menu-list') || b).appendChild(cap);
      row.appendChild(btn);
      var num = String((window.CHIL_CONFIG || {}).SELLER_WHATSAPP || '').replace(/\D/g, '');
      if (num) {
        var wa = document.createElement('a'); wa.className = 'xi-wa'; wa.target = '_blank'; wa.rel = 'noopener';
        wa.href = 'https://wa.me/' + num + '?text=' + encodeURIComponent('I need an automatic message reader. Help with installation.');
        wa.style.cssText = 'flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;background:#25D366;color:#fff;border-radius:14px;text-decoration:none;font-weight:700;font-size:13px;padding:8px 6px;text-align:center';
        wa.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.2 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.2-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.8 0-1.3.7-1.9.9-2.2.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.4.6-.3.4c-.1.2-.3.3-.1.6.5.8 1.2 1.5 2 2 .3.2.5.1.7-.1l.5-.6c.2-.2.4-.2.6-.1l1.9.9c.2.1.4.2.5.3.1.2.1.7-.1 1.3z"/></svg><span>Get help</span>';
        wa.onclick = function () { setTimeout(A.closeSheet, 400); };
        row.appendChild(wa);
      }
      (b.querySelector('.menu-list') || b).appendChild(row);
      btn.onclick = function () { A.closeSheet(); setTimeout(A.xImportSheet, 260); };
    }, 80);
    return r;
  };

  /* WhatsApp banner on Money: help to set up automatic reading with Chil automatic reader. Hidden once a file from Chil automatic reader was imported, or when closed. */
  var XB = 'chil.xbanner.off';
  function xbOn() {
    try { if (localStorage.getItem(XB)) return false; } catch (e) { /* ignore */ }
    if (!window.CHIL_CONFIG.SELLER_WHATSAPP) return false;
    if ((A.role && A.role() === 'staff') || (C.SK && C.SK.active && C.SK.active())) return false;
    return !S.D.tx.some(function (r) { return r && r.imported === 'x'; });
  }
  function xbHtml() {
    if (!xbOn()) return '';
    var wa = 'https://wa.me/' + String(window.CHIL_CONFIG.SELLER_WHATSAPP).replace(/\D/g, '') + '?text=' + encodeURIComponent('Hello, I use Chil Business. Please help me set up automatic reading of my M-Pesa and bank messages with Chil automatic reader.');
    return '<div class="xbn" style="position:relative"><a class="helpwa" href="' + wa + '" target="_blank" rel="noopener"><span class="hw-ic"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.2 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.2-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.8 0-1.3.7-1.9.9-2.2.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.4.6-.3.4c-.1.2-.3.3-.1.6.5.8 1.2 1.5 2 2 .3.2.5.1.7-.1l.5-.6c.2-.2.4-.2.6-.1l1.9.9c.2.1.4.2.5.3.1.2.1.7-.1 1.3z"/></svg></span>' +
      '<span class="hw-tx"><b>Want automatic reading?</b><small>Chat with us to set up Chil automatic reader</small></span></a><button type="button" class="xbn-x" aria-label="Close" style="position:absolute;top:4px;right:8px;background:none;border:0;color:#fff;font-size:18px;padding:6px">✕</button></div>';
  }
  if (A.V && A.V.money) {
    var mh = A.V.money.html, mm = A.V.money.mount;
    A.V.money.html = function () { return xbHtml() + mh.apply(this, arguments); };
    A.V.money.mount = function (root) {
      var r = mm.apply(this, arguments), x = root && root.querySelector && root.querySelector('.xbn-x');
      if (x) x.onclick = function (e) { e.preventDefault(); try { localStorage.setItem(XB, '1'); } catch (er) { /* ignore */ } var n = x.closest('.xbn'); if (n) n.remove(); };
      return r;
    };
  }
})();
