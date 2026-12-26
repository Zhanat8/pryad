import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createScene } from './scene.js';
gsap.registerPlugin(ScrollTrigger);

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = matchMedia('(max-width: 820px), (pointer: coarse)').matches;

/* form: demo only */
$('form').addEventListener('submit', (e) => { e.preventDefault(); $('.form__msg').textContent = 'Заявка заполнена верно. Это макет, поэтому она никуда не отправлена.'; });

/* header hides while scrolling down */
let lastY = 0;
addEventListener('scroll', () => { $('.top').classList.toggle('off', scrollY > lastY && scrollY > 80); lastY = scrollY; }, { passive:true });

/* marquee */
const phrase = ['Стрижка','Окрашивание','Укладка','Уход','Макияж'].map(t => `<span>${t}&nbsp;&nbsp;✳&nbsp;&nbsp;</span>`).join('');
$('.marquee__track').innerHTML = phrase.repeat(mobile ? 3 : 8);

document.fonts.load('96px prata', 'прядь').catch(() => {}).then(() => document.fonts.load('600 30px manrope', 'А')).catch(() => {}).then(start);

function start() {
  let scene = null;
  try { scene = createScene($('#gl'), { mobile, still }); }
  catch (err) { document.documentElement.classList.add('no-gl'); console.warn(err); }

  if (scene) {
    window.__scene = scene;
    if (still) { const draw = () => scene.render(0); addEventListener('scroll', draw, { passive:true }); draw(); }
    else gsap.ticker.add((t) => scene.render(t));
    let lastW = innerWidth;
    addEventListener('resize', () => { if (!mobile || innerWidth !== lastW) { lastW = innerWidth; scene.resize(); if (still) scene.render(0); } });
    addEventListener('pointermove', (e) => { gsap.to(scene.state, { px: e.clientX/innerWidth*2-1, py: e.clientY/innerHeight*2-1, duration:.8 }); }, { passive:true });
    const slot = $('.color__slot'); let x0 = null;
    slot.addEventListener('pointerdown', (e) => { x0 = e.clientX; slot.setPointerCapture(e.pointerId); });
    slot.addEventListener('pointermove', (e) => { if (x0 === null) return; scene.state.drag += (e.clientX - x0)*.012; x0 = e.clientX; if (still) scene.render(0); });
    ['pointerup','pointercancel'].forEach(n => slot.addEventListener(n, () => x0 = null));
  }
  $$('.swatches button').forEach((b) => b.addEventListener('click', () => {
    $$('.swatches button').forEach(o => o.setAttribute('aria-pressed', o === b));
    scene?.setColor(b.dataset.a, b.dataset.b, gsap); if (still) setTimeout(() => scene?.render(0), 950);
  }));
  if (still) return;

  /* headings: word-by-word rise */
  $$('.split').forEach((h) => {
    h.innerHTML = h.textContent.trim().split(/\s+/).map(w => `<span class="w"><i>${w}</i></span>`).join(' ');
    gsap.from(h.querySelectorAll('i'), { yPercent:115, duration:1, ease:'power4.out', stagger:.07, scrollTrigger:{ trigger:h, start:'top 90%' } });
  });
  const words = $('.words');
  words.innerHTML = words.textContent.split(' ').map(w => `<span>${w}</span>`).join(' ');
  gsap.to('.words span', { opacity:1, stagger:.1, ease:'none', scrollTrigger:{ trigger:words, start:'top 80%', end:'bottom 45%', scrub:true } });
  $$('[data-count]').forEach((el) => gsap.from(el, { textContent:0, snap:{ textContent:1 }, duration:1.4, scrollTrigger:{ trigger:el, start:'top 90%' } }));

  const track = $('.marquee__track');
  gsap.fromTo(track, { x:0 }, { x: () => -Math.min(900, track.scrollWidth - innerWidth), ease:'none', scrollTrigger:{ trigger:'.marquee', start:'top bottom', end:'bottom top', scrub:.6 } });

  /* cut: scissors cross the screen, then the sheet falls apart */
  const cut = gsap.timeline({ scrollTrigger:{ trigger:'[data-cut]', start:'top top', end:'bottom bottom', scrub:.4, invalidateOnRefresh:true,
    onUpdate: (st) => { if (scene) scene.state.cut = st.progress; } } });
  cut.fromTo('.cut__slot', { x: () => -$('.cut__slot').offsetWidth*.6 }, { x: () => innerWidth + 40, ease:'none', duration:.55 }, 0)
     .to('.cut__half--top', { yPercent:-101, rotation:-3, ease:'power2.inOut', duration:.4 }, .5)
     .to('.cut__half--bot', { yPercent:101, rotation:3, ease:'power2.inOut', duration:.4 }, .5)
     .from('.cut__reveal h2', { scale:.8, opacity:0, duration:.3 }, .65)
     .from('.cut__reveal img', { scale:1.3, duration:.5 }, .5);

  const mm = gsap.matchMedia();
  mm.add('(min-width: 821px)', () => {
    const sec = $('[data-hscroll]'), tr = $('.services__track');
    sec.classList.add('js-h');
    const dist = () => Math.max(0, tr.scrollWidth - document.documentElement.clientWidth);
    const size = () => { sec.style.height = dist() + innerHeight + 'px'; };
    size(); ScrollTrigger.addEventListener('refreshInit', size);
    gsap.to(tr, { x: () => -dist(), ease:'none', scrollTrigger:{ trigger:sec, start:'top top', end:'bottom bottom', scrub:.3, invalidateOnRefresh:true } });
    return () => { ScrollTrigger.removeEventListener('refreshInit', size); sec.classList.remove('js-h'); sec.style.height = ''; };
  });

  const lis = $$('.care__steps li');
  ScrollTrigger.create({ trigger:'[data-explode]', start:'top top', end:'bottom bottom', onUpdate: (st) => {
    if (scene) scene.state.care = st.progress;
    const i = Math.min(2, Math.floor(st.progress*3)); lis.forEach((l, k) => l.classList.toggle('on', k === i));
  } });

  gsap.from('.list li', { opacity:0, y:30, stagger:.08, scrollTrigger:{ trigger:'.list', start:'top 85%' } });
  ScrollTrigger.refresh();
}
