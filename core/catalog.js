export async function page(url, signal) {
  if (url.protocol !== 'https:') throw Error();
  const response = await fetch(url, {signal, credentials:'omit', redirect:'error'});
  if (!response.ok) throw Error();

  const template = document.createElement('template');
  template.innerHTML = await response.text();
  const data = template.content.querySelector('[data-page]')?.dataset.page;
  return {props:data ? JSON.parse(data).props : {}, content:template.content};
}
export async function mediaUrl(path, signal) {
  // Inspect inert markup only. Never mount an external frame or run its scripts.
  for (let depth = 0; depth < 3; depth++) {
    const current = new URL(path);
    const {props, content} = await page(current, signal);
    const direct = content.querySelector('video[src],video source[src]')?.getAttribute('src');
    const media = direct || props.playlistUrl || props.videoUrl;
    if (media) return new URL(media, current).href;
    const embed = props.embedUrl || content.querySelector('iframe[src]')?.getAttribute('src');
    if (!embed) break;
    path = new URL(embed, current);
  }
  throw Error();
}

