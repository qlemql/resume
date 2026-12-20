// Rebuilds the printed resume in index.html into the cinema layout. Without JavaScript the
// original resume stays as it is, and print styles in index.html handle both layouts.
(() => {
  const source = document.querySelector('main');
  const resume = source.cloneNode(true);
  resume.id = 'top';
  const intro = resume.querySelector('.intro');
  const summary = resume.querySelector('#summary');
  const featured = resume.querySelector('#featured');
  const experience = resume.querySelector('#experience');
  const companies = [...experience.querySelectorAll('.experience')];
  const sections = [featured, experience, ...['side-projects', 'skills', 'education'].map(id => resume.querySelector('#' + id))];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;

  // Case studies drawn with Archify. The request case keeps its hand-drawn comparison instead.
  const DIAGRAMS = {
    'case-loop': '주문 조회 반복 흐름',
    'case-ack': '준비 완료 신호를 받은 뒤에만 보이는 광고',
    'case-bot': '업무 이력 봇의 답변 흐름'
  };

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }
  function link(id, label) {
    const a = element('a', '', label);
    a.href = '#' + id;
    return a;
  }

  /* Palette ------------------------------------------------------------------ */

  const paletteKey = 'portfolio.cinema.palette';
  const select = element('select');
  select.setAttribute('aria-label', '화면 색상');
  for (const [value, label] of [['blue', '잉크 블루'], ['green', '딥 그린'], ['paper', '웜 페이퍼']]) {
    select.add(new Option(label, value));
  }
  try {
    const saved = localStorage.getItem(paletteKey);
    if ([...select.options].some(option => option.value === saved)) select.value = saved;
  } catch { /* Storage can be unavailable for local previews. */ }
  root.dataset.palette = select.value;

  // Archify diagrams follow the page palette through diagrams/cinema-skin.js.
  const diagramFrames = [];
  function diagramQuery(embed) {
    const params = new URLSearchParams({palette: select.value, theme: select.value === 'paper' ? 'light' : 'dark'});
    if (embed) params.set('embed', '1');
    return '?' + params;
  }
  select.addEventListener('change', () => {
    root.dataset.palette = select.value;
    try { localStorage.setItem(paletteKey, select.value); } catch { /* The selection still applies to this page. */ }
    for (const entry of diagramFrames) {
      entry.full.href = entry.base + diagramQuery(false);
      if (entry.loaded) entry.frame.contentDocument.documentElement.dataset.cinema = select.value;
      else if (entry.frame.src) entry.frame.src = entry.base + diagramQuery(true);
    }
  });

  /* Top bar and title -------------------------------------------------------- */

  const name = intro.querySelector('h1');
  const nameInk = element('span', 'hero-name', name.textContent);
  name.replaceChildren(nameInk);
  const bar = element('header', 'film-bar');
  const brand = link('top', '');
  brand.className = 'film-signature';
  const signature = element('span', '', name.textContent);
  brand.append(signature);
  const palette = element('label', 'film-palette');
  palette.append(select);
  bar.append(brand, document.querySelector('body > nav'), palette);
  const skip = document.querySelector('.skip-link');
  if (skip) skip.after(bar);
  else document.body.prepend(bar);

  const title = element('header', 'film-title');
  title.id = 'summary';
  title.tabIndex = -1;
  const bio = summary.querySelector('p');
  bio.className = 'film-bio';
  const introLinks = element('div', 'film-title-links');
  const read = link('featured', featured.querySelector('h2').textContent);
  read.className = 'read-projects';
  introLinks.append(read, intro.querySelector('.contact'));
  title.append(intro.querySelector('.identity'), bio, introLinks);
  intro.replaceWith(title);
  summary.remove();

  /* Section index ------------------------------------------------------------ */

  const navigation = element('nav', 'film-index');
  navigation.setAttribute('aria-label', '섹션 목차');
  const destinations = [title, ...sections];
  const stopLinks = destinations.map(section => {
    const label = (section === title ? summary : section).querySelector('h2').textContent;
    const a = link(section.id, label);
    section.tabIndex = -1;
    navigation.append(a);
    return a;
  });
  const content = element('div', 'film-content');
  content.append(...sections);
  resume.append(navigation, content);

  /* Company project lists ---------------------------------------------------- */

  // The list sits in the sticky company mast, so it stays reachable while that company's
  // projects are read. Narrow screens fold it behind a toggle in the mast bar.
  const workLists = [];
  for (const company of companies) {
    const projects = [...company.querySelectorAll(':scope > .project')];
    const list = element('ul', 'film-works');
    const links = projects.map((project, i) => {
      if (!project.id) project.id = company.id + '-project-' + i;
      project.tabIndex = -1;
      const item = element('li');
      const a = link(project.id, project.querySelector('h4').lastChild.textContent.trim());
      item.append(a);
      list.append(item);
      return a;
    });
    const mast = company.querySelector('header');
    mast.className = 'company-mast';
    const body = element('div', 'company-reading');
    body.append(...[...company.children].filter(n => n !== mast));
    company.append(body);
    if (projects.length < 2) continue;

    list.id = company.id + '-works';
    const toggle = element('button', 'film-works-toggle');
    toggle.type = 'button';
    toggle.setAttribute('aria-controls', list.id);
    toggle.setAttribute('aria-expanded', 'false');
    const count = element('span');
    toggle.append(count, element('span', 'film-works-chevron', '▾'));
    toggle.lastChild.setAttribute('aria-hidden', 'true');
    const setOpen = open => {
      mast.classList.toggle('works-open', open);
      toggle.setAttribute('aria-expanded', String(open));
    };
    toggle.addEventListener('click', () => setOpen(!mast.classList.contains('works-open')));
    list.addEventListener('click', event => { if (event.target.closest('a')) setOpen(false); });
    mast.append(toggle, list);
    workLists.push({company: mast.querySelector('h3').textContent, links, projects, toggle, count, setOpen});
  }
  function labelWorkToggle({company, links, toggle, count}, reading) {
    const total = links.length;
    count.textContent = reading < 0 ? '프로젝트 ' + total : '프로젝트 ' + (reading + 1) + '/' + total;
    toggle.setAttribute('aria-label', company + ' 프로젝트 목록' + (reading < 0 ? '' : ', ' + total + '개 중 ' + (reading + 1) + '번째를 읽는 중'));
  }
  document.addEventListener('click', event => {
    for (const {toggle, setOpen} of workLists) {
      if (!toggle.parentElement.contains(event.target)) setOpen(false);
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    for (const {toggle, setOpen} of workLists) {
      if (toggle.getAttribute('aria-expanded') === 'true') { setOpen(false); toggle.focus(); }
    }
  });

  /* Case diagrams ------------------------------------------------------------ */

  let onDiagramResize = () => {};
  function diagramFor(id) {
    const base = 'diagrams/' + id + '.html';
    const figure = element('figure', 'film-diagram');
    const frame = document.createElement('iframe');
    frame.title = DIAGRAMS[id] + ' 다이어그램';
    const caption = element('figcaption', '', DIAGRAMS[id]);
    const full = element('a', '', '크게 보기');
    full.href = base + diagramQuery(false);
    full.target = '_blank';
    full.rel = 'noopener';
    caption.append(full);
    figure.append(frame, caption);
    const entry = {id, frame, full, base, loaded: false};
    diagramFrames.push(entry);
    // The embedded reader scales to the frame width, so its height follows the frame.
    frame.addEventListener('load', () => {
      let doc;
      try { doc = frame.contentDocument; } catch { return; }
      if (!doc?.body || doc.URL === 'about:blank') return;
      entry.loaded = true;
      doc.documentElement.dataset.cinema = select.value;
      const fit = () => {
        frame.style.height = doc.querySelector('.container').scrollHeight + 'px';
        onDiagramResize();
      };
      new frame.contentWindow.ResizeObserver(fit).observe(doc.body);
      fit();
    });
    return figure;
  }
  function loadDiagram(entry) {
    if (!entry || entry.frame.src) return;
    entry.frame.src = entry.base + diagramQuery(true);
  }

  // The diagrams share one viewer runtime (diagrams/runtime). Prefetching it once the reader
  // scrolls past half of the title screen, or reaches for a case, means the first diagram does not
  // wait for 0.8MB on arrival, while a visitor who stays on the first screen never downloads it.
  let runtimeWarm = false;
  function warmRuntime() {
    if (runtimeWarm) return;
    runtimeWarm = true;
    fetch('diagrams/runtime/manifest.json').then(r => r.ok ? r.json() : []).then(files => {
      for (const file of files) {
        const hint = document.createElement('link');
        hint.rel = 'prefetch';
        hint.href = 'diagrams/runtime/' + file;
        document.head.append(hint);
      }
    }).catch(() => { /* Diagrams still load on their own. */ });
  }

  for (const id of Object.keys(DIAGRAMS)) {
    const project = resume.querySelector('#' + id);
    project?.querySelector('.project-context').after(diagramFor(id));
  }

  /* Featured cases ----------------------------------------------------------- */

  for (const a of featured.querySelectorAll('.case')) {
    const project = resume.querySelector(a.hash);
    const company = project.closest('.experience');
    const evidence = a.querySelector('.case-evidence');
    if (evidence && !(a.hash.slice(1) in DIAGRAMS)) project.querySelector('.project-context').after(evidence);
    else evidence?.remove();
    a.prepend(element('span', 'film-credit', company.querySelector('h3').textContent));
    a.querySelector('.goto').remove();

    // The card title and the entry's own numbered title share a transition name.
    const heading = a.querySelector('h3');
    heading.replaceChildren(element('span', 'work-title', heading.textContent));
    const detail = project.querySelector('h4');
    detail.lastChild.replaceWith(element('span', 'work-title', detail.lastChild.textContent.trim()));

    // Intent to open a case starts its diagram before the jump.
    const entry = diagramFrames.find(d => '#' + d.id === a.hash);
    const prepare = () => { warmRuntime(); loadDiagram(entry); };
    for (const type of ['pointerenter', 'focus', 'touchstart']) a.addEventListener(type, prepare, {once: true, passive: true});
  }

  source.replaceWith(resume);
  document.body.classList.add('screening');
  root.classList.add('cinema-scroll');

  // Diagrams load one viewport ahead of the reader instead of with the first screen.
  const nearby = new IntersectionObserver(entries => {
    for (const {isIntersecting, target} of entries) {
      if (!isIntersecting) continue;
      loadDiagram(diagramFrames.find(d => d.frame === target));
      nearby.unobserve(target);
    }
  }, {rootMargin: '100% 0px'});
  diagramFrames.forEach(d => nearby.observe(d.frame));

  /* Scroll position ---------------------------------------------------------- */

  let signatureGeometry;
  let barSticky = true;
  let projectMargin = 0;
  let frame = 0;
  let currentIndex = -1;
  function draw() {
    frame = 0;
    const scroll = Math.max(0, scrollY);
    if (scroll > title.offsetHeight / 2) warmRuntime();
    // On narrow screens the bar scrolls away, so its bottom can go above the viewport.
    const barBottom = Math.max(0, bar.getBoundingClientRect().bottom);
    const line = barBottom + navigation.offsetHeight + 70;
    const atEnd = Math.ceil(scroll + innerHeight) >= root.scrollHeight - 1;
    const index = atEnd ? destinations.length - 1 : Math.max(0, destinations.findLastIndex(n => n.getBoundingClientRect().top <= line));
    if (index !== currentIndex) {
      currentIndex = index;
      stopLinks.forEach((a, i) => {
        if (i === index) a.setAttribute('aria-current', 'location');
        else a.removeAttribute('aria-current');
      });
      const active = stopLinks[index];
      navigation.style.setProperty('--cursor-x', active.offsetLeft + 'px');
      navigation.style.setProperty('--cursor-w', active.offsetWidth + 'px');
    }
    for (const entry of workLists) {
      // A jumped-to project stops at scroll-padding + scroll-margin, so the line sits below that point.
      const reading = entry.projects.indexOf(entry.projects.findLast(p => p.getBoundingClientRect().top <= line + projectMargin));
      if (reading === entry.reading) continue;
      entry.reading = reading;
      entry.links.forEach((a, i) => {
        if (i === reading) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
      });
      labelWorkToggle(entry, reading);
    }

    if (reduced.matches || !barSticky || !signatureGeometry) return;
    const {x, y, scale, travel} = signatureGeometry;
    const p = Math.min(1, scroll / travel);
    const remaining = (1 - p) ** 2;
    signature.style.transform = 'translate3d(' + (x * remaining) + 'px,' + (y * remaining) + 'px,0) scale(' + (1 + (scale - 1) * remaining) + ')';
    const reveal = Math.max(0, Math.min(1, (innerHeight - featured.getBoundingClientRect().top) / (innerHeight * .52)));
    featured.style.setProperty('--arrival', (1 - reveal) * 32 + 'px');
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function measure() {
    barSticky = getComputedStyle(bar).position === 'sticky';
    root.style.setProperty('--bar-height', (barSticky ? bar.offsetHeight : 0) + 'px');
    root.style.setProperty('--rail-height', navigation.offsetHeight + 'px');
    projectMargin = workLists.length ? parseFloat(getComputedStyle(workLists[0].projects[0]).scrollMarginTop) || 0 : 0;
    currentIndex = -1;
    // The link's layout box stays in the header. Its ink alone travels from the h1.
    const start = nameInk.getBoundingClientRect();
    const dock = brand.getBoundingClientRect();
    signatureGeometry = {
      x:start.left - dock.left, y:start.top + scrollY - dock.top,
      scale:start.width / dock.width, travel:Math.max(1, title.offsetHeight * .76)
    };
    const still = reduced.matches || !barSticky;
    root.classList.toggle('moving-name', !still);
    if (still) {
      signature.style.removeProperty('transform');
      featured.style.removeProperty('--arrival');
    }
    draw();
  }
  const sizes = new ResizeObserver(measure);
  [bar, navigation, title, nameInk].forEach(el => sizes.observe(el));
  window.addEventListener('resize', measure);
  window.addEventListener('scroll', schedule, {passive:true});
  reduced.addEventListener('change', measure);
  document.fonts.ready.then(measure);
  measure();

  /* Arriving at a section ---------------------------------------------------- */

  // A deep link lands before fonts and diagram heights settle, which pushes the target away.
  // Until the reader scrolls on their own, each of those layout changes re-aligns the target.
  const initial = document.getElementById(decodeURIComponent(location.hash.slice(1)));
  if (initial) {
    const settling = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
    let held = true;
    const release = () => {
      held = false;
      onDiagramResize = () => {};
      settling.forEach(type => window.removeEventListener(type, release));
    };
    settling.forEach(type => window.addEventListener(type, release, {passive: true}));
    setTimeout(release, 6000);
    const align = () => { if (held) initial.scrollIntoView({behavior:'instant', block:'start'}); };
    onDiagramResize = align;
    loadDiagram(diagramFrames.find(d => d.id === initial.id));
    align();
    document.fonts.ready.then(align);
  }

  // The selected words keep their place through the jump to the matching heading.
  // Plain links provide history, keyboard access, and the fallback in other browsers.
  let activeTransition;
  featured.addEventListener('click', event => {
    const a = event.target.closest('a.case');
    if (!a || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const project = document.getElementById(a.hash.slice(1));
    if (!project || !document.startViewTransition || reduced.matches || activeTransition) return;
    event.preventDefault();
    const returnPoint = {id:project.id, y:scrollY, width:innerWidth};
    const from = a.querySelector('.work-title');
    const to = project.querySelector('.work-title');
    from.style.viewTransitionName = 'selected-work';
    const transition = document.startViewTransition(() => {
      from.style.removeProperty('view-transition-name');
      to.style.viewTransitionName = 'selected-work';
      if (location.hash !== a.hash) {
        history.replaceState({...history.state, cinemaReturnTo:returnPoint}, '');
        history.pushState(null, '', a.hash);
      }
      project.scrollIntoView({behavior:'instant', block:'start'});
      project.focus({preventScroll:true});
      draw();
    });
    activeTransition = transition;
    transition.finished.finally(() => {
      from.style.removeProperty('view-transition-name');
      to.style.removeProperty('view-transition-name');
      activeTransition = null;
    });
  });
  window.addEventListener('popstate', event => {
    activeTransition?.skipTransition();
    const point = event.state?.cinemaReturnTo;
    const row = [...featured.querySelectorAll('a.case')].find(a => a.hash === '#' + point?.id);
    if (!row) return;
    requestAnimationFrame(() => {
      row.focus({preventScroll:true});
      if (point.width === innerWidth) window.scrollTo({top:point.y, behavior:'instant'});
      else row.scrollIntoView({block:'center', behavior:'instant'});
    });
  });
})();
