(function () {
  var form = document.getElementById('currency');
  if (!form) return;

  var API = 'https://api.frankfurter.dev/v2';
  var KEY = 'plainTools.currencyPair';
  var DEFAULT = { from: 'USD', to: 'INR' };

  var amount = document.getElementById('amount');
  var from = document.getElementById('from');
  var to = document.getElementById('to');
  var out = document.getElementById('out');
  var unit = document.getElementById('unit');
  var fig = document.getElementById('fig');
  var label = document.getElementById('rate-label');
  var hint = document.getElementById('hint');
  var status = document.getElementById('status');
  var swapBtn = document.getElementById('swap');
  var copyBtn = document.getElementById('copy');
  var keepBtn = document.getElementById('keep');
  var retryBtn = document.getElementById('retry');
  var picker = document.getElementById('picker');
  var slot = document.getElementById('slot');
  var pickerTitle = document.getElementById('picker-title');
  var search = document.getElementById('picker-search');
  var results = document.getElementById('picker-list');
  var empty = document.getElementById('picker-empty');
  var count = document.getElementById('picker-count');
  var closeBtn = document.getElementById('picker-close');

  var HINT = hint.textContent;
  var rate = null;      // { value, date } for the pair on screen
  var table = null;     // every rate against USD, fetched once a visit
  var failed = false;   // the table could not be loaded
  var listFailed = false;
  var WAIT = 15000;     // give up on the service after this long
  var timer = null;
  var start = savedPair() || DEFAULT;
  // Until the full list arrives, only the two default currencies are known.
  var currencies = [{ code: 'USD', name: 'United States Dollar' }, { code: 'INR', name: 'Indian Rupee' }];
  var picking = null;   // the From or To button the search panel is open for

  // The starting pair is kept in this browser only. Storage can be blocked.
  function savedPair() {
    try {
      var p = JSON.parse(localStorage.getItem(KEY));
      if (p && /^[A-Z]{3}$/.test(p.from) && /^[A-Z]{3}$/.test(p.to) && p.from !== p.to) return p;
    } catch (e) { /* fall back to the default pair */ }
    return null;
  }

  function getJSON(url) {
    var stop = new AbortController();
    var limit = setTimeout(function () { stop.abort(); }, WAIT);
    return fetch(url, { signal: stop.signal }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    }).finally(function () { clearTimeout(limit); });
  }

  // From and To are buttons; each keeps its currency code as its value.
  function setCode(button, code) {
    var known = currencies.filter(function (c) { return c.code === code; })[0];
    button.value = code;
    button.textContent = known ? code + ' ' + known.name : code;
  }

  function fillList(list) {
    currencies = list.map(function (c) { return { code: c.iso_code, name: c.name }; });
    setCode(from, from.value);
    setCode(to, to.value);
    if (picker.open) listMatches();
  }

  // Lower case without accents, so "zloty" finds Złoty and "dong" finds Đồng.
  function plain(text) {
    return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u02bb]/g, '').replace(/\u0142/g, 'l').replace(/\u0111/g, 'd');
  }

  // Codes that start with the search come first, then names with a word that
  // does, then anything that contains it.
  function matches(query) {
    var q = plain(query.trim());
    if (!q) return currencies;
    var groups = [[], [], []];
    currencies.forEach(function (c) {
      var code = plain(c.code), name = plain(c.name);
      if (code.indexOf(q) === 0) groups[0].push(c);
      else if ((' ' + name).indexOf(' ' + q) !== -1) groups[1].push(c);
      else if ((code + ' ' + name).indexOf(q) !== -1) groups[2].push(c);
    });
    return groups[0].concat(groups[1], groups[2]);
  }

  function listMatches() {
    var found = matches(search.value);
    results.textContent = '';
    found.forEach(function (c, i) {
      var item = document.createElement('li');
      var option = document.createElement('button');
      var code = document.createElement('span');
      var name = document.createElement('span');
      option.type = 'button';
      option.className = 'picker__option';
      option.value = c.code;
      if (c.code === picking.value) option.setAttribute('aria-current', 'true');
      if (i === 0 && search.value.trim()) option.setAttribute('data-top', ''); // what Enter picks
      code.className = 'picker__code';
      code.textContent = c.code;
      name.textContent = c.name;
      option.append(code, name);
      item.appendChild(option);
      results.appendChild(item);
    });
    results.scrollTop = 0;
    empty.hidden = found.length > 0;
    count.textContent = found.length ? found.length + (found.length === 1 ? ' currency' : ' currencies') : 'No currency matches.';
  }

  function openPicker(button) {
    picking = button;
    pickerTitle.textContent = button === from ? 'From' : 'To';
    search.value = '';
    listMatches();
    picker.show();      // not modal: it sits in the card's own place
    form.inert = true;  // the card underneath cannot be reached meanwhile
    search.focus({ preventScroll: true }); // inside the tap, so a phone brings up its keyboard
    if (window.matchMedia('(max-width: 40rem), (max-height: 34rem)').matches) slot.scrollIntoView({ block: 'start' });
  }

  function closePicker() {
    if (!picker.open) return;
    form.inert = false;
    picker.close();
    picking.focus({ preventScroll: true });
  }

  function choose(code) {
    setCode(picking, code);
    closePicker();
    showPair();
  }

  // Accepts 1250, 1,250.50 and 1,00,000. Commas must group thousands correctly,
  // so 1.000,50 or 1,5 is refused instead of being read as a different number.
  function parseAmount(raw) {
    var text = raw.replace(/\s/g, '');
    if (!/^((\d+|\d{1,3}(,\d{3})+|\d{1,2}(,\d{2})*,\d{3})(\.\d*)?|\.\d+)$/.test(text)) return NaN;
    return Number(text.replace(/,/g, ''));
  }

  function money(value, code) {
    var digits = 2;
    try { digits = new Intl.NumberFormat('en-US', { style: 'currency', currency: code }).resolvedOptions().maximumFractionDigits; }
    catch (e) { /* keep two decimals */ }
    // A very small result keeps three significant figures, so it never reads as zero.
    if (value > 0 && value < Math.pow(10, -digits)) return new Intl.NumberFormat('en-US', { maximumSignificantDigits: 3 }).format(value);
    return new Intl.NumberFormat('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);
  }

  function dateText(iso) {
    return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(iso + 'T00:00:00Z'));
  }

  function show(text, code) {
    out.textContent = text;
    unit.textContent = text ? code : '';
    fig.style.setProperty('--chars', Math.max(text.length, 1)); // long amounts shrink to stay on one line
    copyBtn.disabled = !text;
  }

  function render() {
    var raw = amount.value.trim();
    var value = parseAmount(raw);
    var bad = raw !== '' && !isFinite(value);

    if (bad) {
      amount.setAttribute('aria-invalid', 'true');
      hint.setAttribute('data-state', 'error');
      hint.textContent = 'Use numbers, with a dot for decimals.';
    } else {
      amount.removeAttribute('aria-invalid');
      hint.removeAttribute('data-state');
      hint.textContent = HINT;
    }

    if (!rate) return show('', '');
    label.textContent = '1 ' + from.value + ' = ' + new Intl.NumberFormat('en-US', { maximumSignificantDigits: 5 }).format(rate.value) +
      ' ' + to.value + ', ' + dateText(rate.date);
    show(raw === '' || bad ? '' : money(value * rate.value, to.value), to.value);
  }

  function markStart() {
    var same = from.value === to.value;
    var isStart = from.value === start.from && to.value === start.to;
    keepBtn.disabled = same || isStart;
    keepBtn.textContent = isStart ? 'This is your starting pair' : 'Save as starting pair';
  }

  // The cross rate through USD, to the five figures the service itself quotes.
  function pairRate(base, quote) {
    var a = table[base], b = table[quote];
    if (!a || !b) return null;
    var date = !a.date ? b.date : !b.date ? a.date : a.date < b.date ? a.date : b.date;
    return { value: Number((b.value / a.value).toPrecision(5)), date: date };
  }

  function showPair() {
    var base = from.value, quote = to.value;
    markStart();
    rate = null;
    retryBtn.hidden = !failed && !listFailed;

    if (base !== quote && table) rate = pairRate(base, quote);
    render();

    if (base === quote) label.textContent = 'Choose two different currencies.';
    else if (failed) label.textContent = 'The rate could not be loaded. Check your connection.';
    else if (!table) label.textContent = 'Loading the rate.';
    else if (!rate) label.textContent = 'No rate is available for this pair.';
  }

  function loadTable() {
    failed = false;
    showPair();
    getJSON(API + '/rates?base=USD').then(function (rows) {
      var next = { USD: { value: 1, date: '' } };
      rows.forEach(function (r) {
        if (typeof r.rate === 'number' && r.rate > 0 && r.date) next[r.quote] = { value: r.rate, date: r.date };
      });
      if (Object.keys(next).length < 2) throw new Error('Unexpected reply');
      table = next;
      showPair();
    }).catch(function () {
      failed = true;
      showPair();
    });
  }

  function loadList() {
    listFailed = false;
    getJSON(API + '/currencies').then(function (all) {
      var list = all.filter(function (c) { return c.type === 'currency'; });
      if (!list.length) throw new Error('Empty list');
      fillList(list);
      showPair();
    }).catch(function () {
      listFailed = true;
      say('The full currency list could not be loaded.');
      showPair();
    });
  }

  function say(msg) {
    status.textContent = msg;
    clearTimeout(timer);
    timer = setTimeout(function () { status.textContent = ''; }, 3500);
  }

  amount.addEventListener('input', render);
  [from, to].forEach(function (button) {
    button.addEventListener('click', function () { openPicker(button); });
  });
  search.addEventListener('input', listMatches);
  results.addEventListener('click', function (e) {
    var option = e.target.closest('.picker__option');
    if (option) choose(option.value);
  });
  closeBtn.addEventListener('click', closePicker);
  document.addEventListener('click', function (e) {
    if (!slot.contains(e.target)) closePicker(); // a tap outside the card
  });
  picker.addEventListener('keydown', function (e) {
    var options = Array.prototype.slice.call(results.querySelectorAll('.picker__option'));
    var at = options.indexOf(document.activeElement);
    if (e.key === 'Escape') {
      e.preventDefault(); // a search box would otherwise only clear itself
      closePicker();
    } else if (e.key === 'Enter' && e.target === search) {
      e.preventDefault();
      if (search.value.trim() && options.length) choose(options[0].value);
    } else if (e.key === 'ArrowDown' && options.length) {
      e.preventDefault();
      options[Math.min(at + 1, options.length - 1)].focus();
    } else if (e.key === 'ArrowUp' && at !== -1) {
      e.preventDefault();
      (at === 0 ? search : options[at - 1]).focus();
    }
  });
  retryBtn.addEventListener('click', function () {
    if (listFailed) loadList();
    if (!table) loadTable(); else showPair();
  });
  form.addEventListener('submit', function (e) { e.preventDefault(); });

  swapBtn.addEventListener('click', function () {
    var a = from.value;
    setCode(from, to.value);
    setCode(to, a);
    showPair();
  });

  copyBtn.addEventListener('click', function () {
    var text = out.textContent + ' ' + unit.textContent;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        function () { say('Copied ' + text + '.'); },
        function () { say('Copy was blocked. Select the amount and copy it by hand.'); }
      );
    } else {
      say('Copy is not available here. Select the amount and copy it by hand.');
    }
  });

  keepBtn.addEventListener('click', function () {
    var pair = { from: from.value, to: to.value };
    try {
      localStorage.setItem(KEY, JSON.stringify(pair));
    } catch (e) {
      say('This browser would not save the pair.');
      return;
    }
    start = pair;
    markStart();
    say('Saved. This page will open on ' + pair.from + ' to ' + pair.to + ' on this device.');
  });

  setCode(from, start.from);
  setCode(to, start.to);
  loadTable();
  loadList();
})();
