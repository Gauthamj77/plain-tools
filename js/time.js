(function () {
  var form = document.getElementById('converter');
  if (!form) return;

  var input = document.getElementById('time');
  var out = document.getElementById('out');
  var unit = document.getElementById('unit');
  var label = document.getElementById('result-label');
  var hint = document.getElementById('hint');
  var status = document.getElementById('status');
  var nowBtn = document.getElementById('now');
  var copyBtn = document.getElementById('copy');
  var swapBtn = document.getElementById('swap');
  var gear = document.getElementById('gear');
  var body = document.getElementById('converter-body');
  var panel = document.getElementById('settings');
  var note = document.getElementById('settings-note');
  var doneBtn = document.getElementById('done');
  var direction = document.getElementById('direction');
  var foot = document.getElementById('foot');
  var switches = Array.prototype.slice.call(panel.querySelectorAll('[data-option]'));
  var radios = { '24': document.getElementById('dir-24'), '12': document.getElementById('dir-12') };

  var MODES = {
    '24': { placeholder: '14:30', hint: 'For example 14:30 or 1430.', result: '12-hour time' },
    '12': { placeholder: '2:30 pm', hint: 'Add am or pm, for example 2:30 pm.', result: '24-hour time' }
  };
  var mode = '24';
  var current = null;
  var timer = null;
  var sample = true; // the time shown on opening is only an example

  // "1430", "14:30", "14.30", "9", "2 pm", "2:30pm", "11:59 p.m."
  var PATTERN = /^(\d{1,2})(?:[:.h ]?(\d{2}))?\s*(?:([ap])\.?m?\.?)?$/i;

  // "14:" or "14:3" is unfinished, not wrong.
  var UNFINISHED = /^\d{1,2}(?:[:.h ]\d?)?$/i;

  // What the card shows. Everything is on unless the person turned it off here.
  var KEY = 'plainTools.timeSettings';
  var options = { now: true, swap: true, copy: true, reverse: true };
  try {
    var saved = JSON.parse(localStorage.getItem(KEY));
    Object.keys(options).forEach(function (k) {
      if (saved && saved[k] === false) options[k] = false;
    });
  } catch (e) { /* storage blocked or unreadable: keep everything on */ }

  function pad(n) { return n < 10 ? '0' + n : String(n); }

  function parse(raw) {
    var m = PATTERN.exec(raw.trim());
    if (!m) return null;
    var h = parseInt(m[1], 10);
    var min = m[2] ? parseInt(m[2], 10) : 0;
    var mer = m[3] ? m[3].toLowerCase() : '';
    if (min > 59) return null;
    if (mer) {
      if (h < 1 || h > 12) return null;
      var h24 = (h % 12) + (mer === 'p' ? 12 : 0);
      return { from: '12', value: pad(h24) + ':' + pad(min), unit: '' };
    }
    if (h > 23) return null;
    var period = h >= 12 ? 'PM' : 'AM';
    var h12 = h % 12 === 0 ? 12 : h % 12;
    return { from: '24', value: h12 + ':' + pad(min), unit: period };
  }

  function show(text, u, lab) {
    out.textContent = text;
    unit.textContent = u;
    label.textContent = lab;
  }

  function setMode(next) {
    mode = next;
    radios[next].checked = true;
    input.placeholder = MODES[next].placeholder;
  }

  // Shows the empty state, or an error when a message is given.
  function clear(error) {
    current = null;
    if (error) {
      input.setAttribute('aria-invalid', 'true');
      hint.setAttribute('data-state', 'error');
    } else {
      input.removeAttribute('aria-invalid');
      hint.removeAttribute('data-state');
    }
    hint.textContent = error || MODES[mode].hint;
    show('', '', MODES[mode].result);
    copyBtn.disabled = true;
    swapBtn.disabled = true;
  }

  // done is true once the person has finished: they left the box or pressed Enter.
  function update(done) {
    var raw = input.value.trim();
    if (!raw) return clear();

    var r = parse(raw);
    if (!r) {
      if (done !== true && UNFINISHED.test(raw)) return clear();
      return clear('That does not look like a time. Try ' + MODES[mode].placeholder + '.');
    }

    if (r.from !== mode) {
      // With 12-hour to 24-hour turned off, the direction never flips.
      if (!options.reverse) return clear('Use 24-hour time here, for example 14:30.');
      // In 12-hour mode, a bare 1 to 12 is still being typed: wait for am or pm.
      var hour = parseInt(raw, 10);
      if (mode === '12' && hour >= 1 && hour <= 12) return clear();
      // Otherwise the time is clearly the other format, so flip the switch.
      setMode(r.from);
    }

    input.removeAttribute('aria-invalid');
    hint.removeAttribute('data-state');
    hint.textContent = MODES[mode].hint;
    current = r;
    show(r.value, r.unit, MODES[mode].result);
    copyBtn.disabled = false;
    swapBtn.disabled = false;
  }

  function resultText() {
    return current.unit ? current.value + ' ' + current.unit : current.value;
  }

  function say(msg) {
    status.textContent = msg;
    clearTimeout(timer);
    timer = setTimeout(function () { status.textContent = ''; }, 2500);
  }

  function applyOptions() {
    nowBtn.hidden = !options.now;
    swapBtn.hidden = !(options.swap && options.reverse); // swapping needs both directions
    copyBtn.hidden = !options.copy;
    foot.hidden = nowBtn.hidden && swapBtn.hidden && copyBtn.hidden;
    direction.hidden = !options.reverse;
    switches.forEach(function (box) {
      var key = box.getAttribute('data-option');
      box.checked = options[key];
      if (key === 'swap') {
        box.disabled = !options.reverse;
        box.checked = options.swap && options.reverse;
      }
    });
    if (!options.reverse && mode === '12') {
      var carried = current ? current.value : ''; // the same time, now as 24-hour
      setMode('24');
      input.value = carried;
      update();
    }
  }

  function openSettings(open) {
    panel.hidden = !open;
    body.hidden = open;
    gear.setAttribute('aria-expanded', String(open));
    (open ? switches[0] : gear).focus();
  }

  gear.addEventListener('click', function () { openSettings(panel.hidden); });
  doneBtn.addEventListener('click', function () { openSettings(false); });
  panel.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') openSettings(false);
  });
  switches.forEach(function (box) {
    box.addEventListener('change', function () {
      options[box.getAttribute('data-option')] = box.checked;
      applyOptions();
      try {
        localStorage.setItem(KEY, JSON.stringify(options));
        note.textContent = 'Saved on this device.';
      } catch (e) {
        note.textContent = 'This browser would not save these, so they last until you leave.';
      }
    });
  });

  // The first visit to the box clears the example, ready to type over.
  input.addEventListener('focus', function () {
    if (sample && input.value === input.defaultValue) {
      input.value = '';
      update();
    }
    sample = false;
  });
  input.addEventListener('input', function () { update(false); });
  input.addEventListener('blur', function () { update(true); });
  form.addEventListener('submit', function (e) { e.preventDefault(); update(true); });

  nowBtn.addEventListener('click', function () {
    sample = false; // what this puts in the box is theirs to keep
    var d = new Date();
    var now24 = pad(d.getHours()) + ':' + pad(d.getMinutes());
    if (mode === '24') {
      input.value = now24;
    } else {
      var as12 = parse(now24);
      input.value = as12.value + ' ' + as12.unit.toLowerCase();
    }
    update();
    input.focus();
  });

  Object.keys(radios).forEach(function (key) {
    radios[key].addEventListener('change', function () {
      setMode(key);
      input.value = '';
      update();
    });
  });

  swapBtn.addEventListener('click', function () {
    if (!current) return;
    sample = false;
    var next = resultText().toLowerCase();
    setMode(mode === '24' ? '12' : '24');
    input.value = next;
    update();
  });

  copyBtn.addEventListener('click', function () {
    if (!current) return;
    var text = resultText();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        function () { say('Copied ' + text + '.'); },
        function () { say('Copy was blocked. Select the time and copy it by hand.'); }
      );
    } else {
      say('Copy is not available here. Select the time and copy it by hand.');
    }
  });

  // A reload can restore the switch or the field, so start from what is shown.
  setMode(radios['12'].checked && options.reverse ? '12' : '24');
  update();
  applyOptions();
  gear.hidden = false;
})();
