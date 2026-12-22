/* MATSのスライドの表示。1枚ずつ見せ、枠の幅に合わせて縮小する。スクリプトが動かないときは全部が縦に並ぶ。 */
(function () {
  const $ = id => document.getElementById(id);
  const viewer = $('viewer'), deck = $('deck'), frames = [...deck.children];
  const tabs = [...$('deckTabs').children];
  let now = 0;

  const fit = () => {
    const w = frames[now].clientWidth;
    if (w) frames.forEach(f => { f.firstElementChild.style.transform = `scale(${w / 1920})`; });
  };
  function show(i, record = true) {
    now = Math.max(0, Math.min(frames.length - 1, i));
    frames.forEach((f, k) => f.classList.toggle('on', k === now));
    // 枚数は、いま見ている種類（MATSの分析／応募書類と選考）の中で数える
    const first = Math.max(...tabs.map(t => t.dataset.first - 1).filter(k => k <= now));
    const end = Math.min(frames.length, ...tabs.map(t => t.dataset.first - 1).filter(k => k > now));
    tabs.forEach(t => t.setAttribute('aria-pressed', t.dataset.first - 1 === first));
    $('pos').textContent = `${now - first + 1} / ${end - first}`;
    $('jump').value = now + 1;
    $('prev').disabled = now === 0;
    $('next').disabled = now === frames.length - 1;
    deck.scrollLeft = 0;
    if (record) history.replaceState(null, '', '#slide-' + (now + 1));
    fit();
  }
  const fromHash = () => { const m = /^#slide-(\d+)$/.exec(location.hash); return m ? m[1] - 1 : 0; };

  document.documentElement.classList.add('js');
  $('deckBar').hidden = $('deckTabs').hidden = $('deckHelp').hidden = false;
  tabs.forEach(t => { t.onclick = () => show(t.dataset.first - 1); });
  $('prev').onclick = () => show(now - 1);
  $('next').onclick = () => show(now + 1);
  $('jump').onchange = e => show(e.target.value - 1);
  $('zoom').onclick = e => { e.target.setAttribute('aria-pressed', deck.classList.toggle('big')); fit(); };
  if (viewer.requestFullscreen) $('full').onclick = () => viewer.requestFullscreen().catch(() => {});
  else $('full').hidden = true;

  document.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest('select, input')) return;
    const full = document.fullscreenElement === viewer;
    const to = { ArrowRight: now + 1, PageDown: now + 1, ArrowLeft: now - 1, PageUp: now - 1, Home: 0, End: frames.length - 1 }[e.key];
    // 全画面でないときの PageUp などは、ふつうのページ送りに使う
    if (to === undefined ? !(full && e.key === ' ') : !full && !e.key.startsWith('Arrow')) return;
    e.preventDefault();
    show(to === undefined ? now + 1 : to);
  });

  // 指で左右に払うと送る。大きく表示しているときは横スクロールに使うので送らない
  let start = null;
  deck.addEventListener('touchstart', e => { start = e.touches.length === 1 ? e.touches[0] : null; }, { passive: true });
  deck.addEventListener('touchend', e => {
    if (!start || deck.classList.contains('big')) return;
    const dx = e.changedTouches[0].clientX - start.clientX, dy = e.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) > 50 && Math.abs(dx) > 2 * Math.abs(dy)) show(now + (dx < 0 ? 1 : -1));
  });
  // 全画面の右半分を押すと次、左半分を押すと前（リンクは除く）
  deck.addEventListener('click', e => {
    if (document.fullscreenElement !== viewer || e.target.closest('a')) return;
    show(now + (e.clientX > innerWidth / 2 ? 1 : -1));
  });

  addEventListener('resize', fit);
  document.addEventListener('fullscreenchange', fit);
  addEventListener('hashchange', () => show(fromHash(), false));
  show(fromHash(), false);
})();
