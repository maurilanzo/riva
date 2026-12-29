import {captions} from './subtitles.js';
import {Input, MP4, HLS_FORMATS, UrlSource, BlobSource} from '../mediabunny.min.mjs';

export function filename(title, url, sample = false) {
  let name = title?.trim();
  if (!name) {
    const path = new URL(url).pathname.split('/').pop();
    try { name = decodeURIComponent(path); } catch { name = path; }
    if (/^(index|master|playlist|video|manifest|\d+)(\..*)?$/i.test(name)) name = '';
  }
  name = name.replace(/\.(mp4|m3u8?)$/i, '').replace(/[\\/:*?"<>|\x00-\x1f]/g, ' ')
    .replace(/\s+/g,' ').trim().replace(/^\.+|\.+$/g,'').trim();
  return (Array.from(name).slice(0,60).join('') || 'Riva') + (sample ? ' - prova' : '') + '.mp4';
}

export function estimate(seconds, video, audio) {
  if (!(seconds > 0 && video > 0 && Number.isFinite(seconds * video))) return 0;
  return Math.round(seconds * (video + (audio || 0)) / 8);
}

export const size = bytes => bytes >= 1e9 ? (bytes / 1e9).toFixed(2) + ' GB' :
  (bytes / 1e6).toFixed(2) + ' MB';

export async function inspect(url) {
  let total = 0;
  let subtitles = [];
  const signal = AbortSignal.timeout(20000);
  const source = new UrlSource(url, {
    getRetryDelay: () => null,
    fetchFn: async (path, init) => {
      const response = await fetch(path, {...init, signal:AbortSignal.any([signal, init.signal].filter(Boolean))});
      if (response.ok && !subtitles.length && (/mpegurl/i.test(response.headers.get('Content-Type') || '') ||
          /\.m3u8?($|[?#])/i.test(response.url)) && Number(response.headers.get('Content-Length')) < 2000000) {
        const manifest = await response.clone().text().catch(()=>'');
        subtitles = captions(manifest,response.url);
      }
      if (response.url === url && !/mpegurl/i.test(response.headers.get('Content-Type') || '') &&
          !/\.m3u8?($|[?#])/i.test(url)) {
        total = Number(response.headers.get('Content-Range')?.split('/')[1] ||
          (response.status === 200 && response.headers.get('Content-Length'))) || 0;
      }
      return response;
    }
  });
  const input = new Input({formats:[MP4, ...HLS_FORMATS], source});
  try {
    const videos = await input.getVideoTracks();
    const audios = await input.getAudioTracks();
    const primary = await input.getPrimaryVideoTrack();
    if (!primary || await primary.isLive()) throw Error('Serve un video registrato.');
    const choices = [];
    for (const track of videos) {
      const height = await track.getDisplayHeight();
      const seconds = await track.getDurationFromMetadata();
      const rate = await track.getAverageBitrate() || await track.getBitrate();
      const compatible = audios.filter(a => track.canBePairedWith(a));
      const audio = [];
      for (const a of compatible) {
        const lang = await a.getLanguageCode();
        const label = [await a.getName(), lang !== 'und' && lang].filter(Boolean).join(' · ');
        audio.push({id:a.id, label:label || 'Audio ' + (audio.length + 1),
          rate:await a.getAverageBitrate() || await a.getBitrate()});
      }
      choices.push({id:track.id, label:height + 'p', seconds, rate, audio,
        primary:track.id === primary.id});
    }
    return {choices,subtitles,total:await input.getFormat() === MP4 ? total : 0};
  } finally { input.dispose(); }
}

export async function selection(input, choice) {
  if (!choice) return {tracks:'primary'};
  const video = (await input.getVideoTracks()).find(t => t.id === choice.video);
  const audio = (await input.getAudioTracks()).find(t => t.id === choice.audio);
  if (!video || (choice.audio != null && (!audio || !video.canBePairedWith(audio)))) {
    throw Error('tracks');
  }
  return {tracks:'all', video:t => ({discard:t.id !== video.id}),
    audio:t => ({discard:t.id !== audio?.id})};
}

export async function verify(file, expected, audio) {
  const input = new Input({formats:[MP4], source:new BlobSource(file)});
  try {
    const duration = await input.getDurationFromMetadata();
    if (!await input.getPrimaryVideoTrack() || (audio && !await input.getPrimaryAudioTrack()) ||
        !(duration > 0) || (expected && duration < expected - Math.max(2, expected * 0.02))) {
      throw Error('incomplete');
    }
  } finally { input.dispose(); }
}
