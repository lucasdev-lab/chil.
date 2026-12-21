/* Chil: Habits (all spaces), the movable floating circle, the movable tagging bar, and the hiring email. */
(function () {
  var C = window.Chil, U = C.U, A = C.A, st = A.st;
  var PX = 76; /* 10 mm radius = 20 mm across */

  /* ---------- storage: one habit book per space on this phone ---------- */
  function space() { try { return (C.SK && C.SK.space && C.SK.space()) || 'owner'; } catch (e) { return 'owner'; } }
  function key(sp) { return 'chil.habits.' + (sp || space()); }
  function load(sp) { var d = null; try { d = JSON.parse(localStorage.getItem(key(sp)) || 'null'); } catch (e) { d = null; } if (!d || !Array.isArray(d.list)) d = { list: [], done: {}, sealed: {} }; d.done = d.done || {}; d.sealed = d.sealed || {}; return d; }
  function save(d, sp) { try { localStorage.setItem(key(sp), JSON.stringify(d)); } catch (e) { /* ignore */ } }
  function iso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function addDays(s, n) { var p = s.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2] + n); return iso(d); }
  function activeOn(d, day) { return d.list.filter(function (h) { return h.from <= day && (!h.end || h.end >= day); }); }
  function stat(d, day) { var a = activeOn(d, day), got = (d.done[day] || []).filter(function (id) { return a.some(function (h) { return h.id === id; }); }).length; return { n: a.length, got: got, pct: a.length ? Math.round(got * 100 / a.length) : null }; }
  function range(d, from, to) {
    var today = U.todayISO(), n = 0, got = 0, day;
    if (to > today) to = today;
    for (day = from; day <= to; day = addDays(day, 1)) { var s = stat(d, day); n += s.n; got += s.got; }
    return n ? Math.round(got * 100 / n) : null;
  }
  function first(d) { return d.list.reduce(function (m, h) { return !m || h.from < m ? h.from : m; }, ''); }
  /* A day is locked once it is over, or once you have sealed it as honest. */
  function locked(d, day) { return day < U.todayISO() || !!(d.sealed && d.sealed[day]); }
  var PLEDGE = 'There are only three you can never lie to: God, Satan and yourself.';
  function pctTxt(p) { return p == null ? '–' : p + '%'; }

  C.Habits = {
    pct: function () { return stat(load(), U.todayISO()).pct; },
    dump: function () { var o = {}, i, k; try { for (i = 0; i < localStorage.length; i++) { k = localStorage.key(i); if (k && k.indexOf('chil.habits.') === 0 && k !== 'chil.habits.pos') o[k.slice(12)] = JSON.parse(localStorage.getItem(k)); } } catch (e) { /* ignore */ } return o; },
    load: function (o, merge) {
      Object.keys(o || {}).forEach(function (sp) {
        var theirs = o[sp]; if (!theirs || !Array.isArray(theirs.list)) return;
        if (!merge) { save({ list: theirs.list, done: theirs.done || {}, sealed: theirs.sealed || {} }, sp); return; }
        var mine = load(sp), ids = {}; mine.list.forEach(function (h) { ids[h.id] = 1; });
        theirs.list.forEach(function (h) { if (!ids[h.id]) mine.list.push(h); });
        Object.keys(theirs.done || {}).forEach(function (day) { var a = mine.done[day] || []; theirs.done[day].forEach(function (id) { if (a.indexOf(id) < 0) a.push(id); }); mine.done[day] = a; });
        mine.sealed = mine.sealed || {}; Object.keys(theirs.sealed || {}).forEach(function (day) { mine.sealed[day] = 1; });
        save(mine, sp);
      });
    }
  };

  /* ---------- the Habits page ---------- */
  function bars(vals, labels) {
    return '<div class="hb-bars">' + vals.map(function (p, i) { return '<div class="hb-b"><i style="height:' + (p == null ? 2 : Math.max(3, p)) + '%"></i><small>' + labels[i] + '</small><b>' + (p == null ? '–' : p) + '</b></div>'; }).join('') + '</div>';
  }
  function monthLabel(ym) { return U.monthLabel ? U.monthLabel(ym) : ym; }
  // Habits belong to the person who keeps them. On a phone shared with PIN staff, the staff cannot open the owner's habits.
  A.habitsOK = function () { return !(A.role && A.role() === 'staff' && !(C.SK && C.SK.active && C.SK.active())); };
  A.V.habits = {
    html: function () {
      var d = load(), today = U.todayISO(), day = st.hbDay || today, s = stat(d, day), act = activeOn(d, day), done = d.done[day] || [];
      var h = '<h1 class="page-title">Habits</h1>';
      h += '<div class="card hb-top"><div class="hb-ring" style="--p:' + (s.pct || 0) + '"><b>' + pctTxt(s.pct) + '</b></div><div class="grow"><b>' + (day === today ? 'Today' : U.fmtDayYear(day)) + '</b><small>' + (s.n ? s.got + ' of ' + s.n + ' habits kept' : 'No habits yet. Add your first below.') + '</small></div></div>';
      h += '<div class="row" style="align-items:center;margin:6px 0"><button class="btn small ghost" id="hb-prev">‹</button><b class="grow" style="text-align:center">' + (day === today ? 'Today' : U.fmtDayYear(day)) + '</b><button class="btn small ghost" id="hb-next"' + (day >= today ? ' disabled' : '') + '>›</button></div>';
      var lk = locked(d, day);
      h += '<div class="card">' + (lk ? '<p class="hint" style="margin-top:0">🔒 ' + (d.sealed[day] ? 'Sealed as honest. It cannot be changed.' : 'This day is over. It cannot be changed.') + '</p>' : '') + (act.length ? act.map(function (x) {
        var on = done.indexOf(x.id) >= 0;
        return '<div class="hb-r"><span class="cb' + (on ? ' on' : '') + (lk ? ' lk' : '') + '" data-hc="' + x.id + '">' + (on ? '✓' : '') + '</span><b class="grow">' + U.esc(x.name) + '</b><button class="btn small ghost" data-hd="' + x.id + '" aria-label="Remove">✕</button></div>';
      }).join('') : '<p class="hint">Nothing to tick for this day.</p>') + '</div>';
      if (day === today && act.length && !d.sealed[day]) h += '<div class="card"><p style="margin:0 0 8px"><i>' + PLEDGE + '</i></p><button class="btn green block" id="hb-seal">I kept these honestly</button><p class="hint" style="margin:6px 0 0">This locks today\'s ticks. If you do not seal, today is still locked at midnight.</p></div>';
      h += '<div class="card"><div class="row"><input class="in grow" id="hb-new" maxlength="40" placeholder="New habit (e.g. Pray, Read 10 pages)"><button class="btn green" id="hb-add">Add</button></div></div>';
      if (d.list.length) {
        var t = U.todayISO(), i, wk = [], wl = [];
        for (i = 6; i >= 0; i--) { var dd = addDays(t, -i); wk.push(stat(d, dd).pct); wl.push(['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'][new Date(dd + 'T00:00:00').getDay()]); }
        var ym = U.monthKey(t), mStart = ym + '-01', yStart = t.slice(0, 4) + '-01-01', fi = first(d);
        h += '<div class="card"><h3>How well you keep them</h3><div class="hb-sum"><div><small>Last 7 days</small><b>' + pctTxt(range(d, addDays(t, -6), t)) + '</b></div><div><small>This month</small><b>' + pctTxt(range(d, mStart, t)) + '</b></div><div><small>This year</small><b>' + pctTxt(range(d, yStart, t)) + '</b></div><div><small>Since the start</small><b>' + pctTxt(range(d, fi, t)) + '</b></div></div>' + bars(wk, wl) + '</div>';
        /* every month since the first habit */
        var ms = [], cur = fi.slice(0, 7);
        while (cur <= ym) { var p = cur.split('-'), last = new Date(+p[0], +p[1], 0).getDate(); ms.push({ ym: cur, p: range(d, cur + '-01', cur + '-' + ('0' + last).slice(-2)) }); var nx = new Date(+p[0], +p[1], 1); cur = nx.getFullYear() + '-' + ('0' + (nx.getMonth() + 1)).slice(-2); }
        var best = ms.filter(function (m) { return m.p != null; }).sort(function (a, b) { return b.p - a.p; })[0];
        h += '<div class="card"><h3>Month by month</h3>' + ms.slice().reverse().map(function (m) { return '<div class="hb-m"><span>' + U.esc(monthLabel(m.ym)) + '</span><div class="hb-bar"><i style="width:' + (m.p || 0) + '%"></i></div><b>' + pctTxt(m.p) + '</b></div>'; }).join('') + (best ? '<p class="hint">Best month: ' + U.esc(monthLabel(best.ym)) + ' (' + best.p + '%)</p>' : '') + '</div>';
        /* each habit on its own */
        h += '<div class="card"><h3>Each habit</h3>' + d.list.map(function (x) {
          var n = 0, got = 0, day2, to = x.end && x.end < t ? x.end : t, streak = 0, cnt = true;
          for (day2 = x.from; day2 <= to; day2 = addDays(day2, 1)) { n++; if ((d.done[day2] || []).indexOf(x.id) >= 0) got++; }
          for (day2 = to; day2 >= x.from; day2 = addDays(day2, -1)) { if ((d.done[day2] || []).indexOf(x.id) >= 0) { if (cnt) streak++; } else if (day2 !== t) { cnt = false; break; } }
          return '<div class="hb-m"><span>' + U.esc(x.name) + (x.end ? ' <small>(stopped)</small>' : '') + '</span><div class="hb-bar"><i style="width:' + (n ? Math.round(got * 100 / n) : 0) + '%"></i></div><b>' + (n ? Math.round(got * 100 / n) : 0) + '%</b><small class="mute">' + streak + '🔥</small></div>';
        }).join('') + '</div>';
      }
      return h;
    },
    mount: function (root) {
      var d = load(), today = U.todayISO();
      U.$('#hb-prev', root).onclick = function () { st.hbDay = addDays(st.hbDay || today, -1); A.refresh(); };
      U.$('#hb-next', root).onclick = function () { var n = addDays(st.hbDay || today, 1); st.hbDay = n >= today ? today : n; A.refresh(); };
      U.$$('[data-hc]', root).forEach(function (c) { c.onclick = function () {
        var id = c.getAttribute('data-hc'), day = st.hbDay || today, a = d.done[day] || [], i = a.indexOf(id);
        if (locked(d, day)) { U.toast('This day is locked. It cannot be changed.', 2500); return; }
        if (i >= 0) a.splice(i, 1); else a.push(id); d.done[day] = a; save(d); A.refresh(); fabUpdate();
      }; });
      U.$$('[data-hd]', root).forEach(function (b) { b.onclick = function () {
        var id = b.getAttribute('data-hd'), h = d.list.filter(function (x) { return x.id === id; })[0]; if (!h) return;
        A.sheet('<h2>Remove "' + U.esc(h.name) + '"?</h2><p class="mute">Your past days stay in the records and comparison. It just stops appearing from today.</p><button class="btn block" id="hd-y">Remove it</button><button class="btn ghost block" data-close="1" style="margin-top:8px">Keep it</button>', function (bx) {
          U.$('#hd-y', bx).onclick = function () { if (h.from >= today) d.list = d.list.filter(function (x) { return x.id !== id; }); else h.end = addDays(today, -1); save(d); A.closeSheet(); A.refresh(); fabUpdate(); };
        });
      }; });
      var sl = U.$('#hb-seal', root); if (sl) sl.onclick = function () {
        A.sheet('<h2>Be honest</h2><p style="font-size:1.05em"><i>' + PLEDGE + '</i></p><p class="mute">Seal today only if the ticks are true. After this, today cannot be changed.</p><button class="btn green block" id="sl-y">Yes, it is true. Seal it</button><button class="btn ghost block" data-close="1" style="margin-top:8px">Not yet</button>', function (bx) {
          U.$('#sl-y', bx).onclick = function () { d.sealed[today] = 1; save(d); A.closeSheet(); A.refresh(); U.toast('Sealed. Well done for being honest.', 2500); };
        });
      };
      function add() { var i = U.$('#hb-new', root), v = i.value.trim(); if (!v) return; d.list.push({ id: 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: v.slice(0, 40), from: today }); save(d); A.refresh(); fabUpdate(); }
      U.$('#hb-add', root).onclick = add; U.$('#hb-new', root).onkeydown = function (e) { if (e.key === 'Enter') add(); };
    }
  };

  /* ---------- drag helper (used by the circle and the tagging bar) ---------- */
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function savePos(k, x, y) { try { localStorage.setItem(k, JSON.stringify({ x: x, y: y })); } catch (e) { /* ignore */ } }
  function getPos(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function drag(el, posKey, handle, onTap) {
    var sx, sy, ox, oy, moved, on = false;
    el.addEventListener('pointerdown', function (e) {
      if (handle && !(e.target.closest && e.target.closest(handle))) return;
      on = true; moved = false; sx = e.clientX; sy = e.clientY; var r = el.getBoundingClientRect(); ox = r.left; oy = r.top;
      try { el.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ }
    });
    el.addEventListener('pointermove', function (e) {
      if (!on) return; var dx = e.clientX - sx, dy = e.clientY - sy;
      if (!moved && Math.abs(dx) + Math.abs(dy) < 6) return; moved = true; e.preventDefault();
      var w = el.offsetWidth, h = el.offsetHeight;
      el.style.position = 'fixed'; el.style.bottom = 'auto'; el.style.right = 'auto'; el.style.margin = '0'; el.style.maxWidth = '96vw';
      el.style.left = clamp(ox + dx, 2, window.innerWidth - w - 2) + 'px'; el.style.top = clamp(oy + dy, 2, window.innerHeight - h - 2) + 'px';
    });
    function up() { if (!on) return; on = false; if (moved) { var r = el.getBoundingClientRect(); savePos(posKey, r.left, r.top); } else if (onTap) onTap(); }
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', function () { on = false; });
  }
  function place(el, k) {
    var p = getPos(k); if (!p) return;
    el.style.position = 'fixed'; el.style.bottom = 'auto'; el.style.right = 'auto'; el.style.margin = '0'; el.style.maxWidth = '96vw';
    el.style.left = clamp(p.x, 2, Math.max(2, window.innerWidth - Math.min(el.offsetWidth || 300, window.innerWidth) - 2)) + 'px';
    el.style.top = clamp(p.y, 2, Math.max(2, window.innerHeight - (el.offsetHeight || 50) - 2)) + 'px';
  }
  /* The tagging bar: drag it by the grip (⠿). It remembers where you left it. */
  A.barFloat = function (el) { if (!el || el.getAttribute('data-fl')) return; el.setAttribute('data-fl', '1'); drag(el, 'chil.barpos', '.grip', null); place(el, 'chil.barpos'); };
  A.barGrip = '<span class="grip" aria-label="Drag to move">⠿</span>';

  /* ---------- the floating circle on Home ---------- */
  var fab = null, HOME = ['home', 'today'];
  function fabUpdate() {
    if (!fab) return; var p = C.Habits.pct(), show = HOME.indexOf(st.tab) >= 0 && !document.querySelector('#sheet.open, #sheet[style*="block"]');
    fab.style.display = HOME.indexOf(st.tab) >= 0 && A.habitsOK() ? 'flex' : 'none';
    fab.innerHTML = '<b>' + (p == null ? '＋' : p + '%') + '</b><small>Habits</small>'; fab.style.setProperty('--p', p || 0);
  }
  function ensureFab() {
    if (fab) return;
    fab = document.createElement('button'); fab.id = 'hb-fab'; fab.setAttribute('aria-label', 'Habits'); document.body.appendChild(fab);
    fab.style.width = fab.style.height = PX + 'px';
    var p = getPos('chil.habits.pos'); if (p) { fab.style.left = clamp(p.x, 2, window.innerWidth - PX - 2) + 'px'; fab.style.top = clamp(p.y, 2, window.innerHeight - PX - 2) + 'px'; fab.style.right = 'auto'; fab.style.bottom = 'auto'; }
    drag(fab, 'chil.habits.pos', null, function () { A.go('habits'); });
  }
  var oRender = A.render;
  A.render = function (top) { oRender.apply(this, arguments); ensureFab(); fabUpdate(); };

  /* ---------- the hiring email (opens the owner's own mail app) ---------- */
  A.hireEmailSheet = function (g) {
    var link = location.origin + location.pathname.replace(/index\.html$/, ''), shops = (g.shopNames || []).join(', ');
    var body = 'Hi ' + g.name + ',\n\n' + (g.bizName || 'I') + ' would like you to work as a shopkeeper' + (shops ? ' (' + shops + ')' : '') + ' on Chil Business.\n\n1. Open Chil: ' + link + '\n2. Log in or create an account with this same email: ' + g.email + '\n3. Open the bell and tap "Yes, I accept".\n\nThank you.';
    A.sheet('<h2>Email them too</h2><p class="mute">Your request is already in their Chil bell. Send this email so they know to check.</p><label class="f">To</label><input class="in" value="' + U.esc(g.email) + '" readonly><label class="f">Subject</label><input class="in" id="he-s" value="' + U.esc('Chil Business: ' + (g.bizName || 'a job') + ' invites you') + '"><label class="f">Message</label><textarea class="in" id="he-b" rows="9">' + U.esc(body) + '</textarea><button class="btn green block" id="he-go" style="margin-top:10px">Open my email app</button><button class="btn ghost block" data-close="1" style="margin-top:8px">Skip</button>', function (b) {
      U.$('#he-go', b).onclick = function () { window.location.href = 'mailto:' + encodeURIComponent(g.email).replace('%40', '@') + '?subject=' + encodeURIComponent(U.$('#he-s', b).value) + '&body=' + encodeURIComponent(U.$('#he-b', b).value); A.closeSheet(); };
    });
  };
})();
