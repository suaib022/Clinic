import 'server-only';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

export type Medicine = {id:number; name:string};
let cache:Medicine[]|undefined;

// The catalogue is packaged server-side at deploy time. No search terms or
// patient information are sent to the public website.
export async function catalogue():Promise<Medicine[]> {
  if(!cache) cache = JSON.parse(await readFile(join(process.cwd(),'server-data','medicines.json'),'utf8')) as Medicine[];
  return cache;
}
