import {deny} from '../../src/game.js';
const routes=new Set(['/api/admin','/api/join','/api/logout','/api/outcome','/api/players','/api/square','/api/state','/api/vote']);
export default defineEventHandler(async event=>{
  const req=event.node.req;
  const url=getRequestURL(event,{xForwardedProto:true});
  if(!routes.has(url.pathname))return deny(404,'Ruta desconeguda.');
  let body;
  if (req.method==='POST') {
    if (req.headers.origin!==url.origin || !req.headers['content-type']?.startsWith('application/json'))
      return deny(403,'Petició no vàlida.');
    const chunks=[];
    let size=0;
    for await(const chunk of req){
      size+=chunk.length;
      if(size>8192) return deny(413,'Massa llarg.');
      chunks.push(chunk);
    }
    body=Buffer.concat(chunks);
  } else if(req.method!=='GET') return deny(405,'Mètode no permès.');
  return gameStore().fetch(new Request(url,{method:req.method,headers:{cookie:req.headers.cookie||''},body}));
})
