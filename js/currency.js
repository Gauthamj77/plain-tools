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

  var HINT = hint.textContent;
  var rate = null;      // { value, date } for the pair on screen
  var table = null;     // every rate against USD, fetched once a visit
  var failed = false;   // the table could not be loaded
  var listFailed = false;
  var WAIT = 15000;     // give up on the service after this long
  var timer = null;
  var start = savedPair() || DEFAULT;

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

  function ensureOption(select, code) {
    if (!select.querySelector('option[value="' + code + '"]')) select.add(new Option(code, code));
    select.value = code;
  }

  function fillList(list) {
    var chosen = { from: from.value, to: to.value };
    [from, to].forEach(function (select) {
      select.textContent = '';
      list.forEach(function (c) { select.add(new Option(c.iso_code + ' ' + c.name, c.iso_code)); });
    });
    ensureOption(from, chosen.from);
    ensureOption(to, chosen.to);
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
  from.addEventListener('change', showPair);
  to.addEventListener('change', showPair);
  retryBtn.addEventListener('click', function () {
    if (listFailed) loadList();
    if (!table) loadTable(); else showPair();
  });
  form.addEventListener('submit', function (e) { e.preventDefault(); });

  swapBtn.addEventListener('click', function () {
    var a = from.value;
    from.value = to.value;
    to.value = a;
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

  ensureOption(from, start.from);
  ensureOption(to, start.to);
  loadTable();
  loadList();
})();
