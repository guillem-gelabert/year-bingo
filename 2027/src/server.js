import http from 'node:http';
import { invitationPage, invitationPng } from './invitation.js';
import {mkdirSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {BingoGame,headers,deny} from './game.js';

const dir=process.env.DATA_DIR || process.env.RAILWAY_VOLUME_MOUNT_PATH || './data';
if(process.env.RAILWAY_ENVIRONMENT && !process.env.RAILWAY_VOLUME_MOUNT_PATH)throw Error('Persistent volume required');
mkdirSync(dir,{recursive:true});
const config={
  ADMIN_KEY:process.env.ADMIN_KEY?.trim(),
  EDIT_LOCK:process.env.EDIT_LOCK || '2027-01-06T00:00:00+01:00',
  VOTE_LOCK:process.env.VOTE_LOCK || '2027-01-10T00:00:00+01:00',
  REVEAL:process.env.REVEAL || '2027-12-25T00:00:00+01:00'
};
if(!/^[a-f0-9]{64}$/.test(config.ADMIN_KEY||''))throw Error('Set ADMIN_KEY to 32 random bytes encoded as hex');
const deadlines=[config.EDIT_LOCK,config.VOTE_LOCK,config.REVEAL].map(Date.parse);
if(!(deadlines[0]<deadlines[1] && deadlines[1]<deadlines[2]))throw Error('Check game deadlines');
const game=new BingoGame(resolve(dir,'bingo.sqlite'),config);
const publicDir=fileURLToPath(new URL('../public/',import.meta.url));
const files=new Map(Object.entries({'index.html':'text/html','game.js':'text/javascript','sheets.css':'text/css','page.css':'text/css','portada.html':'text/html','portada.css':'text/css','art/portada.webp':'image/webp','art/envelope.webp':'image/webp','art/caller.webp':'image/webp','art/swallow.webp':'image/webp','fonts/LICENSES.txt':'text/plain','fonts/francoisone.woff2':'font/woff2','fonts/archivonarrow.woff2':'font/woff2','fonts/allura.woff2':'font/woff2','art/private-edition.webp':'image/webp','art/private-edition-small.webp':'image/webp','art/hall-mark.webp':'image/webp','art/ballot-ad.webp':'image/webp','art/scissors.webp':'image/webp','art/grain.png':'image/png'}).map(([file,type])=>['/'+file,{body:readFileSync(resolve(publicDir,file)),type}]));
const rulesCopy=readFileSync(new URL('./rules.html',import.meta.url),'utf8');
const rulesPage=files.get('/index.html').body.toString('utf8')
  .replace('<title>2027.bingo · El bingo de l’any</title>','<title>Com s’hi juga · 2027.bingo</title>')
  .replace('<main id="paper"', '<main class="rules-page" id="paper"')
  .replace('<p>Carregant el cartó…</p>', rulesCopy.replace('<article ', '<article id="rules-copy" ') +
    '<footer class="foot"><a href="/?portada">2027.bingo</a><a href="/joc">La partida</a></footer>');
files.set('/regles',{type:'text/html; charset=utf-8',body:rulesPage});
const adminPage=files.get('/index.html').body.toString('utf8')
  .replace('<title>2027.bingo · El bingo de l’any</title>', '<title>Administració · 2027.bingo</title>')
  .replace('<main id="paper"', '<main class="admin-page" id="paper"')
  .replace('</body>', `<svg class="admin-print-layer" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
    <defs><filter id="toner-transfer" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency=".73 .83" numOctaves="1" seed="7"/>
      <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  4 0 0 0 -2.05"/>
    </filter></defs>
    <rect width="100%" height="100%" filter="url(#toner-transfer)"/>
  </svg></body>`);
files.set('/admin',{type:'text/html; charset=utf-8',body:adminPage});
const screens=new Set(['/','/j/','/j','/joc']);
async function handle(req){
  const host=req.headers.host;
  const scheme=req.headers['x-forwarded-proto']==='https'?'https':'http';
  const origin=new URL(scheme+'://'+host).origin;
  const url=new URL(req.url,origin);
  if(url.origin!==origin)return deny(400,'Adreça no vàlida.');
  if(url.pathname==='/healthz')return Response.json({ok:true});
  if(url.pathname.startsWith('/api/')){
    let body;
    if(req.method==='POST'){
      if(req.headers.origin!==origin || !req.headers['content-type']?.startsWith('application/json'))return deny(403,'Petició no vàlida.');
      const parts=[];let size=0;
      for await(const chunk of req){size+=chunk.length;if(size>8192)return deny(413,'Massa llarg.');parts.push(chunk)}
      body=Buffer.concat(parts);
    }else if(req.method!=='GET')return deny(405,'Mètode no permès.');
    return game.fetch(new Request(url,{method:req.method,headers:{cookie:req.headers.cookie||''},body}));
  }
  if(!['GET','HEAD'].includes(req.method))return deny(405,'Mètode no permès.');
  const invitation = /^\/j\/([0-9a-f]{32}|[A-Za-z0-9_-]{22})\/?$/.exec(url.pathname);
  const card = /^\/cards\/([0-9a-f]{32})\.png$/.exec(url.pathname);
  if (invitation || card) {
    const id = (invitation || card)[1];
    const participant = game.participantPreview(id.length===22 ? Buffer.from(id,'base64url').toString('hex') : id);
    if (!participant) return new Response('No trobat', {status:404, headers});
    let body = null;
    if (req.method === 'GET') {
      body = card ? await invitationPng(participant)
        : invitationPage(files.get('/index.html').body.toString('utf8'), participant);
    }
    return new Response(body, {headers:{...headers, 'Content-Type':card ? 'image/png' : 'text/html; charset=utf-8',
      'Cache-Control':card ? 'public, max-age=86400' : 'no-cache', 'X-Robots-Tag':'noindex, nofollow, noarchive'}});
  }
  const showPoster = url.pathname === '/' && (
    url.searchParams.has('portada') || !(await game.session(req.headers.cookie)).player
  );
  const file = showPoster ? '/portada.html' : screens.has(url.pathname) ? '/index.html' : url.pathname==='/admin/' ? '/admin' : url.pathname==='/regles/' ? '/regles' : url.pathname;
  const item = files.get(file);
  if(!item)return new Response('No trobat',{status:404,headers});
  return new Response(req.method==='HEAD'?null:item.body,{headers:{...headers,'Content-Type':item.type,'Vary':'Cookie','Cache-Control':url.pathname==='/'?'private, no-store':item.type.startsWith('image/')||item.type.startsWith('font/')?'public, max-age=86400':'no-cache'}});
}
http.createServer(async(req,res)=>{
  try {
    const response=await handle(req);
    res.writeHead(response.status,Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch(err){
    console.error('Request failed',err.name);
    if(!res.headersSent)res.writeHead(500,headers);res.end();
  }
}).listen(Number(process.env.PORT||3000),'0.0.0.0',()=>console.log('Bingo ready'));
