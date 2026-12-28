import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const bookmark = readFileSync(new URL('../playlist/preferito.txt',import.meta.url),'utf8').trim().replace(/\s+/g,' ');
function run(path,frames) {
  const result = {};
  const location = new URL(path,'https://example.test');
  location.assign = url => { result.url = url; };
  runInNewContext(bookmark,{location,URL,alert:text => { result.alert = text; },
    document:{querySelectorAll:() => frames.map(src => ({src}))}});
  return result;
}
const player = 'https://vixcloud.cc/embed/678';
test('Recognizes watching URLs, skips unrelated frames and preserves the actual embed ID',()=>{
  assert.equal(run('/titles/45563-film-streaming/watching/?lang=it',['https://other.test/',player]).url,player);
  assert.equal(run('/it/iframe/123',[player]).url,player);
});
test('Unknown frames only show hostnames and never trigger navigation',()=>{
  const result = run('/titles/45563-film/watching',['https://other.test/embed/123?token=private']);
  assert.equal(result.url,undefined);
  assert.match(result.alert,/other\.test/);
  assert.doesNotMatch(result.alert,/private|123/);
  assert.match(run('/titles/123-film/watching',[]).alert,/Premi Play/);
});
test('Existing watch page uses its loaded player before requesting another page',()=>{
  assert.equal(run('/it/watch/671',[player]).url,player);
});
