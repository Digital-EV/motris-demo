(() => {
  'use strict';
  const products = window.products || [];
  const aliases = new Map(Object.entries({
    'киа':'kia', 'рио':'rio', 'хендай':'hyundai', 'хундай':'hyundai', 'хендэ':'hyundai',
    'солярис':'solaris', 'фильтры':'фильтр', 'диски':'диск', 'свечи':'свеч',
    'масла':'масл', 'аккумуляторы':'аккумулятор', 'амортизаторы':'амортизатор',
  }));
  const normalize = value => (value || '').toLowerCase().replace(/ё/g,'е')
    .replace(/[^a-zа-я0-9]+/g,' ').trim().split(' ').map(word => aliases.get(word) || word).join(' ');
  const compact = text => normalize(text).replaceAll(' ', '');
  const keyboard = "qwertyuiop[]asdfghjkl;'zxcvbnm,.";
  const otherLayout = word => [...word].map(ch => 'йцукенгшщзхъфывапролджэячсмитьбю'[keyboard.indexOf(ch)] || ch).join('');
  const searchIndex = products.map(product => {
    const {title, sku, part, brands, cats} = product;
    const name = normalize(title);
    const content = normalize([title,sku,part?.number, ...(brands || []), ...(cats || [])].join(' '));
    return {product, name, content, codes:[compact(sku),compact(part?.number)]};
  });
  function results(term) {
    const key = normalize(term), words = key.split(' '), code = compact(key);
    if (!key) return term.trim() ? [] : products;
    const exact = searchIndex.find(row => row.codes.includes(code));
    if (exact) return [exact.product];
    return searchIndex.map(({product, name, content, codes}) => {
      let rank = 0;
      if (name.startsWith(key)) rank = 4;
      else if (name.includes(key) || codes.some(id => id.startsWith(code))) rank = 3;
      else if (words.every(word => content.includes(word))) rank = 2;
      else if (words.every(word => content.includes(word) || content.includes(otherLayout(word)))) rank = 1;
      return {product,rank};
    }).filter(item => item.rank).sort((a,b) => b.rank - a.rank).map(item => item.product);
  }

  const query = () => (new URLSearchParams(location.hash.slice(1)).get('q') || '').trim().slice(0,120);
  for (const form of document.querySelectorAll('form.motris-search')) {
    const input = form.querySelector('[name=s]'), panel = form.querySelector('.motris-suggestions');
    if (!input || !panel) continue;
    input.maxLength = 120;
    const close = () => { panel.hidden = true; panel.replaceChildren(); };
    function suggest() {
      close();
      const term = input.value.trim();
      if (term.length < 2) return;
      for (const product of results(term).slice(0,5)) {
        const link = document.createElement('a'), image = new Image(52,52);
        const caption = document.createElement('span'), price = document.createElement('span');
        link.href = product.url;
        image.src = product.img;
        image.alt = '';
        caption.textContent = product.title;
        price.className = 'motris-suggestion-price';
        price.textContent = Number(product.price).toLocaleString('ru-RU') + ' ₽';
        caption.append(' · ', price);
        link.append(image, caption);
        panel.append(link);
      }
      panel.hidden = !panel.childElementCount;
    }
    input.addEventListener('input',suggest);
    input.addEventListener('focus',suggest);
    form.addEventListener('focusout',event => { if (!form.contains(event.relatedTarget)) close(); });
    form.addEventListener('keydown',event => {
      if (event.key === 'Escape') { input.focus(); close(); return; }
      if (panel.hidden || !['ArrowDown','ArrowUp'].includes(event.key)) return;
      event.preventDefault();
      const options = [input,...panel.querySelectorAll('a')];
      const index = options.indexOf(event.target);
      options[(index + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length].focus();
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      close();
      const value = input.value.trim();
      if (!value) return;
      const url = '/motris-demo/catalog/#q=' + encodeURIComponent(value);
      if (location.pathname + location.search + location.hash === url) window.dispatchEvent(new Event('hashchange'));
      else location.assign(url);
    });
  }

  const filters = document.querySelector('main form.motris-filters');
  const list = document.querySelector('main ul.wc-block-product-template');
  if (!filters || !list) return;
  const sort = document.querySelector('main select[name=orderby]');
  const heading = document.querySelector('main h1');
  const title = heading?.textContent;
  const controls = [...document.querySelectorAll('main .motris-display a')];
  const count = document.querySelector('main .woocommerce-result-count');
  const counter = filters.querySelector('output');
  const sizes = [12,24,48];
  const size = Number(new URLSearchParams(location.search).get('per_page'));
  let limit = sizes.includes(size) ? size : 24;
  let shown = limit;
  const more = document.createElement('button');
  more.className = 'wp-element-button';
  more.type = 'button';
  more.textContent = 'Показать ещё';
  const empty = document.createElement('p');
  empty.setAttribute('role','status');
  empty.textContent = 'Товары не найдены. Измените запрос или сбросьте фильтры. ';
  const reset = document.createElement('a');
  reset.href = '/motris-demo/catalog/';
  reset.textContent = 'Весь каталог';
  empty.append(reset);
  list.after(more,empty);
  const rows = [...list.querySelectorAll('li.wc-block-product')].map((node, position) => {
    const id = Number(node.className.match(/\bpost-(\d+)\b/)?.[1] || node.querySelector('[data-compare]')?.dataset.compare);
    const product = products.find(product => Number(product.id) === id);
    if (!product) return null;
    const flags = new Set(product.brands);
    flags.add(product.part?.segment === 'premium' ? 'Премиальный аналог' : 'Стандартный аналог');
    flags.add('Аналог');
    if (node.classList.contains('instock')) flags.add('На своём складе');
    if (node.classList.contains('featured')) flags.add('Рекомендуем');
    if (node.classList.contains('sale')) flags.add('Со скидкой');
    const old = Number(node.querySelector('del bdi')?.textContent.replace(/\D/g,''));
    const price = Number(product.price);
    const discount = old ? (old - price) / old : 0;
    const hit = node.querySelector('.motris-labels')?.textContent.includes('Хит') ? 1 : 0;
    return {node, position, product, flags, price, discount, hit, id};
  }).filter(Boolean);
  if (!rows.length) { more.hidden = empty.hidden = true; return; }

  const inputs = container => [...container.querySelectorAll('input[type=checkbox],input[type=number]')];
  function resetButtons() {
    for (const button of filters.querySelectorAll('[data-clear]')) {
      const group = button.closest('fieldset') || filters;
      button.hidden = !inputs(group).some(field => field.type === 'checkbox' ? field.checked : field.value !== '');
    }
  }
  function render() {
    const term = query(), matches = results(term);
    const min = Number(filters.querySelector('[name=mf_min]')?.value || 0);
    const max = Number(filters.querySelector('[name=mf_max]')?.value || Infinity);
    const groups = [...filters.querySelectorAll('fieldset')].map(group =>
      [...group.querySelectorAll('input[type=checkbox]:checked')].map(input => input.value)
    ).filter(group => group.length);
    const order = sort?.value;
    const ranked = rows.filter(row => row.price >= min && row.price <= max && matches.includes(row.product) &&
      groups.every(group => group.some(value => row.flags.has(value))));
    ranked.sort((a,b) => {
      if (order === 'price') return a.price - b.price;
      if (order === 'price-desc') return b.price - a.price;
      if (order === 'date') return b.id - a.id;
      if (order === 'discount') return b.discount - a.discount;
      if (order === 'popularity') return b.hit - a.hit;
      if (order === 'stock') return +b.flags.has('На своём складе') - +a.flags.has('На своём складе');
      if (term && ['recommended','relevance'].includes(order)) return matches.indexOf(a.product) - matches.indexOf(b.product);
      return a.position - b.position;
    });
    for (const row of rows) row.node.style.setProperty('display','none','important');
    for (const {node} of ranked.slice(0,shown)) {
      node.style.removeProperty('display');
      list.append(node);
    }
    for (const link of controls) {
      const n = Number(link.textContent.trim());
      if (n === limit) link.setAttribute('aria-current','true');
      else link.removeAttribute('aria-current');
      if (sizes.includes(n)) link.href = location.pathname + '?per_page=' + n + location.hash;
    }
    const total = ranked.length;
    if (counter) counter.textContent = 'Найдено товаров: ' + total;
    if (count) count.textContent = total > shown ? 'Показано ' + shown + ' из ' + total : 'Найдено товаров: ' + total;
    if (heading) {
      heading.textContent = term ? 'Поиск по запросу «' + term + '»' : title;
      heading.style.overflowWrap = 'anywhere';
    }
    empty.hidden = total !== 0;
    more.hidden = total <= shown;
    if (more.hidden) more.style.setProperty('display','none','important');
    else more.style.removeProperty('display');
    resetButtons();
    document.dispatchEvent(new Event('motris:catalog-updated'));
  }
  filters.querySelector('details').open = !matchMedia('(max-width:640px)').matches;
  filters.addEventListener('input', resetButtons);
  filters.addEventListener('click', event => {
    const button = event.target.closest('[data-clear]');
    if (!button) return;
    event.preventDefault();
    for (const input of inputs(button.closest('fieldset') || filters)) {
      if (input.type === 'number') input.value = '';
      else input.checked = false;
    }
    shown = limit;
    render();
  });
  filters.addEventListener('submit',event => {
    event.preventDefault();
    shown = limit;
    render();
    counter?.focus();
  });
  if (sort) {
    sort.removeAttribute('onchange');
    sort.addEventListener('change',() => { shown = limit; render(); });
    sort.form?.addEventListener('submit',event => { event.preventDefault(); render(); });
  }
  for (const link of controls) link.addEventListener('click',event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const n = Number(link.textContent.trim());
    if (!sizes.includes(n)) return;
    event.preventDefault();
    limit = shown = n;
    history.replaceState(history.state, '', link.href);
    render();
  });
  more.addEventListener('click', () => { shown += limit; render(); });
  function applySearch() {
    const input = document.querySelector('.motris-search input[name=s]');
    if (input) input.value = query();
    shown = limit;
    render();
  }
  window.addEventListener('hashchange',() => {
    filters.reset();
    applySearch();
    window.scrollTo(0,0);
  });
  applySearch();
})();
