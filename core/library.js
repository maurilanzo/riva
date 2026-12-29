import {captionControls} from './viewer.js';
import {filename, size} from './media.js';

const prefix = 'riva-library-';
const position = id => 'riva-position-' + id;
export function library(get, clearPreview) {
  const list = get('#files');
  const dialog = get('#viewer');
  const video = get('#localVideo');
  const save = get('#export');
  const captions = captionControls(get,video);
  const filter = get('#filter');
  const disk = get('#disk');
  async function usage() {
    try {
      const {usage,quota} = await navigator.storage.estimate();
      get('#usage').textContent = size(usage) + ' di ' + size(quota);
      disk.hidden = false;
      disk.value = usage/quota;
    } catch { get('#usage').textContent = 'Stima non disponibile'; }
  }
  filter.oninput = () => render(false);
  const urls = [];
  const observer = new IntersectionObserver(entries => {
    for (const {target,isIntersecting} of entries) {
      if (!isIntersecting || !target.isConnected) continue;
      observer.unobserve(target);
      thumbnail(target);
    }
  });
  async function thumbnail(target) {
    try {
      const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle(target.dataset.id);
      const file = await (await dir.getFileHandle('video.mp4')).getFile();
      if (!target.isConnected) return;
      const url = URL.createObjectURL(file);
      urls.push(url);
      target.onloadedmetadata = () => {
        if (target.isConnected && target.duration > 0) target.currentTime = Math.min(5,target.duration/10);
      };
      target.src = url;
    } catch { target.hidden = true; }
  }
  const notice = get('#libraryStatus');
  const history = get('#history');
  const cleanup = get('#cleanup');
  history.checked = localStorage.getItem('riva-history') === 'yes';
  cleanup.checked = localStorage.getItem('riva-cleanup') === 'yes';
  cleanup.onchange = () => localStorage.setItem('riva-cleanup',cleanup.checked ? 'yes' : 'no');
  history.onchange = () => {
    localStorage.setItem('riva-history',history.checked ? 'yes' : 'no');
    if (!history.checked) {
      for (const key of Object.keys(localStorage)) {
        if (key.startsWith('riva-viewed-')) localStorage.removeItem(key);
      }
    }
    render();
  };
  video.onplay = () => {
    if (history.checked && current) {
      localStorage.setItem('riva-viewed-' + current, String(Date.now()));
      render();
    }
  };
  let current;
  function remember() {
    if (!current || !Number.isFinite(video.duration)) return;
    if (video.ended || video.currentTime >= video.duration - 1) localStorage.removeItem(position(current));
    else localStorage.setItem(position(current),String(video.currentTime));
  }
  let lastCheckpoint = 0;
  video.ontimeupdate = () => {
    if (performance.now() - lastCheckpoint < 10000 || video.paused) return;
    remember();
    lastCheckpoint = performance.now();
  };
  video.onpause = remember;
  video.onended = remember;
  window.addEventListener('pagehide',remember);
  dialog.onclose = () => {
    video.pause();
    remember();
    current = null;
    captions.reset();
    render();
    URL.revokeObjectURL(save.href);
    save.removeAttribute('href');
    video.removeAttribute('src');
    video.load();
  };
  async function view(item) {
    try {
      const root = await navigator.storage.getDirectory();
      const dir = await root.getDirectoryHandle(item.id);
      const handle = await dir.getFileHandle('video.mp4');
      const file = await handle.getFile();
      current = item.id;
      get('#viewerName').textContent = save.download = item.name;
      video.onloadedmetadata = () => {
        const time = Number(localStorage.getItem(position(item.id)));
        if (time > 0 && time < video.duration) video.currentTime = time;
      };
      save.href = video.src = URL.createObjectURL(file);
      get('video').pause();
      dialog.showModal();
      captions.load(dir,item);
    } catch { notice.textContent = 'File non disponibile. Potrebbe essere stato rimosso dal browser.'; }
  }
  function forget(id) {
    localStorage.removeItem(prefix + id);
    localStorage.removeItem(position(id));
    localStorage.removeItem('riva-viewed-' + id);
    render();
  }
  function render(refresh = true) {
    if (refresh) usage();
    observer.disconnect();
    for (const poster of list.querySelectorAll('video[src]')) {
      poster.removeAttribute('src');
      poster.load();
    }
    for (const url of urls.splice(0)) URL.revokeObjectURL(url);
    const items = Object.keys(localStorage).filter(k => k.startsWith(prefix))
      .map(k => JSON.parse(localStorage.getItem(k))).filter(i => /^riva-[a-f0-9-]{36}$/.test(i?.id))
      .map(i => ({...i, viewed:history.checked && Number(localStorage.getItem('riva-viewed-' + i.id))}))
      .sort((a,b) => b.viewed - a.viewed || b.created - a.created);
    list.replaceChildren();
    notice.textContent = items.length ? items.length + ' in archivio · ' + size(items.reduce((n,i)=>n+i.bytes,0)) :
      'Qui troverai i video completi salvati in questo browser.';
    const query = filter.value.trim().toLocaleLowerCase();
    const visible = items.filter(item => item.name.toLocaleLowerCase().includes(query));
    if (query && !visible.length) notice.textContent = 'Nessun video corrisponde al filtro.';
    for (const item of visible) {
      const row = document.createElement('div');
      const play = document.createElement('button');
      const poster = document.createElement('video');
      poster.dataset.id = item.id;
      poster.muted = poster.playsInline = true;
      poster.setAttribute('aria-hidden','true');
      poster.preload = 'metadata';
      const name = document.createElement('span');
      name.textContent = item.name.replace(/\.mp4$/i,'');
      const detail = document.createElement('span');
      detail.className = 'meta';
      const time = Math.floor(Number(localStorage.getItem(position(item.id))));
      const resume = time > 0 && 'Riprendi da ' + Math.floor(time/60) + 'm ' + time%60 + 's';
      detail.textContent = [item.quality, item.language, size(item.bytes), resume].filter(Boolean).join(' · ');
      play.append(poster,name,detail);
      observer.observe(poster);
      if (item.viewed) {
        const when = document.createElement('small');
        when.textContent = 'Visto il ' + new Date(item.viewed).toLocaleString('it-IT');
        play.append(when);
      }
      play.onclick = () => view(item);
      const remove = document.createElement('button');
      remove.textContent = 'Elimina';
      remove.onclick = async () => {
        if (!confirm('Eliminare ' + item.name + ' dalla libreria locale?')) return;
        try {
          await navigator.locks.request('riva-download-v1',{ifAvailable:true},async lock => {
            if (!lock) {
              notice.textContent = 'Attendi la fine del download prima di eliminare un video.';
              return;
            }
            const root = await navigator.storage.getDirectory();
            await root.removeEntry(item.id,{recursive:true}).catch(e => {
              if (e.name !== 'NotFoundError') throw e;
            });
            if (JSON.parse(localStorage.getItem('riva-download-v1'))?.id === item.id) {
              localStorage.removeItem('riva-download-v1');
              if (get('#save').dataset.id === item.id) {
                await clearPreview();
                get('#message').textContent = 'Video eliminato dalla libreria.';
              }
            }
            forget(item.id);
          });
        } catch { notice.textContent = 'Impossibile eliminare il video.'; }
      };
      row.append(play,remove);
      list.append(row);
    }
  }
  function add(job,file) {
    if (job.sample || localStorage.getItem(prefix + job.id)) return;
    localStorage.setItem(prefix + job.id,JSON.stringify({id:job.id,
      name:job.name || filename(job.title,job.url), bytes:file.size, created:Date.now(),
      quality:job.choice?.quality, language:job.choice?.language, caption:job.caption, captionFailed:job.captionFailed}));
    render();
  }
  window.addEventListener('storage',e => { if (e.key?.startsWith(prefix)) render(); });
  render();
  return {add,forget};
}
