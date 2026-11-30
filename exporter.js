/* Chil exports: CSV (opens in Excel), PDF through the phone's print dialog, calendar reminders, and share-sheet sending. */
(function () {
  var C = window.Chil, U = C.U;

  function cell(v) {
    v = v == null ? '' : String(v);
    return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }
  function csv(rows) { return '\uFEFF' + rows.map(function (r) { return r.map(cell).join(','); }).join('\r\n') + '\r\n'; }

  var Ex = {
    txCSV: function (list, simNames) {
      var rows = [['Date', 'Time', 'SIM', 'Name', 'Money in', 'Money out', 'Fee', 'Counted as', 'Category', 'Account', 'Balance', 'M-Pesa code']];
      list.slice().sort(function (a, b) { return a.ts < b.ts ? -1 : a.ts > b.ts ? 1 : 0; }).forEach(function (r) {
        rows.push([r.date, r.time, (simNames && simNames[r.sim]) || 'SIM ' + r.sim, r.name,
          r.dir === 'in' ? r.amount.toFixed(2) : '', r.dir === 'out' ? r.amount.toFixed(2) : (r.dir === 'own' ? '(own money ' + r.amount.toFixed(2) + ')' : ''),
          r.fee ? r.fee.toFixed(2) : '', r.bucket ? U.cap(r.bucket) : '', r.tag || '', r.account, r.balance != null ? r.balance.toFixed(2) : '', r.code]);
      });
      return csv(rows);
    },
    // Real Excel files (.xlsx): real dates, numbers, wide columns.
    txXLSX: function (list, simNames, title) {
      var X = C.Xlsx, rows = [['Date', 'Time', 'SIM', 'Name', 'Money in', 'Money out', 'Fee', 'Counted as', 'Category', 'Account', 'Balance', 'M-Pesa code']], ti = 0, to = 0;
      list.slice().sort(function (a, b) { return a.ts < b.ts ? -1 : a.ts > b.ts ? 1 : 0; }).forEach(function (r) {
        if (r.dir === 'in') ti += r.amount; if (r.dir === 'out') to += r.amount + (r.fee || 0);
        rows.push([{ d: r.date }, r.time, (simNames && simNames[r.sim]) || 'SIM ' + r.sim, r.name,
          r.dir === 'in' ? { m: r.amount } : '', r.dir === 'out' ? { m: r.amount } : (r.dir === 'own' ? '(own money ' + r.amount.toFixed(2) + ')' : ''),
          r.fee ? { m: r.fee } : '', r.bucket ? U.cap(r.bucket) : '', r.tag || '', r.account, r.balance != null ? { m: r.balance } : '', r.code]);
      });
      rows.push([]); rows.push([{ b: 'TOTAL' }, '', '', '', { bm: U.round2(ti) }, { bm: U.round2(to) }]);
      return X.build([{ name: title || 'Money', cols: [14, 10, 10, 30, 14, 14, 10, 13, 18, 12, 14, 14], rows: rows }]);
    },
    // Two separate sheets: people who owe me (Creditors) and people I owe (Debtors).
    debtsXLSX: function (list, statusFn) {
      var X = C.Xlsx;
      function sheet(kind, name) {
        var rows = [['Date given', 'Name', 'Phone', 'Description', 'Amount', 'Paid', 'Balance', 'Due date', 'Status']], ta = 0, tp = 0, tb = 0;
        list.filter(function (d) { return d.kind === kind; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; }).forEach(function (d) {
          var paid = U.sum(d.payments || [], function (p) { return p.amount; }), bal = U.round2(d.amount - paid);
          ta += d.amount; tp += paid; tb += bal;
          rows.push([{ d: d.date }, d.name, d.phone || '', d.desc || '', { m: d.amount }, { m: paid }, { m: bal }, d.due ? { d: d.due } : '', statusFn(d).label]);
        });
        rows.push([]); rows.push([{ b: 'TOTAL' }, '', '', '', { bm: U.round2(ta) }, { bm: U.round2(tp) }, { bm: U.round2(tb) }]);
        return { name: name, cols: [14, 28, 16, 30, 14, 14, 14, 14, 14], rows: rows };
      }
      return X.build([sheet('owed', 'Creditors (owe me)'), sheet('owe', 'Debtors (I owe)')]);
    },
    debtsCSV: function (list, statusFn) {
      var rows = [['Type', 'Date given', 'Name', 'Phone', 'Description', 'Amount', 'Paid', 'Balance', 'Due date', 'Status']];
      list.forEach(function (d) {
        var paid = U.sum(d.payments || [], function (p) { return p.amount; });
        rows.push([d.kind === 'owed' ? 'Creditor (owes me)' : 'Debtor (I owe)', d.date, d.name, d.phone || '', d.desc || '', d.amount.toFixed(2), paid.toFixed(2),
          U.round2(d.amount - paid).toFixed(2), d.due || '', statusFn(d).label]);
      });
      return csv(rows);
    },

    // Repeating alarms for opening and closing, as a calendar file (.ics). Times are "floating": they follow the phone's own clock.
    ics: function (s) {
      if (!s.openAt || !s.closeAt || !s.days.length) return null;
      var BY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
      var days = s.days.slice().sort().map(function (d) { return BY[d]; }).join(',');
      function esc(t) { return String(t).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n'); }
      function first(hhmm) {
        var now = new Date();
        for (var i = 0; i < 8; i++) {
          var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
          if (s.days.indexOf(d.getDay()) < 0) continue;
          var p = hhmm.split(':').map(Number);
          var at = new Date(d.getFullYear(), d.getMonth(), d.getDate(), p[0], p[1]);
          if (at > now) return U.toISO(d).replace(/-/g, '') + 'T' + U.pad(p[0]) + U.pad(p[1]) + '00';
        }
        return U.todayISO().replace(/-/g, '') + 'T' + hhmm.replace(':', '') + '00';
      }
      function ev(id, hhmm, title, text) {
        return ['BEGIN:VEVENT', 'UID:chil-' + id + '-' + U.uid() + '@chil.app', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z',
          'DTSTART:' + first(hhmm), 'DURATION:PT10M', 'RRULE:FREQ=WEEKLY;BYDAY=' + days, 'SUMMARY:' + esc(title), 'DESCRIPTION:' + esc(text),
          'BEGIN:VALARM', 'TRIGGER:PT0S', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(title), 'END:VALARM', 'END:VEVENT'].join('\r\n');
      }
      var shop = s.shopName ? s.shopName + ': ' : '';
      var cp = s.closeAt.split(':').map(Number), pre = cp[0] >= 2 ? U.pad(cp[0] - 2) + ':' + U.pad(cp[1]) : '';
      return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Chil//Shop reminders//EN', 'CALSCALE:GREGORIAN',
        ev('open', s.openAt, shop + 'Time to open', s.openMsg || "Let's get to work. Make the day fruitful."),
        pre ? ev('pre', pre, shop + '2 hours before closing', 'You have 2 hours before closing your shop. Please add your messages and keep your records clear.') : '',
        ev('close', s.closeAt, shop + 'Time to close shop', "It is closing time. Don't forget to keep your records. Open Chil, check today and close shop."),
        'END:VCALENDAR'].filter(Boolean).join('\r\n') + '\r\n';
    },

    // Opens the phone's print dialog, where "Save as PDF" makes the PDF.
    print: function (html, title) {
      var root = document.getElementById('print-root');
      root.innerHTML = html;
      var old = document.title;
      if (title) document.title = title;
      document.body.classList.add('printing');
      function done() {
        document.body.classList.remove('printing'); root.innerHTML = ''; document.title = old;
        window.removeEventListener('afterprint', done);
      }
      window.addEventListener('afterprint', done);
      if (window.ChilApp && window.ChilApp.printPage) { setTimeout(function () { try { window.ChilApp.printPage(); } catch (e) { /* ignore */ } setTimeout(done, 20000); }, 60); return; }
      setTimeout(function () { try { window.print(); } catch (e) { done(); } }, 60);
    },

    // Uses the phone's share menu (WhatsApp, email, Drive) when it can, otherwise downloads the file.
    shareFile: async function (name, content, mime) {
      try {
        var file = new File([content], name, { type: mime });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: name });
          return 'shared';
        }
      } catch (e) {
        if (e && e.name === 'AbortError') return 'cancelled';
      }
      U.download(name, content, mime);
      return 'downloaded';
    }
  };
  C.Export = Ex;
})();
