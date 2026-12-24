// Supply the regular study password on stdin. Save the returned link privately.
import {readFileSync,writeFileSync} from 'node:fs';
import {randomBytes,pbkdf2Sync,createCipheriv} from 'node:crypto';
import {openReview} from '../static/blog/metaharness-review/assisted.js';

const [manifestFile,marksFile,output]=process.argv.slice(2);
const password=readFileSync(0,'utf8').replace(/\r?\n$/,'');
if(!password||!output)throw Error('Supply a password, manifest, draft marks and output path.');
const study=JSON.parse(readFileSync(manifestFile,'utf8'));
const prefix=`mh-assisted-1/${study.manifest}/Michael_Z/`;
const secret=randomBytes(32).toString('hex');
const key=pbkdf2Sync(secret+'\n'+password,prefix+'key',600000,32,'sha256');
const iv=randomBytes(12);
const cipher=createCipheriv('aes-256-gcm',key,iv);
cipher.setAAD(Buffer.from(prefix+'suggestions'));
const payload=Buffer.concat([iv,cipher.update(readFileSync(marksFile)),cipher.final(),cipher.getAuthTag()]);
await openReview(study,password,secret,new Uint8Array(payload));
writeFileSync(output,payload,{flag:'wx'});
console.log('https://ai.math.uw.edu/blog/metaharness-review/?review=Michael_Z#'+secret);
