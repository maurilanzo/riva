import {webvtt,storeCaptions} from './subtitles.js';

export function captionControls(get,video) {
  const picker = get('#subtitles');
  const save = get('#exportTrack');
  const keep = get('#keepTrack');
  const remove = get('#removeTrack');
  const info = get('#trackInfo');
  let session;
  let trackUrl;
  function reset() {
    video.replaceChildren();
    if (trackUrl) URL.revokeObjectURL(trackUrl);
    trackUrl = null;
    save.removeAttribute('href');
    save.hidden = keep.hidden = remove.hidden = true;
    picker.value = info.textContent = '';
    session = null;
  }
  function show(text,name,stored) {
    if (trackUrl) URL.revokeObjectURL(trackUrl);
    const track = document.createElement('track');
    track.kind = 'subtitles';
    track.label = name;
    track.default = true;
    track.onerror = () => { if (track.isConnected) info.textContent = 'Sottotitoli non leggibili.'; };
    track.src = save.href = trackUrl = URL.createObjectURL(new Blob([text],{type:'text/vtt'}));
    video.replaceChildren(track);
    track.track.mode = 'showing';
    save.hidden = false;
    keep.hidden = stored;
    remove.hidden = !stored;
    session.text = text;
    info.textContent = stored ? 'Traccia salvata in libreria' : 'Traccia temporanea per questa visione';
  }
  picker.onchange = async () => {
    const file = picker.files[0];
    const current = session;
    if (!current || !file) return;
    try {
      if (file.size > 8388608) throw Error();
      const text = webvtt(await file.text());
      if (current === session && picker.files[0] === file) show(text,file.name,false);
    } catch { info.textContent = 'Scegli un file VTT o SRT valido entro 8 MB.'; }
  };
  keep.onclick = async () => {
    const current = session;
    if (!current || (current.stored && !confirm('Sostituire la traccia salvata?'))) return;
    try {
      await storeCaptions(current.dir,current.text);
      current.stored = true;
      if (session === current) show(current.text,'Sottotitoli',true);
    } catch { info.textContent = 'Salvataggio dei sottotitoli non riuscito.'; }
  };
  remove.onclick = async () => {
    const current = session;
    if (!current || !confirm('Eliminare i sottotitoli salvati per questo video?')) return;
    try {
      await current.dir.removeEntry('subtitles.vtt');
      if (session === current) { reset(); session = {dir:current.dir}; }
    } catch { info.textContent = 'Impossibile eliminare i sottotitoli.'; }
  };
  async function load(dir,item) {
    reset();
    const current = session = {dir};
    save.download = item.name.replace(/\.mp4$/i,'') + '.vtt';
    try {
      const file = await (await dir.getFileHandle('subtitles.vtt')).getFile();
      const text = await file.text();
      if (session !== current) return;
      current.stored = true;
      if (!current.text) show(text,item.caption || 'Sottotitoli',true);
    } catch (error) {
      if (session === current && (error.name !== 'NotFoundError' || item.captionFailed)) {
        info.textContent = 'Traccia non disponibile. Puoi importare un file locale.';
      }
    }
  }
  return {load,reset};
}
