/* Automatic same-tab machine translation (MyMemory public endpoint).
   Translates the whole page when the language changes (starts immediately, parallel requests, cached).
   Availability, rate limits and language coverage vary; untranslated text stays in English. */
(()=> {
 const selector=document.getElementById('language');
 if(!selector)return;
 const note=document.querySelector('.translationNote');
 const status=document.createElement('span');status.id='trStatus';status.setAttribute('data-notranslate','');status.setAttribute('role','status');status.style.marginInlineStart='8px';status.style.fontWeight='600';
 if(note)note.appendChild(status);
 const supported=new Set(['hi','ta','te','kn','ml','mr','bn','gu','pa','or','as','ur','ne','kok','sa','sd','mai','doi','ks','mni','brx','sat','trp','kha','lus','grt','tcy','kfa','bfd','saz','lbj']);
 const originals=new WeakMap(),attrOriginals=new WeakMap(),attrs=['placeholder','title','aria-label','alt'];
 const skipTags=new Set(['SCRIPT','STYLE','NOSCRIPT','TEXTAREA','INPUT','SELECT','OPTION','CODE','PRE','SVG']);
 const CK='BAS-translate-cache-v2',CONC=8,sleep=ms=>new Promise(r=>setTimeout(r,ms));
 let cache={};try{cache=JSON.parse(localStorage.getItem(CK))||{}}catch{}
 let saveT,generation=0,target='en',queue=new Set(),flushT;
 const saveCache=()=>{clearTimeout(saveT);saveT=setTimeout(()=>{try{let s=JSON.stringify(cache);if(s.length>900000){cache={};s='{}'}localStorage.setItem(CK,s)}catch{}},800)};
 const setStatus=s=>{status.textContent=s};
 const isNative=s=>{const a=s.replace(/[\s\d.,!?;:()\-+%/\u20B9]/g,'');return a.length>0&&(a.match(/[^\x00-\x7F]/g)||[]).length/a.length>.4};
 const translatable=s=>{s=s.trim();return s.length>1&&s.length<=480&&/[A-Za-z]/.test(s)&&!isNative(s)};
 function ok(n){if(!n.nodeValue.trim())return false;let p=n.parentElement;while(p){if(skipTags.has(p.tagName.toUpperCase())||p.isContentEditable||p.hasAttribute('data-notranslate'))return false;p=p.parentElement}return true}
 function textNodes(root){const out=[];if(root.nodeType===3){if(ok(root))out.push(root);return out}const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:n=>ok(n)?1:2});while(w.nextNode())out.push(w.currentNode);return out}
 function attrItems(root){const out=[];const els=root.nodeType===1?[root,...root.querySelectorAll('*')]:[];for(const el of els){if(el===selector||el.closest('[data-notranslate]'))continue;for(const a of attrs){const v=el.getAttribute(a);if(!v)continue;let saved=attrOriginals.get(el);if(!saved){saved={};attrOriginals.set(el,saved)}if(!(a in saved))saved[a]=v;if(translatable(saved[a]))out.push({el,a})}}return out}
 const SCRIPTS={hi:'\u0900-\u097F',mr:'\u0900-\u097F',ne:'\u0900-\u097F',kok:'\u0900-\u097F',sa:'\u0900-\u097F',mai:'\u0900-\u097F',doi:'\u0900-\u097F',brx:'\u0900-\u097F',ta:'\u0B80-\u0BFF',saz:'\u0B80-\u0BFF',te:'\u0C00-\u0C7F',kn:'\u0C80-\u0CFF',tcy:'\u0C80-\u0CFF',kfa:'\u0C80-\u0CFF',ml:'\u0D00-\u0D7F',bn:'\u0980-\u09FF',as:'\u0980-\u09FF',gu:'\u0A80-\u0AFF',pa:'\u0A00-\u0A7F',or:'\u0B00-\u0B7F',ur:'\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF',sd:'\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF',ks:'\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF',lbj:'\u0F00-\u0FFF'};
 const dec=document.createElement('textarea');const decode=t=>{dec.innerHTML=t;return dec.value};
 /* Reject results that are not in the selected language's script (the free service sometimes returns another language or the English text). */
 function inScript(res,src,tg){const r=SCRIPTS[tg];if(!r)return res.trim()!==src.trim();const letters=res.replace(/[\s\d\p{P}\p{S}]/gu,'');if(!letters)return false;const inRange=(letters.match(new RegExp('['+r+']','g'))||[]).length;return inRange/letters.length>=.5}
 let mmDown=0;const GCODE={kok:'gom',mni:'mni-Mtei'};
 async function viaMyMemory(text,tg){const r=await fetch('https://api.mymemory.translated.net/get?q='+encodeURIComponent(text)+'&langpair=en|'+encodeURIComponent(tg));const d=await r.json().catch(()=>null),o=d?.responseData?.translatedText;if(r.status===429||/MYMEMORY WARNING|ALL AVAILABLE FREE TRANSLATIONS/i.test(o||'')){const e=new Error('quota');e.quota=true;throw e}if(!r.ok||d?.responseStatus!==200||!o)throw new Error('mm');return o}
 async function viaGoogle(text,tg){const r=await fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl='+encodeURIComponent(GCODE[tg]||tg)+'&dt=t&q='+encodeURIComponent(text));if(!r.ok)throw new Error('g');const d=await r.json(),o=(d?.[0]||[]).map(x=>x[0]).join('');if(!o)throw new Error('g');return o}
 /* MyMemory first; if its daily limit is reached or it fails, a second free service is tried. Results must be in the selected script. */
 async function tr(text,tg){const k=tg+'|'+text;if(cache[k]&&inScript(cache[k],text,tg))return cache[k];const providers=[];if(Date.now()>mmDown)providers.push(viaMyMemory);providers.push(viaGoogle);
  for(const p of providers){for(let i=0;i<2;i++){try{const res=decode(await p(text,tg));if(inScript(res,text,tg)){cache[k]=res;saveCache();return res}break}catch(e){if(e.quota){mmDown=Date.now()+600000;break}await sleep(250)}}}
  throw new Error('fail')}
 window.BASTranslate=tr;
 /* nodes: text nodes; items: attribute targets. Visible content first, identical strings translated once. */
 async function process(nodes,items,gen,tg){
  const jobs=new Map(),add=(src,fn)=>{let j=jobs.get(src);if(!j){j=[];jobs.set(src,j)}j.push(fn)};
  const vis=n=>{const e=n.nodeType===3?n.parentElement:n;if(!e)return 1;const r=e.getBoundingClientRect();return r.bottom>0&&r.top<innerHeight?0:1};
  nodes=nodes.map(n=>[vis(n),n]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
  for(const n of nodes){if(!originals.has(n))originals.set(n,n.nodeValue);const src=originals.get(n).trim();if(translatable(src))add(src,res=>{n.nodeValue=originals.get(n).replace(src,()=>res)})}
  for(const {el,a} of items){const src=attrOriginals.get(el)[a].trim();add(src,res=>el.setAttribute(a,res))}
  const entries=[...jobs.entries()];let i=0,done=0,fail=0;
  async function worker(){while(i<entries.length){if(gen!==generation)return;const [src,fns]=entries[i++];try{const res=await tr(src,tg);if(gen!==generation)return;fns.forEach(f=>f(res));done++}catch{fail++}}}
  await Promise.all(Array.from({length:CONC},worker));
  return {done,fail,total:entries.length};
 }
 function restoreDOM(){
  document.querySelectorAll('body *').forEach(el=>{const a=attrOriginals.get(el);if(a)for(const [k,v] of Object.entries(a))el.setAttribute(k,v)});
  textNodes(document.body).forEach(n=>{if(originals.has(n))n.nodeValue=originals.get(n)});
 }
 function report(r,gen){if(gen!==generation)return;if(!r.total){setStatus('');return}if(!r.done)setStatus('Translation service unavailable or limit reached. English shown.');else if(r.fail)setStatus('Translated. Some text stayed in English because the service did not return the selected language.');else setStatus('');}
 async function run(){
  generation++;const gen=generation;restoreDOM();target=selector.value;queue.clear();
  if(!target||target==='en'){setStatus('');return}
  if(!supported.has(target)){setStatus('Online translation is not available for this language. English shown.');return}
  setStatus('Translating…');
  const r=await process(textNodes(document.body),attrItems(document.body),gen,target);
  report(r,gen);
 }
 function flush(){
  if(target==='en'||!supported.has(target))return;
  const gen=generation,tg=target,roots=[...queue];queue.clear();
  const nodes=[],items=[];
  for(const n of roots){if(!n.isConnected)continue;if(n.nodeType===3){if(!originals.has(n)&&ok(n))nodes.push(n)}else{for(const t of textNodes(n))if(!originals.has(t))nodes.push(t);items.push(...attrItems(n))}}
  if(!nodes.length&&!items.length)return;
  process(nodes,items,gen,tg).then(r=>{if(r.total&&!r.done)report(r,gen)});
 }
 selector.addEventListener('change',()=>setTimeout(run,30));
 new MutationObserver(records=>{
  if(target==='en')return;
  for(const rec of records)for(const node of rec.addedNodes)if(node.nodeType===1||node.nodeType===3)queue.add(node);
  clearTimeout(flushT);flushT=setTimeout(flush,80);
 }).observe(document.body,{childList:true,subtree:true});
 if(selector.value&&selector.value!=='en')setTimeout(run,300);
})();
