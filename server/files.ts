import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { config } from './config.ts';
import { id, mac, openBuf, same, sealBuf } from './crypto.ts';
import { db, Err } from './db.ts';

const dir = () => path.join(config.dataDir, 'files');
const file = (fid: string) => { if (!/^[\w-]{16}$/.test(fid)) throw new Err('not_found', 404); return path.join(dir(), fid); };

/** Photos are re-encoded, which strips GPS and camera data. Everything is encrypted on disk. */
export async function saveFile(owner: string, kind: 'photo' | 'selfie' | 'intro', data: Buffer): Promise<string> {
  let out = data, mime = 'image/webp';
  if (kind === 'intro') {
    if (data.length > 600_000) throw new Err('file_big');
    if (data.readUInt32BE(0) === 0x1a45dfa3) mime = 'audio/webm';
    else if (data.subarray(4, 8).toString() === 'ftyp') mime = 'audio/mp4';
    else if (data.subarray(0, 4).toString() === 'OggS') mime = 'audio/ogg';
    else throw new Err('bad_file');
  } else {
    try { out = await sharp(data, { limitInputPixels: 40e6 }).rotate().resize(960, 1280, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer(); }
    catch { throw new Err('bad_file'); }
  }
  const fid = id();
  await fs.mkdir(dir(), { recursive: true });
  await fs.writeFile(file(fid), sealBuf(out));
  await db.query('insert into files(id,owner,kind,mime) values($1,$2,$3,$4)', [fid, owner, kind, mime]);
  return fid;
}
export async function deleteFile(fid: string) {
  await db.query('delete from files where id=$1', [fid]);
  await fs.rm(file(fid), { force: true });
}
/** Links last 30 to 60 minutes and are tied to the viewer. */
export function link(fid: string | null, viewer: string): string | null {
  if (!fid) return null;
  const exp = (Math.floor(Date.now() / 1800e3) + 2) * 1800;
  return `/api/files/${fid}?e=${exp}&s=${mac('file', `${fid}.${exp}.${viewer}`).slice(0, 32)}`;
}
export async function readFile(fid: string, e: string, s: string, viewer: string) {
  if (Number(e) * 1000 < Date.now() || !same(s, mac('file', `${fid}.${e}.${viewer}`).slice(0, 32))) throw new Err('not_found', 404);
  const [f] = await db.query('select mime from files where id=$1', [fid]);
  if (!f) throw new Err('not_found', 404);
  return { mime: f.mime as string, data: openBuf(await fs.readFile(file(fid))) };
}
