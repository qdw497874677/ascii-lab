export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text) node.textContent = text;
  return node;
}

export function section(title: string, tag: string): HTMLElement {
  const sec = el('div', 'section');
  const head = el('div', 'section-head');
  const t = el('div', 'section-title');
  t.append(el('span', 'num', tag), el('span', '', title));
  head.appendChild(t);
  sec.appendChild(head);
  return sec;
}

export function inline(...nodes: HTMLElement[]): HTMLElement {
  const row = el('div', 'inline');
  row.append(...nodes);
  return row;
}

export function rangeRow(
  label: string,
  min: number,
  max: number,
  step: number,
  value: number,
  format: (v: number) => string,
  onInput: (v: number) => void,
  hint?: string,
): HTMLElement {
  const row = el('div', 'row');
  const top = el('div', 'row-top');
  const val = el('span', 'row-val', format(value));
  top.append(el('span', 'row-label', label), val);
  const input = document.createElement('input');
  input.type = 'range';
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);
  input.value = String(value);
  const paint = () => {
    const pct = ((Number(input.value) - min) / (max - min)) * 100;
    input.style.setProperty('--fill', `${Math.max(0, Math.min(100, pct))}%`);
  };
  paint();
  input.addEventListener('input', () => {
    const v = Number(input.value);
    val.textContent = format(v);
    paint();
    onInput(v);
  });
  row.append(top, input);
  if (hint) row.appendChild(el('div', 'hint', hint));
  return row;
}

export function toggleRow(label: string, checked: boolean, onChange: (v: boolean) => void): HTMLElement {
  const row = el('div', 'row');
  const top = el('div', 'row-top');
  top.appendChild(el('span', 'row-label', label));
  const wrap = el('label', 'toggle');
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.checked = checked;
  const track = el('span', 'track');
  wrap.append(input, track);
  input.addEventListener('change', () => onChange(input.checked));
  top.appendChild(wrap);
  row.appendChild(top);
  return row;
}

export function segmentRow<T extends string>(
  label: string,
  options: Array<[T, string]>,
  value: T,
  onPick: (v: T) => void,
): HTMLElement {
  const row = el('div', 'row');
  const top = el('div', 'row-top');
  top.appendChild(el('span', 'row-label', label));
  const seg = el('div', 'segmented');
  for (const [val, text] of options) {
    const b = el('button', val === value ? 'is-on' : '', text);
    b.type = 'button';
    b.addEventListener('click', () => {
      for (const other of Array.from(seg.querySelectorAll('button'))) other.classList.remove('is-on');
      b.classList.add('is-on');
      onPick(val);
    });
    seg.appendChild(b);
  }
  row.append(top, seg);
  return row;
}

export function colorRow(label: string, value: string, onInput: (v: string) => void): HTMLElement {
  const row = el('div', 'row');
  const top = el('div', 'row-top');
  top.appendChild(el('span', 'row-label', label));
  const input = document.createElement('input');
  input.type = 'color';
  input.value = value;
  input.addEventListener('input', () => onInput(input.value));
  row.append(top, input);
  return row;
}

export function textRow(label: string, value: string, onInput: (v: string) => void, hint?: string): HTMLElement {
  const row = el('div', 'row');
  const top = el('div', 'row-top');
  top.appendChild(el('span', 'row-label', label));
  const input = document.createElement('input');
  input.type = 'text';
  input.value = value;
  input.spellcheck = false;
  input.style.fontFamily = 'var(--mono)';
  input.style.letterSpacing = '0.06em';
  input.addEventListener('input', () => onInput(input.value));
  row.append(top, input);
  if (hint) row.appendChild(el('div', 'hint', hint));
  return row;
}

export function selectRow(
  label: string,
  options: Array<[string, string]>,
  value: string,
  onChange: (v: string) => void,
): HTMLElement {
  const row = el('div', 'row');
  const top = el('div', 'row-top');
  top.appendChild(el('span', 'row-label', label));
  const select = document.createElement('select');
  for (const [val, text] of options) {
    const opt = document.createElement('option');
    opt.value = val;
    opt.textContent = text;
    if (val === value) opt.selected = true;
    select.appendChild(opt);
  }
  select.addEventListener('change', () => onChange(select.value));
  row.append(top, select);
  return row;
}

export function colorPairRow(a: string, b: string, onChangeA: (v: string) => void, onChangeB: (v: string) => void): HTMLElement {
  const row = el('div', 'row');
  const top = el('div', 'row-top');
  top.appendChild(el('span', 'row-label', '渐变'));
  row.appendChild(top);
  const wrap = el('div', 'color-row');
  wrap.append(colorRow('起点', a, onChangeA), colorRow('终点', b, onChangeB));
  row.appendChild(wrap);
  return row;
}
