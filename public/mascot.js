/* Clawd controller. Only verified source sequences are played as frame animations. */
const clawd = (() => {
  const $ = id => document.getElementById(id);
  const pet = $('pet');
  const image = $('clawd');
  if (!pet || !image) return () => {};

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const sequences = Object.freeze({
    idle: { frames: 4, delay: 620, loop: true },
    talking: { frames: 3, delay: 180, loop: true },
    thinking: { frames: 4, delay: 360, loop: true },
    working: { frames: 4, delay: 260, loop: true, fallback: 'working' },
    walking: { frames: 3, delay: 155, loop: true },
    bounce: { frames: 4, delay: 135, loop: false, fallback: 'excited', hold: 1200 },
    spin: { frames: 4, delay: 110, loop: false, fallback: 'excited', hold: 1200 },
    excited: { frames: 4, delay: 145, loop: false, fallback: 'excited', hold: 1000 },
    success: { frames: 4, delay: 190, loop: false, fallback: 'success', hold: 1800 },
    error: { frames: 4, delay: 210, loop: false, fallback: 'error', hold: 1600 }
  });
  const expressions = new Set(['happy','curious','confused','sad','sleeping']);
  const transient = new Set(['happy','curious','excited','success','error','confused','sad']);
  const expressionPath = name => `/mascot/expressions/${name}.png`;
  let frameTimer = 0;
  let stateTimer = 0;
  let movementTimer = 0;
  let currentState = 'idle';
  let override = null; // 'held' | 'spin': temporarily owns the image
  let roaming = true;
  let lastActivity = Date.now();

  // Preload only the animation frames that actually exist in the source asset set.
  Object.entries(sequences).forEach(([name, config]) => {
    for (let index = 0; index < config.frames; index++) {
      const preload = new Image();
      preload.src = `/mascot/animations/${name}/${index}.png`;
    }
  });

  function stopFrames() {
    if (frameTimer) clearInterval(frameTimer);
    frameTimer = 0;
  }

  function resetMovement() {
    clearTimeout(movementTimer);
    pet.classList.remove('walking');
    image.style.translate = '';
  }

  function playSequence(name, repeat = false) {
    const config = sequences[name];
    if (!config) return false;
    stopFrames(); // one frame timer at a time
    if (reducedMotion.matches) {
      image.src = expressionPath(config.fallback || ({ walking: 'idle', bounce: 'excited', spin: 'excited' }[name] || name));
      return true;
    }
    let frame = 0;
    const render = () => {
      image.src = `/mascot/animations/${name}/${frame}.png`;
      frame++;
      if (frame >= config.frames) {
        if (config.loop || repeat) frame = 0;
        else {
          frame = config.frames - 1;
          stopFrames();
          clearTimeout(stateTimer);
          stateTimer = setTimeout(() => set('idle'), config.hold || 1000);
        }
      }
    };
    render();
    if (config.loop || config.frames > 1) frameTimer = setInterval(render, config.delay);
    return true;
  }

  function set(name = 'idle') {
    currentState = name;
    clearTimeout(stateTimer);
    if (override) return; // resumes when holding/following ends
    stopFrames();
    resetMovement();
    pet.classList.toggle('work', name === 'working');

    if (expressions.has(name)) {
      image.src = expressionPath(name);
      if (transient.has(name)) stateTimer = setTimeout(() => set('idle'), 4200);
      return;
    }

    if (!sequences[name]) name = 'idle';
    playSequence(name);
  }

  function canRoam() {
    return roaming && !override && !press && !reducedMotion.matches && !document.hidden && !document.querySelector('dialog[open]');
  }

  function moveGently() {
    const x = Math.round((Math.random() - .5) * 18);
    const y = Math.round((Math.random() - .5) * 10);
    image.style.translate = `${x}px ${y}px`;
    pet.classList.add('wandering');
    playSequence('walking');
    clearTimeout(movementTimer);
    movementTimer = setTimeout(() => {
      pet.classList.remove('wandering');
      if (override) return;
      stopFrames();
      if (currentState === 'idle') playSequence('idle');
    }, 1150);
  }

  function activity() {
    lastActivity = Date.now();
    if (currentState === 'sleeping') set('idle');
  }

  const roamTimer = setInterval(() => {
    if (currentState !== 'idle' || !canRoam()) return;
    if (Date.now() - lastActivity > 60000) return set('sleeping');
    if (Math.random() < .72) moveGently();
    else set(Math.random() < .5 ? 'bounce' : 'spin');
  }, 4600);

  addEventListener('pointerdown', activity, { passive: true });
  addEventListener('keydown', activity);

  /* Scroll following and dragging. Priority: drag > dialog > follow > roam. */
  const MOTION = Object.freeze({ lagMs: 220, easeMs: 280, longPressMs: 350, movePx: 8, margin: 6 });
  let offset = { x: 0, y: 0 }; // translate applied to #pet, relative to its layout slot
  let anchor = null;           // viewport spot chosen by dragging
  let press = null;
  let suppressClick = false;
  let raf = 0, last = 0, startAt = 0;
  const clamp = (v, min, max) => Math.min(Math.max(v, min), Math.max(min, max));

  function home() { // document position of the slot; offset* ignores transforms
    let x = 0, y = 0;
    for (let el = pet; el; el = el.offsetParent) { x += el.offsetLeft; y += el.offsetTop; }
    return { x, y, w: pet.offsetWidth, h: pet.offsetHeight };
  }
  function limits(h) {
    const top = document.querySelector('.topbar')?.getBoundingClientRect().bottom || 0;
    const dock = document.querySelector('.dock')?.offsetHeight || 0;
    return {
      maxX: document.documentElement.clientWidth - h.w - MOTION.margin,
      minY: Math.max(MOTION.margin, top),
      maxY: innerHeight - dock - h.h - MOTION.margin
    };
  }
  function paint() {
    pet.style.translate = `${offset.x}px ${offset.y}px`;
    pet.classList.toggle('free', !!(offset.x || offset.y));
  }
  function setOverride(next) {
    if (override === next) return;
    override = next;
    stopFrames();
    clearTimeout(stateTimer);
    if (!next) return set(currentState);
    resetMovement();
    if (next === 'held') image.src = expressionPath('sad');
    else playSequence('spin', true);
  }
  function tick(now) {
    const dt = clamp(now - last, 0, 64);
    last = now;
    const h = home(), { minY, maxX, maxY } = limits(h);
    let t = { x: 0, y: 0 };
    if (anchor || scrollY > 0) {
      // Once scrolled past its own height, hug the right edge to keep controls clear.
      const viewX = anchor ? anchor.x : scrollY > h.h ? maxX : h.x;
      t = {
        x: clamp(viewX, MOTION.margin, maxX) + scrollX - h.x,
        y: clamp(anchor ? anchor.y : h.y, minY, maxY) + scrollY - h.y
      };
    }
    if (now >= startAt) {
      const k = 1 - Math.exp(-dt / MOTION.easeMs);
      offset = { x: offset.x + (t.x - offset.x) * k, y: offset.y + (t.y - offset.y) * k };
    }
    // Stay on screen even while lagging behind.
    if (anchor || scrollY > 0) offset.y = clamp(offset.y, minY + scrollY - h.y, maxY + scrollY - h.y);
    const gap = Math.hypot(t.x - offset.x, t.y - offset.y);
    const settled = gap < .5;
    if (settled) offset = t;
    paint();
    if (now >= startAt) setOverride(gap > 4 ? 'spin' : null);
    raf = settled ? 0 : requestAnimationFrame(tick);
  }
  function follow() {
    if (raf || press || !roaming || reducedMotion.matches || document.hidden || document.querySelector('dialog[open]')) return;
    last = performance.now();
    startAt = last + MOTION.lagMs;
    raf = requestAnimationFrame(tick);
  }
  function halt() {
    cancelAnimationFrame(raf);
    raf = 0;
    setOverride(null);
  }
  function park() {
    halt();
    anchor = null;
    offset = { x: 0, y: 0 };
    paint();
  }
  function place() {
    const h = home(), { minY, maxX, maxY } = limits(h);
    anchor = { x: clamp(press.x - press.grabX, MOTION.margin, maxX), y: clamp(press.y - press.grabY, minY, maxY) };
    offset = { x: anchor.x + scrollX - h.x, y: anchor.y + scrollY - h.y };
    paint();
  }
  function release() {
    if (!press) return;
    clearTimeout(press.timer);
    press = null;
    pet.classList.remove('held');
    setOverride(null);
    follow();
  }

  pet.addEventListener('pointerdown', event => {
    if (press || !event.isPrimary || event.button !== 0) return;
    halt();
    const h = home(); // layout based, so hover/active transforms don't skew the grab point
    suppressClick = false;
    press = { id: event.pointerId, startX: event.clientX, startY: event.clientY, grabX: event.clientX - (h.x + offset.x - scrollX), grabY: event.clientY - (h.y + offset.y - scrollY) };
    pet.setPointerCapture?.(event.pointerId);
    press.timer = setTimeout(() => {
      press.held = true;
      pet.classList.add('held');
      setOverride('held');
    }, MOTION.longPressMs);
  });
  pet.addEventListener('pointermove', event => {
    if (!press || event.pointerId !== press.id) return;
    if (!press.dragging && Math.hypot(event.clientX - press.startX, event.clientY - press.startY) <= MOTION.movePx) return;
    suppressClick = true;
    if (!press.held) return clearTimeout(press.timer); // swipe, not a grab
    Object.assign(press, { dragging: true, x: event.clientX, y: event.clientY });
    place();
  });
  pet.addEventListener('pointerup', event => {
    if (!press || event.pointerId !== press.id) return;
    const heldStill = press.held && !suppressClick;
    release();
    // Long press without movement is still a click (mobile browsers may not send one).
    if (heldStill) { pet.click(); suppressClick = true; }
  });
  pet.addEventListener('pointercancel', release);
  pet.addEventListener('lostpointercapture', release);
  pet.addEventListener('click', event => {
    if (suppressClick && event.detail) event.stopImmediatePropagation();
    else activity();
  }, true);
  pet.addEventListener('touchmove', event => { if (press?.held) event.preventDefault(); }, { passive: false });
  pet.addEventListener('contextmenu', event => event.preventDefault());
  pet.addEventListener('dragstart', event => event.preventDefault());
  addEventListener('scroll', () => {
    if (press) { if (press.dragging) place(); return; }
    activity();
    follow();
  }, { passive: true });
  addEventListener('resize', follow, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { release(); halt(); stopFrames(); }
    else { set(currentState); follow(); }
  });
  reducedMotion.addEventListener?.('change', () => { park(); set(currentState); });

  set.roam = value => {
    roaming = !!value;
    if (!roaming) { resetMovement(); park(); }
    else follow();
  };
  set.stop = () => {
    stopFrames();
    clearTimeout(stateTimer);
    clearTimeout(movementTimer);
    clearInterval(roamTimer);
    cancelAnimationFrame(raf);
  };
  set.getState = () => currentState;
  window.addEventListener('pagehide', set.stop, { once: true });
  set('idle');
  return set;
})();
