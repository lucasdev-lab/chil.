/* Chil: Training. A short guided lesson for first-time users. Steps tick themselves when done. */
(function () {
  var C = window.Chil, U = C.U, S = C.Store, A = C.A;

  function steps() {
    var s = S.D.settings, tr = s.train = s.train || {}, tx = S.D.tx, st = [];
    st.push({ id: 'add', t: '1. Add your first messages', x: 'Open your Messages app, copy your M-Pesa messages, then come to Money, tap the orange + button, paste and tap Read messages, then Save.', btn: 'Try it: open Add', go: function () { A.V.add.open(''); }, done: tx.length > 0 });
    st.push({ id: 'tag', t: '2. Choose a category', x: (A.has('business') ? 'Money you receive and send is counted as Business automatically. On Money, tap a row only if it is NOT business and change it to Personal. A category like Stock or Transport is optional but makes your reports clearer.' : 'On Money, tap a row and pick where it belongs. This makes your reports clear.'), btn: 'Go to Money', go: function () { A.go('money'); }, done: tx.some(function (r) { return r.tag || r.bucket === 'personal'; }) });
    st.push({ id: 'cash', t: '3. Type your cash', x: 'At the top of Money, type your cash when you open and when you close. Chil works out your cash sales for you.', btn: 'Go to Money', go: function () { A.go('money'); }, done: Object.keys((S.D.cash && S.D.cash.days) || {}).some(function (d) { var x = S.D.cash.days[d]; return x && x.open != null && x.close != null; }) });
    st.push({ id: 'sum', t: '4. Look at your Summary', x: 'Open Summary to see money in, money out and what is left, for a day, a month or a range. Tap the table to compare days.', btn: 'Open Summary', go: function () { A.go('sum'); }, done: !!tr.sum, manual: true });
    if (A.has('business')) st.push({ id: 'hrs', t: '5. Set your closing time', x: 'In More, Settings, set the time you open and close. Chil reminds you 2 hours before closing and at closing time.', btn: 'Open Settings', go: function () { A.go('more'); }, done: !!(s.openAt && s.closeAt) });
    st.push({ id: 'bk', t: (A.has('business') ? '6' : '5') + '. Save a backup', x: 'In Settings, tap Backup and send the file to yourself on WhatsApp. If you lose your phone, you can bring all your records back.', btn: 'Open Settings', go: function () { A.go('more'); }, done: !!s.lastBackup });
    if (window.ChilApp) st.push({ id: 'auto', t: 'Extra: automatic reading', x: 'In Settings, turn on Automatic reading. Chil then reads your M-Pesa and bank messages by itself, only from the senders you choose.', btn: 'Open Settings', go: function () { A.go('more'); }, done: !!(s.sms && s.sms.on) });
    return st;
  }

  var SLIDE = 0;
  function slides() {
    var biz = A.has('business');
    var top = '<div class="mk-top"><b>chil.</b><span class="mk-pill">⇄ My shop ▾</span></div>';
    return [
      { t: 'The top of every page', x: 'The orange button with the arrow ▾ is your account. Tap it to switch to another account or add a new one. Each account is separate, like two WhatsApp accounts.', m: '<div class="mk">' + top + '<span class="mk-arrow" style="text-align:right">↑ Tap the name to switch accounts</span></div>' },
      { t: 'Add your messages', x: 'Copy your M-Pesa messages in your Messages app. In Chil, tap the big orange + at the bottom, paste, tap Read messages, then Save. On the Android app, Chil can read them for you.', m: '<div class="mk"><div class="mk-plus">+</div><div class="mk-nav"><span>Money</span><span>Summary</span><span class="mk-on">+</span><span>' + U.esc(A.L('biz')) + '</span><span>More</span></div></div>' },
      { t: 'Check the tags', x: biz ? 'In a business account, money you receive and money you send are counted as Business automatically. Tap a row only when it is not business (for example your own shopping), and change it to Personal.' : 'Tap a row on Money to pick what it was for. Amounts are counted for your group.', m: '<div class="mk"><div class="mk-row"><span>Joseph K.</span><b>+ 1,200</b></div><div class="mk-row"><span>Business</span><span class="mk-on">Business ✓</span></div><div class="mk-row"><span>Naivas</span><span>tap to change to Personal</span></div></div>' },
      { t: 'Cash for the day', x: 'At the top of Money, type your cash when you open and when you close. Chil works out your cash sales for you.', m: '<div class="mk"><div class="mk-row"><span>Cash when you opened</span><b>2,000</b></div><div class="mk-row"><span>Cash when you closed</span><b>7,400</b></div><div class="mk-row"><span>Cash sales today</span><b class="mk-on">5,400</b></div></div>' },
      { t: 'Summary and comparison', x: 'Summary shows money in, money out and what is left for a day, a month or a range. Tap the comparison to see day by day.', m: '<div class="mk"><div class="mk-row"><span>Money in</span><b>48,200</b></div><div class="mk-row"><span>Money out</span><b>31,900</b></div><div class="mk-row"><span>Difference</span><b class="mk-on">16,300</b></div></div>' },
      { t: 'Reports and backup', x: 'In More you find Reports (a PDF sent to WhatsApp daily, weekly or monthly) and Backup. Send a backup file to yourself on WhatsApp now and then.', m: '<div class="mk"><div class="mk-row"><span>Reports to WhatsApp</span><span class="mk-on">On</span></div><div class="mk-row"><span>Backup</span><span>Save now</span></div></div>' }
    ];
  }
  function lessonHTML() {
    var sl = slides(), i = Math.max(0, Math.min(SLIDE, sl.length - 1)), s = sl[i];
    return '<div class="card"><h3>Lesson · ' + (i + 1) + ' of ' + sl.length + '</h3><b>' + U.esc(s.t) + '</b>' + s.m + '<p class="hint" style="margin:6px 0 10px">' + U.esc(s.x) + '</p>' +
      '<div class="dots">' + sl.map(function (_, k) { return '<i' + (k === i ? ' class="on"' : '') + '></i>'; }).join('') + '</div>' +
      '<div class="row"><button class="btn ghost small grow" data-ls="-1"' + (i ? '' : ' disabled') + '>Back</button><button class="btn small grow" data-ls="1"' + (i < sl.length - 1 ? '' : ' disabled') + '>Next</button></div></div>';
  }
  A.trainHTML = function () {
    var st = steps(), n = st.filter(function (x) { return x.done; }).length, pct = Math.round(n * 100 / st.length);
    var h = lessonHTML() + '<h3 style="margin:14px 4px 6px">Now try it yourself</h3><p class="mute" style="margin:0 4px 8px">These buttons take you to the real page. Come back to Training any time from More.</p><div class="card"><div class="list-item"><div class="grow"><b>' + n + ' of ' + st.length + ' done</b><small>' + (n === st.length ? 'Well done. You know how to use Chil.' : 'Do these in order. They tick by themselves.') + '</small></div></div><div style="height:8px;border-radius:6px;background:rgba(127,127,127,.2);overflow:hidden"><div style="height:100%;width:' + pct + '%;background:var(--green,#2e9e5b)"></div></div></div>';
    h += st.map(function (x) {
      return '<div class="card"><div class="list-item"><div class="grow"><b>' + (x.done ? '✓ ' : '') + U.esc(x.t) + '</b></div></div><p class="hint" style="margin:6px 0 10px">' + U.esc(x.x) + '</p><div class="row"><button class="btn small grow" data-tr="' + x.id + '">' + U.esc(x.btn) + '</button>' + (x.manual && !x.done ? '<button class="btn small ghost grow" data-trd="' + x.id + '">Mark done</button>' : '') + '</div></div>';
    }).join('');
    return h;
  };
  A.trainBind = function (root) {
    var st = steps();
    U.$$('[data-ls]', root).forEach(function (b) { b.onclick = function () { SLIDE = Math.max(0, SLIDE + (+b.getAttribute('data-ls'))); A.refresh(); }; });
    U.$$('[data-tr]', root).forEach(function (b) { b.onclick = function () { var x = st.filter(function (y) { return y.id === b.getAttribute('data-tr'); })[0]; if (x) { if (x.manual) { S.D.settings.train[x.id] = true; S.commit('settings'); } x.go(); } }; });
    U.$$('[data-trd]', root).forEach(function (b) { b.onclick = function () { S.D.settings.train[b.getAttribute('data-trd')] = true; S.commit('settings'); A.refresh(); }; });
  };
  A.V.train = {
    html: function () { return '<h1 class="page-title">Training</h1><p class="mute">A quick lesson for first-time users. Takes about 5 minutes.</p>' + A.trainHTML(); },
    mount: function (root) { A.trainBind(root); }
  };
})();
