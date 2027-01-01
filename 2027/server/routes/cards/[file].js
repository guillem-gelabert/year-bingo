export default defineEventHandler(async event=>{
  if (!['GET','HEAD'].includes(event.method)) throw createError({statusCode:405});
  const slug=/^([a-f0-9]{32})\.png$/.exec(getRouterParam(event,'file'))?.[1];
  const participant=slug && gameStore().participantPreview(slug);
  if (!participant) throw createError({statusCode:404});
  setResponseHeaders(event,{'Content-Type':'image/png','Cache-Control':'public, max-age=86400','X-Robots-Tag':'noindex, nofollow, noarchive'});
  if(event.method==='HEAD') return '';
  const {invitationPng}=await import('../../../src/invitation.js');
  return invitationPng(participant);
})
