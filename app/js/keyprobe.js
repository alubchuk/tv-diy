/* Key probe screen: dumps keydown/keyup as WAM delivers them.
 * Used for IR keymap bring-up (docs/03) and input-latency runs (docs/06 K). */
var KeyProbe = (function () {
  'use strict';

  var MAX_ROWS = 14;
  var log = [];
  var tbody = null;
  var visible = false;
  var lastDownTs = null;

  function onKey(e) {
    var dt = null;
    if (e.type === 'keydown') {
      if (lastDownTs !== null) dt = Math.round((e.timeStamp - lastDownTs) * 10) / 10;
      lastDownTs = e.timeStamp;
    }
    var entry = {
      type: e.type,
      key: e.key,
      code: e.code,
      keyCode: e.keyCode,
      repeat: !!e.repeat,
      dt: dt,
      timeStamp: e.timeStamp
    };
    log.push(entry);
    if (log.length > 500) log.shift();
    if (visible) render();
  }

  function render() {
    var rows = log.slice(-MAX_ROWS).reverse();
    var html = '';
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      html += '<tr><td>' + r.type + '</td><td>' + r.key + '</td><td>' + r.code +
              '</td><td>' + r.keyCode + '</td><td>' + (r.repeat ? 'R' : '') +
              '</td><td>' + (r.dt === null ? '' : r.dt) + '</td></tr>';
    }
    tbody.innerHTML = html;
  }

  function init() {
    tbody = document.querySelector('#keylog tbody');
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('keyup', onKey, true);
  }

  return {
    init: init,
    show: function () { visible = true; render(); },
    hide: function () { visible = false; },
    handleKey: function () { return false; },
    log: log
  };
})();
