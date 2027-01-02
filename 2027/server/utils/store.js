import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {BingoGame} from '../../src/game.js';
function openStore() {
const dir=process.env.DATA_DIR || process.env.RAILWAY_VOLUME_MOUNT_PATH || './data';
if(process.env.RAILWAY_ENVIRONMENT && !process.env.RAILWAY_VOLUME_MOUNT_PATH)throw Error('Persistent volume required');
mkdirSync(dir,{recursive:true});
const config={
  OPENAI_API_KEY:process.env.OPENAI_API_KEY?.trim(),
  ADMIN_KEY:process.env.ADMIN_KEY?.trim(),
  EDIT_LOCK:process.env.EDIT_LOCK || '2027-01-06T00:00:00+01:00',
  VOTE_LOCK:process.env.VOTE_LOCK || '2027-01-10T00:00:00+01:00',
  REVEAL:process.env.REVEAL || '2027-12-25T00:00:00+01:00'
};
if(!/^[a-f0-9]{64}$/.test(config.ADMIN_KEY||''))throw Error('Set ADMIN_KEY to 32 random bytes encoded as hex');
const deadlines=[config.EDIT_LOCK,config.VOTE_LOCK,config.REVEAL].map(Date.parse);
if(!(deadlines[0]<deadlines[1] && deadlines[1]<deadlines[2]))throw Error('Check game deadlines');
return new BingoGame(resolve(dir,'bingo.sqlite'),config);
}
let store;
export const gameStore=()=>store ??= openStore();
