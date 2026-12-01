/* Chil: Reports to WhatsApp. A full PDF report of every section, daily, weekly or monthly, sent to chosen numbers in one tap. */
(function () {
  var C = window.Chil, U = C.U, S = C.Store, A = C.A, Ex = C.Export;
  var DAYN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var FREQ = { daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly' };

  function cfg() {
    var s = S.D.settings;
    if (!s.rep) s.rep = { on: false, freq: 'daily', time: '20:00', dow: 0, dom: 0, numbers: [], last: '', snooze: '' };
    return s.rep;
  }
  function lastDayOf(iso) { var p = iso.split('-'); return new Date(+p[0], +p[1], 0).getDate(); }
  function phoneNorm(t) {
    var d = String(t || '').replace(/\D/g, '');
    if (d.indexOf('254') === 0) return d;
    if (d.charAt(0) === '0') return '254' + d.slice(1);
    if (d.length === 9 && /^[71]/.test(d)) return '254' + d;
    return d;
  }
  function periodFor(freq, today) {
    today = today || U.todayISO();
    if (freq === 'weekly') { var f = U.addDays(today, -6); return { from: f, to: today, label: U.fmtDayYear(f) + ' to ' + U.fmtDayYear(today), word: 'week' }; }
    if (freq === 'monthly') { var m = today.slice(0, 7) + '-01'; return { from: m, to: today, label: U.monthLabel(today.slice(0, 7)) + ' (to ' + U.fmtDay(today) + ')', word: 'month' }; }
    return { from: today, to: today, label: U.fmtDayYear(today), word: 'day' };
  }

  /* ---------- the full report ---------- */
  A.fullReportPDF = function (period) {
    var from = period.from, to = period.to, biz = A.has('business'), s0 = S.D.settings;
    var tx = S.D.tx.filter(function (r) { return r.date >= from && r.date <= to; }).sort(function (a, b) { return a.ts < b.ts ? -1 : a.ts > b.ts ? 1 : 0; });
    var sm = A.summarize(tx), m2 = U.money2;
    var doc = new C.Pdf.Doc('Chil report', (s0.shopName || 'Chil') + ' - made ' + U.fmtDayYear(U.todayISO()));
    doc.title1((s0.shopName || 'My') + ' - ' + (period.word === 'day' ? 'Daily' : period.word === 'week' ? 'Weekly' : 'Monthly') + ' report', period.label + '   -   Made with Chil');

    doc.h2('1. Summary');
    var kv = [['Money in', m2(sm.inn), true]];
    if (biz) kv.push(['   Business', m2(sm.inBiz)], ['   Personal', m2(sm.inPer)], ['   Not sorted yet', m2(sm.inUn)]);
    kv.push(['Money out (with fees)', m2(sm.spent), true]);
    if (biz) kv.push(['   Business', m2(sm.outBiz)], ['   Personal', m2(sm.outPer)], ['   Not sorted yet', m2(sm.outUn)]);
    kv.push(['Transaction costs included', m2(sm.fees)], ['Saved', m2(sm.saved)], ['Left (in minus out minus saved)', m2(sm.left), true]);
    doc.kv(kv);
    if (sm.untagged) doc.para(sm.untagged + ' record' + (sm.untagged > 1 ? 's' : '') + ' still need a category. Tag them in Money for a clearer report.', 9, [0.76, 0.34, 0.05]);

    // cash
    var led = A.ledger().filter(function (e) { return e.date >= from && e.date <= to; });
    if (led.length && biz) {
      var t = { open: null, close: null, cashIn: 0, cashUsed: 0, deposits: 0, withdrawals: 0, banked: 0 };
      led.forEach(function (e) { if (t.open == null && e.open != null) t.open = e.open; if (e.close != null) t.close = e.close; ['cashIn', 'cashUsed', 'deposits', 'withdrawals', 'banked'].forEach(function (k) { t[k] += e[k] || 0; }); });
      doc.h2('2. Cash in hand');
      doc.kv([['Opening cash', t.open == null ? 'not typed' : m2(t.open)], ['Cash sales', m2(t.cashIn)], ['Cash used', m2(t.cashUsed)], ['Deposited to M-Pesa', m2(t.deposits)], ['Withdrawn from M-Pesa', m2(t.withdrawals)], ['Taken to bank', m2(t.banked)], ['Closing cash', t.close == null ? 'not typed' : m2(t.close), true]]);
    }

    // money in and out by category
    var inC = {}; tx.forEach(function (r) { if (r.dir === 'in') { var k = r.tag || 'No category'; inC[k] = (inC[k] || 0) + r.amount; } });
    doc.h2('3. Money in by category');
    doc.table([{ h: 'Category', w: 0.7, a: 'l' }, { h: 'Amount', w: 0.3, a: 'r' }], A.sorted(inC).map(function (x) { return [x[0], m2(x[1])]; }), ['Total', m2(sm.inn)]);
    doc.h2('4. Money out by category');
    doc.table([{ h: 'Category', w: 0.7, a: 'l' }, { h: 'Amount', w: 0.3, a: 'r' }], A.sorted(sm.cats).map(function (x) { return [x[0], m2(x[1])]; }), ['Total out', m2(sm.spent)]);

    // who paid
    var top = A.sorted(sm.from).slice(0, 15);
    doc.h2(biz ? '5. Top customers' : '5. Who paid');
    doc.table([{ h: 'Name', w: 0.7, a: 'l' }, { h: 'Paid', w: 0.3, a: 'r' }], top.map(function (x) { return [x[0], m2(x[1])]; }));

    // days
    var days = {}; tx.forEach(function (r) { var d = days[r.date] = days[r.date] || []; d.push(r); });
    var dk = Object.keys(days).sort();
    if (dk.length > 1) {
      doc.h2('6. Day by day');
      doc.table([{ h: 'Date', w: 0.28, a: 'l' }, { h: 'Money in', w: 0.24, a: 'r' }, { h: 'Money out', w: 0.24, a: 'r' }, { h: 'Left', w: 0.24, a: 'r' }], dk.map(function (d) { var x = A.summarize(days[d]); return [U.fmtDayYear(d), m2(x.inn), m2(x.spent), m2(x.left)]; }));
    }

    if (biz) {
      var b = A.bizCalc(from, to);
      doc.h2('7. Business: sales and profit');
      doc.kv([['Sales (M-Pesa and cash)', m2(b.sales)], ['Cost of stock sold', m2(b.cogs)], ['Other business costs', m2(b.exp)], ['Profit', m2(b.profit), true], ['Cash made (sales minus stock bought and costs)', m2(b.cashMade)]]);
      if (!b.hasClose) doc.para('Tip: type the value of your stock in Business so profit is exact.', 9, [0.5, 0.5, 0.55]);
      var bs = A.balanceSheet(to);
      doc.h2('8. Balance sheet at ' + U.fmtDayYear(to));
      doc.kv([['M-Pesa and Pochi', m2(bs.mpesa)], ['Cash in hand', m2(bs.cash)], ['Money in bank', m2(bs.bank)], ['Stock on the shelf', m2(bs.stock)], ['Debtors (owe you)', m2(bs.creditors)], ['Equipment and other', m2(bs.equip)], ['Total assets', m2(bs.assets), true], ['Creditors (you owe)', m2(bs.debtors)], ['Net worth', m2(bs.net), true]]);
    }

    // bank
    var banks = A.bankAccounts(to);
    if (banks.length) {
      doc.h2('9. Bank accounts');
      doc.table([{ h: 'Account', w: 0.7, a: 'l' }, { h: 'Balance', w: 0.3, a: 'r' }], banks.map(function (a) { return [a.label, m2(a.balance)]; }), ['Total', m2(banks.total)]);
    }

    // debts
    var open = S.D.debts.filter(function (d) { return A.debtInfo(d).key !== 'paid'; });
    doc.h2('10. Debtors and creditors');
    ['owed', 'owe'].forEach(function (k) {
      var list = open.filter(function (d) { return d.kind === k; });
      doc.para(k === 'owed' ? 'Debtors (people who owe you)' : 'Creditors (people you owe)', 10, [0.2, 0.2, 0.25]);
      doc.table([{ h: 'Name', w: 0.28, a: 'l' }, { h: 'Phone', w: 0.2, a: 'l' }, { h: 'For', w: 0.2, a: 'l' }, { h: 'Status', w: 0.14, a: 'l' }, { h: 'Balance', w: 0.18, a: 'r' }],
        list.map(function (d) { var i = A.debtInfo(d); return [d.name, d.phone || '', d.desc || '', i.label, m2(i.bal)]; }), list.length ? ['Total', '', '', '', m2(U.sum(list, function (d) { return A.debtInfo(d).bal; }))] : null);
    });

    // merry-go-round
    if (A.has('chama') && s0.chama && A.chamaCalc) {
      var c = A.chamaCalc();
      if (c) {
        doc.h2('11. Merry-go-round: ' + s0.chama.name);
        doc.kv([['Each member pays', m2(s0.chama.amount) + (s0.chama.freq === 'weekly' ? ' weekly' : ' monthly')], ['Current round', c.cur < 0 ? 'not started' : String(c.cur + 1)], ['Receives this round', c.cur < 0 ? '-' : s0.chama.members[c.cur % c.n].name], ['Next to receive', s0.chama.members[(c.cur + 1) % c.n].name]]);
        doc.table([{ h: 'Member', w: 0.5, a: 'l' }, { h: 'Rounds behind', w: 0.2, a: 'r' }, { h: 'Owes', w: 0.3, a: 'r' }], c.arrears.map(function (a) { return [a.m.name, String(a.rounds), m2(a.owed)]; }));
      }
    }

    if (A.has('savings') && A.savingsReport) A.savingsReport(doc, m2);

    if (A.personalReport) A.personalReport(doc, m2, from, to);

    // every record
    doc.h2('13. All records (' + tx.length + ')');
    var rows = tx.slice(0, 600).map(function (r) {
      var out = r.dir === 'out' ? r.amount + (r.fee || 0) : r.dir === 'own' ? (r.fee || 0) : 0;
      return [U.fmtDay(r.date), (r.name || r.kind || '') + (r.bank ? ' (' + (r.account || 'bank') + ')' : ''), r.tag || (r.dir === 'own' ? 'Own money' : ''), r.dir === 'in' ? m2(r.amount) : '', out ? m2(out) : ''];
    });
    doc.table([{ h: 'Date', w: 0.12, a: 'l' }, { h: 'Details', w: 0.38, a: 'l' }, { h: 'Category', w: 0.2, a: 'l' }, { h: 'In', w: 0.15, a: 'r' }, { h: 'Out', w: 0.15, a: 'r' }], rows);
    if (tx.length > 600) doc.para('Only the first 600 records are listed. Totals above include all of them.', 9);
    return doc.build();
  };
  function fileName(freq, to) { return 'Chil-' + freq + '-report-' + to + '.pdf'; }

  /* ---------- sending ---------- */
  function b64(bytes) { var s = '', i; for (i = 0; i < bytes.length; i += 8192) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192)); return btoa(s); }
  A.reportDue = function () {
    var r = cfg(); if (!r.on) return null;
    var today = U.todayISO(), dow = new Date().getDay();
    if (r.last === today || r.snooze === today) return null;
    if (U.nowHHMM() < r.time) return null;
    if (r.freq === 'weekly' && dow !== r.dow) return null;
    if (r.freq === 'monthly') { var d = +today.slice(8), want = r.dom || lastDayOf(today); if (d !== Math.min(want, lastDayOf(today))) return null; }
    return periodFor(r.freq, today);
  };
  A.reportBanner = function () {
    var p = A.reportDue(); if (!p) return '';
    return '<div class="banner green">Your ' + cfg().freq + ' report is ready to send. <button data-act="rep">Send</button><button data-act="repx" aria-label="Hide for today" style="text-decoration:none;font-size:18px;padding:0 4px">✕</button></div>';
  };
  A.reportSheet = function (freqOverride) {
    var r = cfg(), freq = freqOverride || r.freq, p = periodFor(freq), bytes = null, name = fileName(freq, p.to);
    function pdf() { if (!bytes) bytes = A.fullReportPDF(p); return bytes; }
    var msg = (S.D.settings.shopName || 'My shop') + ' ' + freq + ' report, ' + p.label + '. PDF attached from Chil.';
    A.sheet('<h2>Send your ' + freq + ' report</h2><p class="mute">Full PDF report of every section for ' + U.esc(p.label) + '.</p>' +
      (r.numbers.length ? '<label class="f">Send on WhatsApp to</label>' + r.numbers.map(function (n, i) { return '<button class="btn green block" data-n="' + i + '" style="margin-bottom:8px">' + U.esc(n.name || n.phone) + ' (' + U.esc(n.phone) + ')</button>'; }).join('') : '<p class="hint">No numbers added yet. Add them in Settings, Reports. You can still share or save the PDF below.</p>') +
      '<div class="row" style="margin-top:6px"><button class="btn ghost grow" id="rp-share">Share PDF</button><button class="btn ghost grow" id="rp-save">Save PDF</button></div>' +
      '<p class="hint" id="rp-hint">' + (window.ChilApp ? 'WhatsApp opens with the PDF ready. Tap Send in WhatsApp.' : 'On the website version: the PDF is saved, then WhatsApp opens the chat. Attach the PDF there (paper-clip) and send.') + '</p>' +
      '<button class="btn block" id="rp-done" style="margin-top:6px">I have sent it</button>', function (b) {
      U.$$('[data-n]', b).forEach(function (x) {
        x.onclick = function () {
          var n = r.numbers[+x.getAttribute('data-n')], ph = phoneNorm(n.phone), bt = pdf();
          if (window.ChilApp && window.ChilApp.sharePdf) { var ok = false; try { ok = window.ChilApp.sharePdf(name, b64(bt), ph); } catch (e) { ok = false; } if (!ok) U.toast('Could not open WhatsApp. Use Share PDF.', 3500); return; }
          U.download(name, new Blob([bt], { type: 'application/pdf' }), 'application/pdf');
          setTimeout(function () { var a = document.createElement('a'); a.href = 'https://wa.me/' + ph + '?text=' + encodeURIComponent(msg); a.target = '_blank'; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove(); }, 600);
        };
      });
      U.$('#rp-share', b).onclick = function () {
        var bt = pdf();
        if (window.ChilApp && window.ChilApp.sharePdf) { try { window.ChilApp.sharePdf(name, b64(bt), ''); } catch (e) { /* ignore */ } return; }
        Ex.shareFile(name, bt, 'application/pdf').then(function (res) { if (res === 'downloaded') U.toast('PDF saved. Attach it in WhatsApp.', 3500); });
      };
      U.$('#rp-save', b).onclick = function () { U.download(name, new Blob([pdf()], { type: 'application/pdf' }), 'application/pdf'); if (!window.ChilApp) U.toast('PDF saved', 2500); };
      U.$('#rp-done', b).onclick = function () { r.last = U.todayISO(); S.commit('settings'); A.closeSheet(); U.toast('Marked as sent'); A.refresh(); };
    });
  };

  /* ---------- calendar reminder ---------- */
  function reminderICS() {
    var r = cfg(), p = r.time.split(':').map(Number), now = new Date(), d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    function at(x) { return new Date(x.getFullYear(), x.getMonth(), x.getDate(), p[0], p[1]); }
    for (var i = 0; i < 40; i++) {
      var x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i), ok = at(x) > now;
      if (r.freq === 'weekly') ok = ok && x.getDay() === r.dow;
      if (r.freq === 'monthly') ok = ok && x.getDate() === Math.min(r.dom || 31, new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate()) && (r.dom || x.getDate() === new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate());
      if (ok) { d = x; break; }
    }
    var BY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
    var rule = r.freq === 'daily' ? 'FREQ=DAILY' : r.freq === 'weekly' ? 'FREQ=WEEKLY;BYDAY=' + BY[r.dow] : 'FREQ=MONTHLY;BYMONTHDAY=' + (r.dom || -1);
    var start = U.toISO(d).replace(/-/g, '') + 'T' + U.pad(p[0]) + U.pad(p[1]) + '00';
    var title = 'Send your Chil ' + r.freq + ' report';
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Chil//Report reminder//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT', 'UID:chil-report-' + U.uid() + '@chil.app', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z', 'DTSTART:' + start, 'DURATION:PT10M', 'RRULE:' + rule, 'SUMMARY:' + title,
      'DESCRIPTION:Open Chil, tap Send on the banner and send the report on WhatsApp.', 'BEGIN:VALARM', 'TRIGGER:PT0S', 'ACTION:DISPLAY', 'DESCRIPTION:' + title, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n') + '\r\n';
  }
  A.reportICS = reminderICS;

  /* ---------- Settings card ---------- */
  A.reportCardHTML = function () {
    var r = cfg();
    var h = '<div class="card"><h3>Reports to WhatsApp</h3><p class="hint" style="margin:0 0 8px">A full PDF report of every section. Chil tells you when it is time, and you send it in one tap.</p>' +
      '<div class="list-item"><div class="grow"><b>' + (r.on ? 'On' : 'Off') + '</b></div><button class="btn small ' + (r.on ? 'ghost' : '') + '" id="rp-tog">' + (r.on ? 'Turn off' : 'Turn on') + '</button></div>';
    h += '<label class="f">How often?</label><div class="chips">' + Object.keys(FREQ).map(function (k) { return '<button class="chip' + (r.freq === k ? ' on' : '') + '" data-rf="' + k + '">' + FREQ[k] + '</button>'; }).join('') + '</div>';
    h += '<div class="row"><div class="grow"><label class="f">Time</label><input class="in" type="time" id="rp-time" value="' + r.time + '"></div>';
    if (r.freq === 'weekly') h += '<div class="grow"><label class="f">Day</label><select class="sel" id="rp-dow">' + DAYN.map(function (n, i) { return '<option value="' + i + '"' + (r.dow === i ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></div>';
    if (r.freq === 'monthly') h += '<div class="grow"><label class="f">Day of month</label><select class="sel" id="rp-dom"><option value="0"' + (!r.dom ? ' selected' : '') + '>Last day</option>' + Array.apply(null, Array(28)).map(function (_, i) { return '<option value="' + (i + 1) + '"' + (r.dom === i + 1 ? ' selected' : '') + '>' + (i + 1) + '</option>'; }).join('') + '</select></div>';
    h += '</div><label class="f">WhatsApp numbers</label>' + (r.numbers.map(function (n, i) { return '<div class="list-item"><div class="grow"><b>' + U.esc(n.name || n.phone) + '</b><small>' + U.esc(n.phone) + '</small></div><button class="btn small ghost" data-rd="' + i + '" aria-label="Remove" style="color:var(--red)">✕</button></div>'; }).join('') || '<p class="hint">No numbers yet.</p>');
    h += '<button class="btn ghost small block" id="rp-add" style="margin-top:8px">+ Add a number</button>' +
      '<div class="row" style="margin-top:10px"><button class="btn grow" id="rp-now">Send a report now</button><button class="btn ghost grow" id="rp-cal">Add to my calendar</button></div>' +
      '<p class="hint">The calendar alarm rings even when Chil is closed. When you open Chil after the set time, a Send banner appears on Money.</p></div>';
    return h;
  };
  var origHtml = A.V.more.html, origMount = A.V.more.mount;
  A.V.more.html = function () {
    var h = origHtml(), i = h.indexOf('<div class="card"><h3>My SIM cards</h3>');
    return i < 0 ? h : h.slice(0, i) + A.reportCardHTML() + h.slice(i);
  };
  A.V.more.mount = function (root) {
    origMount(root);
    var r = cfg();
    function on(id, fn) { var el = U.$(id, root); if (el) el.onclick = fn; }
    on('#rp-tog', function () { r.on = !r.on; S.commit('settings'); A.refresh(); });
    U.$$('[data-rf]', root).forEach(function (b) { b.onclick = function () { r.freq = b.getAttribute('data-rf'); S.commit('settings'); A.refresh(); }; });
    var t = U.$('#rp-time', root); if (t) t.onchange = function () { if (t.value) { r.time = t.value; S.commit('settings'); U.toast('Saved'); } };
    var dw = U.$('#rp-dow', root); if (dw) dw.onchange = function () { r.dow = +dw.value; S.commit('settings'); U.toast('Saved'); };
    var dm = U.$('#rp-dom', root); if (dm) dm.onchange = function () { r.dom = +dm.value; S.commit('settings'); U.toast('Saved'); };
    U.$$('[data-rd]', root).forEach(function (b) { b.onclick = function () { r.numbers.splice(+b.getAttribute('data-rd'), 1); S.commit('settings'); A.refresh(); }; });
    on('#rp-add', function () {
      A.sheet('<h2>Add a WhatsApp number</h2><label class="f">Name</label><input class="in" id="rn-n" maxlength="30" placeholder="e.g. Manager"><label class="f">WhatsApp number</label><input class="in" id="rn-p" type="tel" inputmode="tel" maxlength="20" placeholder="0712 345 678"><div class="err" id="rn-e"></div><button class="btn green block" id="rn-s">Save</button>', function (b) {
        U.$('#rn-s', b).onclick = function () {
          var ph = phoneNorm(U.$('#rn-p', b).value), nm = U.$('#rn-n', b).value.trim();
          if (ph.length < 11 || ph.length > 15) { U.$('#rn-e', b).textContent = 'Type a full phone number, like 0712 345 678.'; return; }
          if (r.numbers.some(function (x) { return phoneNorm(x.phone) === ph; })) { U.$('#rn-e', b).textContent = 'This number is already added.'; return; }
          r.numbers.push({ name: nm, phone: U.$('#rn-p', b).value.trim() }); S.commit('settings'); A.closeSheet(); A.refresh();
        };
      });
    });
    on('#rp-now', function () { A.reportSheet(); });
    on('#rp-cal', function () { Ex.shareFile('Chil-report-reminder.ics', reminderICS(), 'text/calendar').then(function (res) { if (res === 'downloaded') U.toast('Open the downloaded file to add the alarm to your calendar', 4500); }); });
  };
})();
