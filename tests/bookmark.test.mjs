import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const bookmark = readFileSync(new URL('../playlist/preferito.txt',import.meta.url),'utf8').trim().replace(/\s+/g,' ');
async function run(path,frames,extra = {}) {
  const result = {};
  const location = new URL(path,'https://example.test');
  location.assign = url => { result.url = url; };
  await runInNewContext(bookmark.replace('javascript:void',''),{location,URL,AbortSignal,setTimeout:fn=>fn(),alert:text => { result.alert = text; },
    document:{querySelectorAll:() => frames.map(src => ({src}))},...extra});
  return result;
}
const player = 'https://vixcloud.cc/embed/678';
test('Recognizes watching URLs, skips unrelated frames and preserves the actual embed ID',async ()=>{
  assert.equal((await run('/titles/45563-film-streaming/watching/?lang=it',['https://other.test/',player])).url,player);
  assert.equal((await run('/it/iframe/123',[player])).url,player);
});
test('Unknown frames only show hostnames and never trigger navigation',async ()=>{
  const result = await run('/titles/45563-film/watching',['https://other.test/embed/123?token=private']);
  assert.equal(result.url,undefined);
  assert.match(result.alert,/other\.test/);
  assert.doesNotMatch(result.alert,/private|123/);
  assert.match((await run('/titles/123-film/watching',[])).alert,/Premi Play/);
});
test('Existing watch page uses its loaded player before requesting another page',async ()=>{
  assert.equal((await run('/it/watch/671',[player])).url,player);
});
test('Reports a refusal or a timeout without navigating',async()=>{
  for (const [fetch,pattern] of [
    [async()=>({ok:false,status:403}),/HTTP 403/],
    [async()=>{throw new DOMException('timeout','TimeoutError');},/Tempo di attesa/]
  ]) {
    const result = await run('/it/watch/671',[],{fetch});
    assert.match(result.alert,pattern);
    assert.equal(result.url,undefined);
  }
});
test('Uses a same-origin player that loads late without a second request',async()=>{
  let ready = false;
  const inner = {querySelectorAll:()=>ready ? [{src:player}] : []};
  const document = {querySelectorAll:()=>[{src:'https://example.test/it/iframe/671',contentDocument:inner}]};
  const result = await run('/it/watch/671',[],{document,setTimeout:fn=>{ready=true;fn();}});
  assert.equal(result.url,player);
});
const vidx = 'https://v.vidxgo.co/e/example';
test('VidXGo only matches the exact HTTPS host',async()=>{
  const path = '/titles/123-film/watching';
  assert.equal((await run(path,['https://v.vidxgo.co.invalid/e/example','http://v.vidxgo.co/e/example',vidx])).url,vidx);
});
test('VidXGo copies a direct video URL and reports unsupported blob sources',async()=>{
  let copied;
  const document = {querySelector:()=>({currentSrc:'https://media.test/clip.mp4?x=1',querySelector:()=>null}),querySelectorAll:()=>[]};
  const navigator = {clipboard:{writeText:async url=>{copied=url;}}};
  await run(vidx,[],{document,navigator,performance:{getEntriesByType:()=>[]}});
  assert.equal(copied,'https://media.test/clip.mp4?x=1');
  document.querySelector=()=>({currentSrc:'blob:https://v.vidxgo.co/abc',querySelector:()=>null});
  assert.match((await run(vidx,[],{document})).alert,/non espone/);
  document.querySelectorAll=()=>[{src:player}];
  assert.equal((await run(vidx,[],{document})).url,player);
});
