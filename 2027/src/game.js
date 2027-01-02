import {boardFeedback} from './feedback.js';
import {assessPrediction, instructions, reviewModel} from './prediction-review.js';
import { DatabaseSync } from "node:sqlite";

export const headers = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'"
};
const reply = (data, status = 200, extra = {}) => Response.json(data, {status, headers:{...headers,...extra}});
export const deny = (status, error) => reply({error}, status);
const randomToken = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2,'0')).join('');
function withInvitePath(player) {
  if (!player.invite) return player;
  const preview = Buffer.from(player.slug, 'hex').toString('base64url');
  const key = Buffer.from(player.invite.slice(0,32), 'hex').toString('base64url');
  return {...player, invitePath: '/j/' + preview + '#' + key};
}
async function digest(value) {
  const result = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(result), b => b.toString(16).padStart(2,'0')).join('');
}
export class BingoGame {
  constructor(file,env) {
    this.env=env;
    this.reviewRequests=new Map();
    this.reviewWindows=new Map();
    this.sql=new DatabaseSync(file);
    this.sql.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;');
    this.sql.exec(`CREATE TABLE IF NOT EXISTS players(id INTEGER PRIMARY KEY, name TEXT NOT NULL COLLATE NOCASE UNIQUE, invite TEXT NOT NULL UNIQUE, admin INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY, player INTEGER NOT NULL, expires INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS squares(author INTEGER NOT NULL, n INTEGER NOT NULL, text TEXT NOT NULL, outcome TEXT NOT NULL DEFAULT 'pending', PRIMARY KEY(author,n));
      CREATE TABLE IF NOT EXISTS votes(author INTEGER NOT NULL,n INTEGER NOT NULL,voter INTEGER NOT NULL,choice TEXT NOT NULL,PRIMARY KEY(author,n,voter));
      CREATE TABLE IF NOT EXISTS prediction_reviews(author INTEGER NOT NULL,n INTEGER NOT NULL,text_hash TEXT NOT NULL,ambiguous INTEGER NOT NULL,likelihood TEXT NOT NULL,PRIMARY KEY(author,n));
      CREATE TABLE IF NOT EXISTS invite_previews(player INTEGER PRIMARY KEY REFERENCES players(id), slug TEXT NOT NULL UNIQUE);
      CREATE TRIGGER IF NOT EXISTS create_invite_preview AFTER INSERT ON players WHEN NEW.admin=0
        BEGIN INSERT INTO invite_previews(player,slug) VALUES(NEW.id,lower(hex(randomblob(16)))); END;
      INSERT INTO invite_previews(player,slug)
        SELECT id,lower(hex(randomblob(16))) FROM players WHERE admin=0 AND id NOT IN (SELECT player FROM invite_previews);`);
    if(!this.rows('PRAGMA table_info(prediction_reviews)').some(column=>column.name==='question')){
      this.sql.exec('ALTER TABLE prediction_reviews ADD COLUMN question TEXT');
    }
  }
  rows(query,...args){return this.sql.prepare(query).all(...args)}
  run(query,...args){return this.sql.prepare(query).run(...args)}
  participantPreview(slug) {
    return this.rows('SELECT name,slug FROM invite_previews JOIN players ON id=player WHERE slug=? AND admin=0',slug)[0];
  }
  async review(player,n,text) {
    const saved=this.rows('SELECT text FROM squares WHERE author=? AND n=?',player,n)[0];
    if(typeof text!=='string' || !text.trim() || saved?.text!==text)return deny(409,'La predicció ha canviat.');
    const hash=await digest(JSON.stringify([reviewModel, instructions, text]));
    const cached=this.rows('SELECT question AS category,likelihood FROM prediction_reviews WHERE author=? AND n=? AND text_hash=?',player,n,hash)[0];
    if(cached)return reply(boardFeedback(n,cached.category,cached.likelihood));
    if(!this.env.OPENAI_API_KEY)return deny(503,'Revisió no disponible.');
    const id=player+'/'+n+'/'+hash;
    if(this.reviewRequests.has(id))return (await this.reviewRequests.get(id)).clone();
    const now=Date.now();
    let window=this.reviewWindows.get(player);
    if(!window || window.until<=now){
      window={count:0,until:now+60000};
      this.reviewWindows.set(player,window);
    }
    if(window.count>=24)return deny(429,'Torna-ho a provar més tard.');
    window.count++;
    const request=assessPrediction(text,this.env.OPENAI_API_KEY).then(result=>{
      this.run(`INSERT OR REPLACE INTO prediction_reviews(author,n,text_hash,ambiguous,likelihood,question)
        SELECT author,n,?,?,?,? FROM squares WHERE author=? AND n=? AND text=?`,
        hash,Number(Boolean(result.category)),result.likelihood,result.category,player,n,text);
      return reply(boardFeedback(n,result.category,result.likelihood));
    }).catch(()=>deny(503,'Revisió no disponible.')).finally(()=>this.reviewRequests.delete(id));
    this.reviewRequests.set(id,request);
    return (await request).clone();
  }
  async session(cookie){
    const session=cookie?.match(/(?:^|;\s*)bingo_session=([a-f0-9]{64})(?:;|$)/)?.[1];
    const hash=session?await digest(session):'';
    const player=this.rows('SELECT id,name,admin FROM players JOIN sessions ON player=id WHERE hash=? AND expires>?',hash,Date.now())[0];
    return {player,hash};
  }
  async fetch(request){
    const url=new URL(request.url), path=url.pathname;
    const write=request.method==='POST';
    let body={};
    if(write){
      if(Number(request.headers.get('content-length'))>8192) return deny(413,'Massa llarg.');
      try{const raw=await request.text(); if(raw.length>8192) return deny(413,'Massa llarg.'); body=JSON.parse(raw); if(!body || typeof body!=='object' || Array.isArray(body)) throw Error();}catch{return deny(400,'Dades no vàlides.')}
    }
    if(write && path==='/api/join'){
      const short = typeof body.token==='string' && /^[A-Za-z0-9_-]{22}$/.test(body.token) && typeof body.preview==='string' && /^[A-Za-z0-9_-]{22}$/.test(body.preview);
      if(!short && (typeof body.token!=='string' || !/^[a-f0-9]{64}$/.test(body.token)))return deny(403,'Enllaç no vàlid.');
      let player;
      if(this.env.ADMIN_KEY && body.token===this.env.ADMIN_KEY){
        player=this.rows('SELECT id FROM players WHERE admin=1')[0];
        if(!player){this.run('INSERT INTO players(name,invite,admin) VALUES(?,?,1)','Guillem',randomToken());player=this.rows('SELECT id FROM players WHERE admin=1')[0];}
      }else if(short){
        const slug=Buffer.from(body.preview,'base64url').toString('hex');
        const key=Buffer.from(body.token,'base64url').toString('hex');
        player=this.rows('SELECT id FROM players JOIN invite_previews ON player=id WHERE slug=? AND substr(invite,1,32)=? AND admin=0',slug,key)[0];
      }else player=this.rows('SELECT id FROM players WHERE invite=? AND admin=0',body.token)[0];
      if(!player)return deny(403,'Enllaç no vàlid.');
      const session=randomToken(), hash=await digest(session);
      this.run('DELETE FROM sessions WHERE expires<=?',Date.now());
      this.run('INSERT INTO sessions VALUES(?,?,?)',hash,player.id,Date.now()+30*86400000);
      return reply({ok:true},200,{'Set-Cookie':'bingo_session='+session+'; HttpOnly; Secure; Path=/; SameSite=Lax; Max-Age=2592000'});
    }
    const {player:me,hash}=await this.session(request.headers.get('cookie'));
    if(!me)return deny(401,'Obre el teu enllaç personal.');
    if(write && path==='/api/logout'){this.run('DELETE FROM sessions WHERE hash=?',hash);return reply({ok:true},200,{'Set-Cookie':'bingo_session=; HttpOnly; Secure; Path=/; SameSite=Lax; Max-Age=0'});}
    const times={edit:this.env.EDIT_LOCK,vote:this.env.VOTE_LOCK,reveal:this.env.REVEAL};
    const now=Date.now();
    const phase=now<Date.parse(times.edit)?'edit':now<Date.parse(times.vote)?'vote':now<Date.parse(times.reveal)?'locked':'reveal';
    if(path==='/api/state' && request.method==='GET'){
      const mine=phase==='edit';
      const players=mine?[{id:me.id,name:me.name}]:this.rows('SELECT id,name FROM players ORDER BY name');
      const squares=mine?this.rows('SELECT * FROM squares WHERE author=? ORDER BY n',me.id):this.rows('SELECT * FROM squares ORDER BY author,n');
      const votes=phase==='reveal'?this.rows('SELECT * FROM votes'):phase==='vote'?this.rows('SELECT * FROM votes WHERE voter=?',me.id):[];
      return reply({me,phase,times,players,squares,votes});
    }
    if(['/api/admin','/api/players','/api/outcome'].includes(path) && !me.admin)return deny(403,'Accés reservat a l’organitzador.');
    if(path==='/api/square' && phase!=='edit')return deny(403,'Edició tancada.');
    if(path==='/api/admin' && request.method==='GET' && me.admin){
      return reply(this.rows('SELECT id,name,CASE WHEN admin=0 THEN invite ELSE NULL END AS invite,slug FROM players LEFT JOIN invite_previews ON player=id ORDER BY name').map(withInvitePath));
    }
    if(path==='/api/players' && write && me.admin){
      const name=typeof body.name==='string'?body.name.trim():'';
      if(!name || name.length>60)return deny(400,'Escriu un nom de fins a 60 caràcters.');
      if(this.rows('SELECT id FROM players WHERE name=?',name).length)return deny(409,'Aquest jugador ja té un enllaç.');
      const invite=randomToken();
      const inserted=this.run('INSERT INTO players(name,invite) VALUES(?,?)',name,invite);
      const {slug}=this.rows('SELECT slug FROM invite_previews WHERE player=?',inserted.lastInsertRowid)[0];
      return reply(withInvitePath({name,invite,slug}),201);
    }
    const n=body.n, author=body.author;
    if(!write || !Number.isInteger(n) || n<1 || n>9)return deny(400,'Casella no vàlida.');
    if(path==='/api/review')return phase==='edit'?this.review(me.id,n,body.text):deny(403,'Edició tancada.');
    if(path==='/api/square' && phase==='edit'){
      if(typeof body.text!=='string' || body.text.length>500)return deny(400,'Màxim 500 caràcters.');
      this.run('INSERT INTO squares(author,n,text) VALUES(?,?,?) ON CONFLICT(author,n) DO UPDATE SET text=excluded.text',me.id,n,body.text);
      return reply({ok:true});
    }
    if(!Number.isInteger(author) || !this.rows('SELECT text FROM squares WHERE author=? AND n=?',author,n)[0]?.text.trim())return deny(400,'Casella buida.');
    if(path==='/api/vote' && phase==='vote' && author!==me.id && ['over','under'].includes(body.choice)){
      this.run('INSERT INTO votes VALUES(?,?,?,?) ON CONFLICT(author,n,voter) DO UPDATE SET choice=excluded.choice',author,n,me.id,body.choice);
      return reply({ok:true});
    }
    if(path==='/api/outcome' && phase==='reveal' && me.admin && ['pending','hit','miss'].includes(body.outcome)){
      this.run('UPDATE squares SET outcome=? WHERE author=? AND n=?',body.outcome,author,n);
      return reply({ok:true});
    }
    return deny(403,'Aquesta acció està tancada.');
  }
}
