/* Chil: a small PDF writer (A4, Helvetica). Makes real .pdf files without any library, so reports can be sent on WhatsApp. */
(function () {
  var C = window.Chil;
  var W = {}; // Helvetica widths per 1000 units for ASCII 32..126
  (function () {
    var s = '278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584'.split(' ');
    for (var i = 0; i < s.length; i++) W[32 + i] = +s[i];
  })();
  function clean(t) { return String(t == null ? '' : t).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/[^\x20-\x7e]/g, '?'); }
  function width(t, size, bold) { var w = 0; for (var i = 0; i < t.length; i++) w += W[t.charCodeAt(i)] || 556; return w * size / 1000 * (bold ? 1.06 : 1); }
  function fit(t, size, bold, max) {
    t = clean(t); if (width(t, size, bold) <= max) return t;
    while (t.length > 1 && width(t + '...', size, bold) > max) t = t.slice(0, -1);
    return t + '...';
  }
  function wrap(t, size, bold, max) {
    t = clean(t); var words = t.split(/\s+/), lines = [], cur = '';
    words.forEach(function (w) {
      var tryl = cur ? cur + ' ' + w : w;
      if (width(tryl, size, bold) <= max) cur = tryl; else { if (cur) lines.push(cur); cur = fit(w, size, bold, max); }
    });
    if (cur) lines.push(cur);
    return lines.length ? lines : [''];
  }
  function esc(t) { return t.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)'); }
  function f2(n) { return (Math.round(n * 100) / 100).toString(); }

  var PW = 595, PH = 842, M = 40, BOT = 54;

  function Doc(title, footer) {
    this.pages = []; this.title = title; this.footer = footer || '';
    this.newPage();
  }
  Doc.prototype.newPage = function () { this.ops = []; this.y = PH - M; this.pages.push(this.ops); };
  Doc.prototype.need = function (h) { if (this.y - h < BOT) this.newPage(); };
  Doc.prototype.text = function (x, y, t, size, bold, color, align, maxW) {
    t = fit(t, size, bold, maxW || (PW - 2 * M));
    var w = width(t, size, bold);
    if (align === 'r') x = x - w; else if (align === 'c') x = x - w / 2;
    var c = color || [0.1, 0.1, 0.12];
    this.ops.push('BT /' + (bold ? 'F2' : 'F1') + ' ' + size + ' Tf ' + f2(c[0]) + ' ' + f2(c[1]) + ' ' + f2(c[2]) + ' rg ' + f2(x) + ' ' + f2(y) + ' Td (' + esc(t) + ') Tj ET');
  };
  Doc.prototype.rect = function (x, y, w, h, color) { this.ops.push(f2(color[0]) + ' ' + f2(color[1]) + ' ' + f2(color[2]) + ' rg ' + f2(x) + ' ' + f2(y) + ' ' + f2(w) + ' ' + f2(h) + ' re f'); };
  Doc.prototype.title1 = function (t, sub) {
    this.rect(0, PH - 74, PW, 74, [0.95, 0.5, 0.13]);
    this.text(M, PH - 38, t, 20, true, [1, 1, 1]);
    if (sub) this.text(M, PH - 58, sub, 10.5, false, [1, 1, 1]);
    this.y = PH - 100;
  };
  Doc.prototype.h2 = function (t) {
    this.need(40); this.y -= 8;
    this.rect(M, this.y - 4, PW - 2 * M, 1.2, [0.95, 0.5, 0.13]);
    this.text(M, this.y + 4, t, 13, true, [0.76, 0.34, 0.05]);
    this.y -= 20;
  };
  Doc.prototype.para = function (t, size, color) {
    size = size || 10; var lines = wrap(t, size, false, PW - 2 * M), self = this;
    lines.forEach(function (l) { self.need(size + 5); self.text(M, self.y, l, size, false, color); self.y -= size + 4; });
    this.y -= 2;
  };
  // rows: [[label, value, bold?]]
  Doc.prototype.kv = function (rows) {
    var self = this;
    rows.forEach(function (r) {
      self.need(16);
      self.text(M + 4, self.y, r[0], 10, !!r[2], null, 'l', PW - 2 * M - 120);
      self.text(PW - M - 4, self.y, r[1], 10, !!r[2], null, 'r', 110);
      self.y -= 15;
      self.rect(M, self.y + 11, PW - 2 * M, 0.4, [0.88, 0.88, 0.9]);
    });
    this.y -= 4;
  };
  // cols: [{h:'Name', w:0.4, a:'l'|'r'}], rows: [[..]], opts: {total: [..]}
  Doc.prototype.table = function (cols, rows, total) {
    var self = this, tw = PW - 2 * M, xs = [], x = M, size = 9;
    cols.forEach(function (c) { xs.push(x); x += c.w * tw; });
    function head() {
      self.need(40);
      self.rect(M, self.y - 4, tw, 16, [0.96, 0.93, 0.89]);
      cols.forEach(function (c, i) { var cw = c.w * tw - 8; self.text(c.a === 'r' ? xs[i] + c.w * tw - 4 : xs[i] + 4, self.y, c.h, size, true, null, c.a, cw); });
      self.y -= 17;
    }
    head();
    function row(r, bold) {
      if (self.y - 14 < BOT) { self.newPage(); head(); }
      cols.forEach(function (c, i) { var cw = c.w * tw - 8; self.text(c.a === 'r' ? xs[i] + c.w * tw - 4 : xs[i] + 4, self.y, r[i], size, bold, null, c.a, cw); });
      self.y -= 13;
      self.rect(M, self.y + 9, tw, 0.3, [0.9, 0.9, 0.92]);
    }
    rows.forEach(function (r) { row(r, false); });
    if (!rows.length) { self.text(M + 4, self.y, 'Nothing to show', size, false, [0.5, 0.5, 0.5]); self.y -= 14; }
    if (total) row(total, true);
    this.y -= 6;
  };
  Doc.prototype.build = function () {
    var n = this.pages.length, self = this, objs = [], i;
    function add(s) { objs.push(s); return objs.length; }
    add('<< /Type /Catalog /Pages 2 0 R >>');
    add(''); // pages, filled below
    add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    var kids = [];
    for (i = 0; i < n; i++) {
      var ops = this.pages[i].slice();
      var ft = clean(this.footer) + '   -   Page ' + (i + 1) + ' of ' + n;
      ops.push('BT /F1 8 Tf 0.5 0.5 0.55 rg ' + f2(PW / 2 - width(ft, 8, false) / 2) + ' 26 Td (' + esc(ft) + ') Tj ET');
      var stream = ops.join('\n');
      var cid = add('<< /Length ' + stream.length + ' >>\nstream\n' + stream + '\nendstream');
      var pid = add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + PW + ' ' + PH + '] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ' + cid + ' 0 R >>');
      kids.push(pid + ' 0 R');
    }
    objs[1] = '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + n + ' >>';
    var out = '%PDF-1.4\n', offs = [];
    objs.forEach(function (o, k) { offs.push(out.length); out += (k + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
    var xr = out.length;
    out += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n';
    offs.forEach(function (o) { out += ('0000000000' + o).slice(-10) + ' 00000 n \n'; });
    out += 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R /Info << /Title (' + esc(clean(this.title)) + ') /Producer (Chil) >> >>\nstartxref\n' + xr + '\n%%EOF';
    var bytes = new Uint8Array(out.length);
    for (i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 255;
    return bytes;
  };
  C.Pdf = { Doc: Doc, width: width };
})();
