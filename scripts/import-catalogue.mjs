import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const file=resolve(process.argv[2] || '../oushodh/site/data/index.json');
const {b,g,c,f}=JSON.parse(await readFile(file,'utf8'));
const medicines=b.flatMap(([id,brand,strength,form,generic,company])=>
  Number.isSafeInteger(id) && brand && f[form] && g[generic]?.[1] ?
    [{id,name:[brand,strength,f[form], '·',g[generic][1],'·', c[company]?.[0]].filter(Boolean).join(' ')}]:[]);
if(!medicines.length || new Set(medicines.map(m=>m.id)).size!==medicines.length)
  throw new Error('Missing or duplicate medicine identifiers');
await mkdir('server-data',{recursive:true});
await writeFile('server-data/medicines.json',JSON.stringify(medicines));
console.log('Imported',medicines.length,'of',b.length,'medicine entries for server-side lookup.');
