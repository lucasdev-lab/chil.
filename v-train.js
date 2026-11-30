/* Chil: Training. A short guided lesson for first-time users. Steps tick themselves when done. */
(function () {
  var C = window.Chil, U = C.U, S = C.Store, A = C.A;

  function steps() {
    var s = S.D.settings, tr = s.train = s.train || {}, tx = S.D.tx, st = [];
    st.push({ id: 'add', t: '1. Add your first messages', x: 'Open your Messages app, copy your M-Pesa messages, then come to Money, tap the orange + button, paste and tap Read messages, then Save.', btn: 'Open Add', go: function () { A.V.add.open(''); }, done: tx.length > 0 });
    st.push({ id: 'tag', t: '2. Choose a category', x: 'On Money, tap a row. Pick ' + (A.has('business') ? 'Business or Personal' : 'where it belongs') + ' and a category like Stock, Transport or Sales. This is what makes your reports clear.', btn: 'Go to Money', go: function () { A.go('money'); }, done: tx.some(function (r) { return r.tag; }) });
    st.push({ id: 'cash', t: '3. Type your cash', x: 'At the top of Money, type your cash when you open and when you close. Chil works out your cash sales for you.', btn: 'Go to Money', go: function () { A.go('money'); }, done: Object.keys((S.D.cash && S.D.cash.days) || {}).some(function (d) { var x = S.D.cash.days[d]; return x && x.open != null && x.close != null; }) });
    st.push({ id: 'sum', t: '4. Look at your Summary', x: 'Open Summary to see money in, money out and what is left, for a day, a month or a range. Tap the table to compare days.', btn: 'Open Summary', go: function () { A.go('sum'); }, done: !!tr.sum, manual: true });
    if (A.has('business')) st.push({ id: 'hrs', t: '5. Set your closing time', x: 'In More, Settings, set the time you open and close. Chil reminds you 2 hours before closing and at closing time.', btn: 'Open Settings', go: function () { A.go('more'); }, done: !!(s.openAt && s.closeAt) });
    st.push({ id: 'bk', t: (A.has('business') ? '6' : '5') + '. Save a backup', x: 'In Settings, tap Backup and send the file to yourself on WhatsApp. If you lose your phone, you can bring all your records back.', btn: 'Open Settings', go: function () { A.go('more'); }, done: !!s.lastBackup });
    if (window.ChilApp) st.push({ id: 'auto', t: 'Extra: automatic reading', x: 'In Settings, turn on Automatic reading. Chil then reads your M-Pesa and bank messages by itself, only from the senders you choose.', btn: 'Open Settings', go: function () { A.go('more'); }, done: !!(s.sms && s.sms.on) });
    return st;
  }
  A.trainHTML = function () {
    var st = steps(), n = st.filter(function (x) { return x.done; }).length, pct = Math.round(n * 100 / st.length);
    var h = '<div class="card"><div class="list-item"><div class="grow"><b>' + n + ' of ' + st.length + ' done</b><small>' + (n === st.length ? 'Well done. You know how to use Chil.' : 'Do these in order. They tick by themselves.') + '</small></div></div><div style="height:8px;border-radius:6px;background:rgba(127,127,127,.2);overflow:hidden"><div style="height:100%;width:' + pct + '%;background:var(--green,#2e9e5b)"></div></div></div>';
    h += st.map(function (x) {
      return '<div class="card"><div class="list-item"><div class="grow"><b>' + (x.done ? '✓ ' : '') + U.esc(x.t) + '</b></div></div><p class="hint" style="margin:6px 0 10px">' + U.esc(x.x) + '</p><div class="row"><button class="btn small grow" data-tr="' + x.id + '">' + U.esc(x.btn) + '</button>' + (x.manual && !x.done ? '<button class="btn small ghost grow" data-trd="' + x.id + '">Mark done</button>' : '') + '</div></div>';
    }).join('');
    return h;
  };
  A.trainBind = function (root) {
    var st = steps();
    U.$$('[data-tr]', root).forEach(function (b) { b.onclick = function () { var x = st.filter(function (y) { return y.id === b.getAttribute('data-tr'); })[0]; if (x) { if (x.manual) { S.D.settings.train[x.id] = true; S.commit('settings'); } x.go(); } }; });
    U.$$('[data-trd]', root).forEach(function (b) { b.onclick = function () { S.D.settings.train[b.getAttribute('data-trd')] = true; S.commit('settings'); A.refresh(); }; });
  };
  A.V.train = {
    html: function () { return '<h1 class="page-title">Training</h1><p class="mute">A quick lesson for first-time users. Takes about 5 minutes.</p>' + A.trainHTML(); },
    mount: function (root) { A.trainBind(root); }
  };
})();
