import test from 'node:test';
import assert from 'node:assert/strict';
import {captions,combine,webvtt,fetchCaptions} from '../core/subtitles.js';

test('Sottotitoli HLS relativi, etichette con virgole e URL non ammessi',()=>{
  const text = '#EXTM3U\n#EXT-X-MEDIA:TYPE=SUBTITLES,NAME="Italiano, CC",URI="it/index.m3u8"\n' +
    '#EXT-X-MEDIA:TYPE=SUBTITLES,URI="http://example.test/a"\n#EXT-X-MEDIA:TYPE=AUDIO,URI="foo"';
  assert.deepEqual(captions(text,'https://video.test/path/master.m3u8'),
    [{label:'Italiano, CC',url:'https://video.test/path/it/index.m3u8'}]);
});
test('SRT in WebVTT e rifiuto di pagine HTML',()=>{
  assert.equal(webvtt('1\r\n00:00:01,100 --> 00:00:03,000\r\nCiao'),
    'WEBVTT\n\n1\n00:00:01.100 --> 00:00:03.000\nCiao\n');
  assert.throws(()=>webvtt('<html></html>'));
});
test('Segmenti WebVTT con timestamp e battute ripetute',()=>{
  const part = n => 'WEBVTT\nX-TIMESTAMP-MAP=LOCAL:00:00:00.000,MPEGTS:'+n+'\n\n00:00.000 --> 00:01.000\nCiao';
  const joined = combine([part(90000),part(90000),part(270000)]);
  assert.equal(joined.match(/Ciao/g).length,2);
  assert.match(joined,/00:00:02.000 --> 00:00:03.000/);
});
test('Playlist non supportate non vengono concatenate',async t=>{
  t.mock.method(globalThis,'fetch',async()=>new Response('#EXTM3U\n#EXT-X-DISCONTINUITY\nfoo.vtt\n#EXT-X-ENDLIST'));
  await assert.rejects(fetchCaptions('https://video.test/sub.m3u8'),/Playlist/);
});
