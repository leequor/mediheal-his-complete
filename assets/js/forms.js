// Custom select for the appointment form, using the shared Mediheal control styles.
// Usage: const s = fSelect(el, { options: [...], placeholder: 'Month', onChange }); s.value -> selected text or ''; s.setError(true|false)
const F_CHEV = "<svg viewBox='0 0 24 24' fill='none' stroke='#000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round' aria-hidden='true'><path d='m6 9 6 6 6-6'/></svg>";
function fSelect(el, { options, placeholder, onChange }) {
  el.classList.add('f-sel');
  el.innerHTML = "<button type='button' class='b' aria-haspopup='listbox' aria-expanded='false'><span class='v'></span>" + F_CHEV + "</button><div class='p' role='listbox'>" +
    options.map((o, i) => "<button type='button' role='option' data-i='" + i + "'>" + o + '</button>').join('') + '</div>';
  const b = el.querySelector('.b');
  const v = el.querySelector('.v');
  const list = el.querySelector('.p');
  list.id = el.id + '-options';
  b.setAttribute('aria-controls', list.id);
  if (el.getAttribute('aria-labelledby')) {
    b.setAttribute('aria-labelledby', el.getAttribute('aria-labelledby'));
    list.setAttribute('aria-labelledby', el.getAttribute('aria-labelledby'));
  } else {
    b.setAttribute('aria-label', el.getAttribute('aria-label') || placeholder);
    list.setAttribute('aria-label', el.getAttribute('aria-label') || placeholder);
  }
  let value = '';
  v.textContent = placeholder;
  const setOpen = open => { el.classList.toggle('open', open); b.setAttribute('aria-expanded', open ? 'true' : 'false'); };
  b.onclick = e => {
    e.stopPropagation();
    document.querySelectorAll('.f-sel.open').forEach(d => { if (d !== el) fCloseSelect(d); });
    setOpen(!el.classList.contains('open'));
  };
  el.querySelector('.p').onclick = e => {
    const o = e.target.closest('button');
    if (!o) return;
    value = options[+o.dataset.i];
    el.querySelectorAll('[role=option]').forEach(item => item.setAttribute('aria-selected', item === o ? 'true' : 'false'));
    v.textContent = value;
    el.classList.remove('err');
    b.removeAttribute('aria-invalid');
    setOpen(false);
    b.focus();
    if (onChange) onChange(value);
  };
  el.addEventListener('keydown', e => {
    if (e.key === 'Tab') { setOpen(false); return; }
    if (e.key === 'Escape') { e.preventDefault(); setOpen(false); b.focus(); return; }
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].indexOf(e.key) < 0) return;
    e.preventDefault(); setOpen(true);
    const options = [...el.querySelectorAll('[role=option]')];
    let i = options.indexOf(document.activeElement);
    i = e.key === 'Home' ? 0 : e.key === 'End' ? options.length - 1 : e.key === 'ArrowDown' ? Math.min(i + 1, options.length - 1) : Math.max(i - 1, 0);
    options[i].focus();
  });
  return {
    get value() { return value; },
    el,
    focus: () => b.focus(),
    setError: on => { el.classList.toggle('err', on); b.setAttribute('aria-invalid', String(!!on)); }
  };
}
function fCloseSelect(el) { el.classList.remove('open'); el.querySelector('.b').setAttribute('aria-expanded', 'false'); }
document.addEventListener('click', () => document.querySelectorAll('.f-sel.open').forEach(fCloseSelect));
