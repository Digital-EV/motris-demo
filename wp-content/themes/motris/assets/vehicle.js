(() => {
	const section = document.getElementById('motris-vehicle');
	if (!section) return;
	const form = section.querySelector('form');
	const fields = [...form.querySelectorAll('select')];
	const rows = JSON.parse(form.dataset.vehicles);
	const output = section.querySelector('output');
	function refresh(selection) {
		let matches = rows;
		for (const field of fields) {
			const previous = selection[field.name];
			const options = new Set(matches.map(row => row[field.name]));
			field.replaceChildren(new Option('Не указано', ''));
			for (const value of options) field.add(new Option(value, value));
			if (options.has(previous)) {
				field.value = previous;
				matches = matches.filter(row => row[field.name] === previous);
			}
		}
	}

	function selected() {
		return Object.fromEntries([...new FormData(form)].filter(([,value]) => value));
	}

	function summarize(selection) {
		form.dataset.selection = JSON.stringify(selection);
		window.dispatchEvent(new CustomEvent('motris:vehicle', { detail: selection }));
		const values = Object.values(selection);
		output.textContent = values.join(', ') + (values.length && values.length < fields.length
			? ' Уточните характеристики для проверки совместимости.' : '');
	}

	function apply(selection) {
		const value = Object.keys(selection).length || section.hasAttribute('data-account') ? encodeURIComponent(JSON.stringify(selection)) : '; Max-Age=0';
		try {
			document.cookie = 'motris_vehicle=' + value + '; Path=/motris-demo/; SameSite=Lax';
		} catch {
			// The picker still works in this document when browser storage is blocked.
		}
		summarize(selection);
	}

	refresh(JSON.parse(form.dataset.selection));
	summarize(selected());
	const garage = section.querySelector('#motris-garage');
	if (garage && section.hasAttribute('data-account')) {
		window.motrisAccountGarage?.({ section, garage, refresh, selected, summarize });
	} else if (garage) {
		const key = '/motris-demo/motris_garage';
		const editor = garage.querySelector('form');
		const name = editor.querySelector('input');
		const list = garage.querySelector('.garage-list');
		const status = garage.querySelector('[role=status]');
		const actions = garage.querySelector('.garage-actions');
		const primary = actions.querySelector('[data-primary]');
		const save = editor.querySelector('button');
		const cancel = editor.querySelector('[type=button]');
		const warning = 'Изменения не сохранены для следующего посещения. Гараж доступен временно.';
		function report(message, level = 'warning') {
			status.dataset.level = level;
			status.replaceChildren(garage.querySelector('template').content.cloneNode(true), message);
		}
		function load() {
			try {
				const temporary = sessionStorage.getItem(key);
				if (temporary) {
					report(warning);
					return JSON.parse(temporary);
				}
			} catch {}
			try {
				return JSON.parse(localStorage.getItem(key));
			} catch {
				report(warning);
			}
		}
		function hasIdentifier(value) {
			return /[A-HJ-NPR-Z0-9]{17}/i.test(value.replace(/[^a-z0-9]/gi, ''));
		}

		function readState(data) {
			const result = {cars: [], active: -1};
			if (!Array.isArray(data?.cars)) return result;
			for (const [index, car] of data.cars.entries()) {
				if (typeof car?.name !== 'string' || car.name.length > 60 || hasIdentifier(car.name)) continue;
				const vehicle = {};
				for (const field of fields) {
					const value = car.vehicle?.[field.name];
					if (typeof value === 'string' && value) vehicle[field.name] = value;
				}
				if (!vehicle.make || !vehicle.model) continue;
				if (index === data.active) result.active = result.cars.length;
				result.cars.push({name: car.name, vehicle});
			}
			return result;
		}
		let state = readState(load());
		let cars = state.cars; // First entry is the primary vehicle.
		let editing = false;

		function persist() {
			const data = JSON.stringify(state);
			try {
				localStorage.setItem(key, data);
			} catch {
				report(warning);
				try { sessionStorage.setItem(key, data); } catch {}
				return;
			}
			try { sessionStorage.removeItem(key); } catch {}
		}

		function render() {
			section.hidden = !rows.length && !cars.length;
			editing = false;
			cancel.hidden = true;
			save.textContent = 'Добавить в гараж';
			editor.reset();
			actions.hidden = !cars[state.active];
			primary.hidden = state.active === 0;
			list.replaceChildren();
			for (const [index, car] of cars.entries()) {
				const button = document.createElement('button');
				button.className = 'wp-element-button';
				button.textContent = car.name || car.vehicle.make + ' ' + car.vehicle.model;
				button.setAttribute('aria-pressed', index === state.active);
				button.addEventListener('click', () => {
					selectCar(index);
					list.querySelector('[aria-pressed=true]').focus();
				});
				list.append(button);
				if (index === 0) list.append(' Основной автомобиль ');
			}
		}

		function restore() {
			const vehicle = cars[state.active]?.vehicle || {};
			const valid = rows.some(row => Object.entries(vehicle).every(([key, value]) => row[key] === value));
			refresh(valid ? vehicle : {});
			apply(selected());
			if (!rows.length) report(status.textContent + ' Справочник временно недоступен. Можно удалить сохранённый автомобиль.');
			else if (!valid) report(status.textContent + ' Данные устарели. Измените автомобиль и выберите характеристики заново.');
		}

		function selectCar(index) {
			state.active = index;
			status.textContent = '';
			render();
			persist();
			restore();
		}

		primary.addEventListener('click', () => {
			cars.unshift(...cars.splice(state.active, 1));
			selectCar(0);
		});
		actions.querySelector('[data-edit]').addEventListener('click', () => {
			editing = true;
			cancel.hidden = false;
			save.textContent = 'Сохранить изменения';
			name.value = cars[state.active].name;
			name.focus();
		});
		cancel.addEventListener('click', () => selectCar(state.active));
		actions.querySelector('[data-delete]').addEventListener('click', () => {
			if (!confirm('Удалить автомобиль и все его данные из гаража?')) return;
			cars.splice(state.active, 1);
			selectCar(cars.length ? 0 : -1);
			if (!cars.length) fields[0].focus();
		});
		editor.addEventListener('submit', event => {
			event.preventDefault();
			const vehicle = selected();
			if (!vehicle.make || !vehicle.model) {
				report('Сначала выберите марку и модель.', 'error');
				return;
			}
			if (hasIdentifier(name.value)) {
				report('Не указывайте идентификаторы автомобиля в названии.', 'error');
				return;
			}
			const index = editing ? state.active : cars.length;
			cars[index] = {name: name.value.trim(), vehicle};
			selectCar(index);
		});
		function synchronize() {
			status.textContent = '';
			state = readState(load());
			cars = state.cars;
			render();
			if (cars[state.active]) restore();
			else {
				let manual = {};
				try {
					const cookie = document.cookie.split('; ').find(value => value.startsWith('motris_vehicle='));
					if (cookie) manual = JSON.parse(decodeURIComponent(cookie.slice('motris_vehicle='.length)));
				} catch {}
				const valid = manual && rows.some(row => Object.entries(manual).every(([key, value]) => row[key] === value));
				refresh(valid ? manual : {});
				summarize(selected());
			}
		}
		window.addEventListener('storage', event => {
			if (!event.key || event.key === key) synchronize();
		});
		window.addEventListener('pageshow', event => {
			if (event.persisted) synchronize();
		});
		if (cars[state.active]) restore();
		form.addEventListener('motris:manual-selection', detach);
		function detach() {
			state.active = -1;
			render();
			persist();
		}
		render();
	}
	form.addEventListener('change', () => {
		refresh(selected());
		output.textContent = 'Примените изменения, чтобы обновить выбор.';
	});
	form.addEventListener('submit', event => {
		event.preventDefault();
		apply(selected());
		form.dispatchEvent(new Event('motris:manual-selection'));
		if (!output.textContent) output.textContent = 'Уточните характеристики автомобиля.';
	});
	form.querySelector('button[type="button"]').addEventListener('click', () => {
		refresh({});
		apply({});
		form.dispatchEvent(new Event('motris:manual-selection'));
		output.textContent = 'Выбор очищен.';
	});
	if (rows.length) {
		section.hidden = false;
		const link = document.querySelector('.motris-hero a[href="#motris-vehicle"]');
		if (link) link.hidden = false;
	}
})();
