/* Calibration micro-benchmark (docs/05-calibration.md).
 *
 * Fixed-work kernels, seeded PRNG, no Date/transcendental dependence in the
 * measured loops. DO NOT change kernel bodies or iteration counts without
 * bumping BENCH_VERSION — results are only comparable within a version.
 *
 * Emits: console.log('BENCH_RESULT ' + JSON.stringify(result))
 * Composite = geometric mean over kernels of (1000 / median_ms). */
var Bench = (function () {
  'use strict';

  var BENCH_VERSION = 1;
  var REPS = 5;

  function makeRng(seed) {
    var x = seed >>> 0;
    return function () {
      x ^= x << 13; x >>>= 0;
      x ^= x >>> 17;
      x ^= x << 5; x >>>= 0;
      return x;
    };
  }

  /* Each kernel returns a checksum so V8 can't dead-code-eliminate it. */
  var KERNELS = [
    ['int', function () {
      var r = makeRng(0xC0FFEE), a = 0;
      for (var i = 0; i < 12000000; i++) {
        a = (a + (r() & 0xffff)) | 0;
        a = (a ^ (a << 3)) | 0;
        a = (a + (a >>> 7)) | 0;
      }
      return a;
    }],
    ['fp', function () {
      var s = 0.5, a = 0;
      for (var i = 0; i < 4000000; i++) {
        s = s * 1.0000001 + 0.0000001;
        a += Math.sqrt(s) * 0.5 - s * 0.25;
      }
      return a;
    }],
    ['str', function () {
      var r = makeRng(7), n = 0, re = /[a-k]{2}/;
      for (var i = 0; i < 30000; i++) {
        var parts = [];
        for (var j = 0; j < 16; j++) parts.push((r() % 1000000).toString(36));
        var s = parts.join('-');
        if (re.test(s)) n++;
        n += s.split('-').length + s.indexOf('zz');
      }
      return n;
    }],
    ['sort', function () {
      var r = makeRng(42), a = new Array(150000);
      for (var i = 0; i < a.length; i++) a[i] = r() % 1000000;
      a.sort(function (x, y) { return x - y; });
      return a[0] + a[a.length - 1];
    }],
    ['json', function () {
      var doc = { items: [] };
      for (var i = 0; i < 400; i++) {
        doc.items.push({ id: i, t: 'item-' + i, n: i * 1.5, arr: [i & 7, i & 15, i & 31] });
      }
      var sum = 0;
      for (var k = 0; k < 60; k++) {
        var s = JSON.stringify(doc);
        var d2 = JSON.parse(s);
        sum += d2.items[k % 400].n + s.length;
      }
      return sum;
    }],
    ['gc', function () {
      var r = makeRng(99), live = [], sum = 0;
      for (var i = 0; i < 250000; i++) {
        var o = { a: r() % 100, b: 'x' + (i & 1023), c: [i & 7, i & 15] };
        if ((i & 1023) === 0) live.push(o);
        if (live.length > 64) live.shift();
        sum += o.a;
      }
      return sum + live.length;
    }]
  ];

  var running = false;
  var lastResult = null;
  var statusEl, tableBody, summaryEl;

  function median(arr) {
    var a = arr.slice().sort(function (x, y) { return x - y; });
    var m = a.length >> 1;
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }

  function pause(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function setStatus(s) { if (statusEl) statusEl.textContent = s; }

  function renderTable(times, medians) {
    if (!tableBody) return;
    var html = '';
    for (var i = 0; i < KERNELS.length; i++) {
      var name = KERNELS[i][0];
      var reps = (times[name] || []).map(function (v) { return v.toFixed(0); }).join(' ');
      var med = medians && medians[name] !== undefined ? medians[name].toFixed(1) : '';
      html += '<tr><td>' + name + '</td><td>' + reps + '</td><td>' + med + '</td></tr>';
    }
    tableBody.innerHTML = html;
  }

  function run() {
    if (running) return Promise.resolve(lastResult);
    running = true;
    var times = {};
    KERNELS.forEach(function (k) { times[k[0]] = []; });

    var chain = Promise.resolve();
    for (var rep = 1; rep <= REPS; rep++) {
      KERNELS.forEach(function (k) {
        var name = k[0], fn = k[1];
        chain = chain.then(function () {
          setStatus('running ' + name + ' (' + (times[name].length + 1) + '/' + REPS + ')');
          return pause(60); /* let the UI update + GC settle between kernels */
        }).then(function () {
          var t0 = performance.now();
          var sink = fn();
          var ms = performance.now() - t0;
          if (sink === Infinity) console.log(sink); /* keep checksum alive */
          times[name].push(ms);
          renderTable(times, null);
        });
      });
    }

    return chain.then(function () {
      var medians = {}, logSum = 0;
      KERNELS.forEach(function (k) {
        var name = k[0];
        medians[name] = median(times[name]);
        logSum += Math.log(1000 / medians[name]);
      });
      var composite = Math.exp(logSum / KERNELS.length);
      lastResult = {
        benchVersion: BENCH_VERSION,
        ua: navigator.userAgent,
        ts: Date.now(),
        reps: REPS,
        kernels: {},
        composite: Math.round(composite * 1000) / 1000
      };
      KERNELS.forEach(function (k) {
        var name = k[0];
        lastResult.kernels[name] = {
          reps: times[name].map(function (v) { return Math.round(v * 10) / 10; }),
          median: Math.round(medians[name] * 10) / 10
        };
      });
      console.log('BENCH_RESULT ' + JSON.stringify(lastResult));
      renderTable(times, medians);
      if (summaryEl) {
        summaryEl.textContent = 'composite ' + lastResult.composite +
          '  (benchVersion ' + BENCH_VERSION + ', ' + REPS + ' reps)';
      }
      setStatus('done');
      running = false;
      return lastResult;
    });
  }

  function init() {
    statusEl = document.getElementById('bench-status');
    tableBody = document.querySelector('#bench-table tbody');
    summaryEl = document.getElementById('bench-summary');
  }

  function handleKey(e) {
    if (e.keyCode === 13) { run(); return true; }
    return false;
  }

  return {
    init: init,
    show: function () {},
    hide: function () {},
    handleKey: handleKey,
    run: run,
    result: function () { return lastResult; }
  };
})();
