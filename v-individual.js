/* Individual space (a normal person's own money) and Refer a friend. */
(function () {
  'use strict';
  var C = window.Chil, A = C.A, U = C.U, S = C.Store, O = C.Ops;
  var EARN = ['Salary', 'Side hustle', 'Business', 'Gift', 'Refund', 'Loan received', 'Other'];
  var SPEND = ['Food', 'Transport', 'Rent', 'Airtime & data', 'Bills', 'Health', 'School', 'Savings', 'Family', 'Fun', 'Shopping', 'Other'];
  var st = A.st; st.imonth = 'all'; st.isel = null; st.iopen = {};
  function indiv() { return !!(C.SK && C.SK.space && C.SK.space() === 'individual'); }
  A.indiv = indiv;
  function esc(s) { return U.esc(s); }
  function custom() { var t = S.D.rules['ind|tags']; return t && typeof t === 'object' ? { earn: t.earn || [], spend: t.spend || [] } : { earn: [], spend: [] }; }
  function tagsFor(dir) { var c = custom(); return (dir === 'in' ? EARN : SPEND).slice(0, -1).concat(dir === 'in' ? c.earn : c.spend, ['Other']); }
  function kindOf(r) { return r.dir === 'in' ? 'earn' : 'spend'; }
  function mine(r) { return r.conf === 'earn' || r.conf === 'spend'; }
  function months() { var m = {}; S.D.tx.forEach(function (r) { if (mine(r)) m[U.monthKey(r.date)] = 1; }); m[U.monthKey(U.todayISO())] = 1; return Object.keys(m).sort().reverse(); }
  function inMonth(r, k) { return k === 'all' || U.monthKey(r.date) === k; }
  function sums(k) {
    var R = { earn: 0, spend: 0, e: {}, s: {} };
    S.D.tx.forEach(function (r) { if (!mine(r) || !inMonth(r, k)) return; var t = r.tag || 'Other'; if (r.conf === 'earn') { R.earn += r.amount; R.e[t] = (R.e[t] || 0) + r.amount; } else { R.spend += r.amount; R.s[t] = (R.s[t] || 0) + r.amount; } });
    return R;
  }
  function pending() { return S.D.tx.filter(function (r) { return O.needsConfirm(r); }).sort(function (a, b) { return (b.ts || '') < (a.ts || '') ? -1 : 1; }); }

  /* ---------- tagging ---------- */
  function indTag(list) {
    if (!Array.isArray(list)) list = [list];
    if (!list.length) return;
    var r = list[0], many = list.length > 1, inn = r.dir === 'in', always = false;
    var tot = list.reduce(function (t, x) { return t + x.amount; }, 0);
    A.sheet('<h2>' + (many ? list.length + ' payments' : esc(r.name)) + '</h2><p class="mute">' + (inn ? 'Money I got' : 'Money I spent') + ' · KSh ' + U.money2(tot) + '</p>' +
      '<label class="always"><input type="checkbox" id="al" checked> <span>' + (many ? 'Remember these people for next time' : 'Remember <b>' + esc(r.name) + '</b> for next time') + '</span></label>' +
      '<div class="chips" id="ic">' + tagsFor(r.dir).map(function (t) { return '<button class="chip" data-t="' + esc(t) + '">' + esc(t) + '</button>'; }).join('') + '</div>' +
      '<label class="f">Or type my own</label><div class="row"><input class="in grow" id="ic-new" placeholder="e.g. Chama"><button class="btn small" id="ic-add">Save</button></div>' +
      '<div class="gap"></div><button class="btn ghost block" id="ic-skip">Not counted (my own money moving)</button>', function (b) {
      function finish(tag, skip) {
        always = !!(U.$('#al', b) && U.$('#al', b).checked);
        list.forEach(function (x) { if (skip) x.conf = 'notbiz'; else O.confirm(x, kindOf(x), tag, true); });
        if (!skip && tag) {
          var c = custom(), arr = inn ? c.earn : c.spend, base = inn ? EARN : SPEND;
          if (base.indexOf(tag) < 0 && arr.indexOf(tag) < 0) { arr.push(tag); S.D.rules['ind|tags'] = c; }
          var extra = 0;
          if (always) {
            list.forEach(function (x) { var nm = U.key(x.name); if (nm && (x.dir === 'in' || x.dir === 'out')) S.D.rules['conf|' + x.dir + '|' + nm] = { conf: kindOf(x), tag: tag, auto: true }; });
            if (!many) S.D.tx.slice().forEach(function (x) { if (x !== r && x.dir === r.dir && (U.key(x.name) === U.key(r.name) || O.pkey(x.name) === O.pkey(r.name)) && O.needsConfirm(x)) { O.confirm(x, kindOf(x), tag, true); extra++; } });
          }
          S.commit('rules'); finish.extra = extra;
        }
        S.commit('tx');
        A.closeSheet(); A.shell(); A.refresh(); U.toast(many ? list.length + ' tagged' : finish.extra ? 'Saved. ' + finish.extra + ' more done too.' : 'Saved', 3200);
      }
      U.$$('[data-t]', b).forEach(function (x) { x.onclick = function () { finish(x.getAttribute('data-t')); }; });
      U.$('#ic-add', b).onclick = function () { var v = U.$('#ic-new', b).value.trim(); if (!v) { U.toast('Type a name first'); return; } finish(v.slice(0, 24)); };
      U.$('#ic-skip', b).onclick = function () { finish(null, true); };
    });
  }
  var origConfirmSheet = A.confirmSheet, origTagSheet = A.tagSheet;
  A.confirmSheet = function (rs) { if (indiv()) return indTag(rs); return origConfirmSheet(rs); };
  A.tagSheet = function (code) { if (!indiv()) return origTagSheet(code); var r = S.D.tx.filter(function (x) { return x.code === code; })[0]; if (r) indTag([r]); };

  /* ---------- the + sheet: add cash, or add messages ---------- */
  var origPlus = A.plusSheet;
  A.plusSheet = function () {
    if (!indiv()) return origPlus();
    A.sheet('<h2>Add</h2><button class="menu-it" data-p="in"><span class="grow"><b>Money I got</b><small>Cash or anything not in a message</small></span><span class="chev">›</span></button>' +
      '<button class="menu-it" data-p="out"><span class="grow"><b>Money I spent</b><small>Cash or anything not in a message</small></span><span class="chev">›</span></button>' +
      '<button class="menu-it" data-p="msg"><span class="grow"><b>Add messages</b><small>Paste or share M-Pesa and bank messages</small></span><span class="chev">›</span></button>', function (b) {
      U.$$('[data-p]', b).forEach(function (x) {
        x.onclick = function () {
          var p = x.getAttribute('data-p'); A.closeSheet();
          setTimeout(function () { if (p === 'msg') A.V.add.open(); else manual(p); }, 260);
        };
      });
    });
  };
  function manual(dir) {
    var tg = '';
    A.sheet('<h2>' + (dir === 'in' ? 'Money I got' : 'Money I spent') + '</h2><label class="f">Amount (KSh)</label><input class="in" id="m-a" inputmode="decimal" placeholder="0">' +
      '<label class="f">What for (optional)</label><input class="in" id="m-n" placeholder="e.g. lunch">' +
      '<label class="f">Tag</label><div class="chips" id="m-c">' + tagsFor(dir).map(function (t) { return '<button class="chip" data-t="' + esc(t) + '">' + esc(t) + '</button>'; }).join('') + '</div>' +
      '<div class="gap"></div><button class="btn block" id="m-s">Save</button>', function (b) {
      U.$$('[data-t]', b).forEach(function (x) { x.onclick = function () { tg = x.getAttribute('data-t'); U.$$('[data-t]', b).forEach(function (y) { y.classList.toggle('on', y === x); }); }; });
      U.$('#m-s', b).onclick = function () {
        var a = parseFloat(U.$('#m-a', b).value.replace(/,/g, ''));
        if (!(a > 0)) { U.toast('Type the amount'); return; }
        if (!tg) { U.toast('Pick a tag'); return; }
        var now = new Date(), hh = ('0' + now.getHours()).slice(-2) + ':' + ('0' + now.getMinutes()).slice(-2);
        var rec = { code: 'M' + U.uid(), dir: dir, amount: a, name: U.$('#m-n', b).value.trim() || tg, date: U.todayISO(), time: hh, ts: U.todayISO() + 'T' + hh, sim: 1, manual: true, cash: true };
        S.D.tx.push(rec); O.confirm(rec, kindOf(rec), tg);
        A.closeSheet(); A.shell(); A.refresh(); U.toast('Saved');
      };
    });
  }

  /* ---------- Home ---------- */
  function bars(map, kind) {
    var ks = Object.keys(map).sort(function (a, b) { return map[b] - map[a]; }), tot = ks.reduce(function (t, k) { return t + map[k]; }, 0);
    if (!ks.length) return '';
    return ks.slice(0, 5).map(function (k) { var p = Math.round(map[k] / tot * 100); return '<div class="ibar"><div class="row"><span class="grow">' + esc(k) + '</span><b class="num">' + U.money(map[k]) + '</b></div><div class="mb"><i style="width:' + p + '%;background:' + (kind === 'earn' ? '#13794A' : '#C24E00') + '"></i></div></div>'; }).join('');
  }
  var origHome = A.V.home;
  A.V.home = {
    html: function () {
      if (!indiv()) return origHome.html();
      var k = U.monthKey(U.todayISO()), R = sums(k), left = R.earn - R.spend, np = pending().length;
      var h = '<div class="hero"><div class="k">My money · ' + U.monthLabel(k) + '</div><div class="big' + (left < 0 ? ' neg' : '') + '">KSh ' + U.money(left) + '</div><div class="coach mute">left this month (earned minus spent)</div></div>';
      h += '<div class="tot four"><div><small>Earned</small><b class="num pos">' + U.money(R.earn) + '</b></div><div><small>Spent</small><b class="num neg">' + U.money(R.spend) + '</b></div></div>';
      if (np) h += '<div class="card need"><b>' + np + (np === 1 ? ' payment' : ' payments') + ' to tag</b><button class="go" data-ig="confirm">Tag</button></div>';
      if (Object.keys(R.s).length) h += '<div class="card"><h3>Where my money went</h3>' + bars(R.s, 'spend') + '<button class="link" data-ig="ispend">See all spending ›</button></div>';
      if (Object.keys(R.e).length) h += '<div class="card"><h3>Where my money came from</h3>' + bars(R.e, 'earn') + '<button class="link" data-ig="earn">See all earnings ›</button></div>';
      if (!S.D.tx.length) h += '<div class="card"><b>Start by adding messages</b><p class="mute">Tap the + button, then Add messages. Tag each payment once and Chil learns.</p></div>';
      return h;
    },
    mount: function (root) { if (!indiv()) { if (origHome.mount) origHome.mount(root); return; } U.$$('[data-ig]', root).forEach(function (b) { b.onclick = function () { A.go(b.getAttribute('data-ig')); }; }); }
  };

  /* ---------- Earnings and Spending ---------- */
  function listView(kind) {
    var ms = months(); if (st.imonth !== 'all' && ms.indexOf(st.imonth) < 0) st.imonth = 'all';
    var R = sums(st.imonth), map = kind === 'earn' ? R.e : R.s, tot = kind === 'earn' ? R.earn : R.spend;
    var h = '<h1 class="page-title">' + (kind === 'earn' ? 'Earnings' : 'Spending') + '</h1><div class="row" style="margin-bottom:10px"><select class="sel grow" id="im"><option value="all">All time</option>' +
      ms.map(function (m) { return '<option value="' + m + '"' + (m === st.imonth ? ' selected' : '') + '>' + U.monthLabel(m) + '</option>'; }).join('') + '</select></div>';
    if (!tot) return h + '<div class="empty"><b>Nothing here yet</b>' + (kind === 'earn' ? 'Money you tag as Salary, Side hustle and so on shows here.' : 'Money you tag as Food, Transport, Rent and so on shows here.') + '</div>';
    h += '<div class="tot four"><div><small>Total ' + (kind === 'earn' ? 'earned' : 'spent') + '</small><b class="num ' + (kind === 'earn' ? 'pos' : 'neg') + '">' + U.money(tot) + '</b></div></div>';
    Object.keys(map).sort(function (a, b) { return map[b] - map[a]; }).forEach(function (t) {
      var open = !!st.iopen[kind + '|' + t], p = Math.round(map[t] / tot * 100);
      h += '<div class="card"><button class="row" data-t="' + esc(kind + '|' + t) + '" style="width:100%;text-align:left"><div class="grow"><b>' + esc(t) + '</b><small class="mute"> ' + p + '%</small></div><b class="num">' + U.money(map[t]) + '</b></button><div class="mb" style="margin-top:6px"><i style="width:' + p + '%;background:' + (kind === 'earn' ? '#13794A' : '#C24E00') + '"></i></div>';
      if (open) h += S.D.tx.filter(function (r) { return mine(r) && r.conf === (kind === 'earn' ? 'earn' : 'spend') && (r.tag || 'Other') === t && inMonth(r, st.imonth); }).sort(function (a, b) { return (b.ts || '') < (a.ts || '') ? -1 : 1; }).map(function (r) { return '<button class="list-item" data-code="' + esc(r.code) + '" style="width:100%;text-align:left"><div class="grow"><b>' + esc(r.name) + '</b><small>' + U.fmtDayYear(r.date) + '</small></div><b class="num">' + U.money2(r.amount) + '</b></button>'; }).join('');
      h += '</div>';
    });
    return h;
  }
  function listMount(root) {
    var m = U.$('#im', root); if (m) m.onchange = function () { st.imonth = m.value; A.refresh(); };
    U.$$('[data-t]', root).forEach(function (b) { b.onclick = function () { var k = b.getAttribute('data-t'); st.iopen[k] = !st.iopen[k]; A.refresh(); }; });
    U.$$('[data-code]', root).forEach(function (b) { b.onclick = function () { A.tagSheet(b.getAttribute('data-code')); }; });
  }
  A.V.earn = { html: function () { return listView('earn'); }, mount: listMount };
  A.V.ispend = { html: function () { return listView('spend'); }, mount: listMount };

  /* ---------- To tag (with tick boxes) ---------- */
  var origConfirm = A.V.confirm;
  A.V.confirm = {
    html: function () {
      if (!indiv()) return origConfirm.html();
      var l = pending(), sel = st.isel || {};
      var h = '<h1 class="page-title">To tag</h1>';
      if (!l.length) return h + '<div class="empty"><b>All tagged</b>Nothing is waiting. New messages show here first.</div>';
      h += '<p class="sub">' + l.length + ' waiting. Tick some, then Tag, or tag the rest at once. Tagged ones leave this list.</p><div class="row" style="margin-bottom:8px"><button class="btn small" id="i-tag">Tag ticked</button><button class="btn small ghost" id="i-rest">Tag the rest</button></div>';
      return h + l.slice(0, 80).map(function (r) { return '<div class="list-item"><label class="chk"><input type="checkbox" data-k="' + esc(r.code) + '"' + (sel[r.code] ? ' checked' : '') + '></label><button class="grow" data-one="' + esc(r.code) + '" style="text-align:left"><b>' + esc(r.name) + '</b><small>' + U.fmtDay(r.date) + ' · ' + (r.dir === 'in' ? 'got' : 'spent') + '</small></button><b class="num ' + (r.dir === 'in' ? 'pos' : 'neg') + '">' + (r.dir === 'in' ? '+' : '−') + U.money2(r.amount) + '</b></div>'; }).join('');
    },
    mount: function (root) {
      if (!indiv()) { if (origConfirm.mount) origConfirm.mount(root); return; }
      U.$$('[data-k]', root).forEach(function (c) { c.onchange = function () { st.isel = st.isel || {}; st.isel[c.getAttribute('data-k')] = c.checked; }; });
      U.$$('[data-one]', root).forEach(function (b) { b.onclick = function () { A.tagSheet(b.getAttribute('data-one')); }; });
      function go(list) {
        if (!list.length) { U.toast('Tick the payments first'); return; }
        var ins = list.filter(function (x) { return x.dir === 'in'; }), outs = list.filter(function (x) { return x.dir === 'out'; });
        st.isel = null;
        if (ins.length && outs.length) A.sheet('<h2>Which first?</h2><button class="btn block" id="g1">Money I got (' + ins.length + ')</button><div class="gap"></div><button class="btn block ghost" id="g2">Money I spent (' + outs.length + ')</button>', function (b) { U.$('#g1', b).onclick = function () { A.closeSheet(); setTimeout(function () { indTag(ins); }, 250); }; U.$('#g2', b).onclick = function () { A.closeSheet(); setTimeout(function () { indTag(outs); }, 250); }; });
        else indTag(list);
      }
      var t = U.$('#i-tag', root); if (t) t.onclick = function () { var s = st.isel || {}; go(pending().filter(function (r) { return s[r.code]; })); };
      var rs = U.$('#i-rest', root); if (rs) rs.onclick = function () { go(pending()); };
    }
  };

  /* ---------- Refer a friend ---------- */
  var REF = 'chil.ref', REFD = 'chil.ref.done';
  try { var q = new URLSearchParams(location.search).get('ref'); if (q && /^[A-Za-z0-9]{4,20}$/.test(q) && !localStorage.getItem(REF)) localStorage.setItem(REF, q); } catch (e) { /* ignore */ }
  function refTry() {
    try {
      var code = localStorage.getItem(REF); if (!code || localStorage.getItem(REFD)) return;
      if (!C.Cloud || !C.Cloud.signedIn || !C.Cloud.signedIn()) return;
      var done = S.allProfiles().some(function (p) { return p.type === 'individual' || p.remote; }) || (S.D.settings && S.D.settings.setupDone);
      if (!done) return;
      C.Cloud.refClaim(code).then(function () { try { localStorage.setItem(REFD, '1'); } catch (e) { /* ignore */ } }, function (e) { if (e && /PERMISSION|ALREADY|exist/i.test(String(e.code || '') + String(e.message || ''))) { try { localStorage.setItem(REFD, '1'); } catch (x) { /* ignore */ } } });
    } catch (e) { /* ignore */ }
  }
  setInterval(refTry, 45000); setTimeout(refTry, 6000);
  A.referSheet = function () {
    var signed = C.Cloud && C.Cloud.signedIn && C.Cloud.signedIn(), code = signed ? C.Cloud.refCode() : '';
    var base = location.origin + location.pathname.replace(/index\.html$/, ''), link = code ? base + '?ref=' + code : '';
    var how = '<div class="card"><h3>How it works</h3><ol class="steps" style="padding-left:18px;margin:6px 0"><li>Send your link to a friend.</li><li>They open it and set up Chil.</li><li>When they have finished setting up and logged in to the cloud, you get <b>100 tokens</b>.</li></ol>' +
      '<p class="mute">Tokens are a balance for now. Later they will be used for discounts or promotions. At the start, 1 token is worth about KSh 1. After that, the value is the promotion fund divided by all tokens given out, never more than KSh 1. Example: a fund of KSh 50,000 and 60,000 tokens makes one token worth KSh 0.83.</p></div>';
    A.sheet('<h2>Refer a friend</h2>' + (signed ? '<div class="card"><small class="mute">My code</small><div class="big" style="font-size:26px;letter-spacing:1px">' + esc(code) + '</div><small class="mute" style="word-break:break-all">' + esc(link) + '</small><div class="gap"></div><div class="row"><button class="btn grow" id="rf-share">Share my link</button><button class="btn ghost grow" id="rf-copy">Copy</button></div></div>' +
      '<div class="card"><small class="mute">My tokens</small><div class="big" id="rf-tok" style="font-size:26px">…</div><small class="mute" id="rf-n"></small><div class="gap"></div><button class="btn ghost block" id="rf-redeem" disabled style="opacity:.6">Redeem opens 1 Dec 2027</button></div>' +
      '<div class="card"><h3>Your M-Pesa number for rewards</h3><p class="mute">Optional. Only the Chil seller sees it, and only to pay your rewards when redeeming opens.</p><input class="in" id="rf-pay" type="tel" inputmode="tel" maxlength="16" placeholder="07XX XXX XXX" value="' + esc(A.payoutGet ? (A.payoutGet() ? '0' + A.payoutGet().slice(3) : '') : '') + '"><div class="err" id="rf-pe"></div><button class="btn ghost block" id="rf-ps" style="margin-top:8px">Save number</button></div>'
      : '<div class="card"><b>Log in to the cloud first</b><p class="mute">Your code comes from your cloud account. Open Settings, log in or create the account, then come back here.</p></div>') + how, function (b) {
      if (!signed) return;
      U.$('#rf-copy', b).onclick = function () { try { navigator.clipboard.writeText(link); U.toast('Link copied'); } catch (e) { U.toast('Press and hold the link to copy'); } };
      U.$('#rf-share', b).onclick = function () {
        var msg = 'I use Chil to keep my money records. Set it up with my link: ' + link;
        if (navigator.share) navigator.share({ text: msg }).catch(function () {}); else window.open('https://wa.me/?text=' + encodeURIComponent(msg), '_blank');
      };
      U.$('#rf-ps', b).onclick = function () {
        var raw = U.$('#rf-pay', b).value.trim(), n = raw ? A.payoutNorm(raw) : '', e = U.$('#rf-pe', b);
        if (raw && !n) { e.textContent = 'Type a Safaricom number like 0712 345 678.'; return; }
        e.textContent = ''; A.payoutSave(n).then(function () { U.toast(n ? 'Number saved' : 'Number removed', 2000); });
      };
      C.Cloud.refClaims().then(function (rows) { var n = rows.length; U.$('#rf-tok', b).textContent = (n * 100).toLocaleString() + ' tokens'; U.$('#rf-n', b).textContent = n + (n === 1 ? ' friend has' : ' friends have') + ' set up Chil with my link'; }, function () { U.$('#rf-tok', b).textContent = '–'; U.$('#rf-n', b).textContent = 'Could not load. Check the internet and try again.'; });
    });
  };
})();
