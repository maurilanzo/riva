import test from 'node:test';
import assert from 'node:assert/strict';
import {filename, estimate, selection} from '../core/media.js';

test('Nomi leggibili senza parametri privati o separatori di percorso', () => {
  const url = 'https://example.org/Film%20uno.mp4?token=privato';
  assert.equal(filename('',url),'Film uno.mp4');
  assert.equal(filename('A: B / C.mp4',url,true),'A B C - prova.mp4');
  assert.equal(filename('','https://example.org/master.m3u8'),'Riva.mp4');
});
test('Stima in byte, senza inventare la dimensione quando manca il bitrate', () => {
  assert.equal(estimate(60,900000,100000),7500000);
  assert.equal(estimate(null,900000),0);
});
test('La traccia audio deve essere compatibile con il video', async () => {
  const input = {
    getVideoTracks:()=>[{id:1,canBePairedWith:a=>a.id===2}],
    getAudioTracks:()=>[{id:2},{id:3}]
  };
  await assert.rejects(selection(input,{video:1,audio:3}), /tracks/);
  const config = await selection(input,{video:1,audio:2});
  assert.equal(config.audio({id:3}).discard,true);
  assert.equal(config.audio({id:2}).discard,false);
});
