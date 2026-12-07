// Keeps a tool card usable while a phone keyboard is up: the card's top is held
// at the top of the screen, and the search panel is no taller than what shows.
(function () {
  var view = window.visualViewport;
  var picker = document.getElementById('picker');
  var SHORT = 560; // less visible height than this usually means a keyboard
  var GAP = 8;
  var timer = null;

  function visible() { return view ? view.height : window.innerHeight; }

  function settle() {
    if (picker) picker.style.maxHeight = (visible() - 2 * GAP) + 'px';
    var box = document.activeElement;
    if (!box || !box.matches('input[type="text"], input[type="search"]') || visible() >= SHORT) return;
    var card = box.closest('.slot') || box.closest('.entry');
    if (card) card.scrollIntoView({ block: 'start' });
  }

  // The browser does its own scrolling as the keyboard opens, so go after it.
  function later() {
    clearTimeout(timer);
    timer = setTimeout(settle, 250);
  }

  document.addEventListener('focusin', later);
  (view || window).addEventListener('resize', later);
  settle();
})();
