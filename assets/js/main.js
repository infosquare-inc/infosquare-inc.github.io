/* 인포스퀘어 — 공통 스크립트
   1) 메뉴 바: 스크롤 위치, 모바일 메뉴
   2) 영상 히어로: 3장면 겹침 전환, 장면 버튼, 일시정지 ("인포스퀘어 랜딩페이지 동영상" 시안에서 옮김)
   3) 번호 탭 (Lifecycle): 클릭·방향키
   4) 스크롤 등장 */
(() => {
  /* ---------- 1. 메뉴 바 ---------- */
  const bar = document.querySelector('.nav-bar');
  if (bar) {
    const onScroll = () => bar.classList.toggle('is-scrolled', window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });

    const btn = bar.querySelector('.menu-btn');
    const panel = bar.querySelector('.nav-panel');
    if (btn && panel) {
      const close = () => { panel.classList.remove('is-open'); btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-label', '메뉴 열기'); };
      btn.addEventListener('click', () => {
        const open = !panel.classList.contains('is-open');
        panel.classList.toggle('is-open', open);
        btn.setAttribute('aria-expanded', String(open));
        btn.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
        if (open) panel.querySelector('a')?.focus();
      });
      panel.addEventListener('click', e => { if (e.target.closest('a')) close(); });
      document.addEventListener('keydown', e => { if (e.key === 'Escape' && panel.classList.contains('is-open')) { close(); btn.focus(); } });
    }
  }

  /* ---------- 2. 영상 히어로 ---------- */
  const media = document.getElementById('heroMedia');
  if (media) {
    const vids = [...media.querySelectorAll('video')];
    const poster = media.querySelector('.poster');
    const tabs = [...document.querySelectorAll('#scenes .scene-btn')];
    const bars = tabs.map(t => t.querySelector('.bar i'));
    const pauseBtn = document.getElementById('pauseBtn');
    const PAUSE_ICON = pauseBtn ? pauseBtn.innerHTML : '';
    const PLAY_ICON = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 1.5v9a.6.6 0 0 0 .9.5l7-4.5a.6.6 0 0 0 0-1l-7-4.5a.6.6 0 0 0-.9.5z"/></svg>';
    const FADE = 1.2; // 장면이 겹치는 시간(초)
    let cur = 0, switching = false, userPaused = false;

    const setTab = i => {
      tabs.forEach((t, k) => t.setAttribute('aria-current', k === i ? 'true' : 'false'));
      bars.forEach((b, k) => { if (b && k !== i) b.style.transform = 'scaleX(0)'; });
    };
    const go = i => {
      const prev = vids[cur], next = vids[i];
      next.preload = 'auto';
      next.currentTime = 0;
      if (!userPaused) next.play().catch(() => {});
      next.classList.add('is-active');
      if (prev !== next) setTimeout(() => { prev.classList.remove('is-active'); prev.pause(); }, FADE * 1000);
      cur = i; switching = false; setTab(i);
      vids[(i + 1) % vids.length].preload = 'auto'; // 다음 장면 미리 받기
    };

    vids.forEach((v, i) => {
      v.addEventListener('timeupdate', () => {
        if (i !== cur || !v.duration) return;
        if (bars[i]) bars[i].style.transform = `scaleX(${Math.min(v.currentTime / v.duration, 1)})`;
        if (!switching && v.currentTime >= v.duration - FADE) { switching = true; go((i + 1) % vids.length); }
      });
    });
    tabs.forEach((t, i) => t.addEventListener('click', () => { if (i !== cur) { switching = true; go(i); } }));

    if (pauseBtn) pauseBtn.addEventListener('click', () => {
      userPaused = !userPaused;
      userPaused ? vids[cur].pause() : vids[cur].play().catch(() => {});
      pauseBtn.setAttribute('aria-pressed', String(userPaused));
      pauseBtn.setAttribute('aria-label', userPaused ? '배경 영상 재생' : '배경 영상 일시정지');
      pauseBtn.innerHTML = userPaused ? PLAY_ICON : PAUSE_ICON;
    });

    if (vids.length) {
      vids[0].addEventListener('playing', () => { if (poster) { poster.style.transition = 'opacity .6s'; poster.style.opacity = '0'; } }, { once: true });
      vids[0].classList.add('is-active');
      vids[0].play().catch(() => {});
      // 화면 밖에 있으면 멈춰서 배터리 절약
      new IntersectionObserver(([e]) => { (e.isIntersecting && !userPaused) ? vids[cur].play().catch(() => {}) : vids[cur].pause(); }).observe(media);
    }
  }

  /* ---------- 3. 번호 탭 (Lifecycle) ---------- */
  document.querySelectorAll('.steps__list[role="tablist"]').forEach(list => {
    const tabs = [...list.querySelectorAll('[role="tab"]')];
    const select = (tab, focus) => {
      tabs.forEach(t => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        const p = document.getElementById(t.getAttribute('aria-controls'));
        if (p) p.hidden = !on;
      });
      if (focus) tab.focus();
    };
    tabs.forEach(t => t.addEventListener('click', () => select(t)));
    list.addEventListener('keydown', e => {
      const i = tabs.indexOf(document.activeElement);
      if (i < 0) return;
      const keys = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
      if (e.key in keys) { e.preventDefault(); select(tabs[(i + keys[e.key] + tabs.length) % tabs.length], true); }
      if (e.key === 'Home') { e.preventDefault(); select(tabs[0], true); }
      if (e.key === 'End') { e.preventDefault(); select(tabs[tabs.length - 1], true); }
    });
  });

  /* ---------- 5. 장면(Scene) 방식 서브 페이지: 오른쪽 표시기 + 장면 등장 ---------- */
  const scenes = [...document.querySelectorAll('.scene, .hero[data-title]')];
  if (document.documentElement.classList.contains('is-snap') && scenes.length && 'IntersectionObserver' in window) {
    const pager = document.createElement('nav');
    pager.className = 'pager';
    pager.setAttribute('aria-label', '화면 이동');
    const count = document.createElement('div');
    count.className = 'pager__count';
    count.setAttribute('aria-hidden', 'true');
    pager.appendChild(count);
    const pad = n => String(n).padStart(2, '0');
    const btns = scenes.map((s, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      const name = s.dataset.title || `화면 ${i + 1}`;
      b.innerHTML = `<span>${name}</span><i aria-hidden="true"></i>`;
      b.setAttribute('aria-label', `${i + 1}번째 화면: ${name}`);
      b.addEventListener('click', () => goTo(i === 0 && s.offsetTop < 120 ? 0 : s.offsetTop));
      pager.appendChild(b);
      return b;
    });
    document.body.appendChild(pager);

    const setCurrent = i => {
      btns.forEach((b, k) => b.setAttribute('aria-current', k === i ? 'true' : 'false'));
      count.textContent = `${pad(i + 1)} / ${pad(scenes.length)}`;
      const s = scenes[i];
      pager.classList.toggle('is-dark', /scene--(dark|night|cover|cta|photo|hslide)|hero/.test(s.className));
      scenes.forEach((el, k) => el.classList.toggle('is-now', k === i));
      // 메뉴에서 지금 보고 있는 구역 표시
      const menu = s.dataset.menu;
      document.querySelectorAll('.nav-bar nav a').forEach(a => a.classList.toggle('is-on', !!menu && a.getAttribute('href') === '#' + menu));
    };
    setCurrent(0);

    // 화면 가운데에 걸친 장면을 현재 장면으로
    const now = new IntersectionObserver(entries => entries.forEach(e => {
      if (e.isIntersecting) setCurrent(scenes.indexOf(e.target));
    }), { rootMargin: '-50% 0px -50% 0px' });
    scenes.forEach(s => now.observe(s));

    // 장면이 35% 보이거나, 화면의 30% 이상을 채우면 등장
    // (휴대폰에서는 장면이 화면보다 훨씬 길어 35%가 한 번에 안 보일 수 있으므로 두 번째 조건이 필요)
    const rv = new IntersectionObserver(entries => entries.forEach(e => {
      if (e.isIntersecting && (e.intersectionRatio >= .35 || e.intersectionRect.height >= innerHeight * .3)) { e.target.closest('.scene, .hero').classList.add('is-in'); rv.unobserve(e.target); }
    }), { threshold: [0, .02, .05, .1, .15, .2, .25, .3, .35] });
    // 한 장면 안에 여러 칸이 있는 장면(.scene--pin)은 화면에 붙는 .pin을 기준으로 등장
    scenes.forEach(s => rv.observe(s.querySelector('.pin') || s));

    /* 한 번 스크롤 = 한 화면 (마우스·키보드를 쓰는 넓은 화면)
       휴대폰·태블릿 같은 터치 기기는 CSS scroll-snap이 맡음 */
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const desk = matchMedia('(min-width: 961px) and (min-height: 600px) and (pointer: fine)');
    const footer = document.querySelector('.footer--scene');
    let busy = false, animating = false, quietTimer = 0, animId = 0;
    const syncers = [];   // 스크롤 위치에 따라 바뀌는 것들(대표 제품 칸 등)
    const runSync = () => syncers.forEach(f => f());

    function goTo(y) {
      const max = document.documentElement.scrollHeight - innerHeight;
      y = Math.max(0, Math.min(max, Math.round(y)));
      cancelAnimationFrame(animId);
      if (!desk.matches) { window.scrollTo(0, y); return; }
      // 움직임 줄이기 설정이면 바로 이동하되, 관성 스크롤로 여러 장이 넘어가지 않게 잠금은 유지
      if (reduce.matches) { window.scrollTo(0, y); runSync(); busy = true; unlockWhenQuiet(); return; }
      const from = scrollY, dist = y - from, dur = 850, t0 = performance.now();
      busy = true; animating = true;
      const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      const step = now => {
        const t = Math.min(1, (now - t0) / dur);
        window.scrollTo(0, from + dist * ease(t));
        if (t < 1) animId = requestAnimationFrame(step); else { animating = false; runSync(); unlockWhenQuiet(); }
      };
      animId = requestAnimationFrame(step);
    }
    // 트랙패드 관성 스크롤이 끝날 때까지 다음 이동을 막음
    function unlockWhenQuiet() { clearTimeout(quietTimer); quietTimer = setTimeout(() => { busy = false; }, 220); }

    // 멈출 자리: 각 장면의 맨 위 + 바닥글(페이지 끝)
    const stops = () => {
      const s = [];
      scenes.forEach((el, i) => {
        s.push((i === 0 && el.offsetTop < 120) ? 0 : el.offsetTop);
        // 칸이 있는 장면: 칸마다 한 화면씩 멈춤
        const n = +el.dataset.steps || 0;
        if (n > 1 && desk.matches) for (let k = 1; k < n; k++) s.push(el.offsetTop + k * innerHeight);
      });
      if (footer) s.push(document.documentElement.scrollHeight - innerHeight);
      return s;
    };
    function move(dir) {
      const pts = stops(), y = scrollY;
      // 현재 장면이 화면보다 길면 그 안에서는 평소처럼 스크롤
      const curIdx = scenes.findIndex(el => el.offsetTop <= y + 4 && el.offsetTop + el.offsetHeight > y + 4);
      if (curIdx > -1 && !scenes[curIdx].dataset.steps && scenes[curIdx].offsetHeight > innerHeight + 4) {
        const r = scenes[curIdx].getBoundingClientRect();
        if (dir > 0 && r.bottom > innerHeight + 4) return false;
        if (dir < 0 && r.top < -4) return false;
      }
      const target = dir > 0 ? pts.find(p => p > y + 4) : [...pts].reverse().find(p => p < y - 4);
      if (target === undefined) return true;
      goTo(target);
      return true;
    }

    const onWheel = e => {
      if (!desk.matches || e.ctrlKey) return;              // 확대(ctrl+휠)는 그대로
      if (Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;  // 가로 스크롤은 그대로
      if (busy) { e.preventDefault(); if (!animating) unlockWhenQuiet(); return; }
      if (Math.abs(e.deltaY) < 2) return;
      if (move(Math.sign(e.deltaY))) e.preventDefault();
    };
    const onKey = e => {
      if (!desk.matches || e.altKey || e.ctrlKey || e.metaKey) return;
      const el = e.target instanceof Element ? e.target : document.body;
      if (el.closest('input, textarea, select, [contenteditable], [role="tablist"]')) return;
      const k = e.key;
      let dir = 0;
      if (k === 'PageDown' || k === 'ArrowDown' || (k === ' ' && !e.shiftKey && el.tagName !== 'BUTTON')) dir = 1;
      if (k === 'PageUp' || k === 'ArrowUp' || (k === ' ' && e.shiftKey)) dir = -1;
      if (k === 'Home') { e.preventDefault(); goTo(0); return; }
      if (k === 'End') { e.preventDefault(); goTo(document.documentElement.scrollHeight); return; }
      if (!dir) return;
      if (busy) { e.preventDefault(); return; }
      if (move(dir)) e.preventDefault();
    };
    const apply = () => document.documentElement.classList.toggle('fp-on', desk.matches);
    apply();
    desk.addEventListener ? desk.addEventListener('change', apply) : desk.addListener(apply);
    window.addEventListener('wheel', onWheel, { passive: false });
    // 같은 페이지 안 링크(#solutions 등)는 해당 화면으로 부드럽게 이동
    document.addEventListener('click', e => {
      const a = e.target.closest('a[href^="#"]');
      if (!a || a.getAttribute('href').length < 2) return;
      const t = document.getElementById(a.getAttribute('href').slice(1));
      if (!t || !desk.matches) return;
      e.preventDefault();
      goTo(t.offsetTop);
    });
    document.addEventListener('keydown', onKey);

    /* 대표 제품: 가로 슬라이드 (.scene--hslide)
       넓은 화면은 휠 한 번에 한 장씩 옆으로, 그 밖은 손가락으로 옆으로 밀어 넘김 */
    document.querySelectorAll('.scene--hslide').forEach(sec => {
      const track = sec.querySelector('.hs-track');
      const slides = [...sec.querySelectorAll('.hs-slide')];
      const btns = [...sec.querySelectorAll('.hs-nav__btn')];
      const count = sec.querySelector('.hs-nav__count b');
      let cur = -1;
      const show = k => {
        if (k === cur) return;
        cur = k;
        sec.style.setProperty('--k', k);
        slides.forEach((el, i) => { el.classList.toggle('is-on', i === k); el.setAttribute('aria-hidden', i === k ? 'false' : 'true'); el.inert = desk.matches && i !== k; });
        btns.forEach((b, i) => b.setAttribute('aria-current', i === k ? 'true' : 'false'));
        if (count) count.textContent = String(k + 1).padStart(2, '0');
        const row = btns[k] && btns[k].parentElement;
        if (row && row.scrollWidth > row.clientWidth) row.scrollTo({ left: Math.max(0, btns[k].getBoundingClientRect().left - row.getBoundingClientRect().left + row.scrollLeft - 8), behavior: 'smooth' });
      };
      btns.forEach((b, i) => b.addEventListener('click', () => {
        if (desk.matches) goTo(sec.offsetTop + i * innerHeight);
        else track.scrollTo({ left: i * track.clientWidth, behavior: reduce.matches ? 'auto' : 'smooth' });
      }));
      const sync = () => {
        if (desk.matches) {
          const k = Math.round((scrollY - sec.offsetTop) / innerHeight);
          show(Math.max(0, Math.min(slides.length - 1, k)));
        } else {
          slides.forEach(el => { el.inert = false; });
          show(Math.max(0, Math.min(slides.length - 1, Math.round(track.scrollLeft / Math.max(1, track.clientWidth)))));
        }
      };
      window.addEventListener('scroll', sync, { passive: true });
      track.addEventListener('scroll', sync, { passive: true });
      desk.addEventListener('change', () => { cur = -1; sync(); });
      syncers.push(sync);
      sync();
    });
    // 키보드로 장면 안의 링크에 초점이 가면 그 장면으로 맞춤
    document.addEventListener('focusin', e => {
      if (!desk.matches || busy) return;
      const s = e.target.closest('.scene');
      if (s && Math.abs(s.getBoundingClientRect().top) > 4 && s.offsetHeight <= innerHeight + 4) goTo(s.offsetTop);
    });
  }


  /* ---------- 문의 화면 동영상: 보일 때만 재생, 움직임 줄이기 설정이면 정지 화면 ---------- */
  document.querySelectorAll('.cta-video').forEach(v => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
    new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { v.preload = 'auto'; const p = v.play(); if (p && p.catch) p.catch(() => {}); }
      else v.pause();
    }), { threshold: .25 }).observe(v);
  });

  /* ---------- 4. 스크롤 등장 ---------- */
  const items = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -8% 0px' });
    items.forEach(el => io.observe(el));
  } else {
    items.forEach(el => el.classList.add('is-in'));
  }
})();

/* ━━ 회사: 함께한 고객사 세로 자동 흐름 (2026-12-18)
   원래 목록(화면 읽기 프로그램용)은 남기고, 보이는 쪽만 열로 나눠 복제해 위로 흘림 ━━ */
(() => {
  const win = document.querySelector('.clients__win');
  if (!win) return;
  const list = win.querySelector('.clients__grid');
  const items = [...list.children];
  const rm = matchMedia('(prefers-reduced-motion: reduce)');
  const SPEED = [17, 20, 18, 21];            // 열마다 조금씩 다른 속도(px/초)
  let sig = '';
  const build = () => {
    const old = win.querySelector('.clients__cols');
    if (rm.matches) { old && old.remove(); win.classList.remove('is-run'); sig = ''; return; }
    win.classList.add('is-run');
    const w = win.clientWidth, h = win.clientHeight;
    const n = w < 420 ? 2 : w < 620 ? 3 : 4;
    const s = n + ':' + h;
    if (s === sig && old) return;
    sig = s; old && old.remove();
    const gap = 10;
    const probe = items[0].cloneNode(true); win.appendChild(probe);
    const itemH = probe.getBoundingClientRect().height || 64; probe.remove();
    const cols = Array.from({ length: n }, () => []);
    items.forEach((li, i) => cols[i % n].push(li));
    const box = document.createElement('div');
    box.className = 'clients__cols';
    box.style.setProperty('--cols', n);
    box.setAttribute('aria-hidden', 'true');
    cols.forEach((c, ci) => {
      const unit = c.length * (itemH + gap);
      const reps = Math.max(1, Math.ceil((h + gap) / unit));   // 한 벌이 창 높이보다 길게
      const col = document.createElement('div'); col.className = 'clients__col';
      const tr = document.createElement('div'); tr.className = 'clients__track';
      for (let k = 0; k < 2; k++) {
        const ul = document.createElement('ul');
        for (let r = 0; r < reps; r++) c.forEach(li => ul.appendChild(li.cloneNode(true)));
        tr.appendChild(ul);
      }
      const dist = reps * unit;
      tr.style.setProperty('--dur', (dist / SPEED[ci % SPEED.length]).toFixed(1) + 's');
      tr.style.setProperty('--delay', (-ci * 2.5) + 's');
      col.appendChild(tr); box.appendChild(col);
    });
    win.appendChild(box);
  };
  build();
  let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(build, 150); });
  rm.addEventListener && rm.addEventListener('change', build);
})();

/* ━━ 도입 여정 자동 진행 (2026-12-22): 화면에 보일 때만 2초마다 다음 단계.
   마우스를 올리거나 키보드로 들어가면 그 단계에서 멈춤 ━━ */
(() => {
  const list = document.querySelector('#start .journey');
  if (!list) return;
  // 윈도우 '애니메이션 효과'를 끈 경우: 단계 강조는 그대로 돌고, 채워지는 움직임·떠오름만 뺌
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) list.classList.add('is-calm');
  const steps = [...list.children];
  const STEP = 2000;
  let i = 0, timer = null, visible = false, hold = false;
  const paint = () => steps.forEach((li, k) => {
    li.classList.toggle('is-on', k === i);
    li.classList.toggle('is-done', k < i);
  });
  const restartFill = () => { const li = steps[i]; li.classList.remove('is-on'); void li.offsetWidth; li.classList.add('is-on'); };
  const stop = () => { clearInterval(timer); timer = null; };
  const start = () => {
    stop(); if (!visible || hold) return;
    restartFill();
    timer = setInterval(() => { i = (i + 1) % steps.length; paint(); restartFill(); }, STEP);
  };
  list.classList.add('is-auto'); list.style.setProperty('--step', STEP / 1000 + 's');
  steps.forEach(li => li.style.setProperty('--step', STEP / 1000 + 's'));
  paint();
  steps.forEach((li, k) => {
    li.tabIndex = 0;
    const pick = () => { hold = true; i = k; paint(); list.classList.add('is-paused'); stop(); };
    li.addEventListener('mouseenter', pick);
    li.addEventListener('focus', pick);
  });
  const resume = () => { hold = false; list.classList.remove('is-paused'); start(); };
  list.addEventListener('mouseleave', resume);
  list.addEventListener('focusout', e => { if (!list.contains(e.relatedTarget)) resume(); });
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) { i = 0; paint(); start(); } else stop();
  }, { threshold: 0.35 }).observe(list);
  document.addEventListener('visibilitychange', () => { document.hidden ? stop() : start(); });
})();
