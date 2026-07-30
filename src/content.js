// ShortThumb — content.js
// Injects the frame-picker UI into YouTube Studio for Shorts

(function () {
  'use strict';

  // ── State ──────────────────────────────────────────────────────────────────
  let videoEl       = null;
  let scrubCanvas   = null;   // hidden full-res canvas for frame capture
  let previewCanvas = null;   // small preview shown in UI
  let filmstripFrames = [];   // array of canvases for filmstrip
  let currentTime   = 0;
  let isDark        = false;
  let isSignedIn    = false;
  let isLongForm    = false;
  let videoId       = null;
  let injected      = false;

  const FILMSTRIP_FRAMES = 12;

  // ── Boot ───────────────────────────────────────────────────────────────────
  const observer = new MutationObserver(() => tryInject());
  observer.observe(document.body, { childList: true, subtree: true });
  tryInject();

  function tryInject() {
    if (injected) return;

    // Detect if we're on a video edit page
    const url = location.href;
    if (!url.includes('studio.youtube.com/video/') && !url.includes('studio.youtube.com/shorts/')) return;

    // Extract video ID from URL
    const match = url.match(/\/(video|shorts|short)\/([^/?\s]+)/);
    if (!match) return;
    videoId = match[2];

    // Detect long-form vs Short — YouTube Studio shows different panels
    // We look for the thumbnail section container
    const thumbnailSection = findThumbnailSection();
    if (!thumbnailSection) return;

    // Check if it's a Short by looking for Short-specific labels
    isLongForm = detectLongForm();

    inject(thumbnailSection);
  }

  function findThumbnailSection() {
    // YouTube Studio's thumbnail section has various selectors across updates
    const selectors = [
      'ytcp-video-metadata-editor-sidepanel',
      '#thumbnail-editor',
      'ytcp-thumbnail-editor',
      '[label="Thumbnail"]',
      '.thumbnail-section',
      'ytcp-uploads-thumbnail-editor'
    ];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el) return el;
    }
    // Fallback: look for any element containing "Thumbnail" text in the sidebar
    const all = document.querySelectorAll('h2, h3, label, .label, ytcp-form-section-title');
    for (const el of all) {
      if (el.textContent.trim() === 'Thumbnail') {
        return el.closest('ytcp-form-section, .form-section, ytcp-video-section-content') || el.parentElement;
      }
    }
    return null;
  }

  function detectLongForm() {
    // Shorts typically have "Short" in breadcrumbs or URL
    return !location.href.includes('/shorts/') &&
           !document.title.toLowerCase().includes('short') &&
           !document.querySelector('[aria-label*="Short"]');
  }

  // ── Inject UI ──────────────────────────────────────────────────────────────
  function inject(anchor) {
    if (document.getElementById('shortthumb-root')) return;
    injected = true;

    // Detect YouTube Studio theme
    isDark = document.documentElement.getAttribute('dark') !== null ||
             document.body.classList.contains('dark') ||
             window.getComputedStyle(document.body).backgroundColor === 'rgb(15, 15, 15)';

    // Save theme preference
    chrome.storage.local.get(['st_dark', 'st_signed_in'], (data) => {
      if (data.st_dark !== undefined) isDark = data.st_dark;
      buildUI(anchor);
      checkAuthSilently();
    });
  }

  function buildUI(anchor) {
    const root = document.createElement('div');
    root.id = 'shortthumb-root';
    if (isDark) root.classList.add('dark');

    root.innerHTML = `
      <!-- Header -->
      <div class="st-header">
        <div class="st-logo">
          <div class="st-logo-icon">
            <svg viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg">
              <rect x="1" y="1" width="14" height="14" rx="2" fill="none" stroke="white" stroke-width="1.5"/>
              <polygon points="6,4.5 12,8 6,11.5" fill="white"/>
            </svg>
          </div>
          <span>Short<span class="highlight">Thumb</span></span>
        </div>
        <div class="st-header-right">
          <button class="st-theme-toggle" id="st-theme-btn" title="Toggle dark mode">
            ${isDark ? '☀️' : '🌙'}
          </button>
          <button class="st-auth-badge signed-out" id="st-auth-btn">
            Sign in
          </button>
        </div>
      </div>

      <!-- Body -->
      <div class="st-body">

        <!-- Suggestion bar — shown for long-form, hidden for Shorts -->
        ${isLongForm ? `
        <div class="st-suggestion">
          <span class="st-suggestion-icon">💡</span>
          <span><strong>Long-form video detected.</strong> YouTube Studio already lets you upload custom thumbnails for regular videos. ShortThumb is designed for <strong>Shorts</strong> — where frame-picking on PC isn't natively available.</span>
        </div>` : ''}

        <!-- Scrubber label -->
        <div class="st-scrubber-label">Pick a frame</div>

        <!-- Preview + Filmstrip -->
        <div class="st-preview-area">
          <div class="st-frame-preview">
            <canvas id="st-preview-canvas" width="90" height="160"></canvas>
            <div class="st-frame-label" id="st-frame-label">No video</div>
          </div>

          <div class="st-scrubber-area">
            <div class="st-filmstrip-wrapper st-shimmer" id="st-filmstrip-wrapper">
              <div class="st-filmstrip" id="st-filmstrip"></div>
              <div class="st-cursor" id="st-cursor" style="left: 0%"></div>
            </div>
            <div class="st-timestamp" id="st-timestamp">0:00 / 0:00</div>
          </div>
        </div>

        <!-- Divider -->
        <div class="st-divider">
          <div class="st-divider-line"></div>
          <span class="st-divider-text">or</span>
          <div class="st-divider-line"></div>
        </div>

        <!-- Action buttons -->
        <div class="st-actions">
          <button class="st-btn st-btn-primary" id="st-set-btn" disabled>
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M2 10L6 6L9 9L12 5L14 7" stroke="white" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
              <rect x="1" y="1" width="14" height="14" rx="2" stroke="white" stroke-width="1.5" fill="none"/>
            </svg>
            Set as Thumbnail
          </button>
          <button class="st-btn st-btn-secondary" id="st-upload-btn">
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M8 2v9M5 5L8 2l3 3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M2 12h12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
            </svg>
            Upload your own
          </button>
        </div>

        <!-- Status -->
        <div class="st-status" id="st-status"></div>
      </div>

      <!-- Hidden inputs -->
      <input type="file" id="st-file-input" accept="image/*">
      <video id="st-hidden-video" style="display:none" crossorigin="anonymous" preload="metadata"></video>
      <canvas id="st-capture-canvas" style="display:none"></canvas>
    `;

    // Insert after the anchor element
    anchor.insertAdjacentElement('afterend', root);

    // Wire up
    previewCanvas = root.querySelector('#st-preview-canvas');
    wireEvents(root);
    findAndLoadVideo();
  }

  // ── Wire events ────────────────────────────────────────────────────────────
  function wireEvents(root) {
    // Theme toggle
    root.querySelector('#st-theme-btn').addEventListener('click', () => {
      isDark = !isDark;
      root.classList.toggle('dark', isDark);
      root.querySelector('#st-theme-btn').textContent = isDark ? '☀️' : '🌙';
      chrome.storage.local.set({ st_dark: isDark });
    });

    // Auth
    root.querySelector('#st-auth-btn').addEventListener('click', () => {
      if (isSignedIn) {
        signOut();
      } else {
        signIn();
      }
    });

    // Filmstrip scrubbing
    const filmstripWrapper = root.querySelector('#st-filmstrip-wrapper');
    filmstripWrapper.addEventListener('mousemove', onFilmstripHover);
    filmstripWrapper.addEventListener('click', onFilmstripClick);

    // Set thumbnail button
    root.querySelector('#st-set-btn').addEventListener('click', onSetThumbnail);

    // Upload custom image
    root.querySelector('#st-upload-btn').addEventListener('click', () => {
      root.querySelector('#st-file-input').click();
    });

    root.querySelector('#st-file-input').addEventListener('change', onCustomUpload);
  }

  // ── Find the video being edited ────────────────────────────────────────────
  function findAndLoadVideo() {
    // YouTube Studio loads a hidden video player for the preview
    // We look for it, or fall back to asking user to interact
    const ytVideo = document.querySelector('video');
    if (ytVideo && ytVideo.src) {
      loadVideoIntoScrubber(ytVideo.src);
      return;
    }

    // Watch for video to appear
    const videoObserver = new MutationObserver(() => {
      const v = document.querySelector('video');
      if (v && v.src) {
        videoObserver.disconnect();
        loadVideoIntoScrubber(v.src);
      }
    });
    videoObserver.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });

    setStatus('Waiting for video to load…', 'loading');
  }

  function loadVideoIntoScrubber(src) {
    videoEl = document.getElementById('st-hidden-video');
    scrubCanvas = document.getElementById('st-capture-canvas');

    videoEl.src = src;
    videoEl.muted = true;

    videoEl.addEventListener('loadedmetadata', () => {
      scrubCanvas.width = 1080;
      scrubCanvas.height = 1920;
      buildFilmstrip();
      setStatus('', '');
    }, { once: true });

    videoEl.addEventListener('error', () => {
      // Video may be protected — show manual mode
      setStatus('Drag your Short video file here or use "Upload your own"', 'loading');
      enableDropZone();
    }, { once: true });

    videoEl.load();
  }

  // ── Build filmstrip ────────────────────────────────────────────────────────
  async function buildFilmstrip() {
    const wrapper = document.getElementById('st-filmstrip-wrapper');
    const filmstrip = document.getElementById('st-filmstrip');
    wrapper.classList.remove('st-shimmer');
    filmstrip.innerHTML = '';
    filmstripFrames = [];

    const duration = videoEl.duration;
    const interval = duration / FILMSTRIP_FRAMES;

    for (let i = 0; i < FILMSTRIP_FRAMES; i++) {
      const t = i * interval;
      const frameCanvas = document.createElement('canvas');
      frameCanvas.className = 'st-filmstrip-frame';
      frameCanvas.width = 60;
      frameCanvas.height = 52;
      filmstrip.appendChild(frameCanvas);
      filmstripFrames.push({ canvas: frameCanvas, time: t });

      await seekAndCapture(t, frameCanvas, 60, 52);
    }

    // Draw first frame in preview
    updatePreview(0);
    enableSetButton();
  }

  function seekAndCapture(time, targetCanvas, w, h) {
    return new Promise(resolve => {
      const onSeeked = () => {
        const ctx = targetCanvas.getContext('2d');
        ctx.drawImage(videoEl, 0, 0, w, h);
        videoEl.removeEventListener('seeked', onSeeked);
        resolve();
      };
      videoEl.addEventListener('seeked', onSeeked);
      videoEl.currentTime = time;
    });
  }

  // ── Filmstrip interaction ──────────────────────────────────────────────────
  function getTimeFromX(e) {
    const wrapper = document.getElementById('st-filmstrip-wrapper');
    const rect = wrapper.getBoundingClientRect();
    const x = Math.max(0, Math.min(e.clientX - rect.left, rect.width));
    const pct = x / rect.width;
    return { pct, time: pct * (videoEl?.duration || 0) };
  }

  function onFilmstripHover(e) {
    if (!videoEl) return;
    const { pct, time } = getTimeFromX(e);
    const cursor = document.getElementById('st-cursor');
    cursor.style.left = (pct * 100) + '%';
    updateTimestamp(time);
  }

  function onFilmstripClick(e) {
    if (!videoEl) return;
    const { pct, time } = getTimeFromX(e);
    currentTime = time;
    updatePreview(time);
    enableSetButton();
  }

  function updateTimestamp(time) {
    const el = document.getElementById('st-timestamp');
    if (!videoEl) return;
    el.textContent = `${formatTime(time)} / ${formatTime(videoEl.duration)}`;
  }

  function formatTime(s) {
    if (!s || isNaN(s)) return '0:00';
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60).toString().padStart(2, '0');
    return `${m}:${sec}`;
  }

  async function updatePreview(time) {
    if (!videoEl) return;
    await seekAndCapture(time, previewCanvas, 90, 160);
    document.getElementById('st-frame-label').textContent = formatTime(time);
    updateTimestamp(time);
    currentTime = time;
  }

  // ── Drop zone fallback ─────────────────────────────────────────────────────
  function enableDropZone() {
    const wrapper = document.getElementById('st-filmstrip-wrapper');
    wrapper.style.cursor = 'pointer';
    wrapper.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;height:100%;color:#888;font-size:11px;font-family:DM Sans,sans-serif;">Drop your video file here</div>`;

    wrapper.addEventListener('dragover', e => { e.preventDefault(); wrapper.style.borderColor = 'var(--st-red)'; });
    wrapper.addEventListener('dragleave', () => { wrapper.style.borderColor = ''; });
    wrapper.addEventListener('drop', e => {
      e.preventDefault();
      wrapper.style.borderColor = '';
      const file = e.dataTransfer.files[0];
      if (file && file.type.startsWith('video/')) {
        const url = URL.createObjectURL(file);
        loadVideoIntoScrubber(url);
      }
    });
  }

  // ── Auth ───────────────────────────────────────────────────────────────────
  function checkAuthSilently() {
    chrome.runtime.sendMessage({ type: 'GET_TOKEN', interactive: false }, (res) => {
      if (res?.token) setSignedIn(true);
    });
  }

  function signIn() {
    setStatus('Opening Google sign-in…', 'loading');
    chrome.runtime.sendMessage({ type: 'GET_TOKEN', interactive: true }, (res) => {
      if (res?.token) {
        setSignedIn(true);
        setStatus('Signed in!', 'success');
        setTimeout(() => setStatus('', ''), 2000);
      } else {
        setStatus('Sign-in failed. Try again.', 'error');
      }
    });
  }

  function signOut() {
    chrome.runtime.sendMessage({ type: 'REVOKE_TOKEN' }, () => {
      setSignedIn(false);
      setStatus('Signed out.', 'loading');
      setTimeout(() => setStatus('', ''), 2000);
    });
  }

  function setSignedIn(val) {
    isSignedIn = val;
    const btn = document.getElementById('st-auth-btn');
    if (!btn) return;
    if (val) {
      btn.className = 'st-auth-badge signed-in';
      btn.innerHTML = '<span class="st-auth-dot"></span> Connected';
    } else {
      btn.className = 'st-auth-badge signed-out';
      btn.innerHTML = 'Sign in';
    }
    chrome.storage.local.set({ st_signed_in: val });
    enableSetButton();
  }

  function enableSetButton() {
    const btn = document.getElementById('st-set-btn');
    if (!btn) return;
    btn.disabled = !(isSignedIn && videoEl && !isNaN(videoEl.duration));
  }

  // ── Set thumbnail via API ──────────────────────────────────────────────────
  async function onSetThumbnail() {
    if (!isSignedIn) { signIn(); return; }
    if (!videoEl) return;

    const btn = document.getElementById('st-set-btn');
    btn.disabled = true;
    btn.innerHTML = '<div class="st-spinner"></div> Uploading…';
    setStatus('Setting thumbnail…', 'loading');

    // Capture full-res frame
    const ctx = scrubCanvas.getContext('2d');
    videoEl.currentTime = currentTime;
    await new Promise(r => videoEl.addEventListener('seeked', r, { once: true }));
    ctx.drawImage(videoEl, 0, 0, 1080, 1920);

    const dataUrl = scrubCanvas.toDataURL('image/png');

    chrome.runtime.sendMessage({ type: 'SET_THUMBNAIL', videoId, blob: dataUrl }, (res) => {
      btn.disabled = false;
      btn.innerHTML = `<svg width="13" height="13" viewBox="0 0 16 16" fill="none"><path d="M2 10L6 6L9 9L12 5L14 7" stroke="white" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><rect x="1" y="1" width="14" height="14" rx="2" stroke="white" stroke-width="1.5" fill="none"/></svg> Set as Thumbnail`;

      if (res?.success) {
        setStatus('✓ Thumbnail updated!', 'success');
        setTimeout(() => setStatus('', ''), 3000);
      } else {
        setStatus(`Error: ${res?.error || 'Unknown error'}`, 'error');
      }
    });
  }

  // ── Upload custom image ────────────────────────────────────────────────────
  function onCustomUpload(e) {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        // Draw to preview
        const ctx = previewCanvas.getContext('2d');
        ctx.drawImage(img, 0, 0, 90, 160);
        document.getElementById('st-frame-label').textContent = 'Custom';

        // Draw to full-res canvas for upload
        const fullCtx = scrubCanvas.getContext('2d');
        fullCtx.drawImage(img, 0, 0, 1080, 1920);

        // Auto-upload if signed in
        if (isSignedIn) {
          onSetThumbnailFromCanvas();
        } else {
          setStatus('Sign in to set this as your thumbnail.', 'loading');
          signIn();
        }
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  async function onSetThumbnailFromCanvas() {
    const btn = document.getElementById('st-set-btn');
    btn.disabled = true;
    btn.innerHTML = '<div class="st-spinner"></div> Uploading…';
    setStatus('Setting thumbnail…', 'loading');

    const dataUrl = scrubCanvas.toDataURL('image/png');

    chrome.runtime.sendMessage({ type: 'SET_THUMBNAIL', videoId, blob: dataUrl }, (res) => {
      btn.disabled = false;
      btn.innerHTML = `<svg width="13" height="13" viewBox="0 0 16 16" fill="none"><path d="M2 10L6 6L9 9L12 5L14 7" stroke="white" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><rect x="1" y="1" width="14" height="14" rx="2" stroke="white" stroke-width="1.5" fill="none"/></svg> Set as Thumbnail`;
      if (res?.success) {
        setStatus('✓ Custom thumbnail set!', 'success');
        setTimeout(() => setStatus('', ''), 3000);
      } else {
        setStatus(`Error: ${res?.error || 'Unknown error'}`, 'error');
      }
    });
  }

  // ── Helpers ────────────────────────────────────────────────────────────────
  function setStatus(msg, type) {
    const el = document.getElementById('st-status');
    if (!el) return;
    el.textContent = msg;
    el.className = `st-status ${type}`;
  }

  // Re-inject on navigation (YouTube Studio is an SPA)
  let lastUrl = location.href;
  new MutationObserver(() => {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      injected = false;
      videoEl = null;
      const old = document.getElementById('shortthumb-root');
      if (old) old.remove();
      setTimeout(tryInject, 1200);
    }
  }).observe(document, { subtree: true, childList: true });

})();
