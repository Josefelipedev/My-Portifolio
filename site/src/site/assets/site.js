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

  // Static art is the default. Each preview plays only on its first appearance.
  if ('IntersectionObserver' in window && window.matchMedia('(prefers-reduced-motion: no-preference)').matches) {
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('in-view');
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.18 },
    );
    document.querySelectorAll('.art').forEach(function (art) {
      observer.observe(art);
    });
  }

  var catalog = document.querySelector('details#projects');
  function openCatalog() {
    if (catalog && location.hash === '#projects') catalog.open = true;
  }
  openCatalog();
  window.addEventListener('hashchange', openCatalog);

  var form = document.querySelector('[data-filters]');
  if (!form) return;
  var cards = document.querySelectorAll('.project');
  var count = document.querySelector('[data-count]');
  form.hidden = false;
  form.addEventListener('submit', function (event) {
    event.preventDefault();
  });

  function normalize(value) {
    return value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  }

  function apply() {
    var q = normalize(form.q.value.trim());
    var language = form.language.value;
    var category = form.category.value;
    var shown = 0;
    cards.forEach(function (card) {
      var match =
        (!q || normalize(card.dataset.search).includes(q)) &&
        (!language || card.dataset.language === language) &&
        (!category || card.dataset.category === category);
      card.hidden = !match;
      if (match) shown++;
    });
    if (!q && !language && !category) count.textContent = '';
    else if (!shown) count.textContent = count.dataset.none;
    else if (shown === 1) count.textContent = count.dataset.single;
    else count.textContent = count.dataset.template.replace('{count}', String(shown));
  }

  form.addEventListener('input', apply);
  form.addEventListener('change', apply);
  apply();
})();
