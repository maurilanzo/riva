import {library} from './core/library.js';
import {queue} from './core/queue.js';
import {page, mediaUrl} from './core/catalog.js';
import {options} from './core/options.js';
import {filename} from './core/media.js';
import {downloads} from './download.js';
const get = selector => document.querySelector(selector);
let player;
let generation = 0;
const message = get('#message');
const save = get('#save');
const video = get('video');
let lastFile;
let isSample;
const shelf = library(get,clearPreview);
const pending = queue(get);
async function clearPreview() {
  generation++;
  get('#buffer').hidden = true;
  player?.destroy();
  player = undefined;
  video.onerror = null;
  video.pause();
  video.removeAttribute('src');
  video.load();
  URL.revokeObjectURL(save.href);
  save.removeAttribute('href');
  save.hidden = video.hidden = get('#clear').hidden = true;
  lastFile = false;
}
function preview(file, job) {
  shelf.add(job,file);
  isSample = job.sample;
  save.dataset.id = job.id;
  get('#clear').textContent = job.sample ? 'Elimina copia temporanea' : 'Chiudi anteprima';
  save.download = job.name || filename(job.title,job.url,job.sample);
  save.href = video.src = URL.createObjectURL(file);
  lastFile = true;
  save.hidden = video.hidden = get('#clear').hidden = false;
}
get('#clear').onclick = async () => {
  await clearPreview();
  if (isSample) await manager.clear();
};

async function withVideo(action) {
  const link = get('#url').value.trim();
  let url;
  try {
    url = new URL(link);
    if (url.protocol !== 'https:' || url.username || url.password) throw Error();
  } catch {
    message.textContent = 'Indirizzo HTTPS non valido.';
    return;
  }
  if (!/^\/(?:[a-z]{2}\/)?watch\/\d+\/?$/i.test(url.pathname)) {
    return action(link);
  }
  message.textContent = 'Ricerca del flusso video…';
  setBusy(true);
  let stream;
  try {
    stream = await mediaUrl(url, AbortSignal.timeout(12000));
    if (!stream.startsWith('https://')) throw Error();
  } catch {
    message.textContent = 'Questo link apre una pagina. Riva non riesce a leggerne il video. Serve un link HLS o MP4 accessibile.';
    return;
  } finally {
    setBusy(false);
  }
  return action(stream);
}

const settings = options(get);
get('#analyze').onclick = () => withVideo(async url => {
  setBusy(true);
  try { await settings.analyze(url); } finally { setBusy(false); }
});
const manager = downloads({get, showSearch, setBusy, clearPreview, preview, settings, pending});
get('#enqueue').onclick = () => withVideo(url => {
  manager.enqueue(url);
  message.textContent = 'Aggiunto alla coda. Premi Avvia coda per iniziare.';
});
get('#sample').onclick = () => withVideo(url => manager.start(true, url));
get('#full').onclick = () => withVideo(url => manager.start(false, url));

function showSearch(searching) {
  get('#catalog').hidden = !searching;
  get('#import').hidden = searching;
  get('#search').setAttribute('aria-pressed', String(searching));
  get('#link').setAttribute('aria-pressed', String(!searching));
}
get('#search').onclick = () => {
  video.pause();
  showSearch(true);
};
get('#link').onclick = () => {
  if (get('#direct').hidden) {
    clearPreview();
    get('#title').textContent = message.textContent = get('#url').value = '';
    get('#direct').hidden = false;
    settings.reset();
    get('#name').value = '';
  }
  showSearch(false);
};
function setBusy(busy) {
  for (const control of document.querySelectorAll('nav button, #enqueue, #begin, #name, #quality, #language, #captions, #analyze, #url, #paste, #watch, #full, #sample')) {
    control.disabled = busy;
  }
}

get('#url').oninput = () => {
  settings.reset();
  get('#name').value = '';
  clearPreview();
  message.textContent = '';
};
get('#paste').onclick = async () => {
  try {
    const text = await navigator.clipboard.readText();
    if (get('#paste').disabled) return;
    get('#url').value = text;
    get('#url').oninput();
  } catch {
    get('#url').focus();
  }
};

const bufferSeconds = 90;
function showBuffer() {
  const meter = get('#buffer');
  meter.hidden = !player || video.hidden;
  if (meter.hidden) return;
  const ranges = video.buffered;
  let ahead = 0;
  for (let index = 0; index < ranges.length; index++) {
    if (ranges.start(index) <= video.currentTime && ranges.end(index) >= video.currentTime) {
      ahead = ranges.end(index) - video.currentTime;
      break;
    }
  }
  meter.textContent = Math.floor(ahead) + ' s precaricati';
}
for (const event of ['timeupdate', 'progress', 'seeking']) {
  video.addEventListener(event, showBuffer);
}

get('#watch').onclick = () => withVideo(play);
async function play(url) {
  if (!url.startsWith('https://')) {
    message.textContent = 'Indirizzo HTTPS non valido.';
    return;
  }
  if (lastFile || !video.hidden && !video.error && !message.textContent) {
    video.play().catch(() => message.textContent = 'Riproduzione non disponibile.');
    return;
  }
  clearPreview();
  const current = generation;
  const failed = () => {
    if (generation === current) message.textContent = 'Riproduzione non disponibile per questo video.';
  };
  message.textContent = '';
  video.hidden = false;
  video.onerror = failed;
  try {
    if (!window.Hls?.isSupported() || /\.mp4($|[?#])/i.test(url)) {
      video.src = url;
    } else {
      const Hls = window.Hls;
      player = new Hls({
        maxBufferLength: bufferSeconds,
        maxMaxBufferLength: bufferSeconds,
        backBufferLength: 20,
        preferManagedMediaSource: true
      });
      player.on(Hls.Events.BUFFER_APPENDED, showBuffer);
      player.on(Hls.Events.ERROR, (_, data) => {
        if (data.fatal) failed();
      });
      player.loadSource(url);
      player.attachMedia(video);
    }
    await video.play();
  } catch (error) {
    if (error.name !== 'NotAllowedError' && error.name !== 'AbortError') failed();
  }
};

const source = get('#source');
const info = get('#info');
const results = get('#results');
let request;

try {
  source.value = localStorage.getItem('catalog') || source.value;
} catch {}
get('#edit').onclick = () => {
  source.focus();
  source.select();
};
function resetResults() {
  request?.abort();
  results.replaceChildren();
  results.inert = false;
  info.textContent = '';
}
source.oninput = get('#query').oninput = resetResults;

function rootUrl() {
  const value = source.value.trim();
  if (!value) throw Error();
  const url = new URL(value.includes('://') ? value : 'https://' + value);
  if (url.protocol !== 'https:' || url.username || url.password) throw Error();
  return url.origin;
}
source.onchange = () => {
  try {
    source.value = rootUrl();
    localStorage.setItem('catalog', source.value);
  } catch {}
};

get('#catalog form').onsubmit = async event => {
  event.preventDefault();
  resetResults();
  const query = get('#query').value.trim();
  if (!query) return;
  let root;
  try {
    root = rootUrl();
  } catch {
    info.textContent = 'Indirizzo della sorgente non valido.';
    return;
  }
  source.onchange();
  request = new AbortController();
  const {signal} = request;
  async function search() {
    const {props} = await page(new URL('/it/search?q=' + encodeURIComponent(query), root), signal);
    return props.titles.map(title => {
      const poster = title.images?.find(image => image.type === 'poster');
      return {
        name: title.name,
        id: title.id,
        previewPath: poster && props.cdn_url + '/images/' + encodeURIComponent(poster.filename)
      };
    });
  }
  info.textContent = 'Ricerca…';
  try {
    const data = await search();
    if (signal.aborted) return;
    info.textContent = data.length ? '' : 'Nessun risultato.';
    for (const item of data) {
      const button = document.createElement('button');
      const cover = document.createElement('img');
      cover.alt = '';
      cover.loading = 'lazy';
      cover.onerror = () => {
        cover.onerror = null;
        cover.src = 'icon.png';
      };
      const path = item.previewPath;
      const image = path && new URL(path, root);
      cover.src = image?.protocol === 'https:' ? image.href : 'icon.png';
      cover.className = 'poster';
      const title = document.createElement('span');
      title.textContent = item.name;
      button.append(cover, title);
      button.onclick = async () => {
        results.inert = true;
        info.textContent = 'Apertura…';
        try {
          const url = await mediaUrl(root + '/it/watch/' + encodeURIComponent(item.id), signal);
          if (signal.aborted) return;
          if (!url?.startsWith('https://')) throw Error();
          clearPreview();
          get('#url').value = url;
          settings.reset();
          get('#name').value = get('#title').textContent = item.name;
          get('#direct').hidden = true;
          message.textContent = info.textContent = '';
          showSearch(false);
          get('#watch').focus();
        } catch {
          if (!signal.aborted) info.textContent = 'Video non disponibile.';
        } finally {
          if (!signal.aborted) results.inert = false;
        }
      };
      results.append(button);
    }
  } catch {
    if (!signal.aborted) info.textContent = 'Riva non può leggere il catalogo. La sorgente potrebbe bloccare le richieste da questo sito.';
  }
};

function highlightSection() {
  for (const link of document.querySelectorAll('footer a')) {
    if (link.hash === (location.hash || '#home')) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  }
}
window.addEventListener('hashchange',highlightSection);
highlightSection();
manager.restore();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').then(registration => {
    const announce = () => {
      get('#offline').textContent = 'Aggiornamento disponibile. Chiudi tutte le schede di Riva e riapri.';
    };
    if (registration.waiting) announce();
    registration.onupdatefound = () => {
      const worker = registration.installing;
      worker.onstatechange = () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) announce();
      };
    };
    navigator.serviceWorker.ready.then(() => {
      if (!registration.waiting) get('#offline').textContent = 'Libreria disponibile offline';
    });
  }).catch(() => { get('#offline').textContent = 'Interfaccia offline non disponibile'; });
}
