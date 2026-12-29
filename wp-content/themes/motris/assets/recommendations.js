(() => {
	const picker = document.querySelector('#motris-vehicle [data-selection]');
	if (!picker) return;
	let selection = JSON.parse(picker.dataset.selection);
	let enabled = !document.cookie.split('; ').includes('motris_personalization=off');
	try {
		enabled = enabled && localStorage.getItem('/motris-demo/motris_personalization') !== 'off';
	} catch {}
	const original = new WeakMap();

	function update(root = document) {
		const active = enabled && Object.keys(selection).length > 0;
		const complete = Object.keys(selection).length === picker.querySelectorAll('select').length;
		for (const section of root.querySelectorAll('.motris-products')) {
			const list = section.querySelector('ul');
			if (!original.has(list)) original.set(list, [...list.children]);
			const ranked = [];
			for (const item of original.get(list)) {
				const label = item.querySelector('[data-fitment]');
				const data = JSON.parse(label.dataset.fitment);
				const match = active && complete && data.matches.find(({vehicle}) =>
					Object.keys(vehicle).every(key => vehicle[key] === selection[key]));
				const status = match?.status || (data.universal ? 'fit' : complete ? 'vin' : 'partial');
				if (active && status === 'incompatible') continue;
				const badge = label.querySelector('.motris-fit-badge');
				badge.dataset.status = active ? status : data.universal ? 'fit' : 'partial';
				badge.lastChild.textContent = active ? motrisFitLabels[status]
					: data.universal ? 'Универсальный товар' : 'Проверьте применяемость';
				const priority = (status === 'fit' ? 2 : 0) + Number(data.inStock);
				ranked.push({ item, priority });
			}
			if (active && !section.closest('#motris-history')) ranked.sort((a,b) => b.priority - a.priority);
			list.replaceChildren(...ranked.map(entry => entry.item));
			section.hidden = !ranked.length;
		}
	}

	window.addEventListener('motris:history-loaded', () => update(document.getElementById('motris-history')));
	window.addEventListener('motris:vehicle', event => {
		selection = event.detail;
		update();
	});
	window.addEventListener('motris:personalization', event => {
		enabled = event.detail.enabled;
		update();
	});
	update();
})();
