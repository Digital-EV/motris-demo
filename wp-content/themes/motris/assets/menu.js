document.querySelectorAll('.motris-menu-toggle').forEach(toggle => {
	const menu = document.getElementById(toggle.getAttribute('aria-controls'));
	if (!menu.children.length) return;

	const compact = window.matchMedia('(max-width: 75rem)');
	function setExpanded(expanded) {
		toggle.setAttribute('aria-expanded', expanded);
		menu.hidden = compact.matches && !expanded;
	}

	function reset() {
		const inside = menu.contains(document.activeElement);
		toggle.hidden = !compact.matches;
		setExpanded(false);
		if (compact.matches && inside) toggle.focus();
	}

	reset();
	compact.addEventListener('change', reset);
	toggle.addEventListener('click', () => setExpanded(menu.hidden));
	document.addEventListener('keydown', event => {
		if (event.key === 'Escape' && compact.matches && !menu.hidden) {
			setExpanded(false);
			toggle.focus();
		}
	});
});
