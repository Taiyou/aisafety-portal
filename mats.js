/* MATSの分析ページ。依存なし。データは data/mats_summer2027.json（夏2027）、mats_streams_past.json（夏2026〜冬2027）、mats_history.json（それ以前のメンター）。文字列は textContent でだけ入れる。 */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const NS = 'http://www.w3.org/2000/svg';
  const THEMES = [['welfare', 'AI福祉・幸福'], ['values', '価値バイアス・多元性'], ['multiagent', 'マルチエージェント'], ['reward', '報酬・選好']];
  // 「報酬・選好」の内訳。themes.reward.kinds に入る
  const KINDS = [['human', '人の選好・価値', '人が何を望むかを引き出し、まとめ、AIに学ばせる研究と、AIが人の選好に与える影響の研究です。'],
    ['reward', '報酬の設計と抜け穴', '訓練の目標になる報酬や報酬モデルの作り方、報酬ハッキングの検出と予防です。'],
    ['model', 'モデル自身の選好・目標', '訓練の結果、モデルにどんな選好、価値、目標が宿るかを調べる研究です。']];
  const TRACK = { 'Empirical': '実証', 'Theory': '理論', 'Strategy and Forecasting': '戦略・予測', 'Policy and Governance': '政策・ガバナンス',
    'Systems Security': 'システムセキュリティ', 'Biosecurity': 'バイオセキュリティ' };
  const TRACK_ALL = Object.assign({ 'Founding and Field-Building': '創業・分野形成' }, TRACK);
  const AREA = { 'AI Control and Monitoring': 'AIの制御・監視', 'Capability and Propensity Evaluations': '能力・性向の評価', 'Misalignment Science': 'ミスアライメント科学',
    'Alignment Training Methods': 'アライメント訓練', 'Interpretability': '解釈可能性', 'AI Welfare': 'AI福祉', 'Adversarial Robustness and Safeguards': '頑健性・防御',
    'AI Systems Security': 'AIシステムのセキュリティ', 'Policy and Governance': '政策・ガバナンス', 'Technical AI Governance': '技術的ガバナンス', 'Forecasting and Strategy': '予測・戦略',
    'Structural Risk and Societal Dynamics': '構造的リスク・社会', 'Biosecurity': 'バイオセキュリティ', 'Agent Foundations': 'エージェント基礎', 'Theoretical Alignment and Formal Methods': '理論・形式手法' };
  const areaName = a => AREA[a] || TRACK_ALL[a] || a;
  const BASE = 'https://www.matsprogram.org/';

  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function link(text, href) { const a = el('a', null, text); if (/^https:\/\//.test(href)) { a.href = href; a.target = '_blank'; a.rel = 'noopener'; } return a; }
  function svg(tag, attrs, text) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; return e; }
  function joinNodes(box, nodes, sep) { nodes.forEach((n, i) => { if (i) box.append(sep); box.append(n); }); }
  function option(sel, v, t) { const o = el('option', null, t); o.value = v; sel.appendChild(o); }
  const date = s => { const m = s.split('-'); return `${+m[0]}年${+m[1]}月${+m[2]}日`; };
  const short = s => s.name.replace(/\s*\(.*\)$/, '').replace(/ AI Research – Empirical$/, '（実証）').replace(/^CMEP: /, '').replace(/^Foundations of Cooperative AI Lab$/, 'FOCAL')
    .replace(/^Collective Decision Laboratory$/, 'Collective Decision Lab').replace('Jeff Sebo and Charles Beasley', 'Sebo & Beasley');

  // 回 → 地図の点。ストリームの一覧が残っていない回は、メンター1人を1点にする
  function termPoints(data, past, history) {
    const current = new Map(data.mentors.map(m => [m.slug, m]));
    return history.terms.map(t => {
      if (t.code === 'S27') return { code: t.code, label: t.label, points: data.streams.map(s => Object.assign({}, s, { mentors: s.mentors.map(k => current.get(k)) })) };
      const points = past.streams.filter(s => s.term === t.code);
      if (points.length) return { code: t.code, label: t.label, points };
      const people = t.roster.map(slug => Object.assign({ slug }, history.people[slug])).filter(m => m.x != null);
      return { code: t.code, label: t.label, missing: t.roster.length - people.length, stated: t.coverage === 'partial' ? t.stated : 0, byMentor: true, points: people.map(m => ({
        slug: m.slug, name: m.name, tracks: [], mentors: [m], x: m.x, y: m.y, summary: '研究領域：' + m.areas.map(areaName).join('・'), isMentor: true,
        themes: Object.assign(m.areas.includes('AI Welfare') ? { welfare: { level: 'core', reason: '研究領域に AI Welfare を挙げる' } } : {}, past.mentor_themes[m.slug]),
      })) };
    });
  }

  function start([data, past, history, unverified]) {
    const { streams, mentors, meta } = data;
    const terms = termPoints(data, past, history);
    let term = terms[terms.length - 1];
    const byMentor = new Map(mentors.map(m => [m.slug, m]));
    const streamOf = new Map(); streams.forEach(s => s.mentors.forEach(m => streamOf.set(m, s)));
    const themeOf = s => THEMES.filter(([k]) => s.themes[k]);

    $('asof').textContent = `${date(meta.retrieved_on)}時点で ${streams.length} ストリーム、メンター ${mentors.length} 人が載っています。`;

    const mentorLine = s => {
      const box = el('span');
      joinNodes(box, s.mentors.map(k => {
        const m = typeof k === 'string' ? byMentor.get(k) : k, x = el('span');
        x.append(m.slug.startsWith('old:') ? m.name : link(m.name, `${BASE}mentor/${m.slug}`), m.affiliation ? `（${m.affiliation}）` : ''); return x;
      }), '、');
      return box;
    };
    const counts = Object.keys(AREA).map(a => [a, mentors.filter(m => m.areas.includes(a)).length]).sort((a, b) => b[1] - a[1]);   // 研究領域ごとの人数（多い順）

    const kindNames = s => KINDS.filter(([k]) => s.themes.reward.kinds.includes(k)).map(([, t]) => t).join('、');
    const coreFirst = k => (a, b) => (a.themes[k].level === 'core' ? 0 : 1) - (b.themes[k].level === 'core' ? 0 : 1);
    const levelBadge = t => el('span', 'badge' + (t.level === 'core' ? ' core' : ''), t.level === 'core' ? '主題・柱' : '一部で関わる');

    // ページは分かれているので、そのページに置き場所がある節だけを描く
    if ($('map')) mapSection();
    if ($('themes')) themeSection();
    if ($('areas')) areaSection();
    if ($('ffCommunity')) communitySection();
    if ($('mentors')) mentorSection();

    // ---- 地図 ----
    function mapSection() {
      let theme = '', selected = null;
      const carried = streams.filter(s => s.position === 'carried').length;
      $('posnote').textContent = `${carried} ストリームはメンターごとに付けた12月17日の値を引き継ぎ、残る ${streams.length - carried} は募集文を読んで今回付けました。`;
      const chips = $('themeChips');
      const press = (box, i) => box.querySelectorAll('button').forEach((x, n) => x.setAttribute('aria-pressed', String(n === i)));
      [['', `${THEMES.length}テーマすべて`]].concat(THEMES).forEach(([k, t]) => {
        const b = el('button'); b.type = 'button'; b.setAttribute('aria-pressed', String(k === theme));
        if (k) b.appendChild(el('span', 'key k-' + k));
        b.append(t);
        b.addEventListener('click', () => { setTheme(k); draw(); });
        chips.appendChild(b);
      });
      terms.forEach(t => {
        const b = el('button', null, t.label); b.type = 'button'; b.setAttribute('aria-pressed', String(t === term));
        b.addEventListener('click', () => { pickTerm(t); draw(); });
        $('termChips').appendChild(b);
      });
      function setTheme(k) { theme = k; press(chips, THEMES.findIndex(([x]) => x === k) + 1); }
      function pickTerm(t) { term = t; selected = null; $('detail').textContent = ''; press($('termChips'), terms.indexOf(t)); setTerm(); }
      function setTerm() {
        const sel = $('mapTrack'), used = Object.keys(TRACK_ALL).filter(k => term.points.some(p => p.tracks.includes(k)));
        const keep = used.includes(sel.value) ? sel.value : '';
        sel.textContent = ''; option(sel, '', 'すべて'); used.forEach(k => option(sel, k, TRACK_ALL[k])); sel.value = keep; sel.disabled = !used.length;
        const n = k => term.points.filter(p => p.themes[k] && p.themes[k].level === 'core').length;
        $('termNote').textContent = term.byMentor
          ? `${term.label}：この回はストリームの一覧が公式ページに残っていないので、メンター${term.points.length}人を1人1点で示しています${term.stated ? `（公式の人数は${term.stated}人）` : ''}。${term.missing ? `研究領域が分からない${term.missing}人は載せていません。` : ''}`
          : `${term.label}：${term.points.length}ストリーム。主題か柱の1つにしているのは、AI福祉・幸福が${n('welfare')}、価値バイアス・多元性が${n('values')}、マルチエージェントが${n('multiagent')}、報酬・選好が${n('reward')}です。`;
      }
      setTerm();
      $('mapTrack').addEventListener('change', draw);

      function color(s) {
        const keys = themeOf(s).map(([k]) => k);
        if (theme) return keys.includes(theme) ? theme : '';
        return keys.find(k => s.themes[k].level === 'core') || keys[0] || '';
      }
      function draw() {
        const W = Math.max(320, Math.round($('map').clientWidth || 940)), narrow = W < 700, H = narrow ? 460 : 600;
        const L = 34, R = 14, Tp = 30, B = 34, r = narrow ? 6 : 7;
        const X = v => L + r + v * (W - L - R - 2 * r), Y = v => H - B - r - v * (H - Tp - B - 2 * r);
        const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'group', 'aria-label': `${term.label}の${term.byMentor ? 'メンター' : 'ストリーム'}の位置の散布図` });
        root.appendChild(svg('line', { x1: X(.5), x2: X(.5), y1: Tp, y2: H - B, class: 'grid' }));
        root.appendChild(svg('line', { x1: L, x2: W - R, y1: Y(.5), y2: Y(.5), class: 'grid' }));
        root.appendChild(svg('text', { x: L, y: H - 12, class: 'ax' }, '← モデルの内部・理論'));
        root.appendChild(svg('text', { x: W - R, y: H - 12, class: 'ax', 'text-anchor': 'end' }, '社会・ガバナンス →'));
        root.appendChild(svg('text', { x: L, y: 18, class: 'ax' }, '↑ 複数のエージェント・集団'));
        root.appendChild(svg('text', { x: 0, y: 0, class: 'ax', transform: `translate(20 ${H - B}) rotate(-90)` }, '単一のモデル'));

        const tr = $('mapTrack').value;
        const pts = term.points.map(s => ({ s, k: color(s), x: X(s.x), y: Y(s.y), hx: X(s.x), hy: Y(s.y), dim: !!tr && !s.tracks.includes(tr) }));
        const gap = 2 * r + 3;
        for (let it = 0; it < 200; it++) {
          for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
            const a = pts[i], b = pts[j]; let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
            if (d >= gap) continue;
            if (d < .01) { const t = (i * 7 + j * 13) % 6.28; dx = Math.cos(t); dy = Math.sin(t); d = 1; }
            const m = (gap - Math.min(d, gap)) / 2; a.x -= dx / d * m; a.y -= dy / d * m; b.x += dx / d * m; b.y += dy / d * m;
          }
          pts.forEach(p => { p.x += (p.hx - p.x) * .02; p.y += (p.hy - p.y) * .02;
            p.x = Math.min(W - R - r, Math.max(L + r, p.x)); p.y = Math.min(H - B - r, Math.max(Tp + r, p.y)); });
        }
        // 名前は強調した点だけ。ほかの点や名前と重ならない位置を選ぶ
        const fs = narrow ? 11 : 12.5, boxes = pts.map(p => [p.x - r - 1, p.y - r - 1, p.x + r + 1, p.y + r + 1]);
        const width = t => Array.from(t).reduce((n, c) => n + (c.charCodeAt(0) > 255 ? 1 : .62), 0) * fs;
        const labels = [];
        pts.filter(p => p.k && !p.dim).sort((a, b) => (a.s.themes[a.k].level > b.s.themes[b.k].level ? 1 : -1)).forEach(p => {
          const t = short(p.s), w = width(t), cand = [];
          [0, 12, 24, 38].forEach(o => [[1, 0], [-1, 0], [1, -1], [1, 1], [-1, -1], [-1, 1], [0, -1], [0, 1]].forEach(([sx, sy]) => {
            const cx = p.x + sx * (r + 4 + (sy ? o * .5 : o)), cy = p.y + sy * (r + 6 + o);
            const x0 = sx > 0 ? cx : sx < 0 ? cx - w : cx - w / 2;
            cand.push([x0, cy - fs * .55, x0 + w, cy + fs * .55, o]);
          }));
          const ok = cand.find(b => b[0] > L && b[2] < W - 4 && b[1] > Tp - 6 && b[3] < H - B &&
            boxes.every(q => b[2] < q[0] || b[0] > q[2] || b[3] < q[1] || b[1] > q[3]));
          if (ok) { boxes.push(ok); labels.push([p, ok, t]); }
        });
        labels.filter(([, b]) => b[4] > 0).forEach(([p, b]) => {
          root.appendChild(svg('line', { x1: p.x, y1: p.y, x2: Math.min(b[2], Math.max(b[0], p.x)), y2: Math.min(b[3] - 2, Math.max(b[1] + 2, p.y)), class: 'leader' }));
        });
        pts.sort((a, b) => (a.k ? 1 : 0) - (b.k ? 1 : 0)).forEach(p => {
          const g = svg('g', { class: 'pt' + (p.dim ? ' dim' : '') + (selected === p.s ? ' sel' : ''), tabindex: p.dim ? -1 : 0, role: 'button',
            'aria-label': `${p.s.name}。${themeOf(p.s).map(([, t]) => t).join('、') || 'どのテーマにも入らない'}` });
          const core = p.k && p.s.themes[p.k].level === 'core', c = p.k ? `var(--t-${p.k})` : 'var(--dot)';
          g.appendChild(svg('circle', { cx: p.x, cy: p.y, r: 12, class: 'hit' }));
          const dot = svg('circle', { cx: p.x, cy: p.y, r: p.k && !core ? r - 1 : p.k ? r : r - 2 });
          dot.style.fill = p.k && !core ? 'var(--card)' : c; dot.style.stroke = c; dot.style.strokeWidth = p.k && !core ? 2.5 : 0;
          g.appendChild(dot);
          // 別のテーマでも主題のものは、中心にそのテーマの色を置く
          const other = !theme && core && THEMES.find(([k]) => k !== p.k && p.s.themes[k] && p.s.themes[k].level === 'core');
          if (other) { const o = svg('circle', { cx: p.x, cy: p.y, r: r * .5 }); o.style.fill = `var(--t-${other[0]})`; o.style.stroke = 'var(--card)'; g.appendChild(o); }
          g.appendChild(svg('circle', { cx: p.x, cy: p.y, r: r + 3, class: 'halo' }));
          const pick = () => { selected = p.s; root.querySelectorAll('.sel').forEach(x => x.classList.remove('sel')); g.classList.add('sel'); detail(p.s); };
          g.addEventListener('click', pick);
          g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
          const show = () => tip(p, W); const hide = () => { $('tip').hidden = true; };
          g.addEventListener('pointerenter', show); g.addEventListener('focus', show); g.addEventListener('pointerleave', hide); g.addEventListener('blur', hide);
          root.appendChild(g);
        });
        labels.forEach(([, b, t]) => root.appendChild(svg('text', { x: b[0], y: b[3] - fs * .2, 'font-size': fs, 'pointer-events': 'none' }, t)));
        $('map').replaceChildren(root); $('tip').hidden = true;
      }
      function tip(p, W) {
        const t = $('tip'); t.textContent = '';
        t.appendChild(el('b', null, p.s.name)); t.append(p.s.summary); t.hidden = false;
        t.style.left = Math.max(4, Math.min(W - t.offsetWidth - 4, p.x + 14)) + 'px';
        t.style.top = (p.y - t.offsetHeight - 14 > 0 ? p.y - t.offsetHeight - 14 : p.y + 16) + 'px';
      }
      function detail(s) {
        const d = $('detail'); d.textContent = '';
        const h = el('p'); const b = el('strong'); b.append(s.isMentor ? s.name : link(s.name, `${BASE}stream/${s.slug}`)); h.appendChild(b); d.appendChild(h);
        d.appendChild(el('p', null, s.summary));
        const m = el('p', 'meta', s.tracks.length ? s.tracks.map(t => TRACK_ALL[t]).join('・') + (s.mentors.length ? '｜' : '') : ''); m.appendChild(mentorLine(s)); d.appendChild(m);
        themeOf(s).forEach(([k, t]) => { const p = el('p'); p.append(el('span', 'key k-' + k), ` ${t}${k === 'reward' ? `（${kindNames(s)}）` : ''}：${s.themes[k].reason}`); d.appendChild(p); });
      }

      // 報酬・選好の内訳ごとの一覧（夏2027）。「地図で見る」で上の地図のその点を選ぶ
      KINDS.forEach(([kind, title, about]) => {
        const list = streams.filter(s => s.themes.reward && s.themes.reward.kinds.includes(kind)).sort(coreFirst('reward')), ul = el('ul', 'items');
        $('rewardKinds').append(el('h3', null, `${title}（${list.length}）`), el('p', null, about), ul);
        list.forEach(s => {
          const li = el('li', 'item'), h = el('h3'), m = el('div', 'meta'), b = el('button', 'onMap', '地図で見る'); b.type = 'button';
          b.setAttribute('aria-label', `${s.name}を地図で見る`);
          b.addEventListener('click', () => {
            const last = terms[terms.length - 1]; pickTerm(last); setTheme('reward'); $('mapTrack').value = '';
            selected = last.points.find(p => p.slug === s.slug); draw(); detail(selected); $('themeChips').scrollIntoView();
          });
          h.append(link(s.name, `${BASE}stream/${s.slug}`)); m.append(levelBadge(s.themes.reward), mentorLine(s));
          const also = THEMES.filter(([k]) => k !== 'reward' && s.themes[k]).map(([, t]) => t);
          li.append(h, m, el('p', 'why', s.themes.reward.reason + '。')); if (also.length) li.appendChild(el('div', 'meta', 'ほかのテーマ：' + also.join('、')));
          li.appendChild(b); ul.appendChild(li);
        });
      });

      draw();
      let last = $('map').clientWidth;
      window.addEventListener('resize', () => { if ($('map').clientWidth !== last) { last = $('map').clientWidth; draw(); } });
    }

    // ---- テーマ別 ----
    function themeSection() {
      THEMES.forEach(([k, t]) => {
        const h = el('h3', 'themeHead'); h.id = 'theme-' + k; h.append(el('span', 'key k-' + k), t); $('themes').appendChild(h);
        if (k === 'welfare') $('themes').appendChild(el('p', null, '冬2027まで続けてメンターだった Anthropic の Kyle Fish と Sam Bowman（どちらも研究領域に AI Welfare を挙げる）は、夏2027の一覧にはまだ載っていません。'));
        if (k === 'reward') {
          const p = el('p', null, '報酬モデル、報酬ハッキング、人やモデルの選好など、価値システムを扱うストリームです。内訳ごとの一覧は、'), a = el('a', null, 'ストリームの位置のページ');
          a.href = 'mats-map.html#h-reward'; p.append(a, 'にあります。'); $('themes').appendChild(p);
        }
        const ul = el('ul', 'items');
        streams.filter(s => s.themes[k]).sort(coreFirst(k)).forEach(s => {
          const li = el('li', 'item');
          const h3 = el('h3'); h3.appendChild(link(s.name, `${BASE}stream/${s.slug}`)); li.appendChild(h3);
          const m = el('div', 'meta'); m.append(levelBadge(s.themes[k]), s.tracks.map(x => TRACK[x]).join('・') + '｜', mentorLine(s)); li.appendChild(m);
          if (k === 'reward') li.appendChild(el('div', 'meta', '内訳：' + kindNames(s)));
          li.appendChild(el('p', 'why', s.themes[k].reason + '。'));
          ul.appendChild(li);
        });
        $('themes').appendChild(ul);
      });
      const mx = $('matrix'), hr = el('tr'); hr.appendChild(el('th', null, 'テーマ'));
      Object.values(TRACK).forEach(t => hr.appendChild(el('th', 'n', t)));
      const th = el('thead'); th.appendChild(hr); mx.appendChild(th); const tb = el('tbody');
      THEMES.forEach(([k, t]) => {
        const row = el('tr'); const h = el('th', null, t); h.scope = 'row'; row.appendChild(h);
        Object.keys(TRACK).forEach(tr => {
          const n = lv => streams.filter(s => s.themes[k] && s.themes[k].level === lv && s.tracks.includes(tr)).length, c = n('core'), q = n('near');
          row.appendChild(el('td', 'n', c || q ? `${c}${q ? ` ＋${q}` : ''}` : '–'));
        });
        tb.appendChild(row);
      });
      mx.appendChild(tb);

    }

    // ---- コミュニティビルダー ----
    function communitySection() {
      data.field_building.forEach(f => {
        const li = el('li', 'item'), h = el('h3');
        if (f.stream) h.appendChild(link(f.name, f.stream)); else if (/ \/ /.test(f.name)) h.textContent = f.name; else h.appendChild(link(f.name, `${BASE}mentor/${f.slug}`));
        li.appendChild(h);
        li.appendChild(el('div', 'meta', `${f.org}（${f.role}）｜${f.cohorts.join('・')}`));
        li.appendChild(el('p', 'why', f.note + '。'));
        $(f.kind === 'community' ? 'ffCommunity' : 'ffFounding').appendChild(li);
      });

    }

    // ---- 研究領域 ----
    function areaSection() {
      counts.forEach(([a, n]) => {
        const row = el('div', 'bar' + (a === 'AI Welfare' ? ' on' : '')); row.title = a;
        const w = el('span'), i = el('i'); i.style.width = n / counts[0][1] * 100 + '%'; w.appendChild(i);
        row.append(el('span', null, AREA[a]), w, el('span', 'n', n)); $('areas').appendChild(row);
      });

    }

    // ---- メンター一覧 ----
    function mentorSection() {
      const added = mentors.filter(m => m.new_since_1217).length, late = mentors.filter(m => m.added_since_1221).length;
      $('diff').textContent = `夏2027は、前回の一覧（${date(meta.previous_snapshot.date)}、${meta.previous_snapshot.mentors}人）から${added}人が増え、${meta.previous_snapshot.removed.map(r => r.name).join('、')}は見当たらなくなりました。${late ? `このうち${late}人は、${date(meta.update_from.date)}より後に加わった人です。` : ''}`;
      Object.keys(TRACK_ALL).forEach(t => option($('fTrack'), t, TRACK_ALL[t]));
      counts.forEach(([a]) => option($('fArea'), a, AREA[a]));
      THEMES.forEach(([k, t]) => option($('fTheme'), k, t));
      option($('fArea'), 'Founding and Field-Building', TRACK_ALL['Founding and Field-Building']);
      const roles = new Map(mentors.map(m => [m.slug, m.role]));
      // 全部の回のメンター。entries は、参加した回と、その回のストリーム（分かるものだけ）
      const everyone = new Map();
      history.terms.forEach((t, i) => t.roster.forEach(slug => {
        if (!everyone.has(slug)) everyone.set(slug, Object.assign({ slug, entries: [] }, history.people[slug]));
        const points = terms[i].points.filter(p => p.mentors.some(m => m.slug === slug));
        everyone.get(slug).entries.push({ term: t, points: points.length ? points : [null] });
      }));
      const sorted = [...everyone.values()].sort((a, b) => a.name.localeCompare(b.name));
      const yearOf = t => t.label.slice(1), years = [...new Set(history.terms.map(yearOf))].reverse();
      let pick = history.terms[history.terms.length - 1].code;   // 回のコード、「2026」のような年、または all
      const period = () => history.terms.filter(t => pick === 'all' || pick === t.code || pick === yearOf(t)).reverse();   // 新しい回から
      const pickButtons = [];
      function pickButton(box, key, text) {
        const b = el('button', null, text); b.type = 'button';
        b.addEventListener('click', () => { pick = key; setPeriod(); list(); });
        pickButtons.push([key, b]); box.appendChild(b);
      }
      years.forEach(y => {
        const row = el('div', 'termRow'), ts = history.terms.filter(t => yearOf(t) === y);
        row.appendChild(el('span', 'year', y + '年'));
        ts.forEach(t => pickButton(row, t.code, t.label));
        if (ts.length > 1) pickButton(row, y, `${y}年の${ts.length}回`);
        $('termPicker').appendChild(row);
      });
      const allRow = el('div', 'termRow'); allRow.appendChild(el('span', 'year', '全体')); pickButton(allRow, 'all', `${history.terms.length}回すべて`); $('termPicker').appendChild(allRow);
      function setPeriod() {
        pickButtons.forEach(([k, b]) => b.setAttribute('aria-pressed', String(k === pick)));
        const partial = period().filter(t => t.coverage === 'partial');
        $('periodNote').textContent = partial.length ? `${partial.map(t => t.label).join('・')}は、公式の人数（${partial.map(t => t.stated + '人').join('・')}）の一部しか名簿を確認できていません。` : '';
      }
      // 1つの回での、1人分の項目
      function mentorItem({ m, points, themes, fresh }) {
        const li = el('li', 'item'), h = el('h3');
        h.append(m.slug.startsWith('old:') ? m.name : link(m.name, `${BASE}mentor/${m.slug}`)); li.appendChild(h);
        const a = el('div', 'meta'); if (fresh) a.appendChild(el('span', 'badge', '初参加')); if (m.estimated) a.appendChild(el('span', 'badge', '推定'));
        a.append(m.affiliation + (roles.get(m.slug) ? `（${roles.get(m.slug)}）` : '')); li.appendChild(a);
        li.appendChild(el('div', 'meta', [TRACK_ALL[m.track], m.areas.map(areaName).join('・')].filter(Boolean).join('｜')));
        li.appendChild(el('div', 'meta', '参加を確認できた回：' + m.entries.map(e => e.term.label).join('、')));
        if (themes.length) { const q = el('div', 'meta'); themes.forEach(([k, n]) => q.append(el('span', 'key k-' + k), n + '　')); li.appendChild(q); }
        points.filter(p => !p.isMentor).forEach(p => { const w = el('p', 'why'); w.append(link(p.name, `${BASE}stream/${p.slug}`), `　${p.summary}`); li.appendChild(w); });
        return li;
      }
      // 参加した回を公式ページで確かめられていない人。その回に並べるが、人数には入れない
      function unverifiedItem(m) {
        const li = el('li', 'item'), h = el('h3'); h.append(link(m.name, m.source)); li.appendChild(h);
        const a = el('div', 'meta'); a.append(el('span', 'badge', '回は未確認'), `${m.affiliation}（${m.role}）`); li.appendChild(a);
        li.appendChild(el('div', 'meta', '公式のメンターページはありますが、参加した回・トラック・研究領域の記載がありません。回は情報提供によるものです。'));
        li.appendChild(el('p', 'why', m.note + '。'));
        return li;
      }
      function group(title, items, open) {
        const d = el('details', 'termGroup'), ul = el('ul', 'items'); d.open = open; d.appendChild(el('summary', null, title));
        if (items.length) items.forEach(x => ul.appendChild(x)); else ul.appendChild(el('li', 'empty', '条件に合うメンターがいません。'));
        d.appendChild(ul); $('mentors').appendChild(d);
      }
      function list() {
        const t = $('fTheme').value, tr = $('fTrack').value, ar = $('fArea').value, nw = $('fNew').checked;
        const words = $('q').value.trim().toLowerCase().split(/\s+/).filter(Boolean), filtering = !!(t || tr || ar || nw || words.length);
        const groups = period().map(term => {
          const pool = sorted.filter(m => m.entries.some(e => e.term === term)).map(m => {
            const points = m.entries.find(e => e.term === term).points.filter(Boolean);
            // 担当するストリームのテーマで見る。AI福祉は本人の研究領域にも項目があるので、それも使う
            return { m, points, fresh: m.entries[0].term === term, themes: THEMES.filter(([k]) => (k === 'welfare' && m.areas.includes('AI Welfare')) || points.some(p => p.themes[k])) };
          });
          const shown = pool.filter(({ m, points, themes, fresh }) => {
            const hay = [m.name, m.affiliation, roles.get(m.slug) || '', m.areas.join(' '), m.areas.map(areaName).join(' '), ...points.filter(p => !p.isMentor).map(p => p.name + ' ' + p.summary)].join(' ').toLowerCase();
            return (!t || themes.some(([k]) => k === t)) && (!tr || m.track === tr || points.some(p => p.tracks.includes(tr))) && (!ar || m.areas.includes(ar)) && (!nw || fresh) && words.every(w => hay.includes(w));
          });
          const extra = unverified.mentors.filter(m => m.term === term.code && !(t || tr || ar || nw) && words.every(w => [m.name, m.name_ja, m.affiliation, m.role, m.note].join(' ').toLowerCase().includes(w)));
          return { term, pool, shown, extra };
        });
        const people = k => new Set(groups.flatMap(g => g[k].map(x => x.m.slug))).size;
        $('count').textContent = `${people('shown')} 人 / ${people('pool')} 人${groups.length > 1 ? `（${groups.length}回の合計。複数の回にいる人は1人と数えます）` : ''}`;
        $('mentors').textContent = '';
        groups.forEach(({ term, pool, shown, extra }, i) => {
          const items = shown.map(x => [x.m.name, mentorItem(x)]).concat(extra.map(m => [m.name, unverifiedItem(m)])).sort((a, b) => a[0].localeCompare(b[0])).map(x => x[1]);
          group(`${term.label}　${filtering ? `${shown.length}人 / ${pool.length}人` : `${pool.length}人`}${extra.length ? `（ほかに、回が未確認の${extra.length}人）` : ''}`,
            items, groups.length === 1 || (filtering ? items.length > 0 : i === 0));
        });
      }
      setPeriod();
      ['fTheme', 'fTrack', 'fArea', 'fNew'].forEach(id => $(id).addEventListener('change', list));
      let timer; $('q').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(list, 120); });
      list();
    }
  }

  const load = f => fetch('data/' + f, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
  // #… 付きのURLで開いたときは、中身が入って位置が決まってから飛び直す
  const jump = () => { const e = location.hash && $(decodeURIComponent(location.hash.slice(1))); if (e) e.scrollIntoView(); };
  Promise.all(['mats_summer2027.json', 'mats_streams_past.json', 'mats_history.json', 'mats_term_unverified.json'].map(load)).then(start).then(() => requestAnimationFrame(jump))
    .catch(e => { console.error(e); $('asof').textContent = 'データを読み込めませんでした。時間をおいて開き直してください。'; });
})();
