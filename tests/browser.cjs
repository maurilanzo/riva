// Run against a local Riva server. All media requests use synthetic fixtures.
const {chromium,firefox,webkit} = require('playwright');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {mkdtempSync, rmSync, readFileSync, writeFileSync} = require('node:fs');
const {join} = require('node:path');
const {tmpdir} = require('node:os');

// Serve only tracked app assets on an isolated local port. Stop this server to
// verify that reopening the library really works without the app origin.
async function serve() {
  const {createServer} = require('node:http');
  const root = join(__dirname,'..');
  const types = {js:'text/javascript',mjs:'text/javascript',css:'text/css',html:'text/html',
    svg:'image/svg+xml',webmanifest:'application/manifest+json',png:'image/png',txt:'text/plain'};
  const server = createServer((request,response)=>{
    const path = new URL(request.url,'http://localhost').pathname.replace(/\/$/,'/index.html');
    if (!/^\/(?:core\/|playlist\/)?[\w.-]+$/.test(path)) return response.writeHead(404).end();
    const type = types[path.split('.').pop()];
    if (!type) return response.writeHead(404).end();
    try {
      const file = readFileSync(join(root,path));
      response.writeHead(200,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store'});
      response.end(file);
    } catch { response.writeHead(404).end(); }
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  return {url:'http://127.0.0.1:'+server.address().port+'/',stop:()=>{
    if (server.listening) { server.close(); server.closeAllConnections(); }
  }};
}

async function run(browser, dir, server) {
  const page = await browser.newPage();
  await page.setViewportSize({width:375,height:820});
  const errors = [];
  if (process.env.RIVA_DEBUG) {
    page.on('console',message=>console.log(message.text().slice(0,200)));
    page.on('pageerror',console.error);
    page.on('requestfailed',r=>console.log(r.url(),r.failure()));
  }
  page.setDefaultTimeout(10000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('dialog', d => d.accept());
  const headers = {'access-control-allow-origin':'*','access-control-allow-methods':'GET, OPTIONS',
    'access-control-allow-headers':'Range','access-control-expose-headers':'Content-Range'};
  let slow = false;
  // WebKit can send requests from service-worker-controlled pages past Playwright routing.
  if (process.env.RIVA_BROWSER === 'webkit') {
    await page.exposeFunction('fixture',async name=>{
      if (!/^[a-z0-9]+\.(mp4|ts|m3u8|vtt)$/.test(name)) throw Error('Fixture');
      if (slow) await new Promise(resolve=>setTimeout(resolve,600));
      return readFileSync(join(dir,name)).toString('base64');
    });
    await page.addInitScript(()=>{
      const original = window.fetch;
      window.fetch = async (input,init) => {
        const url = new URL(input.url || input,location.href);
        if (url.origin !== 'https://media.test') return original.call(window,input,init);
        if (url.pathname === '/expired.mp4') return new Response(null,{status:403});
        const data = Uint8Array.from(atob(await window.fixture(url.pathname.slice(1))),c=>c.charCodeAt(0));
        const type = url.pathname.endsWith('.m3u8') ? 'application/vnd.apple.mpegurl' : 'application/octet-stream';
        const response = new Response(data,{headers:{'Content-Type':type,'Content-Length':String(data.length)}});
        Object.defineProperty(response,'url',{value:url.href});
        return response;
      };
    });
  } else await page.route('https://media.test/**', async route => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({status:204,headers});
    const name = new URL(route.request().url()).pathname.slice(1);
    if (name === 'expired.mp4') return route.fulfill({status:403,headers});
    if (slow) await new Promise(resolve => setTimeout(resolve,600));
    const contentType = name.endsWith('.ts') ? 'video/mp2t' :
      name.endsWith('.mp4') ? 'video/mp4' : 'application/vnd.apple.mpegurl';
    await route.fulfill({path:join(dir,name),contentType,headers});
  });
  await page.goto(server.url);
  await page.click('header a');
  await page.click('#setup summary');
  await page.waitForFunction(()=>!document.querySelector('#copy').disabled);
  await page.fill('#installed',await page.inputValue('#code'));
  await page.waitForSelector('#comparison:text("aggiornato")');
  await page.click('header a');
  await page.click('#link');
  const source = name => page.fill('#url','https://media.test/' + name);
  const ready = () => page.waitForSelector('#save').catch(async error => {
    console.log(await page.innerText('#message'),errors);
    throw error;
  });
  await source('clip.mp4');
  await page.click('#analyze');
  await page.waitForSelector('#tracks');
  assert.equal(await page.locator('#language option').count(),2);
  await page.selectOption('#language',{index:1});
  await page.click('#sample');
  await ready();
  assert.equal(await page.getAttribute('#save','download'),'clip - prova.mp4');
  await page.waitForFunction(()=>document.querySelector('video').duration > 0);
  assert.ok(Math.abs(await page.locator('video').first().evaluate(v=>v.duration) - 12) < .1);
  const exported = page.waitForEvent('download');
  await page.click('#save');
  const sample = await (await exported).path();
  const audio = execFileSync('ffprobe',['-v','error','-select_streams','a','-show_entries',
    'stream_tags=language','-of','csv=p=0',sample],{encoding:'utf8'}).trim();
  assert.equal(audio,'eng');
  console.log('OK · traccia audio e prova MP4');
  for (const name of ['Primo','Secondo']) {
    await page.fill('#name',name);
    await page.click('#enqueue');
  }
  await page.click('#pending button[aria-label="Sposta giù Primo.mp4"]');
  assert.match(await page.locator('#pending>div').first().innerText(),/Secondo/);
  slow = true;
  await page.click('#begin');
  await page.click('#pause');
  await page.waitForSelector('#pause:text("Riprendi")');
  slow = false;
  await page.click('#pause');
  await page.waitForSelector('#files > div:nth-child(2)');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),375);
  console.log('OK · pausa, ripresa e coda');
  await source('master.m3u8');
  await page.click('#analyze');
  await page.waitForSelector('#tracks');
  await page.selectOption('#quality',{label:'90p'});
  await page.selectOption('#captions',{label:'Italiano'});
  await page.click('#full');
  await ready();
  await page.waitForFunction(()=>document.querySelector('video').videoHeight===90);
  console.log('OK · HLS con risoluzione selezionata');
  await source('expired.mp4');
  await page.click('#full');
  await page.waitForSelector('#message:text("403")');
  await page.click('#stop');
  await page.waitForSelector('#offline:not(:empty)');
  assert.ok(await page.evaluate(()=>!!navigator.serviceWorker?.controller),await page.innerText('#offline'));
  server.stop();
  await page.reload();
  await page.locator('#files video').first().scrollIntoViewIfNeeded();
  await page.waitForFunction(()=>document.querySelector('#files video')?.videoWidth>0);
  await page.fill('#filter','Primo');
  assert.equal(await page.locator('#files>div').count(),1);
  await page.fill('#filter','');
  await page.click('.settings summary');
  await page.check('#history');
  await page.click('#files button:first-child');
  await page.waitForFunction(()=>document.querySelector('#localVideo').duration>0);
  await page.waitForFunction(()=>document.querySelector('#localVideo').textTracks[0]?.cues?.[0]?.text==='Italiano');
  await page.setInputFiles('#subtitles',{name:'test.srt',mimeType:'application/x-subrip',
    buffer:Buffer.from('1\n00:00:00,000 --> 00:00:09,000\nProva\n')});
  await page.waitForFunction(()=>document.querySelector('#localVideo').textTracks[0]?.cues?.[0]?.text==='Prova');
  await page.click('#keepTrack');
  await page.waitForSelector('#removeTrack');
  await page.evaluate(async () => {
    const video = document.querySelector('#localVideo');
    await video.play();
    video.pause();
    video.currentTime = 5;
  });
  assert.equal(await page.locator('#files small').count(),1);
  await page.click('dialog button');
  await page.waitForSelector('dialog',{state:'hidden'});
  await page.click('#files button:first-child');
  await page.waitForFunction(()=>document.querySelector('#localVideo').currentTime>=4.9);
  await page.waitForFunction(()=>document.querySelector('#localVideo').textTracks[0]?.cues?.[0]?.text==='Prova');
  await page.click('#removeTrack');
  await page.waitForFunction(()=>document.querySelector('#localVideo').textTracks.length===0);
  await page.click('dialog button');
  await page.click('#files button:last-child');
  await page.waitForFunction(()=>document.querySelectorAll('#files>div').length===2);
  assert.deepEqual(errors,[]);
  console.log('OK · 403, offline, sottotitoli, posizione ed eliminazione');
}

(async () => {
  const dir = mkdtempSync(join(tmpdir(),'riva-test-'));
  let browser;
  const server = await serve();
  try {
    const ffmpeg = args => execFileSync('ffmpeg',['-loglevel','error',...args],{cwd:dir});
    ffmpeg(['-f','lavfi','-i','testsrc2=size=320x180:rate=12','-f','lavfi','-i','anullsrc',
      '-t','15','-map','0:v','-map','1:a','-map','1:a','-c:v','libx264','-preset','ultrafast',
      '-c:a','aac','-metadata:s:a:0','language=ita','-metadata:s:a:1','language=eng','clip.mp4']);
    ffmpeg(['-i','clip.mp4','-map','0:v','-map','0:a:0','-map','0:v','-map','0:a:0',
      '-filter:v:1','scale=160:90','-c:v','libx264','-preset','ultrafast','-g','24','-b:v:0','350k',
      '-b:v:1','150k','-c:a','aac','-f','hls','-hls_time','2','-hls_list_size','0',
      '-master_pl_name','master.m3u8','-var_stream_map','v:0,a:0 v:1,a:1','clip%v.m3u8']);
    const master = join(dir,'master.m3u8');
    writeFileSync(master,readFileSync(master,'utf8')
      .replace('#EXTM3U','#EXTM3U\n#EXT-X-MEDIA:TYPE=SUBTITLES,GROUP-ID="subs",NAME="Italiano",LANGUAGE="it",URI="it.m3u8"')
      .replaceAll('#EXT-X-STREAM-INF:', '#EXT-X-STREAM-INF:SUBTITLES="subs",'));
    writeFileSync(join(dir,'it.m3u8'),'#EXTM3U\n#EXT-X-TARGETDURATION:15\n#EXTINF:15,\nsub.vtt\n#EXT-X-ENDLIST\n');
    writeFileSync(join(dir,'sub.vtt'),'WEBVTT\n\n00:00:01.000 --> 00:00:04.000\nItaliano\n');
    const engine = process.env.RIVA_BROWSER || 'chrome';
    const driver = {chrome:chromium,webkit,firefox}[engine];
    browser = await driver.launchPersistentContext(join(dir,'profile'),{
      timeout:30000, channel:engine==='chrome' ? 'chrome' : undefined
    });
    await run(browser,dir,server);
  } finally {
    server.stop();
    await browser?.close();
    rmSync(dir,{recursive:true,force:true});
  }
})();
