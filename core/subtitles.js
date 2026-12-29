const maxBytes = 8 * 1024 * 1024;

function secure(path, base) {
  const url = new URL(path,base);
  if (url.protocol !== 'https:' || url.username || url.password) throw Error('URL');
  return url.href;
}

export function captions(text, base) {
  const tracks = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.startsWith('#EXT-X-MEDIA:')) continue;
    const attrs = Object.fromEntries([...line.slice(13).matchAll(/([A-Z-]+)=(?:"([^"]*)"|([^,]*))/g)]
      .map(([,key,quoted,plain]) => [key,quoted ?? plain]));
    if (attrs.TYPE !== 'SUBTITLES' || !attrs.URI) continue;
    try {
      const url = secure(attrs.URI,base);
      if (!tracks.some(t => t.url === url)) tracks.push({url,label:attrs.NAME || attrs.LANGUAGE || 'WebVTT'});
    } catch { /* Skip malformed renditions independently. */ }
  }
  return tracks;
}

export function webvtt(text) {
  text = text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trim();
  if (text.startsWith('WEBVTT') && text.includes('-->')) return text + '\n';
  const converted = text.replace(/^(\d+:\d\d:\d\d),(\d{3}) --> (\d+:\d\d:\d\d),(\d{3})/gm,'$1.$2 --> $3.$4');
  if (text === converted) throw Error('Formato sottotitoli non valido');
  return 'WEBVTT\n\n' + converted + '\n';
}

function timestamp(time) {
  const [s,m,h=0] = time.split(':').reverse().map(Number);
  return s + m*60 + h*3600;
}
function clock(time) {
  const ms = Math.max(0,Math.round(time*1000));
  const pad = (n,length=2) => String(Math.floor(n)).padStart(length,'0');
  return pad(ms/3600000)+':'+pad(ms/60000%60)+':'+pad(ms/1000%60)+'.'+pad(ms%1000,3);
}

// Segments can repeat a cue across boundaries. Rebase mapped cues onto the first segment.
export function combine(parts) {
  let origin;
  const cues = new Map();
  for (const text of parts) {
    const [header,...blocks] = text.trim().replace(/\r\n?/g,'\n').split(/\n{2,}/);
    if (!header.startsWith('WEBVTT')) throw Error('WebVTT');
    const local = header.match(/LOCAL:([\d:.]+)/);
    const pts = header.match(/MPEGTS:(\d+)/);
    let offset = 0;
    if (local && pts) {
      const delta = Number(pts[1])/90000 - timestamp(local[1]);
      origin ??= delta;
      offset = delta - origin;
    }
    for (const block of blocks) {
      const cue = block.match(/^(?:[^\n]*\n)?([\d:.]+) --> ([\d:.]+)([^\n]*\n[\s\S]*)$/);
      if (!cue) continue;
      const start = timestamp(cue[1]) + offset;
      const end = timestamp(cue[2]) + offset;
      if (Number.isFinite(start) && Number.isFinite(end) && end > start) {
        cues.set(clock(start)+' --> '+clock(end)+cue[3],start);
      }
    }
  }
  if (!cues.size) throw Error('Nessuna battuta');
  return 'WEBVTT\n\n' + [...cues].sort((a,b)=>a[1]-b[1]).map(([cue])=>cue).join('\n\n') + '\n';
}

export async function fetchCaptions(url, signal) {
  let left = maxBytes;
  async function read(path) {
    const response = await fetch(path,{signal,credentials:'omit'});
    if (!response.ok || Number(response.headers.get('Content-Length')) > left) throw Error('WebVTT');
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let text = '';
    for (;;) {
      const {done,value} = await reader.read();
      if (done) return {text:text+decoder.decode(),base:response.url || path};
      left -= value.length;
      if (left < 0) { await reader.cancel(); throw Error('Dimensione'); }
      text += decoder.decode(value,{stream:true});
    }
  }
  const {text,base} = await read(secure(url));
  if (!text.startsWith('#EXTM3U')) return webvtt(text);
  if (!text.includes('#EXT-X-ENDLIST') || /#EXT-X-(KEY|MAP|BYTERANGE|DISCONTINUITY|GAP)/.test(text)) throw Error('Playlist');
  const paths = text.split(/\r?\n/).map(s=>s.trim()).filter(s=>s && !s.startsWith('#'));
  if (paths.length > 2000) throw Error('Playlist');
  const parts = [];
  for (const path of paths) parts.push((await read(secure(path,base))).text);
  return combine(parts);
}

export async function storeCaptions(directory,text) {
  const handle = await directory.getFileHandle('subtitles.vtt',{create:true});
  const writer = await handle.createWritable();
  try {
    await writer.write(text);
    await writer.close();
  } catch (e) { await writer.abort().catch(()=>{}); throw e; }
}
