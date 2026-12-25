'use strict';
const $=id=>document.getElementById(id);let inventory=[],chatHistory=[],active='',busy=false,securityReview='';
const icons={catalog:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',library:'M4 4h5v16H4zM10 4h4v16h-4zM16 5l4-1 3 15-4 1z',home:'M3 9l9-7 9 7v12h-6v-7H9v7H3z',recovery:'M3 12a9 9 0 1 1 3 7M3 5v7h7',models:'M6 6h12v12H6zM9 2v4m6-4v4M9 18v4m6-4v4M2 9h4m-4 6h4m12-6h4m-4 6h4',chat:'M4 4h16v12H9l-5 4zM8 8h8m-8 4h5',validation:'M12 2l8 4v6c0 5-8 10-8 10s-8-5-8-10V6zM8 12l3 3 5-6',export:'M12 3v13m-5-5 5 5 5-5M4 15v5h16v-5',reports:'M6 2h9l5 5v15H6zM14 2v6h6M9 13h8m-8 5h8',creation:'M8 4l-5 8 5 8m8-16 5 8-5 8m-3-18-2 20',learning:'M3 3v18h18M7 15l5-5 4 3 5-8',security:'M12 2l9 4v6c0 6-9 10-9 10S3 18 3 12V6zM12 7v6m0 3v1',external:'M8 16L20 4M10 4h10v10M16 13v7H4V8h7'};
function nav(id,label,holder){const b=document.createElement('button');b.className='nav';b.dataset.page=id;b.title=label;const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');const p=document.createElementNS('http://www.w3.org/2000/svg','path');p.setAttribute('d',icons[id]||icons.models);s.append(p);const t=document.createElement('span');t.textContent=label;b.append(s,t);$(holder).append(b)}
[['home','Home'],['recovery','Recuperação'],['models','IA Local'],['chat','Engine Talking'],['validation','Validação'],['export','Exportação'],['reports','Relatórios'],['creation','Criação'],['learning','Aprendizado'],['security','Segurança']].forEach(x=>nav(...x,'workflow'));[['catalog','Catálogo IA'],['library','Biblioteca local'],['external','LLMs externas']].forEach(x=>nav(...x,'tools'));
function page(id){if(!$(id))return;if(id==='catalog'){if(!$(id).open)$(id).showModal();if(typeof refreshCatalogDialog==='function')refreshCatalogDialog();return;}document.querySelectorAll('.page').forEach(x=>x.classList.toggle('active',x.id===id));document.querySelectorAll('.nav').forEach(x=>x.classList.toggle('active',x.dataset.page===id));document.querySelector('.wrap').scrollTop=0}
document.addEventListener('click',e=>{const b=e.target.closest('button[data-page]');if(b)page(b.dataset.page);const c=e.target.closest('button[data-copy-to-chat]');if(c){$('question').value=$(c.dataset.copyToChat).value;page('chat')}const d=e.target.closest('button[data-save]');if(d)save($(d.dataset.save).value,'reportStatus')});$('toggle').onclick=()=>$('shell').classList.toggle('collapsed');page('home');
function txt(id,value){$(id).textContent=value}function status(id,value){txt(id,value)}function fmt(n){return Number(n).toLocaleString('pt-BR')}
function fillModels(data){inventory=data.models||[];active=data.active||'';let select=$('modelSelect'),old=select.value;select.replaceChildren();if(!inventory.length){let o=document.createElement('option');o.textContent='Nenhum modelo localizado';o.value='';select.append(o)}else for(const m of inventory){const o=document.createElement('option');o.value=m.name;o.textContent=m.name+' · '+m.size.toFixed(2)+' GiB';select.append(o)}if(inventory.some(x=>x.name===old))select.value=old;else if(active)select.value=active;const g=$('modelGrid');g.replaceChildren();for(const m of inventory){const div=document.createElement('div');div.className='model';const t=document.createElement('div'),n=document.createElement('b'),s=document.createElement('small'),badge=document.createElement('span');n.textContent=m.name;s.textContent=m.size.toFixed(2)+' GiB · GGUF';badge.className='pill';badge.textContent=m.loaded?'Carregado':'Disponível';t.append(n,s);div.append(t,badge);g.append(div)}txt('homeModels',inventory.length);txt('modelTotal',inventory.length);txt('runtimeState',data.runtime?'Disponível':'Ausente');txt('embedState',data.embedding?'Presente':'Ausente');txt('loadedState',active||'Nenhum');txt('chatActive',active||'Nenhum modelo ativo');txt('securityModel',active||'Nenhum');status('chatStatus',active?'Modelo carregado: '+active:inventory.length+' modelos disponíveis. Escolha e carregue.');status('modelStatus',inventory.length?'Catálogo local atualizado. Nenhum carregamento automático.':'Nenhum modelo localizado. Siga o README para preparar os arquivos locais.');const list=$('validationList');list.replaceChildren();for(const r of [['Runtime local',data.runtime],['Embedding',data.embedding],['Modelos conversacionais',inventory.length>0]]){const p=document.createElement('p');p.textContent=r[0]+': '+(r[1]?'Disponível':'Não localizado');list.append(p)}}
async function refreshModels(){if(busy)return;try{fillModels(await pywebview.api.models());if(typeof drawCatalog==='function')drawCatalog()}catch(e){status('chatStatus','Falha na leitura do catálogo');status('modelStatus','Falha na leitura do catálogo')}}
async function refreshLearning(){try{const d=await pywebview.api.learning();for(const [id,v] of Object.entries({rounds:d.rounds,steps:d.steps,lessons:d.lessons,learnModels:d.models,homeRounds:d.rounds,homeSteps:d.steps,homeLessons:d.lessons}))txt(id,fmt(v));txt('learningInfo','Prévia de interface; checkpoints e pesos de treinamento não incluídos.');txt('learningWarning',(d.warnings||[]).join(' '));txt('snapshot',d.snapshot+' · Consulta: '+d.updated);let tbody=$('records');tbody.replaceChildren();for(const row of d.rows){const tr=document.createElement('tr');for(const x of [row.label,row.steps,row.evaluation,row.decision]){const td=document.createElement('td');td.textContent=String(x);tr.append(td)}tbody.append(tr)}}catch(e){txt('learningWarning','Falha ao consultar histórico; arquivos não foram alterados.')}}
function setBusy(b){busy=b;for(const id of ['load','unload','send','reviewSecurity','refreshModels','refreshChat'])$(id).disabled=b}
async function loadModel(){const name=$('modelSelect').value;if(!name||busy)return;const budgetWarning=typeof modelRamWarning==='function'?await modelRamWarning(name):'';if(!confirm('Carregar '+name+'? O modelo usa RAM e CPU. Outros aplicativos não serão encerrados.'+(budgetWarning?'\n\n'+budgetWarning:'')))return;setBusy(true);status('chatStatus','Carregando '+name+'...');try{const r=await pywebview.api.load(name);setBusy(false);await refreshModels();if(!r.ok)status('chatStatus',r.error)}catch(e){setBusy(false);status('chatStatus','Falha ao carregar modelo.')}}
async function unloadModel(){if(busy)return;setBusy(true);try{const r=await pywebview.api.unload();setBusy(false);await refreshModels();if(!r.ok)status('chatStatus',r.error)}catch(e){setBusy(false);status('chatStatus','Falha local.')}}
function msg(who,value,bot,entry=null){
 const el=document.createElement('div');el.className='message'+(bot?' bot':'');
 const b=document.createElement('b');b.textContent=who;
 const t=document.createElement('div');t.textContent=value;el.append(b,t);
 if(bot){
  const c=document.createElement('button');c.className='copy-answer';c.textContent='Copiar resposta';
  c.onclick=async()=>{try{await navigator.clipboard.writeText(t.textContent);c.textContent='Copiado';setTimeout(()=>c.textContent='Copiar resposta',1300)}catch(e){status('chatStatus','Não foi possível copiar. Selecione o texto manualmente.')}};
  el.append(c);
  if(entry){
   const note=document.createElement('div');note.className='response-limit';
   const more=document.createElement('button');more.type='button';more.className='continue-answer';more.textContent='Continuar resposta';
   function renderLimit(){note.hidden=!entry.truncated;more.hidden=!entry.truncated;note.textContent=entry.truncated?'O modelo atingiu o limite de geração. Continue para obter a próxima parte.':''}
   more.onclick=async()=>{
    if(busy)return;
    if(active!==entry.model||$('modelSelect').value!==entry.model){status('chatStatus','Carregue o modelo original para continuar a resposta.');return}
    if(!entry.truncated)return;
    setBusy(true);more.disabled=true;status('chatStatus','Continuando resposta local...');
    try{
     const r=await pywebview.api.answer(entry.q,false,$('thinking').value,entry.a.slice(-2800));
     if(!r.ok){status('chatStatus',r.error);return}
     entry.a=entry.a+String.fromCharCode(10,10)+r.text;entry.truncated=Boolean(r.truncated);t.textContent=entry.a;renderLimit();
     status('chatStatus',entry.truncated?'Limite atingido; você pode continuar novamente.':'Modelo carregado: '+active);
     $('messages').scrollTop=$('messages').scrollHeight
    }catch(e){status('chatStatus','Falha ao continuar. O texto recebido foi preservado.')}
    finally{more.disabled=false;setBusy(false)}
   };el.append(note,more);renderLimit()
  }
 }
 $('messages').append(el);$('messages').scrollTop=$('messages').scrollHeight;return el
}
async function send(){
 const base=$('question').value.trim();const q=typeof localTextAttachment==='function'?localTextAttachment(base):base;
 if(!base||busy)return;if(!active||active!==$('modelSelect').value){status('chatStatus','Carregue primeiro o modelo selecionado.');return}
 if(q.length>6000){status('chatStatus','Até 6000 caracteres por mensagem.');return}
 if(!chatHistory.length)$('messages').replaceChildren();msg('Você',base,false);$('question').value='';
 if(typeof clearLocalAttachment==='function')clearLocalAttachment();setBusy(true);status('chatStatus','Aguardando resposta local...');
 try{const r=await pywebview.api.answer(q,false,$('thinking').value);
  if(r.ok){const entry={q,a:r.text,model:r.model,truncated:Boolean(r.truncated)};chatHistory.push(entry);msg(r.model,r.text,true,entry);status('chatStatus',entry.truncated?'Limite atingido. Use Continuar resposta.':'Modelo carregado: '+active)}
  else{msg('Status',r.error,true);status('chatStatus',r.error)}
 }catch(e){status('chatStatus','Falha de comunicação local.')}finally{setBusy(false)}
}
async function security(){const q=$('securityInput').value.trim();if(!q||busy)return;if(!active){status('securityStatus','Carregue um modelo local no Engine Talking.');return}setBusy(true);status('securityStatus','Resumindo evidências defensivas...');try{const r=await pywebview.api.answer(q,true);if(r.ok){securityReview=r.text;txt('securityOutput',r.text);status('securityStatus',r.truncated?'Texto parcial: limite de geração atingido.':'Revisão de texto concluída.')}else status('securityStatus',r.error)}catch(e){status('securityStatus','Falha de comunicação local.')}finally{setBusy(false)}}
function chatReport(){return chatHistory.map(x=>x.a).join('\n\n')}async function save(text,where){try{const r=await pywebview.api.save_report(text);status(where,r.ok?'Salvo: '+r.file:r.error)}catch(e){status(where,'Não foi possível salvar.')}}
$('load').onclick=loadModel;$('unload').onclick=unloadModel;$('refreshChat').onclick=refreshModels;$('refreshModels').onclick=refreshModels;$('refreshLearning').onclick=refreshLearning;$('send').onclick=send;$('question').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send()}});$('clearChat').onclick=()=>{$('messages').replaceChildren();chatHistory=[]};$('saveChat').onclick=()=>save(chatReport(),'chatStatus');$('reviewSecurity').onclick=security;$('saveSecurity').onclick=()=>save(securityReview,'securityStatus');$('useChatReport').onclick=()=>{$('reportText').value=chatReport()};window.addEventListener('pywebviewready',()=>{refreshModels();refreshLearning()});