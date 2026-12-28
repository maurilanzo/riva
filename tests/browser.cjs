// Run against a local Riva server. All media requests use synthetic fixtures.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {mkdtempSync, rmSync} = require('node:fs');
const {join} = require('node:path');
const {tmpdir} = require('node:os');

async function run(browser, dir) {
  const page = await browser.newPage({viewport:{width:375,height:820}});
  const errors = [];
  page.setDefaultTimeout(10000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('dialog', d => d.accept());
  const headers = {'access-control-allow-origin':'*'};
  let slow = false;
  await page.route('https://media.test/**', async route => {
    const name = new URL(route.request().url()).pathname.slice(1);
    if (name === 'expired.mp4') return route.fulfill({status:403,headers});
    if (slow) await new Promise(resolve => setTimeout(resolve,600));
    const contentType = name.endsWith('.ts') ? 'video/mp2t' :
      name.endsWith('.mp4') ? 'video/mp4' : 'application/vnd.apple.mpegurl';
    await route.fulfill({path:join(dir,name),contentType,headers});
  });
  await page.goto(process.env.RIVA_URL || 'http://127.0.0.1:8765/');
  await page.click('header a');
  await page.click('#setup summary');
  await page.waitForFunction(()=>!document.querySelector('#copy').disabled);
  await page.fill('#installed',await page.inputValue('#code'));
  await page.waitForSelector('#comparison:text("aggiornato")');
  await page.click('header a');
  await page.click('#link');
  const source = name => page.fill('#url','https://media.test/' + name);
  const ready = () => page.waitForSelector('#save');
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
  await page.click('#full');
  await ready();
  await page.waitForFunction(()=>document.querySelector('video').videoHeight===90);
  console.log('OK · HLS con risoluzione selezionata');
  await source('expired.mp4');
  await page.click('#full');
  await page.waitForSelector('#message:text("403")');
  await page.click('#stop');
  await page.waitForSelector('#offline:not(:empty)');
  await page.context().setOffline(true);
  await page.reload();
  await page.click('.settings summary');
  await page.check('#history');
  await page.click('#files button:first-child');
  await page.waitForFunction(()=>document.querySelector('#localVideo').duration>0);
  await page.setInputFiles('#subtitles',{name:'test.vtt',mimeType:'text/vtt',
    buffer:Buffer.from('WEBVTT\n\n00:00:00.000 --> 00:00:09.000\nProva\n')});
  await page.waitForFunction(()=>document.querySelector('#localVideo').textTracks[0]?.cues?.length===1);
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
  await page.click('dialog button');
  await page.click('#files button:last-child');
  await page.waitForFunction(()=>document.querySelectorAll('#files>div').length===2);
  assert.deepEqual(errors,[]);
  console.log('OK · 403, offline, sottotitoli, posizione ed eliminazione');
}

(async () => {
  const dir = mkdtempSync(join(tmpdir(),'riva-test-'));
  let browser;
  try {
    const ffmpeg = args => execFileSync('ffmpeg',['-loglevel','error',...args],{cwd:dir});
    ffmpeg(['-f','lavfi','-i','testsrc2=size=320x180:rate=12','-f','lavfi','-i','anullsrc',
      '-t','15','-map','0:v','-map','1:a','-map','1:a','-c:v','libx264','-preset','ultrafast',
      '-c:a','aac','-metadata:s:a:0','language=ita','-metadata:s:a:1','language=eng','clip.mp4']);
    ffmpeg(['-i','clip.mp4','-map','0:v','-map','0:a:0','-map','0:v','-map','0:a:0',
      '-filter:v:1','scale=160:90','-c:v','libx264','-preset','ultrafast','-g','24','-b:v:0','350k',
      '-b:v:1','150k','-c:a','aac','-f','hls','-hls_time','2','-hls_list_size','0',
      '-master_pl_name','master.m3u8','-var_stream_map','v:0,a:0 v:1,a:1','clip%v.m3u8']);
    browser = await chromium.launch({channel:'chrome'});
    await run(browser,dir);
  } finally {
    await browser?.close();
    rmSync(dir,{recursive:true,force:true});
  }
})();
