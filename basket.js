(() => {
  'use strict';
  const products = new Map(window.products.map(p => [Number(p.id), p]));
  const key = '/motris-demo/motris.demo.lists.v1';
  const route = location.pathname.replace(/\/index\.html$/, '/').replace(/\/$/, '');
  const page = {'/motris-demo/favorites':'favorites','/motris-demo/compare':'compare','/motris-demo/cart':'cart'}[route];
  const main = page && document.querySelector('main');
  const money = n => Number(n).toLocaleString('ru-RU') + ' ₽';
  const esc = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const notify = message => window.demoNotice?.(message);
  // Stock in the captured catalog, used when no quantity is supplied by the export.
  const limits = {19:4,20:12,21:19,22:26,23:33,24:11,25:18,26:25,27:32,28:10,29:17,30:24,31:31,32:9,33:16,34:23};
  const stock = id => Number(products.get(id)?.stockQty || limits[id] || 99);
  const cleanIds = list => [...new Set(Array.isArray(list) ? list.map(Number).filter(id => products.has(id)) : [])];
  function read() {
    let data;
    try { data = JSON.parse(localStorage.getItem(key)); } catch {}
    const cart = {};
    for (const id of products.keys()) {
      const qty = Number(data?.cart?.[id]);
      if (Number.isInteger(qty) && qty > 0) cart[id] = Math.min(qty,stock(id));
    }
    return {cart, favorites:cleanIds(data?.favorites), compare:cleanIds(data?.compare)};
  }
  let state = read();
  function save() {
    try { localStorage.setItem(key, JSON.stringify(state)); } catch {
      notify('Браузер не разрешает сохранять списки между страницами.');
    }
    render();
  }

  function syncButtons() {
    const total = Object.values(state.cart).reduce((n,q) => n+q,0);
    for (const link of document.querySelectorAll('header a.motris-action[href*="/cart"]')) {
      let count = link.querySelector('[data-demo-count]');
      if (!count) {
        count = document.createElement('span');
        count.dataset.demoCount = '';
        link.append(count);
      }
      count.hidden = !total;
      count.textContent = total;
    }
    for (const [attr, list, counter, add, remove] of [
      ['data-motris-favorite',state.favorites,'data-favorite-count','В избранное','Убрать из избранного'],
      ['data-compare',state.compare,'data-compare-count','Сравнить','Убрать из сравнения']
    ]) {
      document.querySelectorAll('[' + counter + ']').forEach(el => el.textContent = list.length);
      document.querySelectorAll('[' + attr + ']').forEach(el => {
        const on = list.includes(Number(el.getAttribute(attr)));
        el.textContent = on ? remove : add;
        el.setAttribute('aria-pressed', String(on));
      });
    }
  }

  const thumb = p => `<img src="${esc(p.img)}" width="88" height="88" alt="">`;
  const link = p => `<a href="${esc(p.url)}">${esc(p.title)}</a>`;
  const cartButton = p => `<button type="button" class="wp-element-button" data-demo-add="${p.id}">В корзину</button>`;
  const favoriteButton = p => `<button type="button" data-motris-favorite="${p.id}">В избранное</button>`;
  const compareButton = p => `<button type="button" data-compare="${p.id}">Сравнить</button>`;
  function rows(items) {
    const buy = page === 'cart';
    let total = 0;
    const html = items.map(p => {
      const q = buy ? state.cart[p.id] : 1;
      total += q * p.price;
      return `<article class="demo-list-item">
        ${thumb(p)}
        <div>${link(p)}<small>${esc(p.sku)} · ${esc(p.part?.maker || p.brands?.[0])}</small></div>
        ${buy ? `<label>${money(p.price)} × <input aria-label="Количество товара «${esc(p.title)}»" type="number" min="1" max="${stock(p.id)}" value="${q}" data-demo-qty="${p.id}"></label>` : ''}
        <strong class="amount">${money(q*p.price)}</strong>
        <div class="demo-list-actions">${buy ? favoriteButton(p) + `<button type="button" data-demo-remove="${p.id}">Удалить</button>` : cartButton(p) + compareButton(p) + favoriteButton(p)}</div>
      </article>`;
    }).join('');
    return html + (buy ? `<div class="demo-list-total"><strong>Итого  ${money(total)}</strong><p>Это демоверсия магазина. Оформление и оплата заказов отключены.</p></div>` : '');
  }

  function comparison(items) {
    const row = (label, get) => {
      const values = items.map(get);
      const cls = new Set(values).size > 1 ? 'compare-diff' : 'compare-same';
      return `<tr class="${cls}"><th scope="row">${label}</th>${values.map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`;
    };
    return `<div id="motris-comparison"><div class="motris-compare-scroll"><table>
      <thead><tr><th scope="col">Товар</th>${items.map(p=>`<th scope="col">${link(p)}</th>`).join('')}</tr></thead>
      <tbody><tr><th scope="row">Фото</th>${items.map(p=>`<td>${thumb(p)}</td>`).join('')}</tr>
      ${row('Цена', p=>money(p.price))}
      ${row('Артикул', p=>p.sku)}
      ${row('Бренд', p=>p.part?.maker || p.brands?.[0])}
      ${row('Номер детали', p=>p.part?.number)}
      ${row('В наличии', p=>stock(p.id)+' шт.')}
      <tr><th scope="row">Действия</th>${items.map(p=>`<td>${cartButton(p)} ${compareButton(p)}</td>`).join('')}</tr>
      </tbody></table></div></div>`;
  }

  function render() {
    if (main) {
      const ids = page === 'cart' ? Object.keys(state.cart).map(Number) : state[page];
      const items = ids.map(id => products.get(id));
      const [title,empty] = {
        cart:['Корзина','Корзина пуста. Добавьте товары из каталога.'],
        compare:['Сравнение товаров','Выберите «Сравнить» у товаров в каталоге.'],
        favorites:['Избранное','Сохраняйте здесь товары кнопкой «В избранное».']
      }[page];
      const content = items.length ? (page==='compare' ? comparison(items) : rows(items)) : `<p>${empty}</p>`;
      main.innerHTML = `<div class="alignwide demo-lists"><h1>${title}</h1><p><a href="/motris-demo/catalog/">Перейти в каталог</a></p>${content}</div>`;
    }
    syncButtons();
  }

  function add(id, form) {
    if (!products.has(id)) return;
    const input = form?.querySelector('[name="quantity"]');
    if (input && !input.reportValidity()) return;
    const quantity = Math.max(1, Math.floor(Number(input?.value) || 1));
    const next = (state.cart[id] || 0) + quantity;
    state.cart[id] = Math.min(next,stock(id));
    form?.closest('dialog[open]')?.close();
    save();
    notify(next > stock(id) ? `На складе ${stock(id)} шт. Все они уже в корзине.` : 'Товар добавлен в корзину');
  }
  function toggle(list, id) {
    if (!products.has(id)) return;
    const on = state[list].includes(id);
    state[list] = on ? state[list].filter(n=>n!==id) : [...state[list],id];
    save();
    notify(list === 'favorites' ? (on ? 'Товар убран из избранного' : 'Товар добавлен в избранное')
                               : (on ? 'Товар убран из сравнения' : 'Товар добавлен к сравнению'));
  }

  document.addEventListener('click', e => {
    const btn = e.target.closest('[data-motris-favorite], [data-compare], [data-demo-add], [data-demo-remove], button[name="add-to-cart"], .add_to_cart_button[data-product_id]');
    if (!btn || btn.disabled) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const d = btn.dataset;
    if (d.motrisFavorite) toggle('favorites',Number(d.motrisFavorite));
    else if (d.compare) toggle('compare',Number(d.compare));
    else if (d.demoRemove) {delete state.cart[d.demoRemove];save();}
    else add(Number(d.demoAdd || d.product_id || btn.value),btn.closest('form'));
  }, true);
  document.addEventListener('submit', e => {
    const btn = e.target.querySelector('[name="add-to-cart"],[data-demo-add]');
    if (!btn) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!btn.disabled) add(Number(btn.dataset.demoAdd || btn.value),e.target);
  }, true);
  document.addEventListener('change', e => {
    const input = e.target.closest('[data-demo-qty]');
    if (!input) return;
    const id = Number(input.dataset.demoQty);
    const qty = Math.trunc(Number(input.value)) || 1;
    state.cart[id] = Math.min(stock(id),Math.max(1,qty));
    if (qty > stock(id)) notify(`На складе осталось ${stock(id)} шт.`);
    save();
  });
  window.addEventListener('storage', e => {if (e.key === key || !e.key) {state = read(); render();}});
  window.addEventListener('pageshow', e => {if (e.persisted) {state = read(); render();}});
  document.addEventListener('motris:catalog-updated',syncButtons);
  render();
})();
