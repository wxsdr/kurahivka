// Увесь рух сайту. Без цього файлу або з вимкненими анімаціями сторінка лишається звичайною: нічого не сховано.
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const root = document.documentElement;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
/** Частка шляху до цілі за час dt, однакова на 60 і на 200 Гц. */
const ease = (dt, seconds) => 1 - Math.exp(-dt / seconds);

const seen = new IntersectionObserver(entries => {
  // Те, що з'явилося одночасно, виходить по черзі.
  entries.filter(e => e.isIntersecting).forEach((entry, i) => {
    entry.target.style.setProperty('--order', i);
    entry.target.classList.add('shown');
    seen.unobserve(entry.target);
  });
}, { rootMargin: '0px 0px -12% 0px', threshold: .08 });

/** Елементи з'являться, щойно до них догортають. */
export function reveal(nodes) {
  if (calm.matches) return;
  for (const node of nodes) {
    node.classList.add('reveal');
    seen.observe(node);
  }
}

export function startMotion() {
  if (calm.matches) return;
  root.classList.add('moving');
  reveal(document.querySelectorAll('section:not(.hero, .day) > h2, .places article, .steps li, details, .strip, .last .wrap'));

  const hero = document.querySelector('.hero');
  const day = document.querySelector('.day');
  const stage = day.querySelector('.stage');
  const scenes = [...day.querySelectorAll('figure')];
  const clock = document.getElementById('clock');
  const pictures = [...document.querySelectorAll('.places article, .last')].map(box => ({ box, image: box.querySelector('img') }));
  const strips = [...document.querySelectorAll('.strip')];
  const links = [...document.querySelectorAll('.top nav a')].map(link => ({ link, section: document.querySelector(link.hash) }));
  day.classList.add('live');

  let places = [];
  const measure = () => {
    const top = node => node.getBoundingClientRect().top + scrollY;
    const [viewHeight, full] = [innerHeight, root.scrollHeight];
    places = [viewHeight, full - viewHeight, top(day), day.offsetHeight, pictures.map(p => [top(p.box), p.box.offsetHeight]), strips.map(s => [top(s), s.offsetHeight]), links.map(l => top(l.section))];
    wake();
  };

  // ---- кадр: усе, що залежить від прокрутки й курсора ----
  let [scroll, lookX, lookY, toX, toY, scene, last, running] = [scrollY, 0, 0, 0, 0, -1, 0, false];
  function wake() {
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  }
  function frame(now) {
    const dt = Math.min((now - last) / 1000, .05);
    last = now;
    glide(dt);
    scroll += (scrollY - scroll) * ease(dt, .06);
    lookX += (toX - lookX) * ease(dt, .3);
    lookY += (toY - lookY) * ease(dt, .3);
    paint();
    const isMoving = wheel !== null || Math.abs(scrollY - scroll) > .2 || Math.abs(toX - lookX) + Math.abs(toY - lookY) > .002;
    if (isMoving) requestAnimationFrame(frame); else running = false;
  }
  function paint() {
    const [height, end, dayTop, dayHeight, boxes, rows, sections] = places;
    root.style.setProperty('--read', end > 0 ? clamp(scroll / end, 0, 1).toFixed(4) : 0);
    root.classList.toggle('scrolled', scrollY > 40);
    if (scroll < height * 1.2) {
      hero.style.setProperty('--away', clamp(scroll / height, 0, 1).toFixed(4));
      hero.style.setProperty('--look-x', lookX.toFixed(4));
      hero.style.setProperty('--look-y', lookY.toFixed(4));
    }
    boxes.forEach(([top, size], i) => {
      if (top < scroll + height * 1.2 && top + size > scroll - height * .2) {
        pictures[i].image.style.setProperty('--drift', clamp((top + size / 2 - scroll - height / 2) / height, -1, 1).toFixed(4));
      }
    });
    rows.forEach(([top, size], i) => {
      if (top < scroll + height * 1.2 && top + size > scroll - height * .2) {
        strips[i].style.setProperty('--slide', clamp((top + size / 2 - scroll - height / 2) / height, -1, 1).toFixed(4));
      }
    });
    if (scroll > dayTop - height && scroll < dayTop + dayHeight) {
      const part = clamp((scroll - dayTop) / (dayHeight - height), 0, 1);
      stage.style.setProperty('--part', part.toFixed(4));
      const minutes = Math.round((6 + part * 17) * 12) * 5;
      const time = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
      if (clock.textContent !== time) clock.textContent = time;
      const next = Math.min(scenes.length - 1, Math.floor(part * scenes.length));
      if (next !== scene) {
        scenes.forEach((s, i) => { s.classList.toggle('on', i === next); s.classList.toggle('past', i < next); });
        scene = next;
      }
    }
    const middle = scrollY + height * .4;
    let current = null;
    sections.forEach((top, i) => { if (top <= middle) current = i; });
    links.forEach((l, i) => l.link.classList.toggle('here', i === current));
  }

  // ---- плавне коліщатко. Тачпад і телефон мають власну інерцію, їх не чіпаємо ----
  let [wheel, aim, at] = [null, 0, 0];
  function glide(dt) {
    if (wheel === null) return;
    if (Math.abs(scrollY - at) > 3) { wheel = null; return; } // Смуга прокрутки, клавіші або посилання важливіші.
    aim += (wheel - aim) * ease(dt, .07);
    at += (aim - at) * ease(dt, .09);
    if (Math.abs(wheel - at) < .5) { at = wheel; wheel = null; }
    scrollTo({ top: at, behavior: 'instant' });
    at = Math.abs(scrollY - at) < 2 ? at : scrollY;
  }
  addEventListener('wheel', e => {
    if (e.ctrlKey || e.shiftKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY) || document.querySelector('dialog[open]')) return;
    const step = e.deltaMode === 1 ? e.deltaY * 34 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY;
    if (Math.abs(step) < 50) { wheel = null; return; }
    e.preventDefault();
    if (wheel === null) wheel = aim = at = scrollY;
    wheel = clamp(wheel + step * 1.15, 0, root.scrollHeight - innerHeight);
    wake();
  }, { passive: false });

  addEventListener('scroll', wake, { passive: true });
  if (matchMedia('(hover: hover)').matches) {
    addEventListener('pointermove', e => {
      [toX, toY] = [e.clientX / innerWidth - .5, e.clientY / innerHeight - .5];
      if (scrollY < innerHeight) wake();
    }, { passive: true });
    for (const { box } of pictures) box.addEventListener('pointermove', e => {
      const size = box.getBoundingClientRect();
      box.style.setProperty('--tilt-y', ((e.clientX - size.left) / size.width - .5).toFixed(3));
      box.style.setProperty('--tilt-x', ((e.clientY - size.top) / size.height - .5).toFixed(3));
    }, { passive: true });
  }
  new ResizeObserver(measure).observe(document.body);
  addEventListener('resize', measure);
  measure();
}
