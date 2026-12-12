{
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const EN = root.lang === 'en';
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = t => 1 - Math.pow(1 - t, 3);
  const mobile = () => innerWidth < 768;

  /* 밤 화면 */
  try { const th = localStorage.getItem('cread-theme'); if (th) root.dataset.theme = th; } catch (e) {}
  $('#theme').addEventListener('click', () => {
    const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    root.dataset.theme = dark ? 'light' : 'dark';
    try { localStorage.setItem('cread-theme', root.dataset.theme); } catch (e) {}
  });

  /* 휴대폰 메뉴 */
  const gnb = $('#gnb'), menu = $('#menu');
  menu.addEventListener('click', () => { const o = gnb.classList.toggle('open'); menu.setAttribute('aria-expanded', o); });
  $$('#gnb a').forEach(a => a.addEventListener('click', () => { gnb.classList.remove('open'); menu.setAttribute('aria-expanded', false); }));

  /* 1. 첫 화면: 스크롤 위치에 따라 츄데레가 정면→옆면→뒷면으로 돌고, 굵은 줄이 아래로 내려감 */
  const intro = $('.intro'), lines = $$('#lines p'), cue = $('#cue');
  // 정면 → 옆면 → 뒷면 → 반대 옆면 → 정면: 스크롤 따라 한 바퀴 돎 (js/turn.js, 휴대폰에서도 가벼움)
  const introView = ChuTurn.create($('#introCv'), { src: 'img/chu-turn.jpg', n: 48, cols: 8 },
    { center: [.6, .5], scale: 1, centerM: [.5, .55], scaleM: .8 });
  function introScroll() {
    const r = intro.getBoundingClientRect(), p = clamp(-r.top / (r.height - innerHeight));
    introView.turnTo(p * 360);
    const li = Math.min(lines.length - 1, Math.floor(p * lines.length * 1.05));
    lines.forEach((l, n) => { l.classList.toggle('on', n === li); l.classList.toggle('seen', n <= li); });
    cue.style.opacity = p > .03 ? 0 : 1;
  }

  /* 크루 영상: 화면에 보일 때만 재생(휴대폰 배터리·데이터 아끼기) */
  const stillMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const vio = new IntersectionObserver(es => es.forEach(e => {
    const v = e.target;
    if (e.isIntersecting && !stillMotion) { v.preload = 'auto'; v.play().catch(() => {}); } else v.pause();
  }), { threshold: .25 });
  $$('video.mv').forEach(v => vio.observe(v));

  /* 크루 말풍선: "…" 입력 중이 잠깐 보이다가 채팅처럼 올라옴 */
  $$('.mate .say').forEach(say => {
    const box = document.createElement('div'); box.className = 'chat';
    say.before(box); box.append(say);
    const ty = document.createElement('span'); ty.className = 'typing'; ty.setAttribute('aria-hidden', 'true'); ty.innerHTML = '<i></i><i></i><i></i>';
    box.prepend(ty);
  });
  const chatIO = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    const b = e.target; chatIO.unobserve(b);
    b.classList.add('typing-on');
    setTimeout(() => b.classList.add('sent'), 1500);
  }), { threshold: 1, rootMargin: '0px 0px -18% 0px' });
  $$('.chat').forEach(b => chatIO.observe(b));

  /* 아래 칸들의 3D 점 그림 */
  $$('canvas[data-ht]').forEach(c => {
    const tone = c.dataset.tone || 'dark';
    Halftone.view(c, { scenes: (c.dataset.ht.startsWith('img:') ? [c.dataset.ht] : c.dataset.ht.split(',')).map(k => k.startsWith('img:') ? { img: Object.assign(new Image(), { src: k.slice(4) }), tone, rate: .01 } : { shape: k, tone }), cell: c.closest('.acc') ? 7 : 8, scale: c.closest('.slide') ? .72 : c.closest('.acc') ? .62 : .9, center: c.closest('.slide') ? [.72, .5] : [.5, .48], centerM: c.closest('.slide') ? [.5, .4] : null, scaleM: c.closest('.slide') ? .6 : null, hold: 2400, dur: 1300 });
  });

  /* 2. 배너: 내리면 화면 가득 커지고, 다 커지면 옆으로 넘어감 */
  const grow = $('.grow'), frame = $('#gframe'), head = $('#growHead'), slides = $('#slides'), num = $('#slNum');
  const total = slides.children.length; let si = 0, full = false, auto = 0;
  const show = i => { si = (i + total) % total; slides.style.transform = `translateX(${-si * 100}%)`; num.textContent = `${si + 1} / ${total}`; };
  $('#slPrev').addEventListener('click', () => { show(si - 1); restart(); });
  $('#slNext').addEventListener('click', () => { show(si + 1); restart(); });
  function restart() { clearInterval(auto); if (full) auto = setInterval(() => show(si + 1), 5000); }
  function growScroll() {
    const r = grow.getBoundingClientRect(), p = clamp(-r.top / (r.height - innerHeight));
    const g = ease(clamp(p / .55));
    frame.style.setProperty('--fw', (mobile() ? 78 + 22 * g : 42 + 58 * g) + '%');
    frame.style.setProperty('--fh', (mobile() ? 46 + 54 * g : 50 + 50 * g) + '%');
    head.style.opacity = 1 - clamp(g * 2.2);
    const f = g > .97; frame.style.setProperty('--to', clamp((g - .8) / .2));
    if (f !== full) { full = f; restart(); }
  }

  /* 3. 큰 글자: 카드가 다 지나가면 흐려짐 */
  const pars = $$('.par').map(s => ({ word: $('.word', s), card: $('.pimg', s) }));
  function parScroll() {
    pars.forEach(({ word, card }) => {
      const cr = card.getBoundingClientRect(), wr = word.getBoundingClientRect();
      word.classList.toggle('dim', cr.bottom < wr.top + wr.height * .5);
    });
  }
  let tick = false;
  const onScroll = () => { introScroll(); growScroll(); parScroll(); };
  addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll); onScroll();

  /* 숫자가 올라감 */
  const fmt = n => n.toLocaleString('ko-KR');
  const numIO = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; numIO.unobserve(e.target);
    const el = e.target, to = +el.dataset.n, from = +(el.dataset.from || 0), u = el.dataset.u, t0 = performance.now(), dur = from ? 2200 : 1500;
    const step = now => { const k = ease(clamp((now - t0) / dur)); el.textContent = fmt(Math.round(from + (to - from) * k)) + u; if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }), { threshold: .6 });
  $$('[data-n]').forEach(el => numIO.observe(el));

  /* 4. 세로 띠 */
  const items = $$('#acc li');
  const open = li => items.forEach(x => x.classList.toggle('on', x === li));
  items.forEach(li => {
    li.addEventListener('mouseenter', () => { if (!mobile()) open(li); });
    li.addEventListener('focusin', () => open(li));
    li.addEventListener('click', e => { if (!li.classList.contains('on')) { e.preventDefault(); open(li); } });
  });

  /* 5. 서비스 카드·자주 묻는 질문은 HTML에 직접 적혀 있음(AI가 읽을 수 있게) */
  $$('[data-rail]').forEach(b => b.addEventListener('click', () => {
    const r = $('#' + b.dataset.rail); r.scrollBy({ left: (+b.dataset.d) * (r.firstElementChild.offsetWidth + 24), behavior: 'smooth' });
  }));
  $$('.rail').forEach(r => { r.tabIndex = 0; r.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); r.scrollBy({ left: (e.key === 'ArrowRight' ? 1 : -1) * (r.firstElementChild.offsetWidth + 24), behavior: 'smooth' }); }
  }); });


  /* 떠 있는 입력창: 적은 문장을 복사하고 카카오톡 채널로 */
  const q = $('#q'), toast = $('#toast'); let tt;
  const say = m => { toast.textContent = m; toast.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove('on'), 3200); };
  $$('#chips button').forEach(b => b.addEventListener('click', () => { if (b.dataset.t) q.value = b.dataset.t; else say(EN ? 'The first consultation is free. Type what you want to share and tap the arrow' : '첫 상담은 무료예요. 알리고 싶은 걸 적고 화살표를 눌러 주세요'); q.focus(); }));
  $$('[data-q]').forEach(b => b.addEventListener('click', () => { q.value = b.dataset.q; q.focus(); say(EN ? 'Your message is ready. Tap the arrow on the right to continue in KakaoTalk' : '문의 문장을 넣어 두었어요. 오른쪽 화살표를 누르면 카카오톡으로 이어집니다'); }));
  $('#send').addEventListener('click', async () => {
    const text = q.value.trim();
    if (!text) { say(EN ? 'Opening the KakaoTalk channel \'크리애드\'. The first consultation is free' : '카카오톡 채널 \'크리애드\'로 연결합니다. 첫 상담은 무료예요'); return; }
    try { await navigator.clipboard.writeText(text); say(EN ? 'Copied your message. Paste it into KakaoTalk and send' : '적으신 문장을 복사했어요. 카톡에 붙여 넣어 보내 주세요'); }
    catch (e) { say((EN ? 'Send this on KakaoTalk: ' : '카카오톡에 이렇게 보내 주세요: ') + text); }
  });
  $('#ask').addEventListener('submit', e => { e.preventDefault(); $('#send').click(); });
  $('#family').addEventListener('change', e => { if (e.target.value) location.href = e.target.value; });
}
