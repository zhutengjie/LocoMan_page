(() => {
  'use strict';
  const data = window.LOCOMAN;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const escape = value => String(value).replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
  let activeDialog = null;

  function playVideo(video) {
    if (reducedMotion.matches || video.dataset.userPaused === 'true' || activeDialog || document.hidden) return;
    video.play().catch(() => {});
  }
  function pauseVideo(video) {
    if (!video.paused) {
      video.dataset.autoPause = 'true';
      video.pause();
    }
  }
  function updateOutcome(video) {
    const outcome = video.parentElement.querySelector('.outcome-overlay');
    if (!outcome) return;
    const visible = Number.isFinite(video.duration) && video.currentTime >= Math.max(0, video.duration - 1.8);
    outcome.classList.toggle('is-visible', visible);
    outcome.setAttribute('aria-hidden', String(!visible));
  }
  const videoObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      const video = entry.target;
      video.dataset.inView = String(entry.isIntersecting);
      if (entry.isIntersecting) {
        if (!video.getAttribute('src')) {
          video.src = video.dataset.src;
          video.preload = 'metadata';
        }
        playVideo(video);
      } else pauseVideo(video);
    });
  }, { threshold: 0.15 });

  function bindVideos(root) {
    root.querySelectorAll('video[data-src]').forEach(video => {
      if (video.dataset.bound) return;
      video.dataset.bound = 'true';
      video.muted = true;
      video.addEventListener('timeupdate', () => updateOutcome(video));
      video.addEventListener('seeked', () => updateOutcome(video));
      video.addEventListener('ended', () => updateOutcome(video));
      video.addEventListener('pause', () => {
        if (video.dataset.autoPause === 'true') video.dataset.autoPause = 'false';
        else if (video.dataset.inView === 'true' && !activeDialog) video.dataset.userPaused = 'true';
      });
      video.addEventListener('play', () => {video.dataset.userPaused = 'false';});
      videoObserver.observe(video);
    });
  }

  function createCarousel(name) {
    const carousel = document.getElementById(`${name}-carousel`);
    const viewport = document.getElementById(`${name}-viewport`);
    const track = document.getElementById(`${name}-grid`);
    const columns = Array.from(track.children);
    const indicator = document.getElementById(`${name}-page`);
    const previous = carousel.querySelector('[data-direction="-1"]');
    const next = carousel.querySelector('[data-direction="1"]');
    let index = 0;
    let visible = 3;
    let stride = 0;
    let settleTimer = null;
    let drag = null;
    let suppressClickUntil = 0;
    const lastIndex = () => Math.max(0, columns.length - visible);
    const clamp = value => Math.max(0, Math.min(lastIndex(), value));

    function updateControls() {
      carousel.dataset.columnIndex = String(index);
      previous.disabled = index === 0;
      next.disabled = index === lastIndex();
      indicator.textContent = `Columns ${index + 1}–${Math.min(columns.length, index + visible)} of ${columns.length}`;
      columns.forEach((column, position) => {
        const hidden = position < index || position >= index + visible;
        column.inert = hidden;
        column.setAttribute('aria-hidden', String(hidden));
      });
    }
    function measure() {
      const count = Number.parseInt(window.getComputedStyle(carousel).getPropertyValue('--visible-columns'), 10);
      visible = Math.min(columns.length, count || 1);
      const gap = Number.parseFloat(window.getComputedStyle(track).columnGap) || 24;
      stride = columns[0].getBoundingClientRect().width + gap;
      index = clamp(index);
      viewport.scrollTo({left: index * stride, behavior: 'auto'});
      updateControls();
    }
    function move(direction) {
      index = clamp(index + direction);
      updateControls();
      viewport.scrollTo({left: index * stride, behavior: reducedMotion.matches ? 'auto' : 'smooth'});
    }
    function settle() {
      if (drag || !stride) return;
      index = clamp(Math.round(viewport.scrollLeft / stride));
      updateControls();
    }
    previous.addEventListener('click', () => move(-1));
    next.addEventListener('click', () => move(1));
    viewport.addEventListener('scroll', () => {
      clearTimeout(settleTimer);
      settleTimer = setTimeout(settle, 140);
    }, {passive: true});
    viewport.addEventListener('scrollend', settle);
    carousel.addEventListener('keydown', event => {
      if (event.target.closest('video,button,a')) return;
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        move(event.key === 'ArrowRight' ? 1 : -1);
      }
    });

    // Touch screens use native horizontal scrolling and scroll snapping.
    // Mouse dragging uses the same column step, without interrupting video controls.
    viewport.addEventListener('pointerdown', event => {
      if (event.pointerType === 'touch' || event.button !== 0 || event.target.closest('button,a,input')) return;
      const video = event.target.closest('video');
      if (video && event.clientY > video.getBoundingClientRect().bottom - 46) return;
      drag = {x: event.clientX, y: event.clientY, scroll: viewport.scrollLeft, index: clamp(Math.round(viewport.scrollLeft / stride)), id: event.pointerId, active: false};
    });
    viewport.addEventListener('pointermove', event => {
      if (!drag) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (!drag.active && (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy) * 1.3)) return;
      drag.active = true;
      viewport.classList.add('is-dragging');
      viewport.setPointerCapture?.(drag.id);
      event.preventDefault();
      viewport.scrollLeft = Math.max(0, Math.min(lastIndex() * stride, drag.scroll - dx));
    });
    function finishDrag(event) {
      if (!drag) return;
      const gesture = drag;
      drag = null;
      viewport.classList.remove('is-dragging');
      if (viewport.hasPointerCapture?.(gesture.id)) viewport.releasePointerCapture(gesture.id);
      if (!gesture.active) return;
      const delta = event.type === 'pointercancel' ? 0 : gesture.x - event.clientX;
      index = gesture.index;
      move(Math.abs(delta) > 40 ? (delta > 0 ? 1 : -1) : 0);
      suppressClickUntil = Date.now() + 300;
    }
    viewport.addEventListener('pointerup', finishDrag);
    viewport.addEventListener('pointercancel', finishDrag);
    viewport.addEventListener('click', event => {
      if (Date.now() < suppressClickUntil) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }, true);
    if (typeof ResizeObserver === 'function') new ResizeObserver(measure).observe(viewport);
    else window.addEventListener('resize', measure);
    measure();
  }

  createCarousel('dataset');
  createCarousel('inference');
  bindVideos(document);

  const table = document.getElementById('benchmark-table');
  let sortedColumn = 6;
  let descending = true;
  const maxima = data.benchmark.columns.map((_, index) => Math.max(...data.benchmark.rows.map(row => row.scores[index])));
  table.querySelectorAll('[data-sort]').forEach(button => {
    button.addEventListener('click', () => {
      const column = Number(button.dataset.sort);
      descending = column === sortedColumn ? !descending : true;
      sortedColumn = column;
      const rows = [...data.benchmark.rows].sort((a,b) => (descending ? -1 : 1) * (a.scores[column] - b.scores[column]));
      table.querySelector('tbody').innerHTML = rows.map((row,index) => `<tr><td class="rank">${index+1}</td><th scope="row" class="policy-name">${escape(row.name)}</th>${row.scores.map((score,i) => `<td${score === maxima[i] ? ' class="best-score"' : ''}>${score.toFixed(2)}</td>`).join('')}</tr>`).join('');
      table.querySelectorAll('[data-score-column]').forEach(th => {
        th.setAttribute('aria-sort', Number(th.dataset.scoreColumn) === column ? (descending ? 'descending' : 'ascending') : 'none');
      });
      table.querySelector('caption').textContent = `Table 3. Policy comparison. Scores in percent. Sorted by ${data.benchmark.columns[column].label}, ${descending ? 'highest' : 'lowest'} first.`;
    });
  });

  function openDialog(dialog) {
    activeDialog = dialog;
    document.querySelectorAll('video[data-src]').forEach(pauseVideo);
    document.body.classList.add('dialog-open');
    dialog.showModal();
  }
  document.getElementById('expand-pipeline').addEventListener('click', () => openDialog(document.getElementById('pipeline-dialog')));
  document.querySelectorAll('dialog').forEach(dialog => {
    dialog.querySelector('.close-dialog').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const bounds = dialog.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
    });
    dialog.addEventListener('close', () => {
      activeDialog = null;
      document.body.classList.remove('dialog-open');
      document.querySelectorAll('video[data-in-view="true"]').forEach(playVideo);
    });
  });
  document.addEventListener('visibilitychange', () => {
    document.querySelectorAll('video[data-src]').forEach(video => {
      if (document.hidden) pauseVideo(video);
      else if (video.dataset.inView === 'true') playVideo(video);
    });
  });
  document.getElementById('copy-citation').addEventListener('click', async () => {
    const text = document.getElementById('citation-text').textContent;
    const button = document.getElementById('copy-citation');
    try {
      await navigator.clipboard.writeText(text);
      button.querySelector('span').textContent = 'Copied';
      document.getElementById('copy-status').textContent = 'Citation copied to clipboard.';
      setTimeout(() => {button.querySelector('span').textContent = 'Copy';}, 2200);
    } catch {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(document.getElementById('citation-text'));
      selection.removeAllRanges();
      selection.addRange(range);
      document.getElementById('copy-status').textContent = 'Citation selected. Press Control+C or Command+C to copy.';
      button.querySelector('span').textContent = 'Text selected';
    }
  });
})();
