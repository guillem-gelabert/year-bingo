import {headers} from '../../src/game.js';
export default defineEventHandler(async event => {
  const {pathname,searchParams}=getRequestURL(event);
  setResponseHeaders(event,headers);
  if (pathname==='/' || pathname==='/joc' || pathname==='/joc/') {
    setResponseHeader(event,'Vary','Cookie');
    const cookie=getHeader(event,'cookie');
    if (pathname==='/' && (searchParams.has('portada') || !cookie)) event.context.poster=true;
    else {
      const store=gameStore();
      const {player}=await store.session(cookie);
      event.context.poster=pathname==='/' && !player;
      if (player && Date.now()<Date.parse(store.env.EDIT_LOCK)) {
        event.context.editor={reviewsEnabled:Boolean(store.env.OPENAI_API_KEY),me:player, times:{edit:store.env.EDIT_LOCK},
          squares:store.rows('SELECT n,text FROM squares WHERE author=? ORDER BY n',player.id)};
      }
    }
  }
  const match=/^\/j\/([^/]+)\/?$/.exec(pathname);
  if (match) {
    const id=match[1];
    const slug=/^[0-9a-f]{32}$/.test(id) ? id : /^[A-Za-z0-9_-]{22}$/.test(id) ? Buffer.from(id,'base64url').toString('hex') : '';
    const participant=slug && gameStore().participantPreview(slug);
    if (!participant) throw createError({statusCode:404});
    event.context.invitation=participant;
    setResponseHeader(event,'X-Robots-Tag','noindex, nofollow, noarchive');
  }
})
