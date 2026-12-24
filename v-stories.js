/* Chil: Stories row on Home. Three small circles that open a sheet. */
(function () {
  var C = window.Chil, U = C.U, A = C.A, Cloud = C.Cloud, Soc = A.Soc, F = C.Fiba;
  function jget(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function seekers() { return !!(A.indiv && A.indiv()); }
  function on() { return Cloud && Cloud.enabled && Cloud.enabled() && Cloud.signedIn && Cloud.signedIn() && !A.staffUI(); }
  function set() {
    return seekers()
      ? [['jobs', '💼', 'Top jobs'], ['apps', '📨', 'My applications'], ['news', '📰', 'Top news']]
      : [['top', '⭐', 'Top stories'], ['news', '📰', 'Top news'], ['biz', '💹', 'Business news']];
  }
  function row() {
    if (!on()) return '';
    if (F && !F.loaded) F.load();
    return '<div class="st-row">' + set().map(function (s) { return '<button class="st-c" data-story="' + s[0] + '"><span class="st-r">' + s[1] + '</span><small>' + s[2] + '</small></button>'; }).join('') + '</div>';
  }
  function open(k) {
    if (k === 'top' || k === 'news' || k === 'biz') { F.focus = k; F.ex = 'all'; F.q = ''; Soc.setTab('feed'); A.go('soc'); return; }
    var h = '', titles = { top: 'Top stories today', news: 'Top news', biz: 'Business news', jobs: 'Top jobs', apps: 'My applications' };
    if (k === 'top') {
      var cs = (F.order ? F.order() : []).slice(0, 4), ps = (Soc.posts() || []).slice(0, 3);
      h = (cs.length ? cs.map(F.coHtml).join('') : '') + ps.map(function (p) { return '<div class="fm-note"><small class="fm-from">From Fiba</small>' + Soc.postHtml(p) + '</div>'; }).join('');
      if (!h) h = '<p class="hint">Nothing yet today.</p>';
    } else if (k === 'news') {
      var n = F.newsList().slice(0, 8); h = n.length ? n.map(F.newsHtml).join('') : '<p class="hint">No news yet.</p>';
    } else if (k === 'biz') {
      var b = (F.bn || []).slice(0, 8).map(function (x) { return { t: x.title, body: x.body, src: x.src || 'Fiba', at: new Date(x.at).toISOString() }; }); h = b.length ? b.map(F.newsHtml).join('') : '<p class="hint">No business news yet.</p>';
    } else if (k === 'apps') {
      var m = jget('chil.myapps', []); h = m.length ? m.map(function (x) { return '<div class="card"><b>' + U.esc(x.t) + '</b><br><small>' + U.esc(x.n || '') + ' · sent ' + U.esc(U.fmtDayYear(new Date(x.at).toISOString().slice(0, 10))) + '</small></div>'; }).join('') : '<p class="hint">You have not applied for a job yet.</p>';
    } else if (k === 'jobs') { Soc.setTab('jobs'); A.go('soc'); return; }
    A.sheet('<h2>' + titles[k] + '</h2><div class="fm">' + h + '</div>', function (b) { if (F.mount) F.mount(b); });
  }
  var oh = A.V.home;
  A.V.home = {
    html: function () { return row() + oh.html(); },
    mount: function (root) {
      oh.mount(root);
      U.$$('[data-story]', root).forEach(function (b) { b.onclick = function () { open(b.getAttribute('data-story')); }; });
    }
  };
})();
