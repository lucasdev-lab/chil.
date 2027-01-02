/* Chil: Fiba Magazine. One card per listed company, a company page, the mixed ranking, views, likes, comments and searches.
   Company figures come from data/market.json, which a scheduled job on GitHub refreshes. Counters live in Firebase (mstats). */
(function () {
  var C = window.Chil, U = C.U, A = C.A, Cloud = C.Cloud, Soc = A.Soc, S = C.Store;
  var F = C.Fiba = { data: null, stats: {}, q: '', ex: 'all', shown: 12, err: '', loading: false, loaded: false };
  var STEP = 12;

  function jget(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function jset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } }
  function ok() { return Cloud && Cloud.enabled && Cloud.enabled() && Cloud.signedIn(); }
  function esc(s) { return U.esc(s == null ? '' : String(s)); }
  function dayKey(off) { var d = U.todayISO(); if (off) d = U.addDays(d, off); return d.replace(/-/g, ''); }
  function modeNow() { var m = jget('chil.fm.mode', 'light'); return m === 'dark' || m === 'auto' ? m : 'light'; }
  function modeBar() { var m = modeNow(); return '<div class="fm-mode">' + [['light', 'Light'], ['dark', 'Dark'], ['auto', 'Auto']].map(function (x) { return '<button data-fmm="' + x[0] + '" class="' + (m === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>'; }
  function sampleOn() { return jget('chil.fm.sample', 0) === 1; }

  /* ---------- loading ---------- */
  F.load = function (force) {
    if (F.loading || (F.loaded && !force)) return;
    F.loading = true;
    var url = (sampleOn() ? 'data/market-sample.json' : 'data/market.json') + '?d=' + dayKey(0);
    var src = sampleOn() && C.SAMPLE ? Promise.resolve(JSON.parse(JSON.stringify(C.SAMPLE))) : fetch(url, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('none'); return r.json(); });
    topLoad().then(function () { F.cache = null; if (A.st.tab === 'soc') A.refresh(); });
    src.then(function (j) {
      j.companies = (j.companies || []).filter(function (c) { return c && c.id && c.name; }); j.news = j.news || []; j.exchanges = j.exchanges || {};
      F.data = j; F.err = '';
    }, function () { F.data = { companies: [], news: [], exchanges: {} }; F.err = 'none'; }).then(function () {
      if (ok()) Cloud.db.query(null, 'bnews', [], ['at', true], 40).then(function (r) { F.bn = r; F.cache = null; if (A.st.tab === 'soc') A.refresh(); }, function () { /* optional */ });
      return ok() ? Cloud.db.query(null, 'mstats', [], null, 400).then(function (rows) { var m = {}; rows.forEach(function (r) { m[r.id] = r; }); F.stats = m; }, function () { /* counters are optional */ }) : null;
    }).then(function () { F.loading = false; F.loaded = true; F.cache = null; if (A.st.tab === 'soc') A.refresh(); });
  };
  // ---- Fiba Top 100: the average of the Forbes and Bloomberg lists ----
  function nkey(n) {
    n = String(n || '').toLowerCase(); try { n = n.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); } catch (e) { /* old phone */ }
    n = n.replace(/&.*$/, '').replace(/\band family\b/g, '').replace(/\bfamily\b/g, '').replace(/[^a-z ]/g, ' ');
    return n.split(/\s+/).filter(Boolean).filter(function (t) { return ['jr', 'sr', 'ii', 'iii'].indexOf(t) < 0; }).sort().join(' ');
  }
  // one line per person: "Name, 215.3" or "1. Name $215B" (billions by default, "M" for millions)
  F.parseList = function (text) {
    var out = [];
    String(text || '').split('\n').forEach(function (l) {
      l = l.replace(/\$/g, '').trim(); var m = /(\d+(?:[.,]\d+)?)\s*(bn|b|billion|m|million)?\s*$/i.exec(l); if (!m) return;
      var w = parseFloat(m[1].replace(',', '.')); if (m[2] && /^m/i.test(m[2])) w /= 1000;
      var n = l.slice(0, m.index).replace(/^\s*\d+[.)]?\s+/, '').replace(/[,;:\-–—|\t]+\s*$/, '').trim();
      if (n && w > 0) out.push({ n: n, w: w });
    });
    return out;
  };
  F.mergeTop = function (f, b) {
    var m = {};
    function add(list, k) { list.forEach(function (p) { var key = nkey(p.n); if (!key) return; var e = m[key] = m[key] || { n: p.n.replace(/\s*(&|and)\s+family.*$/i, '').trim() }; if (!e[k]) e[k] = Math.round(p.w * 10) / 10; }); }
    add(f, 'f'); add(b, 'b');
    return Object.keys(m).map(function (k) { var e = m[k]; e.avg = Math.round(((e.f && e.b) ? (e.f + e.b) / 2 : (e.f || e.b)) * 10) / 10; e.src = e.f && e.b ? 'both' : e.f ? 'forbes' : 'bloomberg'; return e; })
      .sort(function (a, z) { return z.avg - a.avg; }).slice(0, 100).map(function (e, i) { e.rank = i + 1; return e; });
  };
  function topLoad() {
    var a = fetch('data/top100.json?d=' + dayKey(0), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }, function () { return null; });
    var b = ok() ? Cloud.db.query(null, 'top100', [], null, 1).then(function (r) { try { return r[0] ? JSON.parse(r[0].json) : null; } catch (e) { return null; } }, function () { return null; }) : Promise.resolve(null);
    return Promise.all([a, b]).then(function (r) {
      var best = null; r.forEach(function (x) { if (x && x.people && x.people.length && (!best || String(x.updated) > String(best.updated))) best = x; });
      F.top = best;
    });
  }
  function topCard() {
    var t = F.top; if (!t || !t.people || !t.people.length) return '';
    var p = t.people.slice(0, 3);
    return '<div class="fm-card fm-top"><span class="fm-tag" style="position:static">FIBA TOP 100</span><div class="fm-line" style="font-style:normal;margin:4px 0 8px">The world\'s richest, averaged from Bloomberg and Forbes</div>' + p.map(function (x) { return '<div class="fm-rk"><b>' + x.rank + '</b><span class="grow">' + esc(x.n) + '</span><b>$' + x.avg + 'B</b></div>'; }).join('') + '<button class="btn small block" id="fm-top" style="margin-top:8px">See all ' + t.people.length + '</button><div class="fm-ft"><span>' + esc(topSrc(t)) + '</span></div></div>';
  }
  function topSrc(t) { var s = t.sources || {}; return (s.forbes && s.bloomberg ? 'Average of Bloomberg and Forbes' : s.forbes ? 'Forbes only today' : s.bloomberg ? 'Bloomberg only today' : 'Bloomberg and Forbes') + ' · ' + (t.updated ? ago(t.updated) : ''); }
  function topSheet() {
    var t = F.top; if (!t) return; var n = 25;
    function draw(b) {
      b.innerHTML = '<h2>Fiba Top 100</h2><p class="hint">' + esc(topSrc(t)) + '. Net worth in billions of US dollars.</p>' + t.people.slice(0, n).map(function (x) { return '<div class="brow"><span><b>' + x.rank + '.</b> ' + esc(x.n) + (x.co ? '<small class="mute" style="display:block">' + esc(x.co) + '</small>' : '') + '<small class="mute" style="display:block">' + (x.b ? 'Bloomberg $' + x.b + 'B' : 'Bloomberg: not on list') + ' · ' + (x.f ? 'Forbes $' + x.f + 'B' : 'Forbes: not on list') + '</small></span><b>$' + x.avg + 'B</b></div>'; }).join('') + (t.people.length > n ? '<button class="btn small ghost block" id="fm-topmore">Show 25 more</button>' : '') + '<div class="gap"></div><button class="btn ghost block" data-close="1">Close</button>';
      var m = U.$('#fm-topmore', b); if (m) m.onclick = function () { n += 25; draw(b); };
      var c = U.$('[data-close]', b); if (c) c.onclick = A.closeSheet;
    }
    A.sheet('<div id="fm-topbody"></div>', function (b) { draw(U.$('#fm-topbody', b)); });
  }
  F.reload = function () { F.loaded = false; F.cache = null; F.shown = STEP; F.load(true); };

  /* ---------- the mixed order ---------- */
  function seeded(seed) { var s = 7; for (var i = 0; i < seed.length; i++) s = (s * 31 + seed.charCodeAt(i)) >>> 0; return s; }
  function st(c) { return F.stats[c.id] || {}; }
  function order() {
    if (F.cache) return F.cache;
    var cs = (F.data && F.data.companies) || [], d0 = 'v_' + dayKey(0), d1 = 'v_' + dayKey(-1), now = Date.now(), mV = 1, mE = 1, mS = 1;
    cs.forEach(function (c) { var s = st(c); c._v = (s[d0] || 0) + 0.5 * (s[d1] || 0); c._e = (s.likes || 0) + 2 * (s.comments || 0); c._s = s.searches || 0; mV = Math.max(mV, c._v); mE = Math.max(mE, c._e); mS = Math.max(mS, c._s); });
    cs.forEach(function (c) {
      var age = c.added ? Math.max(0, (now - new Date(c.added + 'T00:00:00').getTime()) / 86400000) : 99;
      c._hot = 0.5 * c._v / mV + 0.3 * c._e / mE + 0.2 * c._s / mS + Math.max(0, 1 - age / 5) * 0.8;   // new cards get a boost for 5 days, fading
      c._r = seeded(dayKey(0) + c.id);
    });
    var H = cs.slice().sort(function (a, b) { return b._hot - a._hot; });
    var P = cs.slice().sort(function (a, b) { var x = a.pb > 0 ? a.pb : 1e9, y = b.pb > 0 ? b.pb : 1e9; return x - y; });
    var M = cs.slice().sort(function (a, b) { return a._r - b._r; });
    var used = {}, out = [], pat = [H, P, H, P, M], i = 0, guard = 0;
    function take(l) { for (var k = 0; k < l.length; k++) if (!used[l[k].id]) { used[l[k].id] = 1; return l[k]; } return null; }
    while (out.length < cs.length && guard++ < cs.length * 6) { var c = take(pat[i % pat.length]) || take(H); i++; if (c) out.push(c); }
    // where it stands on its own exchange by PB (1 = cheapest)
    var by = {}; P.forEach(function (c) { if (c.pb > 0) { by[c.ex] = (by[c.ex] || 0) + 1; c._rank = by[c.ex]; } else c._rank = 0; });
    F.cache = out; return out;
  }
  F.order = order;
  // news from the data file plus the business news you upload as admin
  F.newsList = function () {
    var bn = (F.bn || []).map(function (n) { return { id: n.id, t: n.title, body: n.body, src: n.src || 'Fiba', at: new Date(n.at).toISOString(), url: n.url || '', bn: 1 }; });
    return ((F.data && F.data.news) || []).concat(bn).sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); });
  };
  // one long text becomes many cards: blank line between stories, first line = headline, a line "Source: ..." sets the source
  F.split = function (text) {
    return String(text || '').replace(/\r/g, '').split(/\n\s*\n/).map(function (b) {
      var ls = b.split('\n').map(function (x) { return x.trim(); }).filter(Boolean); if (!ls.length) return null;
      var src = '', body = [];
      ls.slice(1).forEach(function (l) { var m = /^source\s*:\s*(.+)$/i.exec(l); if (m) src = m[1].slice(0, 60); else body.push(l); });
      return { title: ls[0].replace(/^#+\s*/, '').slice(0, 140), body: body.join(' ').slice(0, 1200), src: src };
    }).filter(function (x) { return x && x.title; }).slice(0, 40);
  };
  // PDF -> text with blank lines between stories. items: [{str, x, y, h}] per page. Headings are lines with bigger letters (or short ALL CAPS lines).
  F.pdfSplit = function (pages) {
    var lines = [], sizes = [];
    pages.forEach(function (items, pi) {
      var rows = {};
      items.forEach(function (it) { if (!String(it.str).trim()) return; var k = Math.round(it.y / 2); rows[k] = rows[k] || { y: it.y, h: 0, parts: [] }; rows[k].h = Math.max(rows[k].h, it.h || 0); rows[k].parts.push(it); });
      Object.keys(rows).map(Number).sort(function (a, b) { return b - a; }).forEach(function (k) {
        var r = rows[k]; r.parts.sort(function (a, b) { return a.x - b.x; });
        var t = r.parts.map(function (p) { return p.str; }).join(' ').replace(/\s+/g, ' ').trim(); if (!t) return;
        lines.push({ t: t, h: r.h, y: r.y, p: pi }); sizes.push(r.h);
      });
    });
    if (!lines.length) return '';
    var sorted = sizes.slice().sort(function (a, b) { return a - b; }), med = sorted[Math.floor(sorted.length / 2)] || 1;
    function isHead(l) { var letters = l.t.replace(/[^A-Za-z]/g, ''); return (l.h >= med * 1.2 && l.t.length <= 160) || (letters.length >= 6 && l.t === l.t.toUpperCase() && l.t.length <= 90); }
    var heads = lines.filter(isHead).length, out = [], cur = null;
    if (heads) {
      lines.forEach(function (l, i) {
        if (isHead(l)) { if (cur && !cur.body.length && lines[i - 1] && isHead(lines[i - 1])) cur.t += ' ' + l.t; else { cur = { t: l.t, body: [] }; out.push(cur); } }
        else if (cur) cur.body.push(l.t);
      });
    } else {
      // no headings: a new story starts after a big vertical gap; its first sentence is the headline
      var last = null;
      lines.forEach(function (l) { if (!cur || (last && last.p === l.p && last.y - l.y > med * 2.2) || (last && last.p !== l.p && false)) { cur = { t: '', body: [] }; out.push(cur); } cur.body.push(l.t); last = l; });
      out.forEach(function (o) { var tx = o.body.join(' '), m = /^(.{20,120}?[.!?])\s/.exec(tx + ' '); o.t = m ? m[1] : tx.slice(0, 100); o.body = [tx.slice(o.t.length).trim()]; });
    }
    return out.filter(function (o) { return o.t; }).map(function (o) {
      var src = o.body.filter(function (x) { return /^source\s*:/i.test(x); }), tx = o.body.filter(function (x) { return !/^source\s*:/i.test(x); }).join(' ').trim();
      return o.t + (tx ? '\n' + tx : '') + (src.length ? '\n' + src[0] : '');
    }).join('\n\n');
  };
  F.pdfText = function (file) {
    function loadLib() {
      if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
      return new Promise(function (ok2, bad) {
        var sc = document.createElement('script'); sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
        sc.onload = function () { window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'; ok2(window.pdfjsLib); };
        sc.onerror = function () { bad(new Error('Could not load the PDF reader. Check your internet and try again.')); };
        document.head.appendChild(sc);
      });
    }
    return Promise.all([loadLib(), file.arrayBuffer()]).then(function (r) {
      return r[0].getDocument({ data: r[1] }).promise;
    }).then(function (doc) {
      var ps = [], i; for (i = 1; i <= doc.numPages && i <= 40; i++) ps.push(doc.getPage(i).then(function (pg) { return pg.getTextContent().then(function (tc) { return tc.items.map(function (it) { return { str: it.str, x: it.transform[4], y: it.transform[5], h: it.height || Math.abs(it.transform[3]) }; }); }); }));
      return Promise.all(ps);
    }).then(function (pages) { var t = F.pdfSplit(pages); if (!t) throw new Error('No text found. A scanned PDF (a photo of pages) cannot be read.'); return t; });
  };
  // company jobs, for the Jobs tab
  F.jobsHtml = function () {
    F.load();
    var rows = [];
    ((F.data && F.data.companies) || []).forEach(function (c) { (c.jobs || []).forEach(function (j) { rows.push([c, j]); }); });
    if (!rows.length) return '';
    return '<h3 style="margin:14px 2px 2px">From Fiba Magazine</h3><p class="hint" style="margin:0 2px 6px">Jobs that listed companies advertise. You apply on the company\'s own site.</p>' + rows.slice(0, 30).map(function (r) {
      var c = r[0], j = r[1];
      return '<div class="card"><span class="fm-tag" style="position:static">FROM FIBA MAGAZINE</span><br><b>' + esc(j.t) + '</b><br><small>' + esc(c.name) + (j.loc ? ' · ' + esc(j.loc) : '') + (j.slots ? ' · ' + esc(j.slots) + ' slots' : '') + '</small>' + (j.url ? '<a class="btn small block" style="margin-top:8px" href="' + esc(j.url) + '" target="_blank" rel="noopener">Apply on company site</a>' : '') + '</div>';
    }).join('');
  };
  function pinned() { return (Soc.posts() || []).filter(function (p) { return p.pin; }); }
  function notices() { return (Soc.posts() || []).filter(function (p) { return !p.pin; }); }
  // the cards, with news after every 4th card and your notices after card 2, 5, 11, 17 ...
  function sequence() {
    var cards = order().filter(function (c) { return F.ex === 'all' || c.ex === F.ex; }), news = F.newsList().filter(function (n) { return F.ex === 'all' || n.ex === F.ex; }).slice().sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); });
    var ns = notices(), seq = [], ni = 0, nn = 0, nextAt = [2, 5], k;
    pinned().forEach(function (p) { seq.push({ k: 'note', p: p }); });
    cards.forEach(function (c, idx) {
      seq.push({ k: 'co', c: c });
      if ((idx + 1) % 4 === 0 && ni < news.length) seq.push({ k: 'news', n: news[ni++] });
      var at = nn < nextAt.length ? nextAt[nn] : 11 + (nn - 2) * 6;
      if (idx + 1 === at && nn < ns.length) { seq.push({ k: 'note', p: ns[nn++] }); }
      else if (idx + 1 === at) nn++;
    });
    while (ni < news.length && seq.length < 40) seq.push({ k: 'news', n: news[ni++] });
    return seq;
  }

  /* ---------- cards ---------- */
  function exOf(id) { var e = (F.data && F.data.exchanges || {})[id] || {}; return { name: e.name || id, color: e.color || '#6b7686' }; }
  function nf(n) { n = +n || 0; return n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1000 ? (n / 1000).toFixed(1) + 'k' : String(n); }
  function liked(id) { return (jget('chil.fm.liked', {}))[id]; }
  function ago(iso) { var t = new Date(iso).getTime(); if (!t) return ''; var m = Math.max(1, Math.round((Date.now() - t) / 60000)); return m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; }
  function line(c) {
    var e = exOf(c.ex).name;
    if (c._rank && c._rank <= 5) return '#' + c._rank + ' lowest PB on the ' + e + ' exchange' + (c.pb < 1 ? ', below its book value' : '');
    if (!(c.pb > 0) && c.chg != null) return (c.sector ? c.sector + ' · ' : '') + e + (c.chg > 0 ? ', up today' : c.chg < 0 ? ', down today' : ', unchanged');
    return (c.sector ? c.sector + ' · ' : '') + e;
  }
  // show what the provider really gave. A missing figure is left out, never made up.
  function chgTxt(c) { return c.chg == null ? '' : (c.chg > 0 ? '▲ ' : c.chg < 0 ? '▼ ' : '') + Math.abs(c.chg).toFixed(2) + '%'; }
  function tiles(c) {
    var t = [];
    if (c.pe > 0) t.push(['PE', (+c.pe).toFixed(1)]);
    if (c.cap) t.push(['Market cap', c.cap]);
    if (c.debt) t.push(['Loans', c.debt]);
    if (c.profit) t.push(['Profit this year', c.profit]);
    if (c.chg != null && !(c.pb > 0)) t.push(['Today', chgTxt(c)]);
    if (c.vol && !(c.pb > 0)) t.push(['Traded', c.vol]);
    return t.map(function (x) { return '<div><small>' + x[0] + '</small><b>' + esc(x[1]) + '</b></div>'; }).join('');
  }
  function heroHtml(c) {
    if (c.pb > 0) return '<div class="fm-hero"><b>' + (+c.pb).toFixed(2) + '</b><span>PB ratio</span></div>';
    if (c.price != null) return '<div class="fm-hero"><b>' + esc(c.price) + '</b><span>' + esc(((F.data.exchanges || {})[c.ex] || {}).ccy || '') + ' price' + (c.chg != null ? ' · <i style="font-style:normal;color:' + (c.chg < 0 ? '#ef4444' : '#16a34a') + '">' + chgTxt(c) + '</i>' : '') + '</span></div>';
    return '<div class="fm-hero"><b>–</b><span>No figures yet</span></div>';
  }
  function coHtml(c) {
    var s = st(c), x = exOf(c.ex);
    return '<div class="fm-card" data-fc="' + esc(c.id) + '" style="--c:' + esc(x.color) + '"><div class="fm-hd"><div class="fm-av">' + esc((c.name || '?').charAt(0)) + '</div><div class="fm-nm"><b>' + esc(c.name) + '</b><small>' + esc(x.name) + (c.sym ? ' · ' + esc(c.sym) : '') + '</small></div></div>' +
      heroHtml(c) + '<div class="fm-line">' + esc(line(c)) + '</div>' +
      '<div class="fm-grid">' + tiles(c) + '</div>' +
      '<div class="fm-ft"><span>👁 ' + nf(s.views) + '</span><button class="fm-lk' + (liked(c.id) ? ' on' : '') + '" data-flk="' + esc(c.id) + '">♥ ' + nf(s.likes) + '</button><button class="fm-lk" data-fo="' + esc(c.id) + '">💬 ' + nf(s.comments) + '</button><button class="fm-more" data-fo="' + esc(c.id) + '">View more ›</button></div></div>';
  }
  function newsHtml(n) {
    var co = ((F.data && F.data.companies) || []).filter(function (c) { return c.id === n.co; })[0];
    return '<div class="fm-card fm-news' + (n.bn ? ' fm-bn' : '') + '"><span class="fm-tag">NEWS</span><b class="fm-nt">' + esc(n.t) + '</b>' + (n.body ? '<div class="fm-line" style="font-style:normal">' + esc(n.body) + '</div>' : '') +
      '<div class="fm-src">' + (co ? esc(co.name) + ' · ' : '') + 'Source: ' + (n.url ? '<a href="' + esc(n.url) + '" target="_blank" rel="noopener">' + esc(n.src || 'link') + '</a>' : esc(n.src || '')) + ' · ' + esc(ago(n.at)) + '</div></div>';
  }
  F.coHtml = function (c) { return coHtml(c); }; F.newsHtml = function (n) { return newsHtml(n); };
  function itemHtml(it) {
    if (it.k === 'co') return coHtml(it.c);
    if (it.k === 'news') return newsHtml(it.n);
    return '<div class="fm-note"><small class="fm-from">' + (it.p.pin ? '📌 ' : '') + 'From Fiba</small>' + Soc.postHtml(it.p) + '</div>';
  }
  function listHtml(from, to) {
    var q = F.q.trim().toLowerCase(), seq;
    if (q) seq = order().filter(function (c) { return (c.name + ' ' + (c.sym || '') + ' ' + (c.sector || '')).toLowerCase().indexOf(q) >= 0; }).map(function (c) { return { k: 'co', c: c }; });
    else seq = F.seq;
    F.total = seq.length;
    return seq.slice(from, to).map(itemHtml).join('');
  }

  /* ---------- the Magazine tab ---------- */
  F.html = function () {
    F.load();
    var d = F.data, h = '<div class="fm" data-fm="' + modeNow() + '">' + modeBar();
    if (!d) return h + '<div class="dots"><i></i><i></i><i></i></div></div>';
    var exs = Object.keys(d.exchanges || {});
    h += topCard();
    h += '<div class="fm-bar"><input class="in" id="fm-q" type="search" placeholder="Search companies" value="' + esc(F.q) + '"></div>';
    h += '<div class="fm-chips"><button class="fm-chip' + (F.ex === 'all' ? ' on' : '') + '" data-fx="all">All</button>' + exs.map(function (e) { return '<button class="fm-chip' + (F.ex === e ? ' on' : '') + '" data-fx="' + esc(e) + '">' + esc(d.exchanges[e].name || e) + '</button>'; }).join('') + '</div>';
    if (d.sample) h += '<p class="fm-from" style="text-align:center">SAMPLE DATA. These companies and numbers are made up.</p>';
    if (F.err === 'none' || !d.companies.length) {
      h += '<div class="fm-card"><b>Market data is not connected yet</b><div class="fm-line" style="font-style:normal">Company cards appear here once the market job has run and data/market.json exists.</div></div>';
      if (Soc.posts() && Soc.posts().length) h += notices().concat(pinned()).map(function (p) { return itemHtml({ k: 'note', p: p }); }).join('');
    } else {
      F.seq = sequence();
      if (F.q.trim()) F.shown = 1e9;
      h += '<div id="fm-list">' + listHtml(0, F.q.trim() ? 1e9 : F.shown) + '</div>';
      if (!F.q.trim() && F.total > F.shown) h += '<div id="fm-end" class="fm-end"><button class="btn ghost small" id="fm-ld">Show more</button></div>';
    }
    if (d.updated) h += '<p class="fm-from" style="text-align:center">Figures updated ' + esc(ago(d.updated)) + '. Source: the market job.</p>';
    if (Cloud.isAdmin && Cloud.isAdmin()) h += '<div style="text-align:center"><button class="lnk" id="fm-sm">' + (sampleOn() ? 'Use real data' : 'Preview with sample data') + '</button></div>';
    return h + '</div>';
  };

  /* views: a card counts when it has been on screen for a second. Counts go to Firebase in batches. */
  var queue = {}, seenToday = null, io = null, flushT = null;
  function seenKey() { return 'chil.fm.seen.' + dayKey(0); }
  function queueView(id) {
    if (!ok()) return; seenToday = seenToday || jget(seenKey(), {});
    if (seenToday[id]) return; seenToday[id] = 1; jset(seenKey(), seenToday);
    queue[id] = (queue[id] || 0) + 1; var s = F.stats[id] = F.stats[id] || {}; s.views = (s.views || 0) + 1; s['v_' + dayKey(0)] = (s['v_' + dayKey(0)] || 0) + 1;
  }
  function addCount(id, field, n) {
    if (!ok()) return; var q = queue.__x = queue.__x || {}; q[id] = q[id] || {}; q[id][field] = (q[id][field] || 0) + n;
  }
  F.flush = function () {
    if (!ok()) return;
    var w = [], ids = Object.keys(queue).filter(function (k) { return k !== '__x'; }), x = queue.__x || {}, all = {};
    ids.forEach(function (id) { all[id] = all[id] || {}; all[id].views = queue[id]; all[id]['v_' + dayKey(0)] = queue[id]; });
    Object.keys(x).forEach(function (id) { all[id] = all[id] || {}; Object.keys(x[id]).forEach(function (f) { all[id][f] = (all[id][f] || 0) + x[id][f]; }); });
    Object.keys(all).forEach(function (id) { var inc = {}; Object.keys(all[id]).forEach(function (f) { if (all[id][f]) inc[f] = all[id][f]; }); if (Object.keys(inc).length) w.push({ path: 'mstats/' + id, inc: inc }); });
    queue = {}; if (!w.length) return;
    for (var i = 0; i < w.length; i += 20) Cloud.db.commit(w.slice(i, i + 20)).catch(function () { /* counters are not important */ });
  };
  document.addEventListener('visibilitychange', function () { if (document.hidden) F.flush(); });
  setInterval(function () { F.flush(); }, 120000);

  function watch(scope) {
    if (!('IntersectionObserver' in window)) return;
    io = io || new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var el = e.target;
        if (e.isIntersecting) { el._t = setTimeout(function () { queueView(el.getAttribute('data-fc')); }, 1000); }
        else if (el._t) { clearTimeout(el._t); el._t = null; }
      });
    }, { threshold: 0.6 });
    scope.querySelectorAll('[data-fc]').forEach(function (el) { if (!el._w) { el._w = 1; io.observe(el); } });
  }

  /* ---------- wiring ---------- */
  function wireCards(scope) {
    U.$$('[data-flk]', scope).forEach(function (b) { if (b._w) return; b._w = 1; b.onclick = function (e) { e.stopPropagation(); like(b.getAttribute('data-flk'), b); }; });
    U.$$('[data-fo]', scope).forEach(function (b) { if (b._w) return; b._w = 1; b.onclick = function () { F.open(b.getAttribute('data-fo')); }; });
    watch(scope);
  }
  function like(id, btn) {
    if (!ok()) { U.toast('Log in to the cloud to like.', 3000); return; }
    var m = jget('chil.fm.liked', {}), on = !m[id]; if (on) m[id] = 1; else delete m[id]; jset('chil.fm.liked', m);
    var s = F.stats[id] = F.stats[id] || {}; s.likes = Math.max(0, (s.likes || 0) + (on ? 1 : -1)); addCount(id, 'likes', on ? 1 : -1);
    if (btn) { btn.classList.toggle('on', on); btn.textContent = '♥ ' + nf(s.likes); }
    F.cache = null;
  }
  F.mount = function (root) {
    var tb = U.$('#fm-top', root); if (tb) tb.onclick = topSheet;
    U.$$('[data-fmm]', root).forEach(function (b) { b.onclick = function () { jset('chil.fm.mode', b.getAttribute('data-fmm')); A.refresh(); }; });
    if (F.focus) { var fc = F.focus; F.focus = null; setTimeout(function () { var el = fc === 'news' ? U.$('.fm-news', root) : fc === 'biz' ? U.$('.fm-bn', root) : null; if (el && el.scrollIntoView) el.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 250); }
    var q = U.$('#fm-q', root);
    if (q) q.oninput = function () {
      F.q = q.value; F.shown = STEP; var box = U.$('#fm-list', root); if (!box) return;
      clearTimeout(F._qt); F._qt = setTimeout(function () { F.seq = F.seq || sequence(); box.innerHTML = listHtml(0, F.q.trim() ? 1e9 : STEP); wireCards(box); if (Soc.wire) Soc.wire(box); }, 200);
    };
    U.$$('[data-fx]', root).forEach(function (b) { b.onclick = function () { F.ex = b.getAttribute('data-fx'); F.shown = STEP; A.refresh(); }; });
    var sm = U.$('#fm-sm', root); if (sm) sm.onclick = function () { jset('chil.fm.sample', sampleOn() ? 0 : 1); F.reload(); A.refresh(); };
    var box = U.$('#fm-list', root); if (box) wireCards(box);
    var ld = U.$('#fm-ld', root);
    function more() {
      var from = F.shown; F.shown += STEP; var box2 = U.$('#fm-list', root); if (!box2) return;
      var tmp = document.createElement('div'); tmp.innerHTML = listHtml(from, F.shown); while (tmp.firstChild) box2.appendChild(tmp.firstChild);
      wireCards(box2); if (Soc.wire) Soc.wire(box2);
      if (F.total <= F.shown) { var e = U.$('#fm-end', root); if (e) e.remove(); }
    }
    if (ld) { ld.onclick = more; if ('IntersectionObserver' in window) { var o = new IntersectionObserver(function (es) { if (es[0].isIntersecting) more(); }, { rootMargin: '200px' }); o.observe(ld); } }
  };

  /* ---------- the company page ---------- */
  F.open = function (id) {
    var c = ((F.data && F.data.companies) || []).filter(function (x) { return x.id === id; })[0]; if (!c) return;
    if (F.q.trim()) addCount(id, 'searches', 1), addCount(id, 's_' + dayKey(0), 1);
    var x = exOf(c.ex), s = st(c), news = ((F.data.news) || []).filter(function (n) { return n.co === id; });
    function person(p, role) { return '<div class="fm-row"><div class="fm-av sm">' + esc((p.name || '?').charAt(0)) + '</div><div><b>' + esc(p.name) + '</b><small>' + esc(role || p.role || '') + (p.since ? ' · since ' + esc(p.since) : '') + '</small>' + (p.before ? '<small>Before: ' + esc(p.before) + '</small>' : '') + '</div></div>'; }
    var h = '<div class="fm" data-fm="' + modeNow() + '" style="padding:0"><h2 style="margin-bottom:2px">' + esc(c.name) + '</h2><small class="fm-from">' + esc(x.name) + (c.sym ? ' · ' + esc(c.sym) : '') + (c.sector ? ' · ' + esc(c.sector) : '') + '</small>' + (F.data.sample ? '<p class="fm-from">SAMPLE DATA. Made up.</p>' : '') +
      '<div class="fm-card" style="--c:' + esc(x.color) + ';margin-top:8px">' + heroHtml(c) + '<div class="fm-line">' + esc(line(c)) + '</div><div class="fm-grid">' + tiles(c) + '</div></div>';
    if (c.about) h += '<div class="fm-sec"><h3>About</h3><p>' + esc(c.about) + '</p></div>';
    var ppl = (c.ceo ? person(c.ceo, 'Chief Executive') : '') + (c.execs || []).map(function (p) { return person(p); }).join('');
    h += '<div class="fm-sec"><h3>The people</h3>' + (ppl || '<p class="fm-from">Not filled in yet.</p>') + '</div>';
    h += '<div class="fm-sec"><h3>Current moves</h3>' + ((c.moves || []).length ? c.moves.map(function (m) { return '<div class="fm-row"><div><b>' + esc(m.t) + '</b><small>Source: ' + (m.url ? '<a href="' + esc(m.url) + '" target="_blank" rel="noopener">' + esc(m.src || 'link') + '</a>' : esc(m.src || '')) + (m.date ? ' · ' + esc(m.date) : '') + '</small></div></div>'; }).join('') : '<p class="fm-from">Nothing new.</p>') + '</div>';
    if (news.length) h += '<div class="fm-sec"><h3>News</h3>' + news.map(function (n) { return '<div class="fm-row"><div><b>' + esc(n.t) + '</b><small>Source: ' + (n.url ? '<a href="' + esc(n.url) + '" target="_blank" rel="noopener">' + esc(n.src || 'link') + '</a>' : esc(n.src || '')) + ' · ' + esc(ago(n.at)) + '</small></div></div>'; }).join('') + '</div>';
    if ((c.jobs || []).length) h += '<div class="fm-sec"><h3>Jobs at ' + esc(c.name) + '</h3><p class="fm-from">From Fiba Magazine. You apply on the company\'s own site.</p>' + c.jobs.map(function (j) { return '<div class="fm-row"><div><b>' + esc(j.t) + '</b><small>' + esc(j.loc || '') + '</small></div><a class="btn small" href="' + esc(j.url) + '" target="_blank" rel="noopener" style="margin-left:auto">Apply</a></div>'; }).join('') + '</div>';
    h += '<div class="fm-sec"><h3>Comments</h3><div id="fc-l"><div class="dots"><i></i><i></i><i></i></div></div><div class="row" style="margin-top:6px"><input class="in grow" id="fc-t" maxlength="300" placeholder="Write a comment"><button class="btn small" id="fc-go">Send</button></div></div>';
    h += '<p class="fm-from">Figures from the market job, updated ' + esc(F.data.updated ? ago(F.data.updated) : 'recently') + '. ' + nf(s.views) + ' views.</p></div>';
    A.sheet(h, function (b) {
      function draw() {
        if (!ok()) { U.$('#fc-l', b).innerHTML = '<p class="fm-from">Log in to the cloud to read and write comments.</p>'; return; }
        Cloud.db.query('mstats/' + id, 'comments', [], ['at', false], 40).then(function (cs) {
          U.$('#fc-l', b).innerHTML = cs.length ? cs.map(function (m) { return '<div class="fm-row"><div><b>' + esc(m.name) + '</b><small style="white-space:normal">' + esc(m.text) + '</small></div></div>'; }).join('') : '<p class="fm-from">No comments yet.</p>';
        }, function () { U.$('#fc-l', b).innerHTML = '<p class="fm-from">Could not load comments.</p>'; });
      }
      draw();
      U.$('#fc-go', b).onclick = function () {
        var t = U.$('#fc-t', b).value.trim(); if (!t) return; if (!ok()) { U.toast('Log in to the cloud first.', 3000); return; }
        var u = Cloud.user() || {};
        Cloud.db.create('mstats/' + id + '/comments', '', { uid: u.uid, name: Soc.myName ? Soc.myName() : 'Someone', text: t, at: Date.now() }).then(function () {
          U.$('#fc-t', b).value = ''; addCount(id, 'comments', 1); var s2 = F.stats[id] = F.stats[id] || {}; s2.comments = (s2.comments || 0) + 1; F.flush(); draw();
        }, function () { U.toast('Could not send. The cloud rules may need updating.', 3500); });
      };
    });
  };
})();
