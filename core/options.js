import {inspect, estimate, size} from './media.js';

export function options(get) {
  const quality = get('#quality');
  const language = get('#language');
  const status = get('#estimate');
  const captions = get('#captions');
  let result;
  let source;
  function selected() {
    const video = result?.choices[quality.selectedIndex];
    if (!video) return null;
    const audio = video.audio[language.selectedIndex];
    return {subtitle:result.subtitles[captions.selectedIndex-1],quality:video.label,language:audio?.label,video:video.id, audio:audio?.id, seconds:video.seconds,
      bytes:result.total || estimate(video.seconds, video.rate, audio?.rate === video.rate ? 0 : audio?.rate)};
  }
  function update() {
    const {seconds,bytes} = selected();
    status.textContent = [seconds && (seconds < 60 ? Math.round(seconds) + ' s' : Math.ceil(seconds/60) + ' min'),
      bytes ? 'Circa ' + size(bytes) : 'Dimensione sconosciuta'].filter(Boolean).join(' · ');
  }
  quality.onchange = () => {
    const {audio} = result.choices[quality.selectedIndex];
    language.replaceChildren(...audio.map(a => new Option(a.label)));
    if (!audio.length) language.add(new Option('Senza audio'));
    update();
  };
  language.onchange = update;
  function reset() {
    source = result = null;
    status.textContent = '';
    get('#tracks').hidden = true;
  }
  async function analyze(url) {
    reset();
    source = url;
    status.textContent = 'Lettura delle tracce…';
    try {
      result = await inspect(url);
      quality.replaceChildren(...result.choices.map(v => new Option(v.label)));
      quality.selectedIndex = Math.max(0,result.choices.findIndex(v => v.primary));
      captions.replaceChildren(new Option('Nessuno'),...result.subtitles.map(t=>new Option(t.label)));
      captions.parentElement.hidden = !result.subtitles.length;
      quality.onchange();
      get('#tracks').hidden = false;
    } catch {
      reset();
      status.textContent = 'Tracce non leggibili. Verifica il link o prova il download automatico.';
    }
  }
  return {reset, analyze, selected:url => source === url ? selected() : null};
}
