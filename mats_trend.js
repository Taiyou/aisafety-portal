/* MATSの分析ページの「話題の重心の動き」。依存なし。データは data/mats_history.json（scripts/mats_history.py が作る）。 */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const NS = 'http://www.w3.org/2000/svg';
  const COVERAGE = { full: 'ほぼ全員', partial: '一部のみ', unknown: '全体の人数は不明', open: '募集中' };
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function svg(tag, attrs, text) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; return e; }
  const solid = t => t.coverage === 'full' || t.coverage === 'open';
  const roster = t => `${t.mentors}人${t.coverage === 'partial' ? `（公式${t.stated}人のうち）` : ''}`;

  // ---- 全メンターの地図 ----
  const AREA = { 'AI Control and Monitoring': 'AIの制御・監視', 'Capability and Propensity Evaluations': '能力・性向の評価', 'Misalignment Science': 'ミスアライメント科学',
    'Alignment Training Methods': 'アライメント訓練', 'Interpretability': '解釈可能性', 'AI Welfare': 'AI福祉', 'Adversarial Robustness and Safeguards': '頑健性・防御',
    'AI Systems Security': 'AIシステムのセキュリティ', 'Policy and Governance': '政策・ガバナンス', 'Technical AI Governance': '技術的ガバナンス', 'Forecasting and Strategy': '予測・戦略',
    'Structural Risk and Societal Dynamics': '構造的リスク・社会', 'Biosecurity': 'バイオセキュリティ', 'Agent Foundations': 'エージェント基礎',
    'Theoretical Alignment and Formal Methods': '理論・形式手法', 'Founding and Field-Building': '創業・分野形成' };

  // 同じ研究領域の人は同じ位置になるので、重ならないように少し広げる
  function spread(pts, gap, box) {
    for (let it = 0; it < 120; it++) {
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
        const a = pts[i], b = pts[j]; let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
        if (d >= gap) continue;
        if (d < .01) { const t = (i * 7 + j * 13) % 6.28; dx = Math.cos(t); dy = Math.sin(t); d = 1; }
        const m = (gap - Math.min(d, gap)) / 2; a.x -= dx / d * m; a.y -= dy / d * m; b.x += dx / d * m; b.y += dy / d * m;
      }
      pts.forEach(p => { p.x += (p.hx - p.x) * .03; p.y += (p.hy - p.y) * .03; p.x = Math.min(box[2], Math.max(box[0], p.x)); p.y = Math.min(box[3], Math.max(box[1], p.y)); });
    }
  }
  const DEFAULT = ['W24', 'S26', 'S27'], SLOTS = 3;
  // 平均のまわりの散らばり（標準偏差1つ分）の楕円。画面の座標で計算する
  function ellipse(pts, cx, cy) {
    const n = pts.length, sum = f => pts.reduce((v, p) => v + f(p), 0) / n;
    const xx = sum(p => (p.hx - cx) ** 2), yy = sum(p => (p.hy - cy) ** 2), xy = sum(p => (p.hx - cx) * (p.hy - cy));
    const mid = (xx + yy) / 2, d = Math.hypot((xx - yy) / 2, xy);
    return { cx, cy, rx: Math.sqrt(mid + d), ry: Math.sqrt(Math.max(0, mid - d)), transform: `rotate(${Math.atan2(2 * xy, xx - yy) * 90 / Math.PI} ${cx} ${cy})` };
  }
  // shown: 重ねる回（時間順）、color: 回 → 色
  function drawPeople(shown, color) {
    const W = Math.max(320, Math.round($('people').clientWidth || 940)), narrow = W < 700, H = narrow ? 440 : 600, L = 34, T = 30, R = 14, B = 34;
    const total = shown.reduce((n, t) => n + t.people.length, 0), r = (total <= 130 ? 6 : total <= 260 ? 5 : total <= 400 ? 4 : 3.3) * (narrow ? .68 : 1);
    const X = v => L + r + v * (W - L - R - 2 * r), Y = v => H - B - r - v * (H - T - B - 2 * r);
    const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'group', 'aria-label': `${shown.map(t => t.label).join('、')}の全メンターを重ねた地図` });
    root.appendChild(svg('line', { x1: X(.5), x2: X(.5), y1: T, y2: H - B, class: 'grid' }));
    root.appendChild(svg('line', { x1: L, x2: W - R, y1: Y(.5), y2: Y(.5), class: 'grid' }));
    root.appendChild(svg('text', { x: L, y: H - 12, class: 'ax' }, '← モデルの内部・理論'));
    root.appendChild(svg('text', { x: W - R, y: H - 12, class: 'ax', 'text-anchor': 'end' }, '社会・ガバナンス →'));
    root.appendChild(svg('text', { x: L, y: 18, class: 'ax' }, '↑ 複数のエージェント・集団'));
    root.appendChild(svg('text', { x: 0, y: 0, class: 'ax', transform: `translate(20 ${H - B}) rotate(-90)` }, '単一のモデル'));

    const pts = shown.flatMap(t => t.people.map(m => ({ t, m, x: X(m.x), y: Y(m.y), hx: X(m.x), hy: Y(m.y) })));
    spread(pts, 2 * r + .8, [L + r, T + r, W - R - r, H - B - r]);
    pts.forEach(p => {
      const g = svg('g', { class: 'pt', tabindex: 0, role: 'img', 'aria-label': `${p.t.label}、${p.m.name}。${p.m.areas.map(a => AREA[a]).join('、')}` });
      g.appendChild(svg('circle', { cx: p.x, cy: p.y, r: r + 1.5, class: 'hit' }));
      const dot = svg('circle', { cx: p.x, cy: p.y, r, class: 'person' }); dot.style.fill = color(p.t); g.appendChild(dot);
      g.appendChild(svg('circle', { cx: p.x, cy: p.y, r: r + 2, class: 'halo' }));
      const show = () => {
        const b = $('peopleTip'); b.textContent = ''; b.appendChild(el('b', null, `${p.m.name}（${p.t.label}）`));
        b.append(p.m.areas.map(a => AREA[a]).join('・')); b.appendChild(el('div', 'meta', '参加を確認できた回：' + p.m.terms.join('、'))); b.hidden = false;
        b.style.left = Math.max(4, Math.min(W - b.offsetWidth - 4, p.x + 14)) + 'px';
        b.style.top = (p.y - b.offsetHeight - 14 > 0 ? p.y - b.offsetHeight - 14 : p.y + 16) + 'px';
      };
      const hide = () => { $('peopleTip').hidden = true; };
      g.addEventListener('pointerenter', show); g.addEventListener('focus', show); g.addEventListener('pointerleave', hide); g.addEventListener('blur', hide);
      root.appendChild(g);
    });

    const top = svg('g', { 'pointer-events': 'none' }), cs = shown.map(t => ({ t, x: X(t.center.x), y: Y(t.center.y) }));
    if (cs.length <= SLOTS) cs.forEach(c => { const e = svg('ellipse', Object.assign(ellipse(pts.filter(p => p.t === c.t), c.x, c.y), { class: 'spread' })); e.style.stroke = color(c.t); top.appendChild(e); });
    cs.slice(1).forEach((c, i) => top.appendChild(svg('line', { x1: cs[i].x, y1: cs[i].y, x2: c.x, y2: c.y, class: 'centerPath' })));
    cs.forEach(c => { const o = svg('circle', { cx: c.x, cy: c.y, r: cs.length > 5 ? 6 : 8, class: 'center' }); o.style.fill = color(c.t); top.appendChild(o); });
    // 回の名前は左上の空いた所に時間順で並べる
    const fs = narrow ? 11 : 13, step = fs * 1.5, lx = L + (narrow ? 6 : 40), ly = T + step;
    cs.forEach((c, i) => {
      const y = ly + i * step;
      const k = svg('circle', { cx: lx - 8, cy: y - fs * .35, r: 4 }); k.style.fill = color(c.t); top.appendChild(k);
      top.appendChild(svg('text', { x: lx, y, 'font-size': fs, class: 'centerName' }, c.t.label));
    });
    root.appendChild(top);
    $('people').replaceChildren(root); $('peopleTip').hidden = true;
    $('peopleNote').textContent = shown.map(t => `${t.label}は${t.people.length}人${t.coverage === 'partial' ? `（公式${t.stated}人のうち確認できた人）` : ''}`).join('、') + 'です。'
      + (shown.some(t => t.mentors > t.people.length) ? '研究領域を2軸に置けない人は載せていません。' : '');
  }
  function peopleSection(d) {
    const attended = {};
    d.terms.forEach(t => t.roster.forEach(s => (attended[s] = attended[s] || []).push(t.label)));
    d.terms.forEach(t => { t.people = t.roster.map(s => Object.assign({ terms: attended[s] }, d.people[s])).filter(m => m.x != null); });
    // 3回までは見分けやすい3色を、選んでいる間は同じ回に同じ色で使う。4回以上は、古い回から新しい回への色の移り変わりで示す
    const on = new Set(DEFAULT), slots = [...DEFAULT];
    const color = t => on.size > SLOTS ? `var(--term-${d.terms.indexOf(t)})` : `var(--slot-${slots.indexOf(t.code)})`;
    function assign() {
      for (let i = 0; i < SLOTS; i++) if (!on.has(slots[i])) slots[i] = null;
      if (on.size <= SLOTS) on.forEach(c => { if (!slots.includes(c)) slots[slots.indexOf(null)] = c; });
    }
    const buttons = d.terms.map(t => {
      const b = el('button'); b.type = 'button'; b.append(el('span', 'key'), t.label);
      b.addEventListener('click', () => { if (!on.has(t.code)) on.add(t.code); else if (on.size > 1) on.delete(t.code); update(); });
      $('overlayChips').appendChild(b); return b;
    });
    const set = codes => { on.clear(); codes.forEach(c => on.add(c)); update(); };
    $('overlayAll').addEventListener('click', () => set(d.terms.map(t => t.code)));
    $('overlayDefault').addEventListener('click', () => { DEFAULT.forEach((c, i) => { slots[i] = c; }); set(DEFAULT); });
    function update() {
      assign();
      buttons.forEach((b, i) => { const t = d.terms[i], sel = on.has(t.code); b.setAttribute('aria-pressed', String(sel)); b.firstChild.style.background = sel ? color(t) : 'var(--line)'; });
      drawPeople(d.terms.filter(t => on.has(t.code)), color);
    }
    update();
    return update;
  }

  function drawPath(terms) {
    const W = Math.max(320, Math.round($('path').clientWidth || 940)), narrow = W < 700, H = narrow ? 360 : 420;
    const L = 40, R = 16, T = 30, B = 46, X0 = .15, X1 = .5, Y0 = .3, Y1 = .5;
    const X = v => L + (v - X0) / (X1 - X0) * (W - L - R), Y = v => H - B - (v - Y0) / (Y1 - Y0) * (H - T - B);
    const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'group', 'aria-label': '回ごとの話題の重心。数字は下の「回ごとの数字を見る」の表にもあります。' });
    [.2, .3, .4, .5].forEach(v => {
      root.appendChild(svg('line', { x1: X(v), x2: X(v), y1: T, y2: H - B, class: 'grid' }));
      root.appendChild(svg('text', { x: X(v), y: H - B + 15, class: 'ax', 'text-anchor': v === .5 ? 'end' : 'middle' }, v.toFixed(1)));
    });
    [.3, .4, .5].forEach(v => {
      root.appendChild(svg('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: 'grid' }));
      root.appendChild(svg('text', { x: L - 6, y: Y(v) + 4, class: 'ax', 'text-anchor': 'end' }, v.toFixed(1)));
    });
    root.appendChild(svg('text', { x: L, y: H - 10, class: 'ax' }, '← モデルの内部・理論'));
    root.appendChild(svg('text', { x: W - R, y: H - 10, class: 'ax', 'text-anchor': 'end' }, '社会・ガバナンス →'));
    root.appendChild(svg('text', { x: L, y: 18, class: 'ax' }, '↑ 複数のエージェント・集団'));
    const pts = terms.map(t => ({ t, x: X(t.center.x), y: Y(t.center.y) }));
    pts.slice(1).forEach((p, i) => root.appendChild(svg('line', { x1: pts[i].x, y1: pts[i].y, x2: p.x, y2: p.y, class: 'step' + (solid(p.t) && solid(pts[i].t) ? '' : ' weak') })));

    // 名前は、点・ほかの名前と重ならない位置に置く
    const fs = narrow ? 11.5 : 13, boxes = pts.map(p => [p.x - 8, p.y - 8, p.x + 8, p.y + 8]);
    const crosses = b => pts.slice(1).reduce((n, p, i) => {
      for (let k = 0; k <= 40; k++) { const x = pts[i].x + (p.x - pts[i].x) * k / 40, y = pts[i].y + (p.y - pts[i].y) * k / 40; if (x > b[0] && x < b[2] && y > b[1] && y < b[3]) return n + 1; }
      return n;
    }, 0);
    pts.forEach(p => {
      const last = p.t === terms[terms.length - 1], w = fs * 3.4, cand = [];
      [0, 8, 18].forEach(o => [[1, 0], [0, -1], [0, 1], [-1, 0], [1, -1], [-1, -1], [1, 1], [-1, 1]].forEach(([sx, sy]) => {
        const cx = p.x + sx * (12 + o), cy = p.y + sy * (17 + o), x0 = sx > 0 ? cx : sx < 0 ? cx - w : cx - w / 2;
        const b = [x0, cy - fs * .6, x0 + w, cy + fs * .6];
        if (b[0] > L && b[2] < W - 2 && b[1] > T - 6 && b[3] < H - B && boxes.every(q => b[2] < q[0] || b[0] > q[2] || b[3] < q[1] || b[1] > q[3])) cand.push([crosses(b) * 6 + o, b]);
      }));
      cand.sort((a, b) => a[0] - b[0]);
      if (!cand.length) return;
      const b = cand[0][1]; boxes.push(b);
      root.appendChild(svg('text', { x: (b[0] + b[2]) / 2, y: b[3] - fs * .22, 'font-size': fs, 'text-anchor': 'middle', 'font-weight': last ? 700 : 400 }, p.t.label));
    });
    pts.forEach(p => {
      const c = p.t.center, g = svg('g', { class: 'pt', tabindex: 0, role: 'img', 'aria-label': `${p.t.label}、${roster(p.t)}。右への位置${c.x.toFixed(2)}、上への位置${c.y.toFixed(2)}` });
      g.appendChild(svg('circle', { cx: p.x, cy: p.y, r: 14, class: 'hit' }));
      g.appendChild(svg('circle', { cx: p.x, cy: p.y, r: 6, class: 'mean' + (solid(p.t) ? '' : ' open') }));
      g.appendChild(svg('circle', { cx: p.x, cy: p.y, r: 10, class: 'halo' }));
      const show = () => {
        const t = $('pathTip'); t.textContent = ''; t.appendChild(el('b', null, `${p.t.label}　${roster(p.t)}`));
        t.append(`右 ${c.x.toFixed(2)}（±${c.x_half90.toFixed(2)}）、上 ${c.y.toFixed(2)}（±${c.y_half90.toFixed(2)}）`); t.hidden = false;
        t.style.left = Math.max(4, Math.min(W - t.offsetWidth - 4, p.x + 14)) + 'px';
        t.style.top = (p.y - t.offsetHeight - 14 > 0 ? p.y - t.offsetHeight - 14 : p.y + 16) + 'px';
      };
      const hide = () => { $('pathTip').hidden = true; };
      g.addEventListener('pointerenter', show); g.addEventListener('focus', show); g.addEventListener('pointerleave', hide); g.addEventListener('blur', hide);
      root.appendChild(g);
    });
    $('path').replaceChildren(root); $('pathTip').hidden = true;
  }

  // 棒の高さは、全部の図で同じ目盛り（0〜65%）
  function columns(rows, name) {
    const box = el('div', 'cols');
    rows.forEach((r, i) => {
      const c = el('div', 'col' + (r.weak ? ' weak' : '')); c.title = `${r.title}：${Math.round(r.v)}%`;
      const track = el('div', 'colbar'), bar = el('i'); bar.style.height = r.v / 65 * 100 + '%';
      if (i === 0 || i === rows.length - 1 || r.mark) { const n = el('span', null, `${Math.round(r.v)}%`); n.style.bottom = r.v / 65 * 100 + '%'; track.appendChild(n); }
      track.appendChild(bar); c.append(track, el('small', null, r.tick)); box.appendChild(c);
    });
    box.setAttribute('role', 'img');
    box.setAttribute('aria-label', name + '。' + rows.map(r => `${r.title} ${Math.round(r.v)}%`).join('、'));
    return box;
  }

  function table(d) {
    const t = $('trendTable'), head = el('tr'), body = el('tbody'), th = el('thead');
    ['回', '名簿', '確認できた人', 'うち領域が推定', '右への位置', '上への位置', '実証の割合', '実証だけの右', ...d.groups.map(g => g.label), 'AI福祉の人'].forEach((x, i) => { const h = el('th', i > 1 ? 'n' : null, x); h.scope = 'col'; head.appendChild(h); });
    d.terms.forEach(r => {
      const tr = el('tr'), h = el('th', null, r.label); h.scope = 'row'; tr.appendChild(h);
      tr.appendChild(el('td', null, COVERAGE[r.coverage] + (r.coverage === 'partial' ? `（公式${r.stated}人）` : '')));
      [r.mentors, r.estimated || '–', `${r.center.x.toFixed(2)} ±${r.center.x_half90.toFixed(2)}`, `${r.center.y.toFixed(2)} ±${r.center.y_half90.toFixed(2)}`,
        `${Math.round(100 * r.empirical.n / r.mentors)}%`, r.empirical.center.x.toFixed(2), ...d.groups.map(g => `${Math.round(r.share[g.key])}%`), r.welfare.length || '–']
        .forEach(v => tr.appendChild(el('td', 'n', v)));
      body.appendChild(tr);
    });
    th.appendChild(head);
    t.append(th, body);
  }

  function start(d) {
    d.groups.forEach(g => {
      const p = el('div', 'panel'); p.appendChild(el('h4', null, g.label));
      p.appendChild(el('div', 'meta', 'メンター（回ごと）'));
      p.appendChild(columns(d.terms.map(t => ({ v: t.share[g.key], title: t.label, tick: t.label.slice(0, 1) + t.label.slice(3), weak: !solid(t), mark: t.code === 'S26' })), g.label + 'のメンターの割合'));
      p.appendChild(el('div', 'meta', '論文（年ごと）'));
      p.appendChild(columns(d.papers.map(y => ({ v: y.share[g.key], title: `${y.year}年（${y.n}件）`, tick: String(y.year), mark: true })), g.label + 'の論文の割合'));
      $('panels').appendChild(p);
    });
    table(d); drawPath(d.terms);
    const redraw = peopleSection(d);
    let last = $('path').clientWidth;
    window.addEventListener('resize', () => { if ($('path').clientWidth !== last) { last = $('path').clientWidth; drawPath(d.terms); redraw(); } });
  }

  fetch('data/mats_history.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(start).then(() => requestAnimationFrame(() => {
    const e = location.hash && $(decodeURIComponent(location.hash.slice(1))); if (e) e.scrollIntoView();
  }))
    .catch(e => { console.error(e); $('path').appendChild(el('p', 'empty', '推移のデータを読み込めませんでした。時間をおいて開き直してください。')); });
})();
