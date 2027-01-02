/* Chil Socials: weekly posts, Jobs, monthly ratings, hiring requests, reports, warnings and the admin screen.
   Everything here lives in shared Firebase records (posts, jobs, profiles...), never in a business's private records. */
(function () {
  var C = window.Chil, U = C.U, S = C.Store, A = C.A, Cloud = C.Cloud;
  var WEEK = 7 * 86400000;
  var st = { tab: 'feed', posts: null, jobs: null, busy: false, err: '', cm: {} };
  var Soc = A.Soc = {};
  function jget(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }
  function jset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } }
  function me() { return Cloud && Cloud.user ? Cloud.user() : null; }
  function role() { return A.role && A.role() === 'staff' ? 'shopkeeper' : (A.indiv && A.indiv()) ? 'individual' : 'business'; }
  function roleName(r) { return r === 'shopkeeper' ? 'Shopkeeper' : r === 'individual' ? 'Individual' : 'Business'; }
  function myName() {
    var u = me() || {}, n = '';
    if (role() === 'business') n = (S.D.settings && S.D.settings.shopName) || '';
    if (!n) n = (S.D.settings && S.D.settings.ownerName) || '';
    return (n || String(u.email || 'Someone').split('@')[0]).slice(0, 30);
  }
  function dayKey() { var d = new Date(); return '' + d.getFullYear() + U.pad(d.getMonth() + 1) + U.pad(d.getDate()); }
  function monthKeyNow() { return dayKey().slice(0, 6); }
  function stars(n) { n = Math.round((+n || 0) * 2) / 2; var s = '', i; for (i = 1; i <= 5; i++) s += n >= i ? '★' : n >= i - 0.5 ? '⯨' : '☆'; return '<span class="star">' + s + '</span>'; }
  function score(p) { return p && p.rN ? (p.rSum / p.rN) : 0; }
  function ok() { return Cloud && Cloud.enabled() && Cloud.signedIn(); }
  function errText(e) {
    var c = String(e && (e.code || e.message) || '');
    if (/PERMISSION/.test(c)) return 'Not allowed. If you were suspended, Socials are closed for you. Otherwise the cloud rules need updating.';
    if (/ALREADY_EXISTS|exists/.test(c)) return 'That was already done.';
    return Cloud.friendly ? Cloud.friendly(e) : 'Something went wrong.';
  }
  function need() { if (ok()) return true; U.toast('Log in to the cloud first (three-bar menu or Settings).', 3500); return false; }
  function left(p) { var d = Math.max(0, Math.ceil((p.exp - Date.now()) / 86400000)); return d + (d === 1 ? ' day left' : ' days left'); }

  /* ---------- who am I: my public profile ---------- */
  var myProf = null;
  function ensureProfile() {
    var u = me(); if (!u) return Promise.reject(new Error('NOT_SIGNED_IN'));
    if (myProf && myProf.uid === u.uid) return Promise.resolve(myProf);
    return Cloud.db.get('profiles/' + u.uid).then(function (p) {
      if (p) {
        myProf = p;
        if (p.role !== role() || p.name !== myName()) { return Cloud.db.patch('profiles/' + u.uid, { role: role(), name: myName() }).then(function () { p.role = role(); p.name = myName(); return p; }); }
        return p;
      }
      var np = { uid: u.uid, name: myName(), role: role(), level: '', bio: '', seek: false, rSum: 0, rN: 0, at: Date.now() };
      return Cloud.db.set('profiles/' + u.uid, np).then(function () { myProf = np; return np; });
    }).then(function (p) { myProf = p; return p; });
  }
  function suspension() {
    var u = me(); if (!u) return Promise.resolve(null);
    return Cloud.db.get('suspended/' + u.uid).then(function (d) {
      if (!d) return null; if (d.until && d.until < Date.now()) return null; return d;
    }, function () { return null; });
  }
  function guard(fn) {
    if (!need()) return;
    suspension().then(function (s) {
      if (s) { A.sheet('<h2>Socials are closed for you</h2><p class="mute">' + (s.until ? 'Until ' + new Date(s.until).toDateString() + '. ' : 'For now. ') + U.esc(s.reason || '') + '</p><p class="hint">You can still read and use the rest of Chil as usual.</p><button class="btn block" data-x="ok">OK</button>', function (b) { U.$('[data-x=ok]', b).onclick = A.closeSheet; }); return; }
      fn();
    });
  }

  /* ---------- the feed ---------- */
  function rank(list) {
    var now = Date.now();
    return list.map(function (p) {
      var eng = (p.likes || 0) + 3 * (p.comments || 0) + 4 * (p.shares || 0), age = (now - p.at) / 86400000;
      p._s = (1 + eng) / (1 + age * 0.6);
      return p;
    }).sort(function (a, b) { return b._s - a._s; });
  }
  function loadFeed() {
    if (!ok()) { st.posts = []; st.err = 'login'; return Promise.resolve(); }
    Cloud.refreshPerms().then(function (p) { if (p && p.at && !st.permSeen) { st.permSeen = 1; if (p.ed || p.po) { A.refresh(); } } });
    st.busy = true;
    return Cloud.db.query(null, 'posts', [], ['at', true], 60).then(function (ps) {
      var now = Date.now();
      st.posts = rank(ps.filter(function (p) { return p.exp > now && !((p.reports || 0) >= 3 && !p.ok); }));
      st.err = ''; st.busy = false;
      countViews(st.posts);
    }, function (e) { st.busy = false; st.err = errText(e); st.posts = st.posts || []; }).then(function () { if (A.st.tab === 'soc') A.refresh(); });
  }
  function countViews(ps) {
    var u = me(), seen = jget('chil.soc.seen', {}), w = [];
    ps.forEach(function (p) { if (u && p.uid !== u.uid && !seen[p.id]) { seen[p.id] = Date.now(); w.push({ path: 'posts/' + p.id, inc: { views: 1 } }); p.views = (p.views || 0) + 1; } });
    var keep = {}; Object.keys(seen).forEach(function (k) { if (Date.now() - seen[k] < 10 * 86400000) keep[k] = seen[k]; });
    jset('chil.soc.seen', keep);
    if (w.length) Cloud.db.commit(w.slice(0, 20)).catch(function () { /* views are not important */ });
  }
  function cmHtml(p) {
    var c = st.cm[p.id], u = me() || {};
    var l = !c.list ? '<div class="dots"><i></i><i></i><i></i></div>' : c.list.length ? c.list.map(function (x) { return '<div class="cm-i"><b>' + U.esc(x.name) + '</b><small style="white-space:normal">' + U.esc(x.text) + '</small>' + (x.uid === u.uid || p.uid === u.uid ? '<button class="lnk" data-dc="' + p.id + '|' + x.id + '">Delete</button>' : '') + (x.uid !== u.uid ? '<button class="lnk" data-rc="' + p.id + '|' + x.id + '" data-t="' + U.esc(x.text.slice(0, 120)) + '" data-a="' + x.uid + '" data-n="' + U.esc(x.name) + '">Report</button>' : '') + '</div>'; }).join('') : '<p class="hint">No comments yet. Be the first.</p>';
    return '<div class="sc-cm">' + l + '<div class="row" style="margin-top:6px"><input class="in grow" data-ci="' + p.id + '" maxlength="200" placeholder="Write a comment" value="' + U.esc(c.draft || '') + '"><button class="btn small" data-cs="' + p.id + '">Send</button></div><div class="err" data-ce="' + p.id + '">' + U.esc(c.err || '') + '</div></div>';
  }
  function redrawPost(pid) {
    var p = (st.posts || []).filter(function (x) { return x.id === pid; })[0], el = document.querySelector('.sc-post[data-p="' + pid + '"]');
    if (!p || !el) return A.refresh();
    var keep = el.querySelector('[data-ci]'), had = keep && document.activeElement === keep;
    el.outerHTML = postHtml(p);
    A.V.soc.mount(document.getElementById('main'));
    if (had) { var ni = document.querySelector('[data-ci="' + pid + '"]'); if (ni) { ni.focus(); try { ni.setSelectionRange(ni.value.length, ni.value.length); } catch (e) { /* ignore */ } } }
  }
  function loadComments(pid) {
    return Cloud.db.query('posts/' + pid, 'comments', [], ['at', false], 60).then(function (cs) { if (st.cm[pid]) st.cm[pid].list = cs; }, function () { if (st.cm[pid]) { st.cm[pid].list = []; st.cm[pid].err = 'Could not load comments.'; } }).then(function () { redrawPost(pid); });
  }
  function toggleComments(pid) {
    if (st.cm[pid]) { delete st.cm[pid]; redrawPost(pid); return; }
    if (!need()) return;
    st.cm[pid] = { list: null, draft: '' }; redrawPost(pid); loadComments(pid);
  }
  function sendComment(pid) {
    var c = st.cm[pid], post = (st.posts || []).filter(function (x) { return x.id === pid; })[0]; if (!c || !post) return;
    var t = (c.draft || '').trim(); if (!t) return;
    guard(function () {
      ensureProfile().then(function (p) { return Cloud.db.create('posts/' + pid + '/comments', '', { uid: me().uid, name: p.name, text: t, at: Date.now() }); }).then(function () {
        c.draft = ''; c.err = '';
        if (post.uid !== me().uid) { post.comments = (post.comments || 0) + 1; Cloud.db.commit([{ path: 'posts/' + pid, inc: { comments: 1 } }]).catch(function () { /* ignore */ }); }
        return loadComments(pid);
      }, function (e) { c.err = errText(e); redrawPost(pid); });
    });
  }
  function postHtml(p) {
    var u = me() || {}, mine = p.uid === u.uid, myR = (jget('chil.soc.react', {}))[p.id];
    return '<div class="card sc-post" data-p="' + p.id + '"><div class="sc-h"><b>' + U.esc(p.name) + '</b> <span class="pill">' + roleName(p.role) + '</span><small>' + left(p) + '</small></div>' +
      (p.text ? '<p class="sc-t">' + U.esc(p.text) + '</p>' : '') + (p.photo ? '<img class="sc-img" alt="" src="' + p.photo + '">' : '') +
      '<div class="sc-a"><button class="sc-b" data-like="' + p.id + '">' + (myR || '❤️') + ' <span>' + (p.likes || 0) + '</span></button><button class="sc-b" data-em="' + p.id + '" aria-label="More emojis">😊</button><button class="sc-b" data-cm="' + p.id + '">💬 <span>' + (p.comments || 0) + '</span></button><button class="sc-b" data-sh="' + p.id + '">↗ <span>' + (p.shares || 0) + '</span></button><span class="sc-v">👁 ' + (p.views || 0) + '</span></div>' +
      (st.cm[p.id] ? cmHtml(p) : '') + '<div class="sc-f">' + (mine ? '<button class="lnk" data-del="' + p.id + '">Delete</button>' : '<button class="lnk" data-rp="' + p.id + '">Report</button>' + (Cloud.isMod() ? ' <button class="lnk" data-del="' + p.id + '">Remove</button>' : '')) + '</div></div>';
  }
  function feedHtml() {
    if (st.err === 'login') return '<div class="empty"><b>Log in to see Socials</b>Use the cloud login in Settings.</div>';
    var h = '';
    if (st.err) h += '<p class="err">' + U.esc(st.err) + '</p>';
    if (!st.posts) return h + '<div class="dots"><i></i><i></i><i></i></div>';
    if (!st.posts.length) return h + '<div class="empty"><b>No posts yet</b>Be the first. Tap + to post what happened in your day. Posts stay for one week.</div>';
    return h + st.posts.map(postHtml).join('');
  }

  /* new post */
  function shrink(file, done) {
    var r = new FileReader();
    r.onload = function () {
      var img = new Image();
      img.onload = function () {
        var w = img.width, h = img.height, m = 720, k = Math.min(1, m / Math.max(w, h)), c = document.createElement('canvas');
        c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        var q = 0.7, d = c.toDataURL('image/jpeg', q);
        while (d.length > 180000 && q > 0.25) { q -= 0.1; d = c.toDataURL('image/jpeg', q); }
        done(d.length > 400000 ? '' : d);
      };
      img.onerror = function () { done(''); };
      img.src = r.result;
    };
    r.onerror = function () { done(''); };
    r.readAsDataURL(file);
  }
  Soc.newPost = function () {
    
    guard(function () {
      var photo = '';
      A.sheet('<h2>New post</h2><p class="mute">What happened in your day or business? One post a day.</p><textarea class="in" id="np-t" maxlength="500" style="min-height:100px" placeholder="Write here"></textarea><div id="np-pv"></div>' +
        '<div class="row" style="margin-top:8px"><label class="btn ghost grow" style="margin:0">Add a photo<input type="file" id="np-f" accept="image/*" style="display:none"></label></div><label class="f">How long it stays</label><select class="in" id="np-d"><option value="1">1 day</option><option value="7" selected>7 days</option><option value="30">30 days</option><option value="365">Until I remove it</option></select><label class="chk"><input type="checkbox" id="np-p"> Pin it at the top</label><div class="err" id="np-e"></div><button class="btn block" id="np-go" style="margin-top:8px">Post</button>', function (b) {
        U.$('#np-f', b).onchange = function () { var f = this.files[0]; if (!f) return; shrink(f, function (d) { photo = d; U.$('#np-pv', b).innerHTML = d ? '<img class="sc-img" alt="" src="' + d + '">' : '<p class="err">That photo could not be used.</p>'; }); };
        U.$('#np-go', b).onclick = function () {
          var t = U.$('#np-t', b).value.trim(), e = U.$('#np-e', b);
          if (!t && !photo) { e.textContent = 'Write something or add a photo.'; return; }
          e.textContent = 'Posting...';
          ensureProfile().then(function (p) {
            var id = me().uid + '__' + dayKey(), now = Date.now();
            return Cloud.db.create('posts', id, { uid: me().uid, name: p.name, role: role(), text: t, photo: photo, at: now, exp: now + (parseInt(U.$('#np-d', b).value, 10) || 7) * 86400000, pin: !!U.$('#np-p', b).checked, day: dayKey(), likes: 0, comments: 0, shares: 0, views: 0, reports: 0 });
          }).then(function () { A.closeSheet(); U.toast('Posted', 2000); st.tab = 'feed'; loadFeed(); }, function (er) {
            e.textContent = /ALREADY_EXISTS|exists|PERMISSION/.test(String(er.code || er.message)) ? 'You already posted today. Come back tomorrow.' : errText(er);
          });
        };
      });
    });
  };
  var origPlus = A.plusSheet;
  A.plusSheet = function () { if (A.st.tab === 'soc') { if (st.tab === 'jobs') return Soc.jobAction(); return Soc.newPost(); } return origPlus(); };

  /* reactions, comments, share, report, delete */
  function react(pid, emoji) {
    guard(function () {
      var u = me(), rs = jget('chil.soc.react', {}), had = rs[pid], p = (st.posts || []).filter(function (x) { return x.id === pid; })[0];
      if (!emoji) emoji = '❤️';
      if (had === emoji) { // tap again to take it back
        delete rs[pid]; jset('chil.soc.react', rs); if (p) p.likes = Math.max(0, (p.likes || 0) - 1); redrawPost(pid);
        Cloud.db.del('posts/' + pid + '/reacts/' + u.uid).then(function () { return Cloud.db.commit([{ path: 'posts/' + pid, inc: { likes: -1 } }]); }).catch(function () { /* ignore */ });
        return;
      }
      rs[pid] = emoji; jset('chil.soc.react', rs);
      if (p && !had) p.likes = (p.likes || 0) + 1; redrawPost(pid);
      Cloud.db.set('posts/' + pid + '/reacts/' + u.uid, { e: emoji, at: Date.now() }).then(function () { if (!had) return Cloud.db.commit([{ path: 'posts/' + pid, inc: { likes: 1 } }]); }).catch(function (e) { U.toast(errText(e), 3500); });
    });
  }
  function emojiSheet(pid) {
    A.sheet('<h2>React</h2><div class="sc-em">' + ['❤️', '😂', '🔥', '👏', '😮', '😢', '🙏', '👍'].map(function (e) { return '<button data-e="' + e + '">' + e + '</button>'; }).join('') + '</div><label class="f">Or any emoji from your keyboard</label><input class="in" id="em-in" placeholder="Type an emoji" autocomplete="off"><button class="btn block" id="em-go" style="margin-top:8px">React</button>', function (b) {
      U.$$('[data-e]', b).forEach(function (x) { x.onclick = function () { A.closeSheet(); react(pid, x.getAttribute('data-e')); }; });
      U.$('#em-go', b).onclick = function () {
        var v = U.$('#em-in', b).value.trim(), g = v;
        try { if (window.Intl && Intl.Segmenter) { var it = new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(v)[Symbol.iterator]().next(); g = it && it.value ? it.value.segment : v; } else g = Array.from(v)[0] || ''; } catch (e) { g = Array.from(v)[0] || ''; }
        if (!g) { U.toast('Type an emoji first', 2000); return; }
        A.closeSheet(); react(pid, g);
      };
    });
  }
  function commentsSheet(pid) {
    var post = (st.posts || []).filter(function (x) { return x.id === pid; })[0];
    A.sheet('<h2>Comments</h2><div id="cm-list"><div class="dots"><i></i><i></i><i></i></div></div><div class="row" style="margin-top:8px"><input class="in grow" id="cm-in" maxlength="200" placeholder="Write a comment"><button class="btn" id="cm-go">Send</button></div><div class="err" id="cm-e"></div>', function (b) {
      function draw() {
        Cloud.db.query('posts/' + pid, 'comments', [], ['at', false], 60).then(function (cs) {
          var u = me() || {};
          U.$('#cm-list', b).innerHTML = cs.length ? cs.map(function (c) { return '<div class="list-item"><div class="grow"><b>' + U.esc(c.name) + '</b><small style="white-space:normal">' + U.esc(c.text) + '</small></div>' + (c.uid === u.uid ? '<button class="lnk" data-dc="' + c.id + '">Delete</button>' : '<button class="lnk" data-rc="' + c.id + '" data-t="' + U.esc(c.text.slice(0, 120)) + '" data-a="' + c.uid + '" data-n="' + U.esc(c.name) + '">Report</button>') + '</div>'; }).join('') : '<p class="hint">No comments yet.</p>';
          U.$$('[data-dc]', b).forEach(function (x) { x.onclick = function () { Cloud.db.del('posts/' + pid + '/comments/' + x.getAttribute('data-dc')).then(function () { if (post && post.uid !== u.uid) Cloud.db.commit([{ path: 'posts/' + pid, inc: { comments: -1 } }]); if (post) post.comments = Math.max(0, (post.comments || 0) - 1); draw(); }); }; });
          U.$$('[data-rc]', b).forEach(function (x) { x.onclick = function () { reportSheet({ kind: 'comment', pid: pid, cid: x.getAttribute('data-rc'), author: x.getAttribute('data-a'), authorName: x.getAttribute('data-n'), text: x.getAttribute('data-t') }); }; });
        }, function () { U.$('#cm-list', b).innerHTML = '<p class="err">Could not load comments.</p>'; });
      }
      draw();
      U.$('#cm-go', b).onclick = function () {
        var t = U.$('#cm-in', b).value.trim(); if (!t) return;
        guard(function () {
          ensureProfile().then(function (p) {
            return Cloud.db.create('posts/' + pid + '/comments', '', { uid: me().uid, name: p.name, text: t, at: Date.now() });
          }).then(function () {
            U.$('#cm-in', b).value = '';
            if (post && post.uid !== me().uid) { post.comments = (post.comments || 0) + 1; return Cloud.db.commit([{ path: 'posts/' + pid, inc: { comments: 1 } }]); }
          }).then(draw, function (e) { U.$('#cm-e', b).textContent = errText(e); });
        });
      };
    });
  }
  function share(pid) {
    var p = (st.posts || []).filter(function (x) { return x.id === pid; })[0]; if (!p) return;
    var link = location.origin + location.pathname.replace(/[^/]*$/, '') + '?ref=' + (Cloud.refCode ? Cloud.refCode() : ''), txt = (p.name + ': ' + (p.text || '')).slice(0, 200) + '\n' + link;
    var done = function () {
      var sh = jget('chil.soc.shared', {});
      if (!sh[pid]) { sh[pid] = 1; jset('chil.soc.shared', sh); p.shares = (p.shares || 0) + 1; A.refresh(); Cloud.db.commit([{ path: 'posts/' + pid, inc: { shares: 1 } }]).catch(function () { /* ignore */ }); }
    };
    if (navigator.share) navigator.share({ text: txt }).then(done, function () { /* cancelled */ });
    else { try { navigator.clipboard.writeText(txt); U.toast('Copied. Paste it anywhere.', 2500); done(); } catch (e) { U.toast(txt, 5000); } }
  }
  function reportSheet(r) {
    if (!need()) return;
    A.sheet('<h2>Report this</h2><p class="mute">Tell us why. Only the Chil team sees reports.</p>' + ['Spam or scam', 'Insult or hate', 'Fake job or unfair rating', 'Other'].map(function (x) { return '<button class="menu-it" data-r="' + x + '"><span class="grow"><b>' + x + '</b></span><span class="chev">›</span></button>'; }).join(''), function (b) {
      U.$$('[data-r]', b).forEach(function (x) {
        x.onclick = function () {
          var u = me(), key = r.kind === 'post' ? r.pid : r.pid + '_' + r.cid, w = [{ path: 'reports/' + key + '__' + u.uid, create: { key: key, kind: r.kind, pid: r.pid || '', cid: r.cid || '', author: r.author || '', authorName: r.authorName || '', text: (r.text || '').slice(0, 200), reason: x.getAttribute('data-r'), by: u.uid, byName: myName(), at: Date.now(), done: false } }];
          if (r.kind === 'post') w.push({ path: 'posts/' + r.pid, inc: { reports: 1 } });
          Cloud.db.commit(w).then(function () { A.closeSheet(); U.toast('Thank you. We will look at it.', 3000); }, function (e) { A.closeSheet(); U.toast(/ALREADY|exists|PERMISSION/.test(String(e.code || e.message)) ? 'You already reported this.' : errText(e), 3000); });
        };
      });
    });
  }

  /* ---------- Jobs ---------- */
  var JB = { open: null, seekers: null, mine: null, ties: null, prof: null };
  function loadJobs() {
    if (!ok()) return Promise.resolve();
    var u = me(), r = role();
    var ps = [ensureProfile().then(function (p) { JB.prof = p; try { var rc = C.Ops.recScore(); if (!p.rec || p.rec.s !== rc.s || p.rec.streak !== rc.streak) { p.rec = rc; Cloud.db.patch('profiles/' + p.uid, { rec: rc }).catch(function () { /* ignore */ }); } } catch (e) { /* ignore */ } })];
    if (r === 'business') {
      ps.push(Cloud.db.query(null, 'jobs', [['uid', 'EQUAL', u.uid]], null, 20).then(function (l) { JB.mine = l; }));
      ps.push(Cloud.db.query(null, 'profiles', [['seek', 'EQUAL', true]], null, 40).then(function (l) { JB.seekers = l.filter(function (p) { return p.uid !== u.uid; }).sort(function (a, b) { return score(b) - score(a) || (b.rN || 0) - (a.rN || 0); }); }));
      ps.push(Cloud.db.query(null, 'ties', [['owner', 'EQUAL', u.uid]], null, 30).then(function (l) { JB.ties = l; }));
    } else {
      ps.push(Cloud.db.query(null, 'jobs', [], ['at', true], 40).then(function (l) { return Promise.all(l.filter(function (j) { return isOpen(j); }).map(function (j) { return Cloud.db.get('profiles/' + j.uid).then(function (p) { j.boss = p; return j; }, function () { return j; }); })); }).then(function (l) { JB.open = l.sort(function (a, b) { return score(b.boss) - score(a.boss) || b.at - a.at; }); }));
      ps.push(Cloud.db.query(null, 'ties', [['worker', 'EQUAL', u.uid]], null, 30).then(function (l) { JB.ties = l; }));
    }
    return Promise.all(ps).then(function () { if (A.st.tab === 'soc') A.refresh(); }, function (e) { st.err = errText(e); if (A.st.tab === 'soc') A.refresh(); });
  }
  function recTxt(r) { return r && r.s != null ? '<b>' + (+r.s).toFixed(1) + '</b>/10 records' + (r.streak ? ' · ' + r.streak + '🔥' : '') : '<small class="mute">No record score yet</small>'; }
  function isOpen(j) { return !j.closed && j.exp > Date.now(); }
  function jobCard(j, mine) {
    var slots = +j.slots || 1, fl = +j.filled || 0, lf = Math.max(0, Math.ceil((j.exp - Date.now()) / 86400000)), st2 = j.closed ? 'Filled' : j.exp <= Date.now() ? 'Ended' : lf <= 5 ? 'Ends in ' + lf + (lf === 1 ? ' day' : ' days') : 'Open';
    var h = '<div class="card jcard" style="border-left:4px solid #0B7285"><div class="row" style="justify-content:space-between;align-items:flex-start"><div><b style="font-size:1.05em">' + U.esc(j.title) + '</b><small style="display:block">' + U.esc(j.name || '') + '</small></div><span class="pill' + (isOpen(j) ? '' : ' o') + '">' + st2 + '</span></div>' +
      '<div class="two2" style="margin:8px 0"><div><small class="mute">Location</small><br><b>' + U.esc(j.area || '') + '</b></div><div><small class="mute">Pay</small><br><b>' + (j.pay ? U.esc(j.pay) : 'Not stated') + '</b></div><div><small class="mute">Slots</small><br><b>' + (mine ? fl + ' of ' + slots + ' filled' : slots + (slots === 1 ? ' worker' : ' workers')) + '</b></div><div><small class="mute">Boss score</small><br><b>' + (j.boss && j.boss.rN ? score(j.boss).toFixed(1) + ' ★' : '–') + '</b></div></div>' +
      (j.text ? '<p style="margin:0 0 6px;white-space:normal">' + U.esc(j.text) + '</p>' : '');
    if (mine) h += '<div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn small ghost" data-apps="' + j.id + '">Applicants</button>' + (isOpen(j) ? '<button class="btn small ghost" data-jfill="' + j.id + '">+1 hired</button>' : '') + (lf <= 5 || j.exp <= Date.now() ? '<button class="btn small" data-jren="' + j.id + '">Keep 30 more days</button>' : '') + '<button class="lnk" data-jdel="' + j.id + '">Delete</button></div>';
    else h += '<button class="btn small block" data-ap="' + j.id + '">Apply</button>';
    return h + '</div>';
  }
  function jobsHtml() {
    var r = role(), p = JB.prof, h = '';
    if (st.err === 'login' || !ok()) return '<div class="empty"><b>Log in to see Jobs</b>Your cloud login has ended or was never made. Records on this phone are safe.<div class="gap"></div><button class="btn" id="jb-login">Log in</button></div>';
    if (st.err) h += '<p class="err">' + U.esc(st.err) + '</p>';
    if (!p) return h + '<div class="dots"><i></i><i></i><i></i></div>';
    h += '<div class="card"><b>' + U.esc(p.name) + '</b> <span class="pill">' + roleName(p.role) + '</span><br>' + (p.rN ? stars(score(p)) + ' ' + score(p).toFixed(1) + ' from ' + p.rN + (p.rN === 1 ? ' rating' : ' ratings') : '<small class="mute">No ratings yet. They come from the monthly ratings.</small>') + '</div>';
    var ties = JB.ties || [];
    if (ties.length) h += '<div class="card"><h3>Rate this month</h3>' + ties.map(function (t) {
      var other = r === 'business' ? t.workerName : t.ownerName, uid = r === 'business' ? t.worker : t.owner;
      return '<div class="list-item"><div class="grow"><b>' + U.esc(other) + '</b><small>' + (r === 'business' ? 'Your worker' : 'Your boss') + '</small></div><button class="btn small" data-rate="' + uid + '" data-nm="' + U.esc(other) + '">Rate</button></div>';
    }).join('') + '</div>';
    if (r === 'business') {
      h += '<h3 style="margin:10px 2px 6px">My job posts</h3>' + ((JB.mine || []).length ? JB.mine.map(function (j) { return jobCard(j, true); }).join('') : '<div class="card"><p class="hint">You have no job posts. Tap + to post that you need a worker.</p></div>') + '<div class="card"><h3>People looking for work</h3><p class="hint" style="margin:0 0 6px">Best rated first.</p>' + ((JB.seekers || []).length ? JB.seekers.map(function (w) { return '<div class="list-item"><div class="grow"><b>' + U.esc(w.name) + '</b><small>' + U.esc(w.level || 'Level of study not given') + '</small>' + (w.rN ? '<small>' + stars(score(w)) + ' ' + score(w).toFixed(1) + ' (' + w.rN + ')</small>' : '') + '</div><button class="btn small ghost" data-pv="' + w.uid + '">Open</button></div>'; }).join('') : '<p class="hint">Nobody has said they are looking for work yet.</p>') + '</div>';
    } else {
      if (r === 'individual') h += '<div class="card"><h3>My job profile</h3><p class="hint" style="margin:0 0 6px">' + (p.seek ? 'Bosses can see you.' : 'Switch on so bosses can find you.') + '</p><div>' + U.esc(p.level || 'Level of study not given') + '</div><div class="row" style="margin-top:8px"><button class="btn small grow" data-prof="1">Edit profile</button><button class="btn small ghost grow" data-pv="' + p.uid + '">See how bosses see me</button></div></div>';
      else h += '<div class="card"><button class="btn small ghost block" data-pv="' + p.uid + '">See my score and recommendations</button></div>';
      h += '<h3 style="margin:10px 2px 2px">Open jobs</h3><p class="hint" style="margin:0 2px 6px">Bosses with the best ratings first.</p>' + ((JB.open || []).length ? JB.open.map(function (j) { return jobCard(j, false); }).join('') : '<div class="card"><p class="hint">No open jobs right now.</p></div>') + (C.Fiba && C.Fiba.jobsHtml ? C.Fiba.jobsHtml() : '');
    }
    return h;
  }
  Soc.jobAction = function () {
    var r = role();
    if (r !== 'business') { U.toast('Only business owners post jobs. You can apply below.', 3000); return; }
    guard(function () {
      A.sheet('<h2>I need a worker</h2><label class="f">Job</label><input class="in" id="jb-t" maxlength="40" placeholder="Shopkeeper"><label class="f">Location (required)</label><input class="in" id="jb-a" maxlength="40" placeholder="Nairobi, Gikomba"><div class="row"><div class="grow"><label class="f">Pay</label><input class="in" id="jb-p" maxlength="30" placeholder="KSh 15,000 a month"></div><div style="width:90px"><label class="f">Slots</label><input class="in" id="jb-n" type="text" inputmode="numeric" value="1" maxlength="2"></div></div><label class="f">About the job</label><textarea class="in" id="jb-x" maxlength="300" style="min-height:80px"></textarea><div class="err" id="jb-e"></div><button class="btn block" id="jb-go" style="margin-top:8px">Post job</button><p class="hint">Stays for 30 days, or until all slots are filled. You can renew it.</p>', function (b) {
        U.$('#jb-go', b).onclick = function () {
          var t = U.$('#jb-t', b).value.trim(); if (!t) { U.$('#jb-e', b).textContent = 'Type the job name.'; return; }
          if (!U.$('#jb-a', b).value.trim()) { U.$('#jb-e', b).textContent = 'Type the location of the job.'; return; }
          var sl = parseInt(U.$('#jb-n', b).value, 10); if (!(sl >= 1 && sl <= 50)) sl = 1;
          ensureProfile().then(function (p) { var now = Date.now(); return Cloud.db.create('jobs', '', { uid: me().uid, name: p.name, title: t, area: U.$('#jb-a', b).value.trim(), pay: U.$('#jb-p', b).value.trim(), slots: sl, filled: 0, closed: false, text: U.$('#jb-x', b).value.trim(), at: now, exp: now + 30 * 86400000 }); })
            .then(function () { A.closeSheet(); U.toast('Job posted', 2000); loadJobs(); }, function (e) { U.$('#jb-e', b).textContent = errText(e); });
        };
      });
    });
  };
  function profileSheet(uid) {
    A.sheet('<div class="dots"><i></i><i></i><i></i></div>', function (b) {
      Promise.all([Cloud.db.get('profiles/' + uid), Cloud.db.query(null, 'recs', [['to', 'EQUAL', uid]], null, 20)]).then(function (x) {
        var p = x[0], recs = x[1]; if (!p) { b.innerHTML = '<p class="hint">Profile not found.</p>'; return; }
        b.innerHTML = '<h2>' + U.esc(p.name) + '</h2><p><span class="pill">' + roleName(p.role) + '</span></p><p>' + U.esc(p.level || 'Level of study not given') + '</p>' + (p.bio ? '<p class="mute">' + U.esc(p.bio) + '</p>' : '') +
          '<p>' + (p.rN ? stars(score(p)) + ' ' + score(p).toFixed(1) + ' from ' + p.rN + ' ratings' : 'No ratings yet') + '</p><h3>Recommendations</h3><p class="hint">Written by former bosses. Nobody else can comment here.</p>' +
          (recs.length ? recs.map(function (c) { return '<div class="list-item"><div class="grow"><b>' + U.esc(c.fromName) + '</b> ' + stars(c.stars) + '<small style="white-space:normal">' + U.esc(c.text) + '</small></div></div>'; }).join('') : '<p class="hint">None yet.</p>') +
          (role() === 'business' && uid !== (me() || {}).uid ? '<button class="btn block" id="pv-hire" style="margin-top:10px">Send hiring request</button>' : '') + '<button class="lnk" id="pv-rep">Report this profile</button>';
        var h = U.$('#pv-hire', b); if (h) h.onclick = function () { hireSheet(p.name, ''); };
        U.$('#pv-rep', b).onclick = function () { reportSheet({ kind: 'profile', pid: 'profile', cid: uid, author: uid, authorName: p.name, text: (p.level || '') + ' ' + (p.bio || '') }); };
      }, function (e) { b.innerHTML = '<p class="err">' + U.esc(errText(e)) + '</p>'; });
    });
  }
  function profEdit() {
    var p = JB.prof; if (!p) return;
    A.sheet('<h2>My job profile</h2><label class="f">Level of study</label><input class="in" id="pe-l" maxlength="60" value="' + U.esc(p.level || '') + '" placeholder="Form 4, KCSE B-, Certificate in Sales"><label class="f">Where I live or want to work</label><input class="in" id="pe-w" maxlength="40" value="' + U.esc(p.area || '') + '" placeholder="Nairobi, Kasarani"><label class="f">About me</label><textarea class="in" id="pe-b" maxlength="300" style="min-height:70px">' + U.esc(p.bio || '') + '</textarea><label class="f">Days I do not work (not counted against your records score)</label><div class="row" style="flex-wrap:wrap;gap:4px">' + ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(function (n, i) { return '<label class="chk" style="margin:0"><input type="checkbox" data-rd="' + i + '"' + ((S.D.settings.restDays || []).indexOf(i) >= 0 ? ' checked' : '') + '> ' + n + '</label>'; }).join('') + '</div><p class="hint">Your records score is shown on your job card for bosses.</p><label class="chk"><input type="checkbox" id="pe-s"' + (p.seek ? ' checked' : '') + '> I am looking for work (bosses can see me)</label><button class="btn block" id="pe-go" style="margin-top:10px">Save</button>', function (b) {
      U.$('#pe-go', b).onclick = function () {
        S.D.settings.restDays = U.$$('[data-rd]', b).filter(function (x) { return x.checked; }).map(function (x) { return +x.getAttribute('data-rd'); }); S.commit('settings');
        var o = { level: U.$('#pe-l', b).value.trim(), area: U.$('#pe-w', b).value.trim(), bio: U.$('#pe-b', b).value.trim(), seek: U.$('#pe-s', b).checked, rec: C.Ops.recScore() };
        Cloud.db.patch('profiles/' + p.uid, o).then(function () { Object.keys(o).forEach(function (k) { p[k] = o[k]; }); A.closeSheet(); U.toast('Saved', 1800); A.refresh(); }, function (e) { U.toast(errText(e), 3500); });
      };
    });
  }
  function applySheet(jid) {
    var j = (JB.open || []).filter(function (x) { return x.id === jid; })[0], p = JB.prof; if (!j || !p) return;
    A.sheet('<h2>Apply: ' + U.esc(j.title) + '</h2><p class="mute">' + U.esc(j.name) + '. The boss sees your name, email, level of study, score and recommendations.</p><label class="f">Level of study</label><input class="in" id="ap-l" maxlength="60" value="' + U.esc(p.level || '') + '"><label class="f">Where I live (required)</label><input class="in" id="ap-w" maxlength="40" value="' + U.esc(p.area || '') + '"><p class="hint">Your records score (' + (C.Ops.recScore().s).toFixed(1) + '/10) is shown on your card.</p><label class="f">A short message</label><textarea class="in" id="ap-m" maxlength="200" style="min-height:60px"></textarea><div class="err" id="ap-e"></div><button class="btn block" id="ap-go" style="margin-top:8px">Send application</button>', function (b) {
      U.$('#ap-go', b).onclick = function () {
        guard(function () {
          var lv = U.$('#ap-l', b).value.trim(), ar = U.$('#ap-w', b).value.trim(), rc = C.Ops.recScore();
          if (!ar) { U.$('#ap-e', b).textContent = 'Type where you live.'; return; }
          var pr = Cloud.db.patch('profiles/' + p.uid, { level: lv, area: ar, rec: rc }).then(function () { p.level = lv; p.area = ar; p.rec = rc; });
          pr.then(function () { return Cloud.db.set('jobs/' + jid + '/apps/' + p.uid, { uid: p.uid, name: p.name, email: String((me() || {}).email || ''), level: lv, area: ar, rec: rc, msg: U.$('#ap-m', b).value.trim(), at: Date.now() }); })
            .then(function () { try { var ma = JSON.parse(localStorage.getItem('chil.myapps') || '[]').filter(function (x) { return x.id !== jid; }); ma.unshift({ id: jid, t: j.title, n: j.name, at: Date.now() }); localStorage.setItem('chil.myapps', JSON.stringify(ma.slice(0, 40))); } catch (e0) { /* ignore */ }
              A.closeSheet(); U.toast('Application sent', 2500); }, function (e) { U.$('#ap-e', b).textContent = errText(e); });
        });
      };
    });
  }
  function appsSheet(jid) {
    A.sheet('<h2>Applicants</h2><div id="ap-l"><div class="dots"><i></i><i></i><i></i></div></div>', function (b) {
      Cloud.db.query('jobs/' + jid, 'apps', [], null, 40).then(function (as) {
        return Promise.all(as.map(function (a) { return Cloud.db.get('profiles/' + a.uid).then(function (p) { a.prof = p; return a; }, function () { return a; }); }));
      }).then(function (as) {
        function pts(a) { var r = a.rec || (a.prof && a.prof.rec) || {}, st3 = a.prof && a.prof.rN ? score(a.prof) : 0; return (+r.s || 0) * 4 + st3 * 6 + (a.level ? 2 : 0); }
        as.sort(function (a, c) { return pts(c) - pts(a); });
        U.$('#ap-l', b).innerHTML = as.length ? as.map(function (a, i) {
          var r = a.rec || (a.prof && a.prof.rec) || null;
          return '<div class="card" style="margin:0 0 8px;border-left:4px solid #6A3FC0"><div class="row" style="justify-content:space-between"><b>#' + (i + 1) + ' ' + U.esc(a.name) + '</b><span class="pill">' + pts(a).toFixed(0) + ' pts</span></div>' +
            '<small style="display:block">' + U.esc(a.area || 'Location not given') + ' · ' + U.esc(a.level || 'Level not given') + '</small>' +
            '<div style="margin:4px 0">' + recTxt(r) + (a.prof && a.prof.rN ? ' · ' + stars(score(a.prof)) + ' ' + score(a.prof).toFixed(1) : '') + '</div>' + (a.msg ? '<small style="white-space:normal;display:block">' + U.esc(a.msg) + '</small>' : '') +
            '<div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap"><button class="btn small ghost" data-pv="' + a.uid + '">Open</button><button class="btn small ghost" data-inv="' + a.uid + '" data-nm="' + U.esc(a.name) + '">Invite to interview</button><button class="btn small" data-hire="' + U.esc(a.email) + '" data-nm="' + U.esc(a.name) + '">Hire</button></div></div>';
        }).join('') : '<p class="hint">No applicants yet.</p>';
        U.$$('[data-pv]', b).forEach(function (x) { x.onclick = function () { profileSheet(x.getAttribute('data-pv')); }; });
        U.$$('[data-hire]', b).forEach(function (x) { x.onclick = function () { hireSheet(x.getAttribute('data-nm'), x.getAttribute('data-hire')); }; });
        U.$$('[data-inv]', b).forEach(function (x) { x.onclick = function () { inviteSheet(jid, x.getAttribute('data-inv'), x.getAttribute('data-nm')); }; });
      }, function (e) { U.$('#ap-l', b).innerHTML = '<p class="err">' + U.esc(errText(e)) + '</p>'; });
    });
  }

  /* interview invite: the job stays open */
  function inviteSheet(jid, uid, name) {
    var j = (JB.mine || []).filter(function (x) { return x.id === jid; })[0] || {};
    A.sheet('<h2>Invite ' + U.esc(name) + ' to an interview</h2><p class="mute">They get it in their bell. Your job stays open for other people.</p><label class="f">When and where</label><textarea class="in" id="iv-m" maxlength="200" style="min-height:70px" placeholder="Tuesday 10am at my shop, Gikomba"></textarea><div class="err" id="iv-e"></div><button class="btn block" id="iv-go" style="margin-top:8px">Send invite</button>', function (b) {
      U.$('#iv-go', b).onclick = function () {
        var m = U.$('#iv-m', b).value.trim(); if (!m) { U.$('#iv-e', b).textContent = 'Say when and where.'; return; }
        guard(function () {
          Cloud.db.set('invites/' + jid + '__' + uid, { from: me().uid, to: uid, job: jid, title: j.title || '', biz: j.name || '', msg: m, at: Date.now() })
            .then(function () { A.closeSheet(); U.toast('Invite sent', 2500); }, function (e) { U.$('#iv-e', b).textContent = errText(e); });
        });
      };
    });
  }

  /* hiring request: the person must say yes in their bell */
  function hireSheet(name, email) {
    if (!need()) return;
    var shops = S.profiles().list.filter(function (p) { return p.type === 'business' && !p.remote; });
    A.sheet('<h2>Send hiring request</h2><p class="mute">They get a request in their bell. Nothing happens until they say yes. Then you get a notification.</p><label class="f">Name</label><input class="in" id="hr-n" maxlength="24" value="' + U.esc(name || '') + '"><label class="f">Their email</label><input class="in" id="hr-e" type="email" autocapitalize="off" value="' + U.esc(email || '') + '" placeholder="name@example.com"><label class="f">Shops they will run</label>' +
      shops.map(function (p) { return '<label class="chk"><input type="checkbox" data-sh="' + p.id + '"' + (shops.length === 1 ? ' checked' : '') + '> ' + U.esc(p.name) + '</label>'; }).join('') + '<div class="err" id="hr-x"></div><button class="btn block" id="hr-go" style="margin-top:10px">Send request</button>', function (b) {
      U.$('#hr-go', b).onclick = function () {
        var n = U.$('#hr-n', b).value.trim(), e = U.$('#hr-e', b).value.trim().toLowerCase(), ids = U.$$('[data-sh]', b).filter(function (x) { return x.checked; }).map(function (x) { return x.getAttribute('data-sh'); });
        if (!n || !/^\S+@\S+\.\S+$/.test(e)) { U.$('#hr-x', b).textContent = 'Type their name and a correct email.'; return; }
        if (!ids.length) { U.$('#hr-x', b).textContent = 'Pick at least one shop.'; return; }
        var names = {}; ids.forEach(function (id) { shops.forEach(function (p) { if (p.id === id) names[id] = p.name; }); });
        Cloud.saveGrant({ email: e, name: n, shops: ids, names: names, paused: [], active: false, pending: true, bizName: S.D.settings.shopName || myName() })
          .then(function () { A.closeSheet(); U.toast('Request sent. Waiting for their answer.', 3500); setTimeout(function () { A.hireEmailSheet({ email: e, name: n, bizName: S.D.settings.shopName || myName(), shopNames: ids.map(function (i) { return names[i]; }).filter(Boolean) }); }, 350); }, function (er) { U.$('#hr-x', b).textContent = errText(er); });
      };
    });
  }
  function gidOf(g) { return g.id; }
  function answerHire(g, yes) {
    var u = me();
    return Cloud.db.patch('grants/' + gidOf(g), { pending: false, active: !!yes, ans: yes ? 'yes' : 'no', at: Date.now() }).then(function () {
      if (!yes) return;
      return Cloud.db.set('ties/' + g.owner + '__' + u.uid, { owner: g.owner, worker: u.uid, ownerName: g.bizName || g.name || 'Boss', workerName: myName(), at: Date.now() });
    });
  }

  /* monthly rating */
  function rateSheet(toUid, nm) {
    var r = role(), boss = r === 'business', crit = boss ? ['Honesty', 'Time keeping', 'Customers'] : ['Pays on time', 'Fair treatment'], val = {};
    A.sheet('<h2>Rate ' + U.esc(nm) + '</h2><p class="mute">For this month. One rating a month, and it cannot be changed.</p>' + crit.map(function (c, i) { return '<div class="rate-row"><b>' + c + '</b><span class="rate-s" data-i="' + i + '">' + [1, 2, 3, 4, 5].map(function (n) { return '<button data-n="' + n + '">☆</button>'; }).join('') + '</span></div>'; }).join('') + (boss ? '<label class="f">Recommendation (optional, everyone will read it on their profile)</label><textarea class="in" id="rt-r" maxlength="240" style="min-height:70px"></textarea>' : '') + '<div class="err" id="rt-e"></div><button class="btn block" id="rt-go" style="margin-top:8px">Send rating</button>', function (b) {
      U.$$('.rate-s', b).forEach(function (rs) { U.$$('button', rs).forEach(function (x) { x.onclick = function () { var n = +x.getAttribute('data-n'); val[rs.getAttribute('data-i')] = n; U.$$('button', rs).forEach(function (y) { y.textContent = +y.getAttribute('data-n') <= n ? '★' : '☆'; }); }; }); });
      U.$('#rt-go', b).onclick = function () {
        if (Object.keys(val).length < crit.length) { U.$('#rt-e', b).textContent = 'Give a star rating for each line.'; return; }
        var sum = 0; Object.keys(val).forEach(function (k) { sum += val[k]; }); var avg = Math.round(sum / crit.length * 10) / 10, u = me(), mk = monthKeyNow();
        guard(function () {
          Cloud.db.commit([{ path: 'ratings/' + u.uid + '__' + toUid + '__' + mk, create: { from: u.uid, to: toUid, month: mk, role: boss ? 'boss' : 'worker', avg: avg, at: Date.now() } }, { path: 'profiles/' + toUid, inc: { rSum: avg, rN: 1 } }]).then(function () {
            var txt = boss ? (U.$('#rt-r', b).value || '').trim() : '';
            if (txt) return Cloud.db.set('recs/' + u.uid + '__' + toUid, { from: u.uid, to: toUid, fromName: myName(), text: txt, stars: avg, at: Date.now() });
          }).then(function () { A.closeSheet(); U.toast('Rating sent', 2500); Soc.poll(); }, function (e) { U.$('#rt-e', b).textContent = /ALREADY|exists/.test(String(e.code || e.message)) ? 'You already rated this month.' : errText(e); });
        });
      };
    });
  }

  /* ---------- the Socials tab ---------- */
  A.V.soc = {
    html: function () {
      var h = '<h1 class="page-title">Fiba Magazine</h1><div class="seg"><button data-st="feed" class="' + (st.tab === 'feed' ? 'on' : '') + '">Magazine</button><button data-st="jobs" class="' + (st.tab === 'jobs' ? 'on' : '') + '">Jobs</button></div>';
      if (st.tab !== 'jobs' && C.Fiba && !st.err) { if (!st.posts && ok()) loadFeed(); return h + C.Fiba.html(); }
      return h + (st.tab === 'jobs' ? jobsHtml() : feedHtml());
    },
    mount: function (root) {
      if (C.Fiba && st.tab !== 'jobs') C.Fiba.mount(root);
      U.$$('[data-st]', root).forEach(function (b) { b.onclick = function () { st.tab = b.getAttribute('data-st'); if (st.tab === 'jobs') { JB.prof = JB.prof || null; loadJobs(); } else loadFeed(); A.refresh(); }; });
      U.$$('[data-like]', root).forEach(function (b) { b.onclick = function () { react(b.getAttribute('data-like')); }; });
      U.$$('[data-em]', root).forEach(function (b) { b.onclick = function () { emojiSheet(b.getAttribute('data-em')); }; });
      U.$$('[data-cm]', root).forEach(function (b) { b.onclick = function () { toggleComments(b.getAttribute('data-cm')); }; });
      U.$$('[data-ci]', root).forEach(function (i) { i.oninput = function () { var c = st.cm[i.getAttribute('data-ci')]; if (c) c.draft = i.value; }; i.onkeydown = function (e) { if (e.key === 'Enter') sendComment(i.getAttribute('data-ci')); }; });
      U.$$('[data-cs]', root).forEach(function (b) { b.onclick = function () { sendComment(b.getAttribute('data-cs')); }; });
      U.$$('[data-dc]', root).forEach(function (b) { b.onclick = function () { var k = b.getAttribute('data-dc').split('|'), post = (st.posts || []).filter(function (x) { return x.id === k[0]; })[0]; Cloud.db.del('posts/' + k[0] + '/comments/' + k[1]).then(function () { if (post && post.uid !== (me() || {}).uid) { post.comments = Math.max(0, (post.comments || 0) - 1); Cloud.db.commit([{ path: 'posts/' + k[0], inc: { comments: -1 } }]).catch(function () { /* ignore */ }); } return loadComments(k[0]); }); }; });
      U.$$('[data-rc]', root).forEach(function (b) { b.onclick = function () { var k = b.getAttribute('data-rc').split('|'); reportSheet({ kind: 'comment', pid: k[0], cid: k[1], author: b.getAttribute('data-a'), authorName: b.getAttribute('data-n'), text: b.getAttribute('data-t') }); }; });
      U.$$('[data-sh]', root).forEach(function (b) { b.onclick = function () { share(b.getAttribute('data-sh')); }; });
      U.$$('[data-rp]', root).forEach(function (b) { b.onclick = function () { var p = (st.posts || []).filter(function (x) { return x.id === b.getAttribute('data-rp'); })[0]; if (p) reportSheet({ kind: 'post', pid: p.id, author: p.uid, authorName: p.name, text: p.text || '(photo)' }); }; });
      U.$$('[data-del]', root).forEach(function (b) { b.onclick = function () { A.confirm('Delete your post?', 'It disappears for everyone. You cannot post again today.', 'Delete', function () { Cloud.db.del('posts/' + b.getAttribute('data-del')).then(function () { loadFeed(); }); }, true); }; });
      U.$$('[data-rate]', root).forEach(function (b) { b.onclick = function () { rateSheet(b.getAttribute('data-rate'), b.getAttribute('data-nm')); }; });
      U.$$('[data-pv]', root).forEach(function (b) { b.onclick = function () { profileSheet(b.getAttribute('data-pv')); }; });
      U.$$('[data-ap]', root).forEach(function (b) { b.onclick = function () { applySheet(b.getAttribute('data-ap')); }; });
      U.$$('[data-apps]', root).forEach(function (b) { b.onclick = function () { appsSheet(b.getAttribute('data-apps')); }; });
      U.$$('[data-jfill]', root).forEach(function (b) { b.onclick = function () {
        var j = (JB.mine || []).filter(function (x) { return x.id === b.getAttribute('data-jfill'); })[0]; if (!j) return;
        var f = (+j.filled || 0) + 1, done = f >= (+j.slots || 1), o = { filled: f, closed: done };
        Cloud.db.patch('jobs/' + j.id, o).then(function () { U.toast(done ? 'All slots filled. The post is closed.' : f + ' of ' + (j.slots || 1) + ' filled', 3000); loadJobs(); }, function (e) { U.toast(errText(e), 3500); });
      }; });
      U.$$('[data-jren]', root).forEach(function (b) { b.onclick = function () { Cloud.db.patch('jobs/' + b.getAttribute('data-jren'), { exp: Date.now() + 30 * 86400000, closed: false }).then(function () { U.toast('Kept for 30 more days', 2500); loadJobs(); }, function (e) { U.toast(errText(e), 3500); }); }; });
      U.$$('[data-jdel]', root).forEach(function (b) { b.onclick = function () { A.confirm('Delete this job post?', '', 'Delete', function () { Cloud.db.del('jobs/' + b.getAttribute('data-jdel')).then(loadJobs); }, true); }; });
      var pe = U.$('[data-prof]', root); if (pe) pe.onclick = profEdit;
      var jl = U.$('#jb-login', root); if (jl) jl.onclick = function () { A.go('more'); };
      if (!st.loaded) { st.loaded = true; if (st.tab === 'jobs') loadJobs(); else loadFeed(); }
    }
  };
  Soc.posts = function () { return st.posts || []; };
  Soc.postHtml = postHtml;
  Soc.tab = function () { return st.tab; };
  Soc.setTab = function (t) { st.tab = t; st.loaded = false; };
  Soc.myName = function () { try { return myName(); } catch (e) { return 'Someone'; } };
  Soc.wire = function (scope) { A.V.soc.mount(scope); };
  var origGo = A.go;
  A.go = function (tab, silent) { if (tab === 'soc') { st.loaded = false; st.posts = st.tab === 'feed' ? null : st.posts; } return origGo.apply(this, arguments); };
  Soc.state = st; Soc.hire = hireSheet; Soc.rank = rank;

  /* ---------- notifications: hiring requests, answers, warnings, monthly rating reminders ---------- */
  var KN = 'chil.soc.notes', KR = 'chil.soc.read';
  // alerts of every account used on this phone (owner/individual login and shopkeeper login), so every space's bell shows them
  function notes() {
    var o = [], i, k;
    try { for (i = 0; i < localStorage.length; i++) { k = localStorage.key(i); if (k && k.indexOf(KN + '.') === 0) o = o.concat(jget(k, [])); } } catch (e) { /* ignore */ }
    return o;
  }
  function isRead(id) { return jget(KR, []).indexOf(id) >= 0; }
  function markRead(id) { var r = jget(KR, []); if (r.indexOf(id) < 0) { r.push(id); jset(KR, r.slice(-300)); } }
  var pollN = 0, polling = false;
  Soc.poll = function (full) {
    if (!ok() || polling) return Promise.resolve();
    polling = true; pollN++;
    var u = me(), out = [], mk = monthKeyNow(), slow = full || pollN % 10 === 1, jobs = [], prev = jget(KN + '.' + u.uid, []);
    function add(x) { x.uid = u.uid; x.email = u.email; out.push(x); }
    jobs.push(Cloud.myGrants().then(function (gs) { gs.forEach(function (g) { if (g.pending) add({ id: 'h:' + g.id + ':' + g.at, kind: 'hire', g: g, title: (g.bizName || g.name || 'A boss') + ' wants you to work for them', body: 'Shops: ' + (g.shops || []).map(function (s) { return (g.names || {})[s] || s; }).join(', ') + '. If you say yes, you become their shopkeeper.', act: true }); }); }, function () { /* not verified or no cloud */ }));
    jobs.push(Cloud.ownerGrants().then(function (gs) { gs.forEach(function (g) { if (g.ans === 'yes' && !g.pending) add({ id: 'y:' + g.id + ':' + g.at, kind: 'ans', title: g.name + ' said yes', body: g.email + ' can now run the shops you gave.' }); if (g.ans === 'no' && !g.pending) add({ id: 'n:' + g.id + ':' + g.at, kind: 'ans', title: g.name + ' said no', body: 'You can remove the request under Team and shops.' }); }); }, function () { /* ignore */ }));
    jobs.push(Cloud.db.query(null, 'warnings', [['to', 'EQUAL', u.uid]], null, 15).then(function (ws) { ws.forEach(function (w) { add({ id: 'w:' + w.id, kind: 'warn', title: '⚠️ Warning from Chil', body: w.msg, at: w.at }); }); }, function () { /* ignore */ }));
    // my job is about to end
    jobs.push(Cloud.db.query(null, 'jobs', [['uid', 'EQUAL', u.uid]], null, 20).then(function (js) { js.forEach(function (j) { var d = Math.ceil((j.exp - Date.now()) / 86400000); if (!j.closed && d <= 5 && d >= 0) add({ id: 'je:' + j.id + ':' + String(j.exp).slice(0, 8), kind: 'app', title: 'Your job "' + j.title + '" ends in ' + d + (d === 1 ? ' day' : ' days'), body: 'Open Jobs and tap "Keep 30 more days" if you still need someone.', tabto: 'jobs', at: Date.now() }); }); }, function () { /* ignore */ }));
    // an interview invite for me
    jobs.push(Cloud.db.query(null, 'invites', [['to', 'EQUAL', u.uid]], null, 10).then(function (is) { is.forEach(function (v) { add({ id: 'iv:' + v.id, kind: 'app', title: (v.biz || 'A boss') + ' invites you to an interview', body: (v.title ? v.title + '. ' : '') + (v.msg || ''), tabto: 'jobs', at: v.at }); }); }, function () { /* ignore */ }));
    // someone applied for my job
    jobs.push(Cloud.db.query(null, 'jobs', [['uid', 'EQUAL', u.uid]], null, 10).then(function (js) {
      return Promise.all(js.filter(function (j) { return isOpen(j); }).map(function (j) {
        return Cloud.db.query('jobs/' + j.id, 'apps', [], ['at', true], 15).then(function (as) { as.forEach(function (a) { add({ id: 'a:' + j.id + ':' + a.uid, kind: 'app', title: a.name + ' applied for ' + j.title, body: (a.level ? a.level + '. ' : '') + (a.msg || ''), tabto: 'jobs', at: a.at }); }); });
      }));
    }, function () { /* ignore */ }));
    // someone commented on, or reacted to, my post
    jobs.push(Cloud.db.query(null, 'posts', [['uid', 'EQUAL', u.uid]], null, 8).then(function (ps) {
      ps.filter(function (p) { return p.exp > Date.now(); }).forEach(function (p) {
        var tx = (p.text || 'your photo').slice(0, 40);
        if (p.comments > 0) add({ id: 'c:' + p.id + ':' + p.comments, kind: 'eng', title: p.comments + (p.comments === 1 ? ' comment' : ' comments') + ' on your post', body: '"' + tx + '"', tabto: 'feed' });
        if (p.likes > 0) add({ id: 'l:' + p.id + ':' + p.likes, kind: 'eng', title: p.likes + (p.likes === 1 ? ' reaction' : ' reactions') + ' on your post', body: '"' + tx + '"', tabto: 'feed' });
      });
    }, function () { /* ignore */ }));
    // monthly rating reminders are checked less often
    if (slow) {
      jobs.push(Promise.all([Cloud.db.query(null, 'ties', [['owner', 'EQUAL', u.uid]], null, 30), Cloud.db.query(null, 'ties', [['worker', 'EQUAL', u.uid]], null, 30), Cloud.db.query(null, 'ratings', [['from', 'EQUAL', u.uid]], null, 60)]).then(function (x) {
        var done = {}; x[2].forEach(function (r) { if (r.month === mk) done[r.to] = 1; });
        x[0].forEach(function (t) { if (!done[t.worker]) add({ id: 'r:' + t.worker + ':' + mk, kind: 'rate', title: 'Rate ' + t.workerName + ' for this month', body: 'Boss ratings are asked every month.', rid: t.worker, nm: t.workerName }); });
        x[1].forEach(function (t) { if (!done[t.owner]) add({ id: 'r:' + t.owner + ':' + mk, kind: 'rate', title: 'Rate ' + t.ownerName + ' for this month', body: 'Worker ratings are asked every month.', rid: t.owner, nm: t.ownerName }); });
      }, function () { prev.forEach(function (x) { if (x.kind === 'rate') out.push(x); }); }));
    } else prev.forEach(function (x) { if (x.kind === 'rate') out.push(x); });
    return Promise.all(jobs).then(function () {
      polling = false; var before = A.notesCount ? A.notesCount() : 0;
      jset(KN + '.' + u.uid, out); if (A.updateBell) A.updateBell();
      if (A.st.tab === 'notes' && (A.notesCount() !== before)) A.refresh();
    }, function () { polling = false; });
  };
  var oc = A.notesCount;
  A.notesCount = function () { return oc() + notes().filter(function (x) { return x.act || !isRead(x.id); }).length; };
  var onh = A.V.notes.html, onm = A.V.notes.mount;
  A.V.notes = {
    html: function () {
      var ns = notes(), h = onh();
      if (!ns.length) return h;
      var blk = ns.map(function (x) {
        var cls = x.kind === 'warn' ? ' style="border-left:4px solid #d32f2f"' : '';
        return '<div class="note' + (isRead(x.id) && !x.act ? '' : ' new') + '"' + cls + '><span class="nb">' + (x.kind === 'warn' ? '⚠️' : A.IC.bellGold || A.IC.bell) + '</span><div class="grow"><b>' + U.esc(x.title) + '</b><p>' + U.esc(x.body || '') + '</p>' +
          (x.kind === 'hire' ? (x.uid === (me() || {}).uid ? '<div class="row" style="gap:6px"><button class="btn small grow" data-yes="' + U.esc(x.id) + '">Yes, I accept</button><button class="btn small ghost grow" data-no="' + U.esc(x.id) + '">No</button></div>' : '<small class="mute">Open your Shopkeeper space (menu, Switch space) to answer.</small>') : '') +
          (x.kind === 'rate' ? (x.uid === (me() || {}).uid ? '<button class="btn small" data-nrate="' + U.esc(x.id) + '">Rate now</button>' : '') : '') + (x.tabto ? '<button class="btn small ghost" data-open="' + U.esc(x.id) + '">Open</button>' : '') + '</div></div>';
      }).join('');
      var i = h.indexOf('</h1>') + 5;
      return h.slice(0, i) + blk + h.slice(i).replace('<div class="empty"><b>You are all caught up</b>Nothing needs you right now. Messages from Chil will show here.</div>', '');
    },
    mount: function (root) {
      onm(root); if (ok()) setTimeout(function () { Soc.poll(true); }, 50);
      var ns = notes();
      ns.forEach(function (x) { if (!x.act && x.kind !== 'rate') markRead(x.id); });
      function by(id) { return ns.filter(function (x) { return x.id === id; })[0]; }
      U.$$('[data-yes],[data-no]', root).forEach(function (b) {
        b.onclick = function () {
          var yes = b.hasAttribute('data-yes'), x = by(b.getAttribute(yes ? 'data-yes' : 'data-no')); if (!x) return;
          answerHire(x.g, yes).then(function () { U.toast(yes ? 'Done. Open Switch space and choose Shopkeeper.' : 'Declined', 4000); Soc.poll(); }, function (e) { U.toast(/PERMISSION/.test(String(e.code || e.message)) ? 'Verify your email first (we sent you a link), then try again.' : errText(e), 4500); if (/PERMISSION/.test(String(e.code || e.message)) && Cloud.sendVerify) Cloud.sendVerify().catch(function () { /* ignore */ }); });
        };
      });
      U.$$('[data-nrate]', root).forEach(function (b) { b.onclick = function () { var x = by(b.getAttribute('data-nrate')); if (x) rateSheet(x.rid, x.nm); }; });
      U.$$('[data-open]', root).forEach(function (b) { b.onclick = function () { var x = by(b.getAttribute('data-open')); if (!x) return; markRead(x.id); st.tab = x.tabto === 'jobs' ? 'jobs' : 'feed'; st.loaded = false; A.go('soc'); }; });
      if (A.updateBell) setTimeout(A.updateBell, 800);
    }
  };

  /* ---------- the Money list on Home, inside a dropdown ---------- */
  var KM = 'chil.home.money';
  function moneyCard() {
    var open = jget(KM, false) === true, m = A.V.money;
    return '<div class="card" id="hm-card"><button class="menu-it" id="hm-t" style="margin:0"><span class="grow"><b>Money</b><small>Today, this month, all time</small></span><span class="chev" style="transform:rotate(' + (open ? 90 : 0) + 'deg)">›</span></button>' + (open ? '<div id="hm-b">' + m.html().replace(/<h1 class="page-title">[^<]*<\/h1>/, '') + '</div>' : '') + '</div>';
  }
  var oh = A.V.home;
  A.V.home = {
    html: function () { var h = oh.html(); return A.staffUI() ? h : h + moneyCard(); },
    mount: function (root) {
      oh.mount(root);
      var t = U.$('#hm-t', root); if (!t) return;
      t.onclick = function () { jset(KM, !(jget(KM, false) === true)); A.refresh(); };
      var b = U.$('#hm-b', root); if (b && A.V.money.mount) A.V.money.mount(b);
    }
  };

  /* ---------- Admin: only for the seller's own email ---------- */
  var AUTO = 'chil.soc.autowarn';
  var TPL = ['Please keep Chil Socials respectful and honest. Your post was removed.', 'This looks like spam or a scam. Please stop or your Socials will be closed.', 'Ratings must be fair and true. Please rate honestly.'];
  function autoCfg() { return jget(AUTO, { on: false, msg: TPL[0] }); }
  function warn(uid, msg) { return Cloud.db.create('warnings', '', { to: uid, msg: msg, at: Date.now() }); }
  A.adminScreen = function () {
    if (!Cloud.isMod()) return;
    var isA = Cloud.isAdmin(), cfg = autoCfg();
    A.screen('', '<div class="pad"><button class="btn ghost" data-x="back">‹ Back</button><h2 id="ad-h">Admin</h2><p class="hint" id="ad-sub"></p><div id="ad-body"></div></div>', function (root) {
      var tab = null;
      var SECS = [
        ['Moderation', [['rep', 'Reports', 'Posts and people that were reported'], ['sus', 'Suspended', 'People whose Socials are switched off'], ['wrn', 'Automatic warning', 'Warn people when you remove a post']]],
        ['People and team', [['ppl', 'People', 'Everyone who joined, coins and payment status', 1], ['tm', 'Team', 'Extra admins you have chosen', 1]]],
        ['Content', [['nw', 'Business news', 'Paste text or a PDF and publish it as cards', 1], ['top', 'Fiba Top 100', 'Merge the Forbes and Bloomberg lists by hand', 1], ['cln', 'Clean-up', 'Delete finished jobs in bunches']]]
      ];
      var NAME = { rep: 'Reports', sus: 'Suspended', wrn: 'Automatic warning', ppl: 'People', tm: 'Team', nw: 'Business news', top: 'Fiba Top 100', cln: 'Clean-up' };
      function home() {
        U.$('#ad-h', root).textContent = 'Admin';
        U.$('#ad-sub', root).textContent = (isA ? 'Owner' : 'Editor') + ' · You never see anybody\'s business records, money or stock here.';
        U.$('#ad-body', root).innerHTML = SECS.map(function (g) {
          var rows = g[1].filter(function (r) { return !r[3] || isA; });
          return rows.length ? '<h3 style="margin:16px 2px 6px">' + g[0] + '</h3><div class="card" style="padding:4px 0">' + rows.map(function (r) { return '<button class="menu-row" data-at="' + r[0] + '" style="width:100%;text-align:left;display:flex;align-items:center;gap:10px;background:none;border:0;padding:12px 14px;font:inherit;color:inherit;cursor:pointer"><span class="grow"><b>' + r[1] + '</b><br><small class="mute">' + r[2] + '</small></span><span class="chev">›</span></button>'; }).join('<div style="height:1px;background:rgba(0,0,0,.07);margin:0 14px"></div>') + '</div>' : '';
        }).join('');
        U.$$('[data-at]', root).forEach(function (b) { b.onclick = function () { tab = b.getAttribute('data-at'); section(); }; });
      }
      function section() {
        U.$('#ad-h', root).textContent = NAME[tab] || 'Admin'; U.$('#ad-sub', root).textContent = '';
        U.$('#ad-body', root).innerHTML = '<div class="dots"><i></i><i></i><i></i></div>';
        draw();
      }
      U.$('[data-x=back]', root).onclick = function () { if (tab) { tab = null; home(); } else A.clearScreen(); };
      function saveCfg() { jset(AUTO, { on: U.$('#ad-auto', root).checked, msg: U.$('#ad-msg', root).value.trim() || TPL[0] }); }
      function drawWarn() {
        U.$('#ad-body', root).innerHTML = '<div class="card"><label class="chk"><input type="checkbox" id="ad-auto"' + (cfg.on ? ' checked' : '') + '> Send a warning automatically when I remove a post</label><textarea class="in" id="ad-msg" style="min-height:70px">' + U.esc(cfg.msg) + '</textarea><p class="hint">This message is sent to the person whose post you removed.</p></div>';
        U.$('#ad-auto', root).onchange = function () { saveCfg(); cfg = autoCfg(); }; U.$('#ad-msg', root).onchange = function () { saveCfg(); cfg = autoCfg(); };
      }

      function draw() { tab === 'top' ? drawTop() : tab === 'wrn' ? drawWarn() : tab === 'rep' ? drawReports() : tab === 'ppl' && isA ? drawPeople() : tab === 'cln' ? drawClean() : tab === 'nw' && isA ? drawNews() : tab === 'tm' && isA ? drawTeam() : drawSus(); }
      function drawReports() {
        var box = U.$('#ad-body', root);
        Cloud.db.query(null, 'reports', [], ['at', true], 80).then(function (rs) {
          var g = {}; rs.filter(function (r) { return !r.done; }).forEach(function (r) { var o = g[r.key] || (g[r.key] = { key: r.key, r: r, n: 0, reasons: {}, docs: [] }); o.n++; o.reasons[r.reason] = 1; o.docs.push(r.id); });
          var list = Object.keys(g).map(function (k) { return g[k]; }).sort(function (a, b) { return b.n - a.n; });
          box.innerHTML = list.length ? list.map(function (o) {
            return '<div class="card"><b>' + U.esc(o.r.kind) + ' by ' + U.esc(o.r.authorName || '?') + '</b> <span class="pill o">' + o.n + (o.n === 1 ? ' report' : ' reports') + '</span><p style="white-space:pre-wrap">' + U.esc(o.r.text || '') + '</p><small>' + U.esc(Object.keys(o.reasons).join(', ')) + '</small>' +
              '<div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap"><button class="btn small" data-rm="' + U.esc(o.key) + '">Remove</button><button class="btn small ghost" data-wn="' + U.esc(o.key) + '">Send warning</button><button class="btn small ghost" data-sp="' + U.esc(o.key) + '">Suspend</button><button class="btn small ghost" data-ok="' + U.esc(o.key) + '">Keep it</button></div></div>';
          }).join('') : '<div class="empty"><b>No reports</b>Nothing is waiting for you.</div>';
          function by(k) { return g[k]; }
          function finish(o) { return Promise.all(o.docs.map(function (id) { return Cloud.db.patch('reports/' + id, { done: true }); })).then(drawReports); }
          U.$$('[data-rm]', box).forEach(function (b) { b.onclick = function () {
            var o = by(b.getAttribute('data-rm')), r = o.r, p = r.kind === 'post' ? Cloud.db.del('posts/' + r.pid) : r.kind === 'comment' ? Cloud.db.del('posts/' + r.pid + '/comments/' + r.cid) : Promise.resolve();
            p.then(function () { var c = autoCfg(); return c.on && r.author ? warn(r.author, c.msg) : null; }).then(function () { return finish(o); }).then(function () { U.toast('Removed', 2000); }, function (e) { U.toast(errText(e), 3500); });
          }; });
          U.$$('[data-ok]', box).forEach(function (b) { b.onclick = function () { var o = by(b.getAttribute('data-ok')); (o.r.kind === 'post' ? Cloud.db.patch('posts/' + o.r.pid, { ok: true }) : Promise.resolve()).then(function () { return finish(o); }); }; });
          U.$$('[data-wn]', box).forEach(function (b) { b.onclick = function () { warnSheet(by(b.getAttribute('data-wn')), drawReports); }; });
          U.$$('[data-sp]', box).forEach(function (b) { b.onclick = function () { suspendSheet(by(b.getAttribute('data-sp')), drawReports); }; });
        }, function (e) { box.innerHTML = '<p class="err">' + U.esc(errText(e)) + '</p>'; });
      }

      /* finished job posts wait here until you delete them all at once, so they do not take space in the cloud */
      function drawClean() {
        var box = U.$('#ad-body', root);
        Cloud.db.query(null, 'jobs', [], ['at', true], 300).then(function (js) {
          var dead = js.filter(function (j) { return j.closed || j.exp <= Date.now(); });
          box.innerHTML = '<div class="card"><b>' + dead.length + ' finished job post' + (dead.length === 1 ? '' : 's') + '</b><p class="hint">Filled or ended jobs. Delete them in one go, or untick the ones to keep.</p>' +
            dead.map(function (j) { return '<label class="chk"><input type="checkbox" data-cj="' + j.id + '" checked> ' + U.esc(j.title) + ' · ' + U.esc(j.name || '') + ' <small class="mute">' + (j.closed ? 'filled' : 'ended') + '</small></label>'; }).join('') +
            (dead.length ? '<button class="btn block" id="cj-go" style="margin-top:10px">Delete ticked</button>' : '') + '</div>';
          var go = U.$('#cj-go', box); if (!go) return;
          go.onclick = function () {
            var ids = U.$$('[data-cj]', box).filter(function (x) { return x.checked; }).map(function (x) { return x.getAttribute('data-cj'); });
            if (!ids.length) return; go.disabled = true; go.textContent = 'Deleting…';
            var chain = Promise.resolve();
            ids.forEach(function (id) { chain = chain.then(function () { return Cloud.db.query('jobs/' + id, 'apps', [], null, 200).then(function (as) { return Promise.all(as.map(function (a) { return Cloud.db.del('jobs/' + id + '/apps/' + a.id).then(function () { return Cloud.db.del('invites/' + id + '__' + a.id).catch(function () { /* none */ }); }); })); }).then(function () { return Cloud.db.del('jobs/' + id); }); }); });
            chain.then(function () { U.toast(ids.length + ' deleted', 2500); drawClean(); }, function (e) { U.toast(errText(e), 3500); drawClean(); });
          };
        }, function (e) { box.innerHTML = '<p class="err">' + U.esc(errText(e)) + '</p>'; });
      }
      /* your extra admins (they moderate but do not see People) and the people who may post in the feed */
      function drawTop() {
        var box = U.$('#ad-body', root), F = C.Fiba, cur = F.top;
        box.innerHTML = '<div class="card"><h3>Fiba Top 100</h3><p class="hint">' + (cur ? 'Now showing: ' + U.esc(((cur.sources || {}).forbes && (cur.sources || {}).bloomberg) ? 'average of both lists' : 'one list only') + ', updated ' + U.esc(String(cur.updated || '').slice(0, 10)) + '.' : 'Nothing published yet.') + ' A daily job can fill this by itself. Use this page when you want to set it yourself or the job is down.</p>' +
          '<label class="f">Forbes list. One person a line: name, then net worth in billions</label><textarea class="in" id="tp-f" style="min-height:110px" placeholder="Elon Musk, 240.5&#10;Bernard Arnault, 190"></textarea>' +
          '<label class="f">Bloomberg list. Same way</label><textarea class="in" id="tp-b" style="min-height:110px"></textarea><p class="hint" id="tp-n"></p><button class="btn ghost block" id="tp-pv">Check the merge</button><div id="tp-o"></div><button class="btn block" id="tp-go" style="margin-top:8px">Publish Fiba Top 100</button></div>';
        var merged = null;
        function run() {
          var f = F.parseList(U.$('#tp-f', box).value), b = F.parseList(U.$('#tp-b', box).value);
          merged = { f: f.length, b: b.length, list: F.mergeTop(f, b) };
          var both = merged.list.filter(function (x) { return x.src === 'both'; }).length;
          U.$('#tp-n', box).textContent = 'Read ' + f.length + ' from Forbes and ' + b.length + ' from Bloomberg. ' + both + ' people matched in both lists.';
          var one = merged.list.filter(function (x) { return x.src !== 'both'; }).slice(0, 15);
          U.$('#tp-o', box).innerHTML = merged.list.slice(0, 5).map(function (x) { return '<div class="brow"><span>' + x.rank + '. ' + U.esc(x.n) + '</span><b>$' + x.avg + 'B</b></div>'; }).join('') + (one.length ? '<p class="hint">Only on one list (check the spelling if they should match): ' + one.map(function (x) { return U.esc(x.n) + ' (' + x.src + ')'; }).join(', ') + '</p>' : '');
        }
        U.$('#tp-pv', box).onclick = run;
        U.$('#tp-go', box).onclick = function () {
          run(); if (!merged.list.length) { U.toast('Paste at least one list', 2500); return; }
          var doc = { updated: new Date().toISOString(), sources: { forbes: merged.f > 0, bloomberg: merged.b > 0 }, people: merged.list };
          Cloud.db.set('top100/latest', { updated: doc.updated, json: JSON.stringify(doc) }).then(function () { F.top = doc; F.cache = null; U.toast('Published', 2200); }, function (er) { U.toast(errText(er), 4000); });
        };
      }
      function drawNews() {
        var box = U.$('#ad-body', root);
        box.innerHTML = '<div class="card"><h3>Business news</h3><p class="hint">Paste one long text, or pick a .txt file. Put a blank line between stories. First line of a story is the headline. Add a line like "Source: Business Daily" if you want. Each story becomes a card in Fiba Magazine.</p><label class="f">Pick a PDF or a .txt file</label><input type="file" id="nw-f" accept=".pdf,.txt,application/pdf,text/plain"><p class="hint" id="nw-s"></p><textarea class="in" id="nw-t" style="min-height:140px" placeholder="Headline one&#10;What happened.&#10;Source: Business Daily&#10;&#10;Headline two&#10;..."></textarea><p class="hint" id="nw-n"></p><button class="btn block" id="nw-go">Publish as cards</button></div><div id="nw-l"></div>';
        var ta = U.$('#nw-t', box), n = U.$('#nw-n', box);
        function cnt() { var k = C.Fiba.split(ta.value).length; n.textContent = k ? k + (k === 1 ? ' card will be made.' : ' cards will be made.') : ''; }
        ta.oninput = cnt;
        U.$('#nw-f', box).onchange = function (e) { var f = e.target.files[0]; if (!f) return; if (/\.pdf$/i.test(f.name) || f.type === 'application/pdf') { var sn = U.$('#nw-s', box); sn.textContent = 'Reading the PDF...'; C.Fiba.pdfText(f).then(function (t) { ta.value = t; cnt(); sn.textContent = 'Done. Check the stories below, fix anything, then publish.'; }, function (er) { sn.textContent = er.message || 'Could not read this PDF.'; }); return; } var r = new FileReader(); r.onload = function () { ta.value = String(r.result || ''); cnt(); }; r.readAsText(f); };
        U.$('#nw-go', box).onclick = function () {
          var items = C.Fiba.split(ta.value); if (!items.length) { U.toast('Nothing to publish', 2000); return; }
          var now = Date.now(), chain = Promise.resolve();
          items.forEach(function (it, i) { chain = chain.then(function () { return Cloud.db.create('bnews', '', { title: it.title, body: it.body, src: it.src || 'Fiba', at: now - i * 1000, by: String(((Cloud.user && Cloud.user()) || {}).email || '') }); }); });
          chain.then(function () { U.toast(items.length + ' cards published', 2500); ta.value = ''; C.Fiba.loaded = false; C.Fiba.load(true); drawNews(); }, function (er) { U.toast(errText(er), 4000); });
        };
        Cloud.db.query(null, 'bnews', [], ['at', true], 40).then(function (l) {
          U.$('#nw-l', box).innerHTML = l.length ? '<h3>Published</h3>' + l.map(function (x) { return '<div class="list-item"><div class="grow"><b>' + U.esc(x.title) + '</b><small>' + U.esc(x.src || '') + '</small></div><button class="btn small ghost" data-nd="' + x.id + '">Delete</button></div>'; }).join('') : '';
          U.$$('[data-nd]', box).forEach(function (b) { b.onclick = function () { Cloud.db.del('bnews/' + b.getAttribute('data-nd')).then(function () { C.Fiba.loaded = false; C.Fiba.load(true); drawNews(); }, function (er) { U.toast(errText(er), 3500); }); }; });
        }, function () { /* ignore */ });
      }
      function drawTeam() {
        var box = U.$('#ad-body', root);
        Promise.all([Cloud.db.query(null, 'editors', [], null, 60), Cloud.db.query(null, 'posters', [], null, 100)]).then(function (r) {
          function sec(title, note, coll, list) {
            return '<div class="card"><b>' + title + '</b><p class="hint" style="margin:2px 0 8px">' + note + '</p>' + (list.length ? list.map(function (x) { return '<div class="list-item"><div class="grow">' + U.esc(x.email || x.id) + '</div><button class="lnk" data-tdel="' + coll + '|' + U.esc(x.id) + '">Remove</button></div>'; }).join('') : '<p class="hint">Nobody yet.</p>') +
              '<div class="row" style="margin-top:8px"><input class="in grow" data-tin="' + coll + '" type="email" autocapitalize="off" placeholder="name@example.com"><button class="btn small" data-tadd="' + coll + '">Add</button></div></div>';
          }
          box.innerHTML = sec('Extra admins', 'They can post, remove posts and comments, handle reports, send warnings and clean up jobs. They cannot see People, usage or money.', 'editors', r[0]) + '<p class="hint">The email must be verified. You can remove anyone at any time. You can also remove any person\'s post from the feed.</p>';
          U.$$('[data-tadd]', box).forEach(function (b) { b.onclick = function () {
            var c = b.getAttribute('data-tadd'), em = U.$('[data-tin=' + c + ']', box).value.trim().toLowerCase();
            if (!/^\S+@\S+\.\S+$/.test(em)) { U.toast('Type a correct email', 2500); return; }
            Cloud.db.set(c + '/' + em, { email: em, at: Date.now() }).then(function () { U.toast('Added', 2000); drawTeam(); }, function (e) { U.toast(errText(e), 3500); });
          }; });
          U.$$('[data-tdel]', box).forEach(function (b) { b.onclick = function () { var k = b.getAttribute('data-tdel').split('|'); A.confirm('Remove ' + k[1] + '?', '', 'Remove', function () { Cloud.db.del(k[0] + '/' + k[1]).then(drawTeam, function (e) { U.toast(errText(e), 3500); }); }, true); }; });
        }, function (e) { box.innerHTML = '<p class="err">' + U.esc(errText(e)) + '</p>'; });
      }
      function drawPeople() {
        var box = U.$('#ad-body', root);
        box.innerHTML = '<div class="dots"><i></i><i></i><i></i></div>';
        Promise.all([Cloud.db.query(null, 'members', [], null, 500), Cloud.db.query(null, 'referrals', [], null, 1000).then(function (r) { return r; }, function () { return null; })]).then(function (res) {
          var ms = res[0], refs = res[1], cnt = {};
          if (refs) refs.forEach(function (r) { cnt[r.code] = (cnt[r.code] || 0) + 1; });
          ms.forEach(function (m) { var c = refs ? (cnt[String(m.id).slice(0, 8)] || 0) * 100 : (+m.tok || 0); m.t = c; });
          ms.sort(function (a, b) { return b.t - a.t || (b.joined || 0) - (a.joined || 0); });
          var total = ms.reduce(function (n, m) { return n + m.t; }, 0), q = '';
          function dt(x) { return x ? new Date(x).toDateString().slice(4) : ''; }
          var KES = +(window.CHIL_CONFIG || {}).USD_KES || 129;
          function n0(x) { return (+x || 0).toLocaleString(); }
          function usd(r, w, x) { return r * 0.03 / 100000 + w * 0.09 / 100000 + x * 0.01 / 100000; }
          function ksh(v) { var k = v * KES; return k < 1 ? k.toFixed(2) : Math.round(k).toLocaleString(); }
          var sum = { ur: 0, uw: 0, ux: 0, r30: 0, w30: 0, x30: 0 };
          ms.forEach(function (m) { Object.keys(sum).forEach(function (k) { sum[k] += +m[k] || 0; }); });
          var dayBill = usd(Math.max(0, sum.ur - 50000), Math.max(0, sum.uw - 20000), Math.max(0, sum.ux - 20000)),
              monBill = 30 * usd(Math.max(0, sum.r30 / 30 - 50000), Math.max(0, sum.w30 / 30 - 20000), Math.max(0, sum.x30 / 30 - 20000));
          function subLine(m) {
            var now = Date.now(), u = +m.until || 0;
            if (m.off) return '<span class="pill" style="background:#C0392B;color:#fff">Switched off</span>';
            if (!u) return '<span class="pill">No end date</span>';
            return '<span class="pill" style="background:' + (u < now ? '#C24E00' : '#13794A') + ';color:#fff">' + (u < now ? 'Ended ' : 'Paid until ') + dt(u) + '</span>';
          }
          function rowsHtml() {
            var l = ms.filter(function (m) { return !q || (String(m.name || '') + ' ' + String(m.email || '') + ' ' + String(m.payout || '')).toLowerCase().indexOf(q) >= 0; });
            return l.length ? l.map(function (m) {
              var c30 = usd(+m.r30 || 0, +m.w30 || 0, +m.x30 || 0), has = m.r30 != null || m.rt != null;
              return '<div class="list-item" style="display:block"><div class="row" style="align-items:flex-start"><div class="grow"><b>' + U.esc(m.name || '?') + '</b> <span class="pill">' + U.esc(m.space || '') + '</span><small>' + U.esc(m.email || '') + '</small><small>Joined ' + dt(m.joined) + (m.plan ? ' · ' + U.esc(m.plan) : '') + '</small><small>' + (m.payout ? 'Pay to <b>+' + U.esc(m.payout) + '</b>' : 'No payout number') + '</small></div><div class="right"><b class="num">' + m.t.toLocaleString() + '</b><small>coins</small>' + (m.payout ? '<br><button class="btn small ghost" data-cp="' + U.esc(m.payout) + '">Copy no.</button>' : '') + '</div></div>' +
                '<div style="margin:6px 0 4px">' + subLine(m) + '</div>' +
                '<div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn small" data-sb="m1" data-id="' + m.id + '">+1 month</button><button class="btn small" data-sb="y1" data-id="' + m.id + '">+1 year</button><button class="btn small ghost" data-sb="set" data-id="' + m.id + '">Set date</button><button class="btn small ' + (m.off ? 'green' : 'danger') + '" data-sb="' + (m.off ? 'on' : 'off') + '" data-id="' + m.id + '">' + (m.off ? 'Switch on' : 'Switch off') + '</button></div>' +
                (has ? '<small class="mute" style="display:block;margin-top:6px">Reads: today ' + n0(m.ur) + ' · 30 days ' + n0(m.r30) + ' · Writes: today ' + n0(m.uw) + ' · 30 days ' + n0(m.w30) + ' · about KSh ' + ksh(c30) + ' (30 days, before the free allowance)</small>' : '<small class="mute" style="display:block;margin-top:6px">No usage counted yet (counted from update 39).</small>') + '</div>';
            }).join('') : '<p class="hint">Nobody found.</p>';
          }
          box.innerHTML = '<p class="hint">' + ms.length + ' people · ' + total.toLocaleString() + ' coins given out' + (refs ? '' : ' (coin counts are from each phone, last time it opened)') + '. People appear here after they open the new Chil while logged in.</p>' +
            '<div class="card"><div class="ct">Cloud use (counted by the apps, last time each phone opened)</div>' +
            '<div class="brow"><span>Today · reads / writes / deletes</span><b>' + n0(sum.ur) + ' / ' + n0(sum.uw) + ' / ' + n0(sum.ux) + '</b></div>' +
            '<div class="brow"><span>Free every day for the whole app</span><b>50,000 / 20,000 / 20,000</b></div>' +
            '<div class="brow"><span>Estimated bill for today</span><b>$' + dayBill.toFixed(3) + ' ≈ KSh ' + ksh(dayBill) + '</b></div>' +
            '<div class="brow"><span>Last 30 days · reads / writes</span><b>' + n0(sum.r30) + ' / ' + n0(sum.w30) + '</b></div>' +
            '<div class="brow"><span>Estimated bill for a month like that</span><b>$' + monBill.toFixed(2) + ' ≈ KSh ' + ksh(monBill) + '</b></div>' +
            '<p class="hint">Prices used: $0.03 per 100,000 reads, $0.09 per 100,000 writes, $0.01 per 100,000 deletes, at KSh ' + KES + ' to the dollar. This is an estimate. Your Firebase Usage page is the real bill.</p></div>' +
            '<div class="row" style="gap:6px"><input class="in grow" id="pp-q" type="search" placeholder="Search name, email or number"><button class="btn small ghost" id="pp-x">Excel</button></div><div id="pp-l">' + rowsHtml() + '</div>';
          function addMonths(ms0, n) { var d = new Date(ms0); var day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); var last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(day, last)); return d.getTime(); }
          function subSave(id, patch) { var m = ms.filter(function (x) { return x.id === id; })[0]; return Cloud.db.patch('members/' + id, patch).then(function () { if (m) Object.keys(patch).forEach(function (k) { m[k] = patch[k]; }); U.toast('Saved', 1800); U.$('#pp-l', box).innerHTML = rowsHtml(); bindL(); }, function (e) { U.toast(errText(e), 3500); }); }
          function bindL() {
            U.$$('[data-cp]', box).forEach(function (b) { b.onclick = function () { var n = b.getAttribute('data-cp'); try { navigator.clipboard.writeText(n); U.toast('Number copied'); } catch (e) { U.toast('+' + n, 4000); } }; });
            U.$$('[data-sb]', box).forEach(function (b) { b.onclick = function () {
              var id = b.getAttribute('data-id'), k = b.getAttribute('data-sb'), m = ms.filter(function (x) { return x.id === id; })[0] || {}, base = Math.max(Date.now(), +m.until || 0);
              if (k === 'm1') subSave(id, { until: addMonths(base, 1), off: false });
              else if (k === 'y1') subSave(id, { until: addMonths(base, 12), off: false });
              else if (k === 'on') subSave(id, { off: false });
              else if (k === 'off') A.confirm('Switch off ' + (m.name || 'this person') + '?', 'Their app locks the next time it connects. Their records stay safe on their phone.', 'Switch off', function () { subSave(id, { off: true }); }, true);
              else if (k === 'set') A.sheet('<h2>Paid until</h2><p class="mute">' + U.esc(m.name || '') + '</p><input class="in" type="date" id="pu-d" value="' + (m.until ? new Date(m.until).toISOString().slice(0, 10) : '') + '"><div class="gap"></div><div class="row"><button class="btn ghost grow" data-x="no">Cancel</button><button class="btn green grow" data-x="yes">Save</button></div>', function (sb) {
                U.$('[data-x=no]', sb).onclick = A.closeSheet;
                U.$('[data-x=yes]', sb).onclick = function () { var v = U.$('#pu-d', sb).value; if (!v) return; A.closeSheet(); subSave(id, { until: new Date(v + 'T23:59:59').getTime(), off: false }); };
              });
            }; });
          }
          bindL();
          U.$('#pp-q', box).oninput = function () { q = this.value.trim().toLowerCase(); U.$('#pp-l', box).innerHTML = rowsHtml(); bindL(); };
          U.$('#pp-x', box).onclick = function () {
            var rows = [['Name', 'Email', 'Joined', 'Space', 'Plan', 'Coins', 'Payout number', 'Paid until', 'Switched off', 'Reads 30 days', 'Writes 30 days']];
            ms.forEach(function (m) { rows.push([m.name || '', m.email || '', m.joined ? { d: new Date(m.joined).toISOString().slice(0, 10) } : '', m.space || '', m.plan || '', m.t, m.payout || '', +m.until ? { d: new Date(+m.until).toISOString().slice(0, 10) } : '', m.off ? 'Yes' : '', +m.r30 || 0, +m.w30 || 0]); });
            C.Export.shareFile('Chil-people.xlsx', C.Xlsx.build([{ name: 'People', cols: [22, 30, 14, 14, 14, 10, 16, 14, 12, 14, 14], rows: rows }]), C.Xlsx.MIME).then(function (r) { if (r === 'downloaded') U.toast('File downloaded'); });
          };
        }, function (e) { box.innerHTML = '<p class="err">' + U.esc(errText(e)) + '</p><p class="hint">If it says permission denied, paste the new Firebase rules (Chil-Firestore-Rules-members.txt) and publish them.</p>'; });
      }
      function drawSus() {
        var box = U.$('#ad-body', root);
        Cloud.db.query(null, 'suspended', [], null, 80).then(function (ss) {
          box.innerHTML = ss.length ? ss.map(function (s) { return '<div class="list-item"><div class="grow"><b>' + U.esc(s.name || s.id) + '</b><small>' + (s.until ? 'Until ' + new Date(s.until).toDateString() : 'For good (until you restore)') + ' · ' + U.esc(s.reason || '') + '</small></div><button class="btn small ghost" data-rs="' + s.id + '">Restore</button></div>'; }).join('') : '<p class="hint">Nobody is suspended.</p>';
          U.$$('[data-rs]', box).forEach(function (b) { b.onclick = function () { Cloud.db.del('suspended/' + b.getAttribute('data-rs')).then(drawSus); }; });
        }, function (e) { box.innerHTML = '<p class="err">' + U.esc(errText(e)) + '</p>'; });
      }
      home();
    });
  };
  function warnSheet(o, after) {
    A.sheet('<h2>Send warning to ' + U.esc(o.r.authorName || 'this person') + '</h2><textarea class="in" id="wn-m" style="min-height:90px">' + U.esc(autoCfg().msg) + '</textarea><div class="row" style="flex-wrap:wrap;gap:6px;margin-top:6px">' + TPL.map(function (t, i) { return '<button class="btn small ghost" data-t="' + i + '">Template ' + (i + 1) + '</button>'; }).join('') + '</div><button class="btn block" id="wn-go" style="margin-top:10px">Send warning</button>', function (b) {
      U.$$('[data-t]', b).forEach(function (x) { x.onclick = function () { U.$('#wn-m', b).value = TPL[+x.getAttribute('data-t')]; }; });
      U.$('#wn-go', b).onclick = function () { var m = U.$('#wn-m', b).value.trim(); if (!m || !o.r.author) return; warn(o.r.author, m).then(function () { A.closeSheet(); U.toast('Warning sent', 2500); after(); }, function (e) { U.toast(errText(e), 3500); }); };
    });
  }
  function suspendSheet(o, after) {
    A.sheet('<h2>Suspend ' + U.esc(o.r.authorName || 'this person') + '</h2><p class="mute">They can still read Socials and use all of Chil. They cannot post, comment, rate or apply.</p><label class="f">For how long</label><select class="in" id="sp-d"><option value="7">7 days</option><option value="30">30 days</option><option value="0">For good (until I restore)</option></select><label class="f">Reason (they will see it)</label><input class="in" id="sp-r" maxlength="120" value="Breaking the Socials rules"><label class="chk"><input type="checkbox" id="sp-w" checked> Also send a warning</label><button class="btn block" id="sp-go" style="margin-top:10px">Suspend</button>', function (b) {
      U.$('#sp-go', b).onclick = function () {
        var d = +U.$('#sp-d', b).value, rs = U.$('#sp-r', b).value.trim(), uid = o.r.author; if (!uid) return;
        Cloud.db.set('suspended/' + uid, { until: d ? Date.now() + d * 86400000 : 0, reason: rs, name: o.r.authorName || '', at: Date.now() }).then(function () { return U.$('#sp-w', b).checked ? warn(uid, 'Your Socials are suspended' + (d ? ' for ' + d + ' days' : '') + '. ' + rs) : null; }).then(function () { A.closeSheet(); U.toast('Suspended', 2500); after(); }, function (e) { U.toast(errText(e), 3500); });
      };
    });
  }

  /* ---------- Members: each logged-in person keeps one small record so the seller can see who joined, coins and a payout number ---------- */
  var MB = 'chil.member';
  A.payoutNorm = function (v) {
    var d = String(v || '').replace(/\D/g, '');
    if (/^0[17]\d{8}$/.test(d)) d = '254' + d.slice(1); else if (/^[17]\d{8}$/.test(d)) d = '254' + d;
    return /^254[17]\d{8}$/.test(d) ? d : '';
  };
  A.payoutGet = function () { try { return localStorage.getItem('chil.payout') || ''; } catch (e) { return ''; } };
  A.payoutSave = function (n) { try { if (n) localStorage.setItem('chil.payout', n); else localStorage.removeItem('chil.payout'); } catch (e) { /* ignore */ } return A.syncMember(true); };
  A.syncMember = function (force) {
    if (!ok()) return Promise.resolve();
    var u = me(); if (!u || !u.uid) return Promise.resolve();
    var m = jget(MB, {}), now = Date.now();
    if (m.uid !== u.uid) m = { uid: u.uid, first: now, at: 0 };
    if (!force && now - (m.at || 0) < 6 * 3600000) return Promise.resolve();
    var subP = Cloud.db.get('members/' + u.uid).then(function (d) {
      var o = { until: d && +d.until > 0 ? +d.until : 0, off: !!(d && d.off), at: now };
      try { var was = localStorage.getItem('chil.sub'); localStorage.setItem('chil.sub', JSON.stringify(o)); if (was !== JSON.stringify(o) && C.Act && C.Act.state) document.dispatchEvent(new Event('chil-subchanged')); } catch (e) { /* ignore */ }
    }, function () { /* offline: keep what we know */ });
    return subP.then(function () { return Cloud.refClaims(); }).then(function (rows) { return rows.length * 100; }, function () { return null; }).then(function (tok) {
      var info = (C.Act && C.Act.info) || {}, o = { name: myName(), email: String(u.email || '').toLowerCase(), joined: m.first, space: roleName(role()), plan: String(info.type || '') + (info.tier ? ' ' + info.tier : ''), payout: A.payoutGet(), v: String((window.CHIL_CONFIG || {}).VERSION || ''), seen: now };
      var us = Cloud.usage(); Object.keys(us).forEach(function (k) { o[k] = us[k]; });
      if (tok != null) o.tok = tok;
      return Cloud.db.patch('members/' + u.uid, o).then(function () { m.at = now; jset(MB, m); });
    }).catch(function () { /* try again later */ });
  };
  setTimeout(function () { A.syncMember(false); }, 9000);
  var lastVis = 0;
  document.addEventListener('visibilitychange', function () { if (!document.hidden && Date.now() - lastVis > 1800000) { lastVis = Date.now(); A.syncMember(false); } });
  setInterval(function () { if (!document.hidden) A.syncMember(false); }, 3600000);

  /* boot: look for hiring requests, warnings and rating reminders now and every few minutes */
  setTimeout(function () { Soc.poll(true); }, 4000);
  setInterval(function () { if (!document.hidden) Soc.poll(); }, 45000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) Soc.poll(); });
})();
