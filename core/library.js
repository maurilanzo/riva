import {filename, size} from './media.js';

const prefix = 'riva-library-';
const position = id => 'riva-position-' + id;
export function library(get, clearPreview) {
  const list = get('#files');
  const dialog = get('#viewer');
  const video = get('#localVideo');
  const save = get('#export');
  const subtitles = get('#subtitles');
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
  let trackUrl;
  function clearTrack() {
    video.replaceChildren();
    if (trackUrl) URL.revokeObjectURL(trackUrl);
    trackUrl = null;
    subtitles.value = '';
  }
  subtitles.onchange = () => {
    const file = subtitles.files[0];
    if (!file) return;
    clearTrack();
    const track = document.createElement('track');
    track.kind = 'subtitles';
    track.label = file.name;
    track.default = true;
    track.src = trackUrl = URL.createObjectURL(new Blob([file],{type:'text/vtt'}));
    video.append(track);
    track.track.mode = 'showing';
  };
  function remember() {
    if (!current || !Number.isFinite(video.duration)) return;
    if (video.ended || video.currentTime >= video.duration - 1) localStorage.removeItem(position(current));
    else localStorage.setItem(position(current),String(video.currentTime));
  }
  video.onpause = remember;
  video.onended = remember;
  window.addEventListener('pagehide',remember);
  dialog.onclose = () => {
    video.pause();
    remember();
    current = null;
    clearTrack();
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
    } catch { notice.textContent = 'File non disponibile. Potrebbe essere stato rimosso dal browser.'; }
  }
  function forget(id) {
    localStorage.removeItem(prefix + id);
    localStorage.removeItem(position(id));
    localStorage.removeItem('riva-viewed-' + id);
    render();
  }
  function render() {
    const items = Object.keys(localStorage).filter(k => k.startsWith(prefix))
      .map(k => JSON.parse(localStorage.getItem(k))).filter(i => /^riva-[a-f0-9-]{36}$/.test(i?.id))
      .map(i => ({...i, viewed:history.checked && Number(localStorage.getItem('riva-viewed-' + i.id))}))
      .sort((a,b) => b.viewed - a.viewed || b.created - a.created);
    list.replaceChildren();
    notice.textContent = items.length ? items.length + ' in archivio · ' + size(items.reduce((n,i)=>n+i.bytes,0)) :
      'Qui troverai i video completi salvati in questo browser.';
    for (const item of items) {
      const row = document.createElement('div');
      const play = document.createElement('button');
      play.textContent = '▶  ' + item.name;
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
      name:job.name || filename(job.title,job.url), bytes:file.size, created:Date.now()}));
    render();
  }
  window.addEventListener('storage',e => { if (e.key?.startsWith(prefix)) render(); });
  render();
  return {add,forget};
}
