document.querySelectorAll('.motris-share').forEach(section => {
	const field = section.querySelector('input');
	const message = section.querySelector('[role=status]');
	section.querySelector('button').addEventListener('click', async () => {
		try {
			await navigator.clipboard.writeText(field.value);
			message.textContent = 'Ссылка скопирована';
		} catch {
			field.focus();
			field.select();
			message.textContent = 'Скопируйте выделенную ссылку';
		}
	});
});
