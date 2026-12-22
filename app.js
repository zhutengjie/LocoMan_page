(() => {
  'use strict';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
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

  // Keep the published percentages in the HTML, including the reported Overall.
  function prepareLeaderboard(table) {
    const headers = [...table.tHead.rows[0].cells];
    const body = table.tBodies[0];
    const rows = [...body.rows];
    const metrics = headers.slice(2);
    rows.forEach(row => {
      metrics.forEach(header => {
        const cell = row.cells[header.cellIndex];
        cell.dataset.label = header.textContent;
        cell.style.setProperty('--score', cell.textContent.trim());
      });
    });
    table.classList.add('has-scores');
    if (rows.length < 2) return;

    function sortBy(header, descending) {
      const score = row => Number.parseFloat(row.cells[header.cellIndex].textContent);
      rows.sort((a, b) => score(b) - score(a));
      // Keep the highest score at rank 1 in either sort direction, including ties.
      let rank = 1;
      rows.forEach((row, index) => {
        if (index && score(row) !== score(rows[index - 1])) rank = index + 1;
        row.cells[0].textContent = rank;
      });
      body.append(...(descending ? rows : [...rows].reverse()));
      metrics.forEach(column => column.removeAttribute('aria-sort'));
      header.setAttribute('aria-sort', descending ? 'descending' : 'ascending');
    }

    metrics.forEach(header => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = header.textContent;
      button.setAttribute('aria-label', `Sort by ${header.textContent}`);
      button.addEventListener('click', () => sortBy(header, header.getAttribute('aria-sort') !== 'descending'));
      header.replaceChildren(button);
    });
    sortBy(metrics[0], true);
  }

  const boards = [...document.querySelectorAll('.leaderboard')];
  boards.forEach(board => prepareLeaderboard(board.querySelector('table')));
  const filters = document.querySelectorAll('.renderer-filter button');
  filters.forEach(button => {
    button.addEventListener('click', () => {
      const filter = button.dataset.filter;
      filters.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
      boards.forEach(board => {
        board.hidden = filter !== 'all' && board.dataset.renderer !== filter;
      });
    });
  });
  document.getElementById('download-scores').addEventListener('click', () => {
    const visible = boards.filter(board => !board.hidden);
    const values = row => [...row.cells].map(cell => cell.textContent.trim());
    const lines = [['Renderer', ...values(visible[0].querySelector('thead tr'))]];
    visible.forEach(board => {
      const renderer = board.querySelector('h3 strong').textContent;
      board.querySelectorAll('tbody tr').forEach(row => lines.push([renderer, ...values(row)]));
    });
    const csv = lines.map(line => line.map(value => `"${value.replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv], {type: 'text/csv;charset=utf-8'}));
    link.download = `locoman-base${visible.length === 1 ? '-' + visible[0].dataset.renderer : ''}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });
  document.querySelector('.leaderboard-tools').hidden = false;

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
