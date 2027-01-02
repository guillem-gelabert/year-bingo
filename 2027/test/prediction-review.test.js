import test from 'node:test';
import assert from 'node:assert/strict';
import {BingoGame} from '../src/game.js';

test('review is private, cached by saved text, and independent from scoring',async t=>{
  const game=new BingoGame(':memory:',{
    ADMIN_KEY:'a'.repeat(64),OPENAI_API_KEY:'unit-test',
    EDIT_LOCK:'2098-01-01',VOTE_LOCK:'2098-02-01',REVEAL:'2098-12-01'
  });
  t.after(()=>game.sql.close());
  let probability=85,hint='meaning',available=true;
  const provider=t.mock.method(globalThis,'fetch',async(url,init)=>{
    assert.equal(url,'https://api.openai.com/v1/responses');
    const sent=JSON.parse(init.body);
    assert.equal(sent.store,false);
    assert.equal(sent.model,'gpt-6.1-terra');
    assert.equal(typeof sent.input,'string');
    return available?Response.json({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify({hint,probability})}]}]}):new Response('',{status:503});
  });
  const post=(path,body,cookie='')=>game.fetch(new Request('https://test.invalid/api/'+path,{method:'POST',headers:{cookie},body:JSON.stringify(body)}));
  const session=async token=>(await post('join',{token})).headers.get('set-cookie').split(';')[0];
  const admin=await session(game.env.ADMIN_KEY);
  const player=await (await post('players',{name:'Prova'},admin)).json();
  const owner=await session(player.invite);
  let text='La temporada serà bona.';
  const review=(cookie=owner)=>post('review',{n:1,text},cookie);
  assert.equal((await review('')).status,401);
  await post('square',{n:1,text},owner);
  assert.equal((await review(admin)).status,409);
  assert.equal(provider.mock.callCount(),0);
  assert.deepEqual(await (await review()).json(),{wordingHint:'Durà lió. Què hi compta?',probabilityHint:'vas sobre segur',likelihood:'high'});
  assert.deepEqual(await (await review()).json(),{wordingHint:'Durà lió. Què hi compta?',probabilityHint:'vas sobre segur',likelihood:'high'});
  assert.equal(provider.mock.callCount(),1);
  hint='double';text='Nevarà i guanyarem Eurovisió.';
  await post('square',{n:1,text},owner);
  assert.deepEqual(await (await review()).json(),{wordingHint:'això són dues coses',probabilityHint:'vas sobre segur',likelihood:'high'});
  hint=null;
  for(const [value,likelihood] of [[15,'low'],[16,'middle'],[84,'middle'],[null,'unknown']]){
    probability=value;text='Prova '+likelihood+' '+value;
    await post('square',{n:1,text},owner);
    assert.deepEqual(await (await review()).json(),{wordingHint:null,probabilityHint:likelihood==='low'?'jugues fort tu eh':null,likelihood});
  }
  available=false;text='Una altra predicció.';
  assert.equal((await post('square',{n:1,text},owner)).status,200);
  assert.equal((await review()).status,503);
  assert.equal(game.rows('SELECT text FROM squares')[0].text,text);
  game.env.EDIT_LOCK='2000-01-01';
  assert.equal((await review()).status,403);
  assert.equal(game.rows('SELECT * FROM votes').length,0);
});

test('every feedback line is distinct across all nine squares and categories',async()=>{
  const {wordingCategories,boardFeedback}=await import('../src/feedback.js');
  const lines=[];
  for(let n=1;n<=9;n++){
    for(const category of wordingCategories)lines.push(boardFeedback(n,category,'middle').wordingHint);
    for(const likelihood of ['low','high'])lines.push(boardFeedback(n,null,likelihood).probabilityHint);
  }
  assert.ok(lines.every(line=>typeof line==='string' && line.trim()));
  assert.equal(new Set(lines).size,54);
});
