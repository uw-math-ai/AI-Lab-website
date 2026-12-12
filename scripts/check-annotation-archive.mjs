// Exercise the private archive API on a local test fixture without a network listener.
// Usage: node scripts/check-annotation-archive.mjs /path/to/MetaHarness-Review.zip
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,join} from 'node:path';
import {tmpdir} from 'node:os';
import {randomBytes,createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {openArchive} from '../static/blog/metaharness-review/archive.js';
const base=mkdtempSync(join(tmpdir(),'annotation-archive-'));
const input=resolve(process.argv[2]),pwd=randomBytes(30).toString('hex');
const hash=b=>createHash('sha256').update(b).digest('hex');
const prev=globalThis.fetch;
try {
 execFileSync(process.execPath,[fileURLToPath(new URL('./package-private-review.mjs',import.meta.url)),input,base],{input:pwd});
 // Supply bytes from the temporary package to the archive decoder.
 globalThis.fetch=async url=>{
  const file=fileURLToPath(url);assert(file.startsWith(base+'/'));
  return new Response(readFileSync(file));
 };
 const directory=pathToFileURL(base+'/');
 await assert.rejects(openArchive(pwd+'x',directory),/incorrect/);
 const archive=await openArchive(pwd,directory),manifest=archive.manifest;
 assert.equal(manifest.entry,'MetaHarness/Start.html');
 const expected=hash(readFileSync(input));
 assert.equal(expected,manifest.archive.sha256);
 const source=await archive.file(manifest.entry);
 assert.equal(source.type,'text/html');
 const packet=JSON.parse((await source.text()).split('<script id="packet" type="application/json">')[1].split('</script>')[0]);
 assert.equal(packet.pairs.length,10);
 const assets=[];
 for(const [id,p] of Object.entries(packet.papers)){
  for(const [i,digest] of p.images.entries()){
   assets.push(['MetaHarness/Readings/'+id+'/p'+String(i+1).padStart(3,'0')+'.webp',digest]);
  }
 }
 assert.equal(assets.length,868);
 assert.equal(Object.keys(manifest.files).length,assets.length+1);
 for(const [name,digest] of assets){
  const image=await archive.file(name);
  assert.equal(hash(new Uint8Array(await image.arrayBuffer())),digest);
 }
 assert.equal(hash(new Uint8Array(await (await archive.zip(()=>{})).arrayBuffer())),expected);
 console.log('PASS',packet.study,packet.configuration||'Full',packet.core.length+packet.catalogue.length,'items, 868 page digests, wrong password rejected, exact ZIP recovered.');
} finally {globalThis.fetch=prev;rmSync(base,{recursive:true,force:true})}
