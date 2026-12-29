(() => {
	const key = '/motris-demo/motris-catalog-view';
	function showView(view) {
		document.documentElement.classList.toggle('motris-list', view === 'list');
		document.querySelectorAll('.motris-display [data-view]').forEach(button => {
			button.setAttribute('aria-pressed', String(button.dataset.view === view));
		});
	}

	function restoreView() {
		let view;
		try { view = localStorage.getItem(key); } catch {}
		showView(view === 'list' ? 'list' : 'grid');
	}
	restoreView();
	document.addEventListener('motris:catalog-updated', restoreView);
	document.addEventListener('click', event => {
		const quick = event.target.closest('.motris-quick');
		if (quick) {
			const card = quick.closest('.wc-block-product');
			const dialog = card.querySelector('.motris-preview');
			const specs = card.querySelector('.motris-specs');
			if (!dialog.querySelector('.motris-specs')) dialog.append(specs.cloneNode(true));
			dialog.showModal();
			return;
		}
		const button = event.target.closest('.motris-display [data-view]');
		if (!button) return;
		showView(button.dataset.view);
		try { localStorage.setItem(key, button.dataset.view); } catch {}
	});
	const selector = 'main .wc-block-product-template[data-is-inherited]';
	async function appendPage(button, restoring = false) {
		const list = document.querySelector(selector);
		const status = button.nextElementSibling;
		if (!list || button.disabled || button.hidden) return false;
		button.disabled = true;
		status.textContent = 'Загрузка…';
		try {
			const response = await fetch(button.dataset.next);
			if (!response.ok) throw new Error();
			const page = new DOMParser().parseFromString(await response.text(), 'text/html');
			const products = page.querySelector(selector);
			if (!list.isConnected || !products?.children.length) throw new Error();
			const first = products.firstElementChild;
			list.append(...products.children);
			list.dataset.appended = Number(list.dataset.appended || 0) + 1;
			const next = page.querySelector('.motris-more button');
			if (next) button.dataset.next = next.dataset.next;
			else button.hidden = true;
			const count = document.querySelector('main .woocommerce-result-count');
			status.textContent = 'Показано товаров — ' + list.children.length;
			if (count) count.hidden = true;
			document.dispatchEvent(new Event('motris:catalog-updated'));
			if (!restoring) first.querySelector('a')?.focus();
			return true;
		} catch {
			status.textContent = 'Не удалось загрузить товары. Повторите попытку.';
			return false;
		} finally {
			button.disabled = false;
		}
	}

	document.addEventListener('click', event => {
		const more = event.target.closest('.motris-more button');
		if (more) appendPage(more);
		if (event.target.closest('.wc-block-product a')) {
			const pages = Number(document.querySelector(selector)?.dataset.appended || 0);
			history.replaceState({...history.state, motrisReturn: {pages, y: scrollY, url: location.href}}, '');
		}
	});

	// When the browser did not keep the document, reconstruct its height before scrolling.
	window.addEventListener('pageshow', async event => {
		const saved = history.state?.motrisReturn;
		if (event.persisted || saved?.url !== location.href || performance.getEntriesByType('navigation')[0]?.type !== 'back_forward') return;
		const more = document.querySelector('.motris-more button');
		for (let i = 0; more && i < saved.pages; i++) {
			if (!await appendPage(more, true)) break;
		}
		await document.fonts.ready;
		requestAnimationFrame(() => scrollTo({top: saved.y, behavior: 'instant'}));
	});
})();
