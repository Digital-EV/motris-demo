(() => {
  'use strict';
  const note = document.createElement('div');
  note.className = 'demo-status';
  note.setAttribute('role', 'status');
  note.hidden = true;
  document.body.append(note);
  let hide;
  window.demoNotice = text => {
    note.textContent = text;
    note.hidden = false;
    clearTimeout(hide);
    hide = setTimeout(() => note.hidden = true, 3200);
  };
  const test = 'Демоверсия магазина. Отправка данных отключена.';
  document.addEventListener('click', event => {
    if (!event.target.closest('[data-disabled-link], [data-demo-form] [aria-disabled]')) return;
    event.preventDefault();
    window.demoNotice(test);
  });
  window.addEventListener('submit', event => {
    if (event.defaultPrevented || event.target.method === 'dialog') return;
    event.preventDefault();
    window.demoNotice(test);
  });
  for (const form of document.querySelectorAll('[data-demo-form]')) {
    form.noValidate = true;
    if(form.closest('#vin-request')) continue;
    const label = document.createElement('p');
    label.className = 'demo-hint';
    label.textContent = 'Демоверсия. Отправка данных отключена.';
    form.prepend(label);
  }
  for (const el of document.querySelectorAll('.motris-share input, input[readonly][type=url]')) el.value = location.origin + location.pathname;
  const picker = document.querySelector('#vehicle-picker');
  if (picker) {
    try {
      const raw = document.cookie.split('; ').find(c => c.startsWith('motris_vehicle='));
      if (raw) {
        const car = JSON.parse(decodeURIComponent(raw.slice(15)));
        if (car && typeof car === 'object') picker.dataset.selection = JSON.stringify(car);
      }
    } catch {}
  }
  const links = [...document.querySelectorAll('.wc-tabs a[role=tab]')];
  if (links.length) {
    function refresh(hash) {
      const target = hash === '#questions' ? '#tab-motris_questions' : hash;
      const current = links.find(a=>a.hash === target) || links[0];
      for (const link of links) {
        const on = current === link;
        link.parentElement.classList.toggle('active',on);
        link.setAttribute('aria-selected',String(on));
        const panel=document.getElementById(link.hash.slice(1));
        if (panel) {panel.hidden = !on;panel.style.display = on ? 'block':'none';}
      }
    }
    for (const link of links) link.addEventListener('click',event=>{
      event.preventDefault();
      refresh(link.hash);
      history.replaceState(null,'',link.hash);
    });
    window.addEventListener('hashchange',()=>refresh(location.hash));
    refresh(location.hash);
  }
  for(const el of document.querySelectorAll('.motris-products li > img')) {
    const anchor=el.parentElement.querySelector('h3 a');
    if(!anchor)continue;
    el.style.cursor='pointer';
    el.addEventListener('click',()=>anchor.click());
  }
})();
