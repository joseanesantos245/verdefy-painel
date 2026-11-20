const scrollbars = new WeakMap();

// Keep a viewport-width control available while the user scrolls through rows.
export function attachCampaignScrollbar(table) {
  const viewport = table.closest('.table-wrap');
  if (!viewport) return;

  let control = scrollbars.get(viewport);
  if (!control) {
    const shell = document.createElement('div');
    shell.className = 'campaign-scroll-shell';
    viewport.before(shell);
    shell.append(viewport);

    const bar = document.createElement('div');
    bar.className = 'campaign-scrollbar';
    const slider = document.createElement('input');
    slider.type = 'range';
    slider.min = '0';
    slider.setAttribute('aria-label', 'Rolar colunas da tabela');
    bar.append(slider);
    shell.append(bar);

    const sync = () => {
      const max = viewport.scrollWidth - viewport.clientWidth;
      bar.hidden = !viewport.querySelector('table.campaign-scroll-table') || max <= 1;
      slider.max = String(Math.max(0, max));
      slider.value = String(viewport.scrollLeft);
    };
    slider.addEventListener('input', () => { viewport.scrollLeft = slider.valueAsNumber; });
    viewport.addEventListener('scroll', sync, { passive: true });
    const resize = new ResizeObserver(sync);
    resize.observe(viewport);
    new MutationObserver(sync).observe(viewport, { childList: true });
    control = { resize, sync, table: null };
    scrollbars.set(viewport, control);
  }

  if (control.table) control.resize.unobserve(control.table);
  table.classList.add('campaign-scroll-table');
  control.resize.observe(table);
  control.table = table;
  control.sync();
}

export function attachColumnReorder(header, ids, scope, onReorder) {
  let source;
  let target;
  const columns = [...header.cells].filter(cell => ids.includes(cell.dataset.columnId));
  const clearTarget = () => {
    target?.classList.remove('column-drop-before', 'column-drop-after');
    target = null;
  };

  for (const cell of columns) {
    const label = cell.querySelector('.table-sort');
    if (!label) continue;
    label.draggable = true;
    label.classList.add('column-drag-label');
    label.addEventListener('dragstart', event => {
      source = cell;
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', cell.dataset.columnId);
    });
    label.addEventListener('dragend', () => { source = null; clearTarget(); });
    cell.addEventListener('dragover', event => {
      if (!source || source === cell) { clearTarget(); return; }
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      clearTarget();
      target = cell;
      target.classList.add(isAfter(event, cell) ? 'column-drop-after' : 'column-drop-before');
    });
    cell.addEventListener('drop', event => {
      if (!source || source === cell) return;
      event.preventDefault();
      const moved = source.dataset.columnId;
      const next = ids.filter(id => id !== moved);
      const position = next.indexOf(cell.dataset.columnId);
      next.splice(position + Number(isAfter(event, cell)), 0, moved);
      source = null;
      clearTarget();
      onReorder(scope, next);
    });
  }
}

function isAfter(event, cell) {
  const bounds = cell.getBoundingClientRect();
  return event.clientX > bounds.left + bounds.width / 2;
}
