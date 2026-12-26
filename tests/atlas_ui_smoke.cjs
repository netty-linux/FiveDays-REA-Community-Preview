// Optional headless DOM smoke; npm install jsdom@26.1.0 in a test environment.
// NODE_PATH can point to a separate test-only node_modules.
const {JSDOM} = require('jsdom');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname,'../static');
const dom = new JSDOM(fs.readFileSync(path.join(root,'index.html'),'utf8'), {runScripts:'outside-only',url:'https://fivedays.test/'});
const win=dom.window, context=dom.getInternalVMContext(), doc=win.document;
const el=id=>doc.getElementById(id);
const run=code=>vm.runInContext(code,context);
const calls=[];
const fixture={category:'component',id:1,collection:'',title:'Demo card',description:'Synthetic example',url:'https://atlas-21-rose.vercel.app/c/1'};
win.pywebview={api:{
  atlas_search:async (...args)=>{calls.push(['search',...args]);return {ok:true,data:[fixture]}},
  atlas_detail:async (...args)=>{calls.push(['detail',...args]);return {ok:true,data:{...fixture,excerpt:'Reviewed fictional card',license:'Test'}}},
  answer:async (...args)=>{calls.push(['answer',...args]);return {ok:true,text:'Synthetic reply',model:run('active'),truncated:false}}
}};
win.confirm=()=>true;
win.HTMLDialogElement.prototype.showModal=function(){this.open=true};
win.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new win.Event('close'))};
for(const script of doc.querySelectorAll('script[src]')){
  const src=script.getAttribute('src');
  vm.runInContext(fs.readFileSync(path.join(root,src),'utf8'),context,{filename:src});
}
function change(id,value){
  el(id).value=value;
  el(id).dispatchEvent(new win.Event('input',{bubbles:true}));
  el(id).dispatchEvent(new win.Event('change',{bubbles:true}));
}
function check(id){el(id).checked=true;el(id).dispatchEvent(new win.Event('change',{bubbles:true}))}
const wait=()=>new Promise(resolve=>setImmediate(resolve));
async function choose(open){
  el(open).click();assert.equal(el('atlasConsent').checked,false);
  check('atlasConsent');el('atlasSearch').click();await wait();
  el('atlasResults').querySelector('button').click();await wait();
  assert.equal(el('atlasUse').disabled,true);check('atlasReviewed');el('atlasUse').click();
}
(async()=>{
  run("inventory=[{name:'Model A',size:1},{name:'Model B',size:1}];active='Model A';fillModels({models:inventory,active,embedding:false,runtime:true});fillCreateModels();page('chat')");
  assert.equal(calls.length,0);
  change('question','Crie um card para um aplicativo fictício.');
  el('atlasChatOpen').click();assert.equal(el('atlasQuery').value,'card');
  el('atlasSearch').click();await wait();assert.equal(calls.length,0);
  el('atlasClose').click();await choose('atlasChatOpen');
  assert.match(el('atlasChatState').textContent,/Demo card/);
  el('send').click();await wait();
  assert.deepEqual(calls[0],['search','component','card']);
  assert.match(calls[2][1],/Reviewed fictional card/);
  assert.match(el('atlasChatState').textContent,/sem referência/);
  run("page('creation')");
  change('createName','Demo');change('creationText','Crie um card simples para uma loja fictícia.');
  change('createMode','team');await choose('atlasCreateOpen');
  change('createModel','Model A');check('createApproved');el('createGenerate').click();await wait();
  run("active='Model B'");change('createModel','Model B');el('createGenerate').click();await wait();
  const answers=calls.filter(x=>x[0]==='answer');assert.equal(answers.length,3);
  assert.equal(answers[1][1],answers[2][1]);assert.match(answers[1][1],/Reviewed fictional card/);
  assert.equal(calls.filter(x=>x[0]==='search').length,2);
  change('creationText','Crie um modal fictício diferente.');
  assert.match(el('atlasCreateState').textContent,/sem referência/);
  el('createGenerate').click();await wait();
  assert.match(el('createStatus').textContent,/enunciado mudou/);
  assert.equal(calls.filter(x=>x[0]==='answer').length,3);
  run("page('learning')");
  el('atlasLearnOpen').click();change('atlasQuery','typography');check('atlasConsent');el('atlasSearch').click();await wait();
  el('atlasResults').querySelector('button').click();await wait();check('atlasReviewed');el('atlasUse').click();
  assert.match(el('atlasLearnState').textContent,/Demo card/);
  assert.equal(calls.filter(x=>x[0]==='answer').length,3);
  // Failure does not prevent local chat; consent is per opening.
  run("page('chat');active='Model A';document.getElementById('modelSelect').value='Model A'");
  change('question','Uma pergunta sobre um card.');
  win.pywebview.api.atlas_search=async()=>({ok:false,error:'Atlas indisponível'});
  el('atlasChatOpen').click();check('atlasConsent');el('atlasSearch').click();await wait();
  assert.match(el('atlasStatus').textContent,/indisponível/);
  el('atlasClose').click();el('send').click();await wait();
  assert.equal(calls.filter(x=>x[0]==='answer').length,4);
  assert.doesNotMatch(calls.filter(x=>x[0]==='answer')[3][1],/Reviewed fictional card/);
  console.log('DOM smoke OK: consent, chat context, fixed team context, stale task, manual learning, offline fallback.');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>win.close());
