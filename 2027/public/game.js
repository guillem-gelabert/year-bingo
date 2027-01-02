const paper = document.querySelector('#paper');
const notice = document.querySelector('#notice');
const esc = value => String(value ?? '').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const image = (name, cls='') => `<img src="/art/${name}.webp" alt="" class="${cls}">`;
const stateNames={hit:'Encert',miss:'Error',pending:'Pendent'};
const query=new URLSearchParams(location.search);
let game=null, adminPlayers=[], newInvite=null;
let focusId,selected, timer, noticeTimer;
const messages=(text)=>{notice.textContent=text;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>notice.textContent='',4200)};
async function api(path, data){
  const res=await fetch('/api/'+path,data===undefined?{cache:'no-store'}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  const body=await res.json();
  if(!res.ok){const error=new Error(body.error||'Torna-ho a provar.');error.status=res.status;throw error;}
  return body;
}
function footer(){
  return `<footer class="foot"><a href="/?portada">2027.bingo</a>${game?'<a href="/joc">La partida</a>':''}${game?.me.admin?'<a href="/admin">Administració</a>':''}${game?'<button id="logout">Surt</button>':''}</footer>`;
}

const frameTime = (label, date) => `<div class="deadline"><b>${label}</b><output data-clock="${esc(date)}"></output></div>`;
const rowsFor = id => game.squares.filter(s => s.author === id && s.text.trim());
const cardName = () => esc(game.players.find(p => p.id === focusId)?.name);
const swallowMark = '<img class="hall-mark" src="/art/swallow.webp" alt="" width="190" height="195">';
function playerIndex(title = 'Els cartons') {
  return `<nav aria-label="Índex de cartons" class="card-index">
    <h2><span class="display-ink">${title}</span></h2>
    <div class="index-links">${game.players.map(p => `<a href="/joc?carto=${p.id}" ${p.id === focusId ? 'aria-current="page"' : ''}>${esc(p.name)}</a>`).join('')}</div>
  </nav>`;
}

function renderVote() {
  const mine = focusId === game.me.id;
  const eligible = game.squares.filter(s => s.text.trim() && s.author !== game.me.id).length;
  const rows = rowsFor(focusId);
  const ballots = rows.map(s => {
    const vote = game.votes.find(v => v.author === focusId && v.n === s.n);
    const choices = mine ? '' : ['over','under'].map((c, i) => `<td class="choice"><label><input type="radio" name="v${s.n}" data-vote="${s.n}" value="${c}" aria-label="Predicció ${s.n}, Què trobes més probable? ${i ? 'Que no es compleixi' : 'Que es compleixi'}" ${c === vote?.choice ? 'checked' : ''}></label></td>`).join('');
    return `<tr><th scope="row"><span class="vote-line"><b>${s.n}</b><span>${esc(s.text)}</span></span></th>${choices}</tr>`;
  }).join('');
  return `<div class="game-sheet voting-sheet">
    <aside class="ballot-ad"><img src="/art/ballot-ad.webp" alt="Bingo de l’any 2027" width="283" height="1006"></aside>
    <section class="ballot-ticket">
      <header><h1><span class="display-ink">Butlleta de votació</span></h1><p>Cartó de <span class="signed-name">${cardName()}</span></p></header>
      ${mine ? '<p class="own-card">És el teu cartó. Tria un altre jugador per votar.</p>' : ''}
      <table class="ballot"><thead><tr><th scope="col">${mine ? 'Predicció' : 'Què trobes més probable?'}</th>${mine ? '' : '<th scope="col">Que es compleixi</th><th scope="col">Que no es compleixi</th>'}</tr></thead><tbody>${ballots}</tbody></table>
      ${rows.length ? '' : '<p>Cartó en blanc.</p>'}<p class="ballot-total" id="vote-count" role="status">${game.votes.length} de ${eligible} vots</p>
    </section>
    <aside class="ballot-stub">
      ${frameTime('Temps per votar', game.times.vote)}
      <div class="ballot-stamp">${swallowMark}<p>Vota les dels altres.</p></div>
      ${playerIndex('Índex de cartons')}
    </aside>
  </div>`;
}

function locked() {
  const date = new Intl.DateTimeFormat('ca',{timeZone:'Europe/Madrid',dateStyle:'long'}).format(new Date(game.times.reveal));
  const rows = rowsFor(focusId);
  const cells = Array.from({length: 9}, (_, i) => `<li><b class="number">${i + 1}</b><span>${esc(rows.find(s => s.n === i + 1)?.text)}</span></li>`).join('');
  return `<div class="game-sheet locked-sheet">
    <aside class="ledger-stub" aria-label="Cartons dels jugadors">${playerIndex()}<b class="imprint">2027.bingo</b></aside>
    <section class="locked-ticket">
      <header>${image('caller', 'locked-caller')}<div><h1><span class="display-ink">Cartó de ${cardName()}</span></h1><p class="locked-mark">${image('swallow')}</p></div></header>
      <ol class="locked-grid">${cells}</ol>
    </section>
    <aside class="envelope" aria-label="Obertura dels vots">${image('envelope')}<h2><span class="display-ink">Vots tancats</span></h2><p>Obertura:<br><time datetime="${esc(game.times.reveal)}">${esc(date)}</time></p></aside>
  </div>`;
}
function standings(){
  const scores=new Map(game.players.map(p=>[p.id,{name:p.name,author:0,voter:0}]));
  for(const s of game.squares.filter(s=>s.text.trim() && s.outcome!=='pending')){
    const hit=s.outcome==='hit', votes=game.votes.filter(v=>v.n===s.n && v.author===s.author);
    if(hit)scores.get(s.author).author+=1+votes.filter(v=>v.choice==='under').length;
    for(const v of votes)scores.get(v.voter).voter+=(v.choice==='over')===hit?1:-1;
  }
  const sorted=[...scores.values()].sort((a,b)=>(b.author+b.voter)-(a.author+a.voter)||a.name.localeCompare(b.name,'ca'));
  return `<section class="rank"><h2><span class="display-ink">Classificació</span></h2><table><thead><tr><th>Jugador</th><th>Cartó</th><th>Vots</th><th>Total</th></tr></thead><tbody>${sorted.map(p=>`<tr><td>${esc(p.name)}</td><td>${p.author}</td><td>${p.voter}</td><td><b>${p.author+p.voter}</b></td></tr>`).join('')}</tbody></table></section>`;
}
function revealed() {
  const rows = rowsFor(focusId);
  const square = rows.find(s => s.n === selected) || rows[0];
  selected = square?.n;
  const votes = game.votes.filter(v => v.author === focusId && v.n === selected);
  const groups = ['over','under'].map(choice => votes.filter(v => v.choice === choice).map(v => esc(game.players.find(p => p.id === v.voter)?.name)));
  const value = 1 + groups[1].length;
  const detail = square ? `<h2 class="result-prediction">${selected} · ${esc(square.text)}</h2>
    ${groups.map((g, i) => `<section class="vote-group"><h3>${i ? 'Que no es compleixi' : 'Que es compleixi'} · ${g.length}</h3><p>${g.join(', ') || '—'}</p></section>`).join('')}
    <p class="card-value">${value} ${value === 1 ? 'punt' : 'punts'} si s’encerta</p>` : '<p>Cartó en blanc.</p>';
  const outcome = !square ? '' : `<div class="resolution"><p>Resultat · <b>${stateNames[square.outcome]}</b></p>${game.me.admin ? `<label>Actualitza el resultat <select id="outcome">${Object.entries(stateNames).map(([k, v]) => `<option value="${k}" ${k === square.outcome ? 'selected' : ''}>${v}</option>`).join('')}</select></label>` : ''}</div>`;
  return `<div class="game-sheet results-sheet">
    <div class="results-ticket"><section class="result-card">
      <h2><span class="display-ink">Cartó de ${cardName()}</span></h2>
      <ol class="result-list">${rows.map(s => `<li><a ${s.n === selected ? 'aria-current="true"' : ''} href="/joc?carto=${focusId}&amp;casella=${s.n}"><b><span>${s.n}</span></b><span>${esc(s.text)}</span></a></li>`).join('')}</ol>
      <div class="result-imprint"><b>2027.bingo</b><span class="dot-rule"></span>${image('scissors')}</div>
    </section><section class="result-slip">
      <header><h1><span class="display-ink">Els vots</span></h1>${image('swallow')}</header>${detail}
    </section></div>
    <div class="results-register">${playerIndex()}<div>${outcome}${standings()}</div></div>
  </div>`;
}
function inviteUrl(player){return location.origin+player.invitePath}
function admin(){
  return `<div class="admin"><section class="frame"><div class="headline"><h1><span class="display-ink">Enllaços personals</span></h1>${image('swallow')}</div><p>Un enllaç per jugador per a tota la partida.</p><form class="formline tear" id="new-player"><label>Nom del jugador<input class="signed-name" name="name" autocomplete="off" maxlength="60" required></label><button class="solid">Genera l’enllaç</button></form>${newInvite?`<div class="tear"><h2><span class="display-ink">Invitació de ${esc(newInvite.name)}</span></h2><img class="invite-preview" width="1200" height="630" src="/cards/${esc(newInvite.slug)}.png?v=3" alt="Invitació personal per a ${esc(newInvite.name)}"><input class="linkfield" readonly aria-label="Enllaç personal" value="${esc(inviteUrl(newInvite))}"><button data-copy="${esc(inviteUrl(newInvite))}" aria-label="Copia l’enllaç de ${esc(newInvite.name)}">Copia l’enllaç</button></div>`:''}</section><section class="frame"><h2><span class="display-ink">Jugadors</span></h2>${adminPlayers.map(p=>`<div class="register"><b>${esc(p.name)}</b>${p.invite?`<button data-copy="${esc(inviteUrl(p))}" aria-label="Copia l’enllaç de ${esc(p.name)}">Copia l’enllaç</button>`:'<small>Administració</small>'}</div>`).join('')}</section></div>`;
}
const pending=new Map();
let saving=false,saveTimer,failed=false;
function fitPrediction(field){
  field.style.removeProperty('font-size');
  field.style.removeProperty('--ink-leading');
  field.style.removeProperty('height');
  delete field.dataset.expanded;
  if(!field.value || field.scrollHeight<=field.clientHeight)return;
  const style=getComputedStyle(field);
  const original=parseFloat(style.fontSize);
  const lineRatio=parseFloat(style.lineHeight)/original;
  const minimum=Math.min(original,16);
  function setSize(px){
    field.style.fontSize=px+'px';
    field.style.setProperty('--ink-leading',px*lineRatio+'px');
  }
  setSize(minimum);
  if(field.scrollHeight>field.clientHeight){
    field.dataset.expanded='';
    field.style.height=(field.scrollHeight+field.offsetHeight-field.clientHeight)+'px';
  }else{
    let low=minimum,high=original;
    while(high-low>.5){
      const mid=(low+high)/2;
      setSize(mid);
      if(field.scrollHeight<=field.clientHeight)low=mid;
      else high=mid;
    }
    setSize(low);
  }
  field.scrollTop=0;
}
// Fit after a pause so measuring wrapped lines never blocks a keystroke.
const fitTimers=new WeakMap();
function scheduleFit(field){
  clearTimeout(fitTimers.get(field));
  fitTimers.set(field,setTimeout(()=>fitPrediction(field),200));
}
function fitEditor(){
  const grid=paper.querySelector('.entry-grid');
  const fitAll=()=>grid.querySelectorAll('textarea').forEach(fitPrediction);
  fitAll();
  document.fonts.ready.then(fitAll);
  let width=grid.clientWidth;
  new ResizeObserver(()=>{
    if(grid.clientWidth!==width){width=grid.clientWidth;fitAll()}
  }).observe(grid);
}
function saveStatus(){
  const label=document.querySelector('#saved');
  if(!label)return;
  const total=[...paper.querySelectorAll('textarea')].filter(el=>el.value.trim()).length;
  label.textContent=total+' de 9 · '+(failed?'Error en desar':pending.size||saving?'Desant…':'Desat');
  if(failed){const retry=document.createElement('button');retry.textContent='Torna-ho a provar';retry.onclick=flush;label.append(' ',retry)}
}
async function flush(){
  if(saving)return;
  saving=true;failed=false;
  try{
    while(pending.size){
      const [n,text]=pending.entries().next().value;
      await api('square',{n,text});
      if(pending.get(n)===text)pending.delete(n);
    }
  }catch(e){failed=true;messages(e.message)}
  finally{saving=false;saveStatus()}
}
window.addEventListener('beforeunload',e=>{if(pending.size){e.preventDefault();e.returnValue=''}});
paper.addEventListener('input',e=>{
  if(e.target.matches('textarea[data-n]')){
    scheduleFit(e.target);
    pending.set(Number(e.target.dataset.n),e.target.value);failed=false;saveStatus();clearTimeout(saveTimer);saveTimer=setTimeout(flush,300);
  }
});
paper.addEventListener('focusout',e=>{if(pending.size && e.target.matches('textarea[data-n]'))void flush()});
function paint(content){paper.innerHTML=content+footer();saveStatus();clock()}
function clock(){
  clearTimeout(timer);
  const el=paper.querySelector('[data-clock]');if(!el)return;
  const left=Date.parse(el.dataset.clock)-Date.now();
  if(left<=0){if(!pending.size)location.reload();else el.textContent='Termini tancat';return}
  const min=Math.ceil(left/60000);
  const days=Math.floor(min/1440), hours=Math.floor(min%1440/60), minutes=min%60;
  const unit=(n,one,many)=>n+' '+(n===1?one:many);
  el.textContent=days ? [unit(days,'dia','dies'),hours && unit(hours,'hora','hores')].filter(Boolean).join(' i ')
    : hours ? [unit(hours,'hora','hores'),minutes && unit(minutes,'minut','minuts')].filter(Boolean).join(' i ')
    : unit(minutes,'minut','minuts');
  timer=setTimeout(clock,Math.min(left+100,15000));
}
async function boot(){
  if(/^\/j(?:\/(?:[a-f0-9]{32}|[A-Za-z0-9_-]{22}))?\/?$/.test(location.pathname)){
    const token=location.hash.slice(1);
    const preview=location.pathname.split('/')[2];
    if(token){await api('join',{token,preview});location.replace('/joc');return}
  }
  if(paper.querySelector('.editor-sheet')){fitEditor();saveStatus();clock();return}
  if(document.querySelector('#rules-copy')){
    try{game=await api('state')}catch{return}
    paper.querySelector('footer').outerHTML=footer();return;
  }
  try{game=await api('state')}catch(e){if(e.status!==401)throw e}
  if(location.pathname==='/' && !game)return location.replace('/?portada');
  if(!game)return paint(`<article class="game-sheet access-ticket">${swallowMark}<div><h1><span class="display-ink">El teu enllaç</span></h1><p>Obre l’enllaç personal que t’ha enviat l’organitzador per entrar a la partida.</p></div></article>`);
  if(paper.classList.contains('admin-page')){
    if(!game.me.admin)return paint('<p>Accés reservat a l’organitzador.</p>');
    adminPlayers=await api('admin');return paint(admin());
  }
  const requested=Number(query.get('carto'));
  focusId=game.players.find(p=>p.id===requested)?.id ?? (game.phase==='vote'?game.players.find(p=>p.id!==game.me.id)?.id:game.me.id) ?? game.me.id;
  selected=Number(query.get('casella'));
  if(game.phase==='edit')return location.replace('/joc');
  paint(({vote:renderVote,locked:locked,reveal:revealed})[game.phase]());
  if(game.phase==='locked'){const left=Date.parse(game.times.reveal)-Date.now();if(left>0 && left<2147483647)timer=setTimeout(()=>location.reload(),left+150)}
}
paper.addEventListener('change',async e=>{
  const el=e.target;
  try{
    if(el.matches('[data-vote]')){
      const n=Number(el.dataset.vote), choice=el.value;
      const group=paper.querySelectorAll('input[name="v'+n+'"]');group.forEach(x=>x.disabled=true);
      try{
        await api('vote',{author:focusId,n,choice});
        game.votes=game.votes.filter(v=>v.author!==focusId || v.n!==n);
        game.votes.push({author:focusId,n,choice,voter:game.me.id});
        const label=paper.querySelector('#vote-count');label.textContent=label.textContent.replace(/^\d+/,String(game.votes.length));
      }catch(e){const old=game.votes.find(v=>v.author===focusId && v.n===n);group.forEach(x=>x.checked=x.value===old?.choice);throw e}
      finally{group.forEach(x=>x.disabled=false)}
    }
    if(el.id==='outcome'){
      el.disabled=true;try{await api('outcome',{author:focusId,n:selected,outcome:el.value});await boot()}finally{el.disabled=false}
    }
  }catch(err){messages(err.message)}
});
paper.addEventListener('submit',async e=>{
  if(e.target.id!=='new-player')return;
  e.preventDefault();const btn=e.target.querySelector('button');btn.disabled=true;
  try{newInvite=await api('players',{name:new FormData(e.target).get('name')});adminPlayers=await api('admin');paint(admin())}
  catch(err){messages(err.message)}finally{btn.disabled=false}
});
paper.addEventListener('click',async e=>{
  const btn=e.target.closest('button');if(!btn)return;
  try{
    if(btn.dataset.copy){const url=btn.dataset.copy;try{await navigator.clipboard.writeText(url);messages('Enllaç copiat.')}catch{window.prompt('Copia aquest enllaç personal',url)}}
    if(btn.id==='logout'){await flush();if(pending.size)return;await api('logout',{});location.replace('/')}
  }catch(err){messages(err.message)}
});
boot().catch(e=>paint(`<section class="frame reading"><h1><span class="display-ink">Accés a la partida</span></h1><p>${esc(e.message)}</p><a href="/">Torna a l’inici</a></section>`));
