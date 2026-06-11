/* Player screen: hls.js + <video>, tile row for focus nav, stats overlay.
 * Written against both OSE (Chromium 120) and older TV runtimes (Chromium 79+):
 * no optional chaining / nullish coalescing. */
var Player = (function () {
  'use strict';

  var DEFAULT_SRC = 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8';
  var HLS_CDN = 'https://cdn.jsdelivr.net/npm/hls.js@1/dist/hls.min.js';
  var TILE_COUNT = 8;

  var video, statsEl, tilesEl;
  var hls = null;
  var src = DEFAULT_SRC;
  var statsTimer = null;
  var focusIdx = 0;
  var lastStats = {};
  var counters = { hlsErrors: 0, stalls: 0 };
  var emeClearKey = 'probing';

  function loadScript(url) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = url;
      s.onload = resolve;
      s.onerror = function () { reject(new Error('failed to load ' + url)); };
      document.head.appendChild(s);
    });
  }

  function probeEme() {
    if (!navigator.requestMediaKeySystemAccess) { emeClearKey = 'no EME API'; return; }
    navigator.requestMediaKeySystemAccess('org.w3.clearkey', [{
      initDataTypes: ['cenc', 'keyids'],
      videoCapabilities: [{ contentType: 'video/mp4; codecs="avc1.42E01E"' }],
      audioCapabilities: [{ contentType: 'audio/mp4; codecs="mp4a.40.2"' }]
    }]).then(function () { emeClearKey = 'yes'; },
             function () { emeClearKey = 'NO'; });
  }

  function bufferedAhead() {
    var ct = video.currentTime;
    for (var i = 0; i < video.buffered.length; i++) {
      if (video.buffered.start(i) <= ct && ct <= video.buffered.end(i)) {
        return video.buffered.end(i) - ct;
      }
    }
    return 0;
  }

  function collectStats() {
    var q = video.getVideoPlaybackQuality ? video.getVideoPlaybackQuality() : null;
    var level = (hls && hls.currentLevel >= 0 && hls.levels) ? hls.levels[hls.currentLevel] : null;
    var mem = window.performance && performance.memory ? performance.memory : null;
    lastStats = {
      t: Date.now(),
      src: src,
      currentTime: Math.round(video.currentTime * 10) / 10,
      paused: video.paused,
      readyState: video.readyState,
      size: video.videoWidth + 'x' + video.videoHeight,
      bufferAheadSec: Math.round(bufferedAhead() * 100) / 100,
      droppedFrames: q ? q.droppedVideoFrames : (video.webkitDroppedFrameCount || 0),
      totalFrames: q ? q.totalVideoFrames : (video.webkitDecodedFrameCount || 0),
      level: level ? (level.height + 'p @ ' + Math.round(level.bitrate / 1000) + 'kbps') : '-',
      bandwidthEst: hls ? Math.round(hls.bandwidthEstimate / 1000) + 'kbps' : '-',
      hlsErrors: counters.hlsErrors,
      stalls: counters.stalls,
      jsHeapMB: mem ? Math.round(mem.usedJSHeapSize / 1048576 * 10) / 10 : null,
      emeClearKey: emeClearKey
    };
    return lastStats;
  }

  function renderStats() {
    var s = collectStats();
    statsEl.textContent =
      'src        ' + s.src.split('/').slice(-1)[0] + '\n' +
      'time       ' + s.currentTime + 's  rs=' + s.readyState + (s.paused ? '  PAUSED' : '') + '\n' +
      'video      ' + s.size + '  ' + s.level + '\n' +
      'buffer     ' + s.bufferAheadSec + 's ahead\n' +
      'frames     ' + s.droppedFrames + ' dropped / ' + s.totalFrames + '\n' +
      'bw est     ' + s.bandwidthEst + '\n' +
      'errors     ' + s.hlsErrors + ' (stalls ' + s.stalls + ')\n' +
      'js heap    ' + (s.jsHeapMB === null ? 'n/a' : s.jsHeapMB + ' MB') + '\n' +
      'clearkey   ' + s.emeClearKey;
  }

  function start(overrideSrc) {
    if (overrideSrc) src = overrideSrc;
    if (hls) { hls.destroy(); hls = null; }
    var boot = window.Hls ? Promise.resolve() : loadScript(HLS_CDN);
    boot.then(function () {
      if (!window.Hls || !Hls.isSupported()) {
        statsEl.textContent = 'hls.js/MSE unsupported on this runtime';
        return;
      }
      hls = new Hls({ enableWorker: true });
      hls.on(Hls.Events.ERROR, function (ev, data) {
        counters.hlsErrors++;
        if (data && data.details === 'bufferStalledError') counters.stalls++;
      });
      hls.loadSource(src);
      hls.attachMedia(video);
      video.muted = true; /* autoplay-policy safe; M unmutes */
      var p = video.play();
      if (p && p.catch) p.catch(function () {});
    }).catch(function (e) {
      statsEl.textContent = String(e);
    });
  }

  function buildTiles() {
    for (var i = 0; i < TILE_COUNT; i++) {
      var d = document.createElement('div');
      d.className = 'tile' + (i === 0 ? ' focus' : '');
      d.textContent = 'tile ' + i;
      tilesEl.appendChild(d);
    }
  }

  function moveFocus(delta) {
    var tiles = tilesEl.children;
    tiles[focusIdx].classList.remove('focus');
    focusIdx = (focusIdx + delta + TILE_COUNT) % TILE_COUNT;
    tiles[focusIdx].classList.add('focus');
  }

  function activateFocused() {
    var tile = tilesEl.children[focusIdx];
    tile.classList.toggle('active');
    if (video.paused) { var p = video.play(); if (p && p.catch) p.catch(function () {}); }
    else video.pause();
  }

  function handleKey(e) {
    switch (e.keyCode) {
      case 37: moveFocus(-1); return true;          /* left */
      case 39: moveFocus(1); return true;           /* right */
      case 13: activateFocused(); return true;      /* OK */
      case 77: video.muted = !video.muted; return true;       /* M */
      case 83: video.currentTime += 30; return true;          /* S */
    }
    return false;
  }

  function show() {
    if (!statsTimer) statsTimer = setInterval(renderStats, 500);
  }

  function hide() {
    if (statsTimer) { clearInterval(statsTimer); statsTimer = null; }
  }

  function init(params) {
    video = document.getElementById('video');
    statsEl = document.getElementById('stats');
    tilesEl = document.getElementById('tiles');
    buildTiles();
    probeEme();
    start(params && params.src);
  }

  return {
    init: init,
    show: show,
    hide: hide,
    handleKey: handleKey,
    start: start,
    stats: collectStats
  };
})();
