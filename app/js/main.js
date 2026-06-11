/* Screen router + launch-param handling + global key dispatch.
 * Screens: player (1), keyprobe (2), bench (3). Back (461/27) returns to player. */
(function () {
  'use strict';

  var SCREENS = {
    player: { el: 'screen-player', mod: Player, key: 49 },
    keyprobe: { el: 'screen-keyprobe', mod: KeyProbe, key: 50 },
    bench: { el: 'screen-bench', mod: Bench, key: 51 }
  };
  var current = null;

  function launchParams() {
    try {
      var sys = window.webOSSystem || window.PalmSystem;
      if (sys && sys.launchParams) {
        var p = JSON.parse(sys.launchParams);
        if (p && typeof p === 'object') return p;
      }
    } catch (e) { /* fall through to query string */ }
    var out = {};
    try {
      var q = location.search.replace(/^\?/, '');
      if (q) q.split('&').forEach(function (kv) {
        var i = kv.indexOf('=');
        if (i > 0) out[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1));
      });
    } catch (e) { /* no params */ }
    return out;
  }

  function showScreen(name) {
    if (!SCREENS[name] || name === current) return;
    if (current) {
      document.getElementById(SCREENS[current].el).classList.add('hidden');
      SCREENS[current].mod.hide();
    }
    current = name;
    document.getElementById(SCREENS[name].el).classList.remove('hidden');
    SCREENS[name].mod.show();
  }

  function applyParams(p) {
    if (p.src && Player.start) Player.start(p.src);
    if (p.screen && SCREENS[p.screen]) showScreen(p.screen);
    if (p.screen === 'bench' && (p.autorun === undefined || p.autorun)) Bench.run();
  }

  function onKeyDown(e) {
    /* screen switching */
    for (var name in SCREENS) {
      if (e.keyCode === SCREENS[name].key) { showScreen(name); return; }
    }
    /* Back: webOS TV sends 461, keyboards send Esc (27) */
    if (e.keyCode === 461 || e.keyCode === 27) {
      if (current !== 'player') showScreen('player');
      e.preventDefault();
      return;
    }
    SCREENS[current].mod.handleKey(e);
  }

  document.addEventListener('DOMContentLoaded', function () {
    var params = launchParams();
    Player.init(params);
    KeyProbe.init();
    Bench.init();
    current = 'player';
    Player.show();
    document.addEventListener('keydown', onKeyDown);
    if (params.screen) applyParams(params);

    /* relaunch with new params while already running (ares-launch -p ...) */
    document.addEventListener('webOSRelaunch', function (e) {
      applyParams((e && e.detail) || launchParams());
    });

    /* hooks for the CDP profiler (docs/04) */
    window.__lab = {
      version: 1,
      stats: Player.stats,
      bench: Bench.run,
      benchResult: Bench.result,
      keys: KeyProbe.log,
      screen: function (n) { showScreen(n); }
    };
  });
})();
