/* Chil Business: "Import from X tracker" button in the + menu.
   Reads a Chil backup file made by the old tracker or X tracker and ADDS its payments (never wipes, skips ones already here). */
(function () {
  var C = window.Chil, U = C.U, S = C.Store, A = C.A, P = C.Parser;
  function readFile(file, cb) { var r = new FileReader(); r.onload = function () { cb(null, String(r.result || '')); }; r.onerror = function () { cb(new Error('read')); }; r.readAsText(file); }
  function parse(text) {
    var o; try { o = JSON.parse(text); } catch (e) { return { err: 'That file could not be read. Choose the backup file from X tracker.' }; }
    if (!o || o.app !== 'chil' || !Array.isArray(o.tx)) return { err: 'This is not a backup file from X tracker or the old tracker.' };
    var tx = o.tx.filter(function (r) { return r && r.code && (r.dir === 'in' || r.dir === 'out' || r.dir === 'own') && isFinite(+r.amount) && r.date; });
    return { obj: o, tx: tx, skipped: o.tx.length - tx.length };
  }
  A.xImportSheet = function () {
    A.sheet('<h2>Import from X tracker</h2><p class="mute">Choose the backup file made by X tracker (or the old tracker). Chil adds its payments to what is here. Nothing is deleted, and payments already here are skipped.</p>' +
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
      var btn = document.createElement('button'); btn.className = 'menu-it'; btn.setAttribute('data-xi', '1');
      btn.innerHTML = '<span class="grow"><b>Import from X tracker</b><small>Add payments from a backup file</small></span><span class="chev">›</span>';
      (b.querySelector('.menu-list') || b).appendChild(btn);
      btn.onclick = function () { A.closeSheet(); setTimeout(A.xImportSheet, 260); };
    }, 80);
    return r;
  };
})();
