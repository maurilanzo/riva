const key = 'riva-queue-v1';
export function queue(get) {
  const read = () => JSON.parse(localStorage.getItem(key) || '[]');
  function write(entries) {
    localStorage.setItem(key,JSON.stringify(entries));
    render();
  }
  function render() {
    const rows = get('#pending');
    rows.replaceChildren();
    const jobs = read();
    get('#begin').hidden = !jobs.length;
    get('#queueTitle').textContent = jobs.length ? 'In coda · ' + jobs.length : 'Coda vuota';
    for (const job of jobs) {
      const row = document.createElement('div');
      const label = document.createElement('span');
      label.textContent = job.name;
      const remove = document.createElement('button');
      remove.textContent = 'Rimuovi';
      remove.onclick = () => write(read().filter(j => j.id !== job.id));
      row.append(label,remove);
      rows.append(row);
    }
  }
  window.addEventListener('storage',e => { if (e.key === key) render(); });
  render();
  return {
    add(job) { write([...read(),job]); },
    next() { return read()[0]; },
    take(id) { write(read().filter(j => j.id !== id)); }
  };
}
