/* Themes: simple colours with maths writing all over the background. One theme per space on each phone. */
(function () {
  'use strict';
  var C = window.Chil, A = C.A, U = C.U;
  var THEMES = [{"n": "Sage Algebra", "d": "Soft green", "bg": "#dfeadb", "ink": "#1e3a2a", "acc": "#2f7d4f", "card": "#ffffff", "sym": ["x²+y²=r²", "∑ n", "a/b", "√x", "π", "f(x)", "∫", "Δ", "2x+5=9", "%", "∞"], "dark": false}, {"n": "Midnight Calculus", "d": "Dark navy", "bg": "#0f1b2e", "ink": "#eaf1ff", "acc": "#5aa9ff", "card": "#1a2a44", "sym": ["∫ f dx", "lim", "dy/dx", "e^{iπ}+1=0", "∑", "θ", "sin²+cos²=1", "∂", "λ", "≈", "n!", "log x"], "dark": true}, {"n": "Ocean Geometry", "d": "Blue-grey", "bg": "#d7e7f1", "ink": "#12384f", "acc": "#0b7fb8", "card": "#ffffff", "sym": ["a²+b²=c²", "∠", "△", "π r²", "sin θ", "90°", "⊥", "∥", "V=lwh", "√2", "A=½bh", "Σ"], "dark": false}, {"n": "Rose Fractions", "d": "Dusty pink", "bg": "#f6dde2", "ink": "#5a1f2e", "acc": "#c2455f", "card": "#fffafb", "sym": ["1/2+1/4=3/4", "a/b", "⅔", "¾", "÷", "%", "0.25", "7/8", "x/y", "½", "5/10=½", "≈"], "dark": false}, {"n": "Lavender Logic", "d": "Light purple", "bg": "#e5def3", "ink": "#2f2357", "acc": "#6c4fc4", "card": "#ffffff", "sym": ["∀x", "∃", "⇒", "∧", "∨", "¬", "p→q", "∈", "∪", "∩", "⊂", "∅", "ℝ", "ℕ"], "dark": false}, {"n": "Mint Matrix", "d": "Fresh mint", "bg": "#d6f0e6", "ink": "#0f4a3a", "acc": "#14a37f", "card": "#ffffff", "sym": ["[1 0;0 1]", "det A", "Aᵀ", "A⁻¹", "⟨u,v⟩", "→v", "∑ aᵢⱼ", "x·y", "‖x‖", "rank", "Ax=b"], "dark": false}, {"n": "Charcoal Chalk", "d": "Dark grey, white chalk", "bg": "#1e1f22", "ink": "#f2f2f2", "acc": "#e0a82e", "card": "#2b2d31", "sym": ["E=mc²", "F=ma", "v=d/t", "a²", "√", "Δx", "π", "∑", "x=−b±√D", "%", "12×12", "∞"], "dark": true}, {"n": "Forest Probability", "d": "Deep green", "bg": "#10261c", "ink": "#e6f5ea", "acc": "#4fc47f", "card": "#1a3a2a", "sym": ["P(A)", "P(A∩B)", "μ", "σ²", "x̄", "n!", "nCr", "E[X]", "N(0,1)", "1/6", "p+q=1", "∑p=1"], "dark": true}, {"n": "Coral Percent", "d": "Warm coral", "bg": "#fbe0d6", "ink": "#5a2314", "acc": "#e0573a", "card": "#fffaf8", "sym": ["15%", "×1.16", "+10%", "−5%", "profit", "100→120", "÷2", "%", "KSh", "25/100", "×0.8", "×3", "÷4", "+25"], "dark": false}, {"n": "Plum Night", "d": "Dark purple", "bg": "#1c1229", "ink": "#f1e8ff", "acc": "#b57bff", "card": "#2a1c3d", "sym": ["i²=−1", "ζ(s)", "∮", "∇", "⊗", "ℂ", "Γ", "φ", "∑1/n²", "√−1", "∞", "ħ"], "dark": true}, {"n": "Sky Trigonometry", "d": "Pale sky blue", "bg": "#e0f0fb", "ink": "#0d3b66", "acc": "#2f8fe0", "card": "#ffffff", "sym": ["sin θ", "cos θ", "tan θ", "180°", "π/2", "sec", "cot", "θ=30°", "rad", "arcsin", "sin²θ"], "dark": false}, {"n": "Lemon Numbers", "d": "Light yellow", "bg": "#fbf3c4", "ink": "#4d4108", "acc": "#d4a90a", "card": "#fffdee", "sym": ["1 2 3", "4 5 6", "7 8 9", "10", "100", "1000", "0", "+", "=", "99", "2⁸=256", "1,2,3…"], "dark": false}, {"n": "Peach Ratios", "d": "Soft peach", "bg": "#fde4d0", "ink": "#5e2c0e", "acc": "#e5803c", "card": "#fffaf5", "sym": ["3:2", "1:4", "a:b", "5:1", "ratio", "x∝y", "60:40", "2:3=4:6", "÷", "k=y/x", "%"], "dark": false}, {"n": "Cloud Statistics", "d": "Cool grey", "bg": "#e4e8ee", "ink": "#2b3442", "acc": "#4f6b94", "card": "#ffffff", "sym": ["mean", "σ", "x̄", "median", "mode", "r=0.9", "n=30", "Σx/n", "Q1", "Q3", "χ²", "p<0.05"], "dark": false}, {"n": "Olive Equations", "d": "Olive green", "bg": "#e7ead2", "ink": "#363d12", "acc": "#7a8a1f", "card": "#fdfef3", "sym": ["3x−7=11", "x=6", "y=mx+c", "2(x+3)", "x²−4=0", "4x=20", "a+b=b+a", "x/3=9", "y=2x", "√x=5"], "dark": false}, {"n": "Teal Binary", "d": "Teal, computer maths", "bg": "#d3eeee", "ink": "#0b3d3d", "acc": "#12908e", "card": "#ffffff", "sym": ["1010", "0110", "1111", "2⁴=16", "AND", "OR", "XOR", "0x1F", "1001", "101₂=5", "NOT"], "dark": false}, {"n": "Steel Physics", "d": "Dark steel blue", "bg": "#16222e", "ink": "#e8f0f7", "acc": "#4ec3d9", "card": "#223344", "sym": ["E=mc²", "F=ma", "P=IV", "V=IR", "v²=u²+2as", "ρ=m/V", "W=Fd", "λf=c", "g=9.8", "KE=½mv²"], "dark": true}, {"n": "Ruby Night", "d": "Dark red", "bg": "#2a1015", "ink": "#ffe9ec", "acc": "#ff5c75", "card": "#3a1a21", "sym": ["100%", "×2", "+50", "−20", "profit", "loss", "x²", "∑", "Δ%", "1.5×", "÷4", "KSh"], "dark": true}, {"n": "Gold Ledger", "d": "Black and gold", "bg": "#141210", "ink": "#f5e7c0", "acc": "#d9a521", "card": "#252118", "sym": ["Dr", "Cr", "Σ", "=", "+", "−", "Bal", "10,000", "5,500", "Net", "Total", "Gross", "Net"], "dark": true}, {"n": "Ice Calculator", "d": "White, icy blue", "bg": "#f1f6fa", "ink": "#203040", "acc": "#3a7bd5", "card": "#ffffff", "sym": ["7 8 9 ÷", "4 5 6 ×", "1 2 3 −", "0 . = +", "C", "±", "%", "√", "x²", "1/x", "MC", "M+"], "dark": false}];
  function key() { var sp = ''; try { sp = (C.SK && C.SK.space && C.SK.space()) || 'owner'; } catch (e) { sp = 'owner'; } return 'chil.theme.' + sp; }
  function get() { try { return localStorage.getItem(key()) || ''; } catch (e) { return ''; } }
  function put(v) { try { if (v) localStorage.setItem(key(), v); else localStorage.removeItem(key()); } catch (e) { /* ignore */ } }
  function rgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function mix(a, b, p) { var x = rgb(a), y = rgb(b); return '#' + [0, 1, 2].map(function (i) { return ('0' + Math.round(x[i] * (1 - p) + y[i] * p).toString(16)).slice(-2); }).join(''); }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function tile(t) {
    var seed = 7, rnd = function () { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }, o = '', y, x;
    for (y = 12; y < 400; y += 30) for (x = -8; x < 300; x += 54) {
      var w = t.sym[Math.floor(rnd() * t.sym.length)], px = Math.round(x + rnd() * 26), py = Math.round(y + rnd() * 12), rot = Math.round(rnd() * 50 - 25), fs = 12 + Math.floor(rnd() * 3) * 4;
      o += '<text x="' + px + '" y="' + py + '" transform="rotate(' + rot + ' ' + px + ' ' + py + ')" font-size="' + fs + '" fill="' + t.ink + '" fill-opacity=".2" font-family="Georgia,serif" font-style="italic">' + esc(w) + '</text>';
    }
    return 'url("data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400">' + o + '</svg>') + '")';
  }
  var styleEl = null;
  A.applyTheme = function () {
    var id = get(), t = null, i;
    for (i = 0; i < THEMES.length; i++) if (THEMES[i].n === id) t = THEMES[i];
    if (!styleEl) { styleEl = document.createElement('style'); document.head.appendChild(styleEl); }
    if (!t) { styleEl.textContent = ''; document.body.removeAttribute('data-theme'); var mt = document.querySelector('meta[name=theme-color]'); return; }
    var card = t.dark ? mix(t.bg, '#ffffff', .07) : '#ffffff', line = t.dark ? mix(t.bg, '#ffffff', .18) : mix(t.bg, t.ink, .15), mute = mix(t.ink, t.bg, .35);
    var c = rgb(card).join(','), ac = rgb(t.acc), tl = (0.299 * ac[0] + 0.587 * ac[1] + 0.114 * ac[2]) / 255, ti = tl > 0.62 ? '#10202e' : '#ffffff';
    document.body.setAttribute('data-theme', t.dark ? 'dark' : 'light');
    styleEl.textContent =
      ':root{--bg:' + t.bg + ';--ink:' + t.ink + ';--mute:' + mute + ';--line:' + line + ';--o:' + t.acc + ';--o-d:' + mix(t.acc, '#000000', .2) + ';--o-l:' + mix(t.bg, t.acc, .18) + ';--card:rgba(' + c + ',.82);--g:' + t.acc + ';}' +
      '#app{background-color:' + t.bg + ';background-image:' + tile(t) + ';background-size:300px 400px}' +
      '#main{background:transparent}' +
      '.top{background:' + t.acc + ';color:' + ti + ';border-bottom:0}.top .icon-btn,.top .biz-h{background:rgba(255,255,255,.22)!important;color:' + ti + '!important}.top .biz-h *{color:' + ti + '!important}.top .icon-btn svg{color:' + ti + '}.nav button.on .ic{background:var(--o-l)!important}.go.alt{background:var(--o-l)!important;color:var(--ink)!important}.bar-g text{fill:' + t.ink + '!important}.top .icon-btn,.top .biz-h,.top .shop,XX' +
      '.nav{background:rgba(' + c + ',.94)}.nav button.on{color:' + t.acc + '}' +
      '.btn{color:' + (t.dark ? '#111' : '#fff') + '}.btn.ghost{color:var(--ink)}' +
      'input,select,textarea{background:rgba(' + c + ',.95);color:' + t.ink + '}' +
      '#sheet,.sheet{background:' + (t.dark ? mix(t.bg, '#ffffff', .06) : '#ffffff') + ';color:' + t.ink + '}';
  };
  A.themeSheet = function () {
    var cur = get();
    var html = '<h2>Theme</h2><p class="mute">Simple colours with maths writing all over. Only this space on this phone changes.</p><div class="thm-grid">' +
      '<button class="thm' + (cur ? '' : ' on') + '" data-th=""><i style="background:#F7F5F0;border:1px solid #ddd"></i><span>Plain</span></button>' +
      THEMES.map(function (t) { return '<button class="thm' + (cur === t.n ? ' on' : '') + '" data-th="' + esc(t.n) + '"><i style="background:' + t.bg + ';border:3px solid ' + t.acc + '"></i><span>' + esc(t.n) + '</span></button>'; }).join('') + '</div>';
    A.sheet(html, function (b) {
      U.$$('[data-th]', b).forEach(function (x) { x.onclick = function () { put(x.getAttribute('data-th')); A.applyTheme(); U.$$('.thm', b).forEach(function (y) { y.classList.toggle('on', y === x); }); }; });
    });
  };
  A.themes = THEMES;
  A.applyTheme();
})();
