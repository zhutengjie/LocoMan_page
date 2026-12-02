(() => {
  'use strict';
  const container = document.getElementById('overview-player');
  const localVideo = container?.querySelector('video');
  const youtubeId = window.LOCOMAN_CONFIG?.youtubeId;
  const page = new URL(window.location.href);

  // file:// pages cannot provide the HTTP Referer that YouTube requires.
  // Keep the native player for file previews, offline use, or an unset video ID.
  if (!localVideo || !/^https?:$/.test(page.protocol) || !/^[a-zA-Z0-9_-]{11}$/.test(youtubeId)) return;

  const source = new URL(`https://www.youtube-nocookie.com/embed/${youtubeId}`);
  source.searchParams.set('enablejsapi', '1');
  source.searchParams.set('origin', page.origin);
  source.searchParams.set('playsinline', '1');
  const iframe = document.createElement('iframe');
  iframe.id = 'youtube-project-player';
  iframe.title = 'LocoMan project video';
  iframe.setAttribute('width', '960');
  iframe.setAttribute('height', '540');
  iframe.setAttribute('loading', 'lazy');
  iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
  iframe.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share');
  iframe.setAttribute('allowfullscreen', '');
  iframe.src = source.href;
  container.replaceChildren(iframe);

  let player = null;
  function useLocalVideo() {
    if (player) {
      player.destroy();
      player = null;
    }
    container.replaceChildren(localVideo);
  }
  function connectPlayer() {
    if (!iframe.isConnected || player) return;
    player = new window.YT.Player(iframe, {
      events: { onError: useLocalVideo }
    });
  }

  // Listen to YouTube's official error event (including error 153).
  // Do not infer success from iframe.onload: it also fires for error screens.
  if (window.YT?.Player) connectPlayer();
  else {
    window.onYouTubeIframeAPIReady = connectPlayer;
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    script.addEventListener('error', useLocalVideo, { once: true });
    document.head.append(script);
  }
})();
