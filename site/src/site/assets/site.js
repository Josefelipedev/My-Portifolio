// Progressive enhancement only: the page is complete without this file.
(function () {
  // A language chosen in the address (?lang=pt-BR) wins; keep the section anchor.
  var params = new URLSearchParams(location.search);
  var wanted = params.get('lang');
  var current = document.documentElement.lang;
  var switcher = document.querySelector('[data-lang-switch]');
  if (wanted && switcher && wanted !== current && switcher.getAttribute('hreflang') === wanted) {
    location.replace(switcher.getAttribute('href') + location.hash);
    return;
  }
  if (switcher) {
    switcher.addEventListener('click', function () {
      switcher.setAttribute('href', switcher.getAttribute('href').split('#')[0] + location.hash);
    });
  }

  document.querySelectorAll('[data-width]').forEach(function (el) {
    el.style.width = el.getAttribute('data-width');
  });

  var form = document.querySelector('[data-filters]');
  if (!form) return;
  var cards = Array.prototype.slice.call(document.querySelectorAll('.project'));
  var count = document.querySelector('[data-count]');
  var empty = document.querySelector('[data-empty]');
  var template = count ? count.getAttribute('data-template') : '';
  var more = document.querySelector('[data-more]');
  form.hidden = false;
  form.addEventListener('submit', function (event) { event.preventDefault(); });

  function apply() {
    var q = form.q.value.trim().toLowerCase();
    var language = form.language.value;
    var category = form.category.value;
    var shown = 0;
    // While filtering, every project is a candidate: open the "show all" list.
    if (more && (q || language || category)) more.open = true;
    cards.forEach(function (card) {
      var match = (!q || card.getAttribute('data-search').indexOf(q) !== -1) &&
        (!language || card.getAttribute('data-language') === language) &&
        (!category || card.getAttribute('data-category') === category);
      card.hidden = !match;
      if (match) shown++;
    });
    if (count) count.textContent = template.replace('{count}', String(shown));
    if (empty) empty.hidden = shown !== 0;
  }
  form.addEventListener('input', apply);
  form.addEventListener('change', apply);
})();
