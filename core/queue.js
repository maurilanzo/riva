import {size} from './media.js';

const key = 'riva-queue-v1';
export function queue(get) {
  const read = () => JSON.parse(localStorage.getItem(key) || '[]');
  function write(entries) {
    localStorage.setItem(key,JSON.stringify(entries));
    render();
  }
  function move(id,delta) {
    const jobs = read();
    const from = jobs.findIndex(job=>job.id===id);
    const to = from+delta;
    if (from<0 || !jobs[to]) return;
    [jobs[from],jobs[to]] = [jobs[to],jobs[from]];
    write(jobs);
  }
  function render() {
    const rows = get('#pending');
    rows.replaceChildren();
    const jobs = read();
    get('#begin').hidden = !jobs.length;
    get('#queueTitle').textContent = jobs.length ? 'In coda · ' + jobs.length : 'Coda vuota';
    get('#queueHint').hidden = !!jobs.length;
    for (const [index,job] of jobs.entries()) {
      const row = document.createElement('div');
      const label = document.createElement('span');
      label.textContent = (index+1) + '. ' + job.name;
      const meta = document.createElement('span');
      meta.className = 'meta';
      meta.textContent = [job.choice?.quality,job.choice?.language,job.choice?.bytes && size(job.choice.bytes)].filter(Boolean).join(' · ');
      label.append(meta);
      row.append(label);
      for (const [delta,text] of [[-1,'↑'],[1,'↓'],[0,'×']]) {
        const button = document.createElement('button');
        button.textContent = text;
        button.title = (delta === 0 ? 'Rimuovi ' : delta < 0 ? 'Sposta su ' : 'Sposta giù ') + job.name;
        button.setAttribute('aria-label',button.title);
        button.disabled = !jobs[index+delta];
        button.onclick = () => delta ? move(job.id,delta) : write(read().filter(j=>j.id!==job.id));
        row.append(button);
      }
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
