import {initializeApp,deleteApp} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import {getAuth,initializeAuth,inMemoryPersistence,browserLocalPersistence,browserSessionPersistence,setPersistence,onAuthStateChanged,signInWithEmailAndPassword,createUserWithEmailAndPassword,signOut,connectAuthEmulator} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import {getFirestore,connectFirestoreEmulator,doc,getDoc,getDocs,addDoc,collection,query,where,orderBy,limit,writeBatch,runTransaction,serverTimestamp} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';

const app=initializeApp(FIREBASE),auth=getAuth(app),db=getFirestore(app);
const TEST=location.hostname==='localhost'&&location.search==='?test';
const testAuth=a=>TEST&&connectAuthEmulator(a,'http://localhost:9099',{disableWarnings:true});
testAuth(auth);if(TEST)connectFirestoreEmulator(db,'localhost',8080);

const $=i=>document.getElementById(i),L='ABCD',clone=x=>JSON.parse(JSON.stringify(x));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const uid8=()=>Math.random().toString(36).slice(2,10);
const lines=s=>(s||'').split('\n').map(x=>x.trim()).filter(Boolean);
const ref=(...p)=>doc(db,...p);

// ---------- state ----------
let U=null,IDX={subjects:[]},T={},students=[],results=[],made=null,links=[],plan=null,busy=false,loginMsg='';
const blank=()=>({view:'',topic:'',filter:'',edit:null,quiz:null,last:null,draft:{}});
let S=blank();
const store=()=>{if(U)try{sessionStorage.setItem('jamb',JSON.stringify({uid:U.uid,S}))}catch(e){}};
const topics=()=>IDX.subjects.flatMap(s=>s.topics.map(t=>({s,t,id:t.id}))),find=id=>topics().find(x=>x.id===id);
const pct=r=>r.length?Math.round(r.reduce((a,x)=>a+x.m/x.n,0)/r.length*100):null;
const when=r=>r.at?r.at.toDate().toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):'today';

// ---------- database ----------
async function loadTopic(id){if(id&&!T[id]){const d=await getDoc(ref('topics',id));if(d.exists())T[id]=d.data()}return T[id]}
// Changes one topic and the menu of topics together, so they can never disagree
async function change(id,fn){let out,idx;await runTransaction(db,async t=>{
  const a=await t.get(ref('site','index')),b=id?await t.get(ref('topics',id)):null;
  idx=a.exists()?a.data():{subjects:[]};out=fn(idx,b&&b.exists()?b.data():null);
  if(id){if(out){const e=idx.subjects.flatMap(s=>s.topics).find(x=>x.id===id);if(e)e.n=out.qs.length;t.set(ref('topics',id),out)}else t.delete(ref('topics',id))}
  t.set(ref('site','index'),idx)});IDX=idx;if(id){if(out)T[id]=out;else delete T[id]}}
const newTopic=()=>({notes:[],example:'',examples:[],qs:[]});
const subjectIn=(idx,name)=>{let s=idx.subjects.find(x=>slug(x.name)===slug(name));if(!s)idx.subjects.push(s={id:(slug(name)||'subject')+'-'+uid8(),name,topics:[]});return s};
// Adds ready-made content. Questions already there are left alone.
async function importSubjects(subs){let added=0;for(const s of subs)for(const t of s.topics){
  const old=topics().find(x=>slug(x.s.name)===slug(s.name)&&slug(x.t.name)===slug(t.name)),id=old?old.id:slug(s.name+' '+t.name).slice(0,60)+'-'+uid8();let n=0;
  await change(id,(idx,d)=>{n=0;d=d||newTopic();const sub=subjectIn(idx,s.name);let e=sub.topics.find(x=>x.id===id);if(!e)sub.topics.push(e={id,name:t.name,n:0,video:''});
    if(t.video)e.video=t.video;if(t.notes.length)d.notes=t.notes;if(t.example)d.example=t.example;
    if((t.examples||[]).length)d.examples=t.examples.map(x=>({q:x[0],s:x.slice(1)}));
    for(const q of t.qs)if(!d.qs.some(x=>x.q===q[0])){d.qs.push({id:uid8(),q:q[0],o:q[1],a:q[2],s:q[3],src:1});n++}return d});added+=n}return added}

// ---------- Google Sheet ----------
const STARTER=new Set(SUBJECTS.flatMap(x=>x.topics.flatMap(t=>t.qs.map(q=>q[0]))));
const fromSheet=q=>!!q.src||STARTER.has(q.q);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
// Compares one topic on the site with the same topic in the sheet. Questions typed only in the admin panel are never touched.
function merge(old,t,held,canRemove){const d=clone(old||newTopic()),left=[...d.qs],out={add:[],fix:[],gone:[],notes:false},seen=new Set(),pairs=[];
  const fresh=t.qs.filter(q=>!seen.has(q[0])&&seen.add(q[0])).map(q=>({q:q[0],o:q[1],a:q[2],s:q[3]}));
  const take=f=>{const i=left.findIndex(f);return i<0?null:left.splice(i,1)[0]};
  for(const n of fresh)pairs.push([n,take(x=>x.q===n.q)]);
  for(const p of pairs)if(!p[1])p[1]=take(x=>fromSheet(x)&&!held.some(h=>h.q===x.q)&&same(x.o,p[0].o));
  const qs=pairs.map(([n,x])=>{if(!x){out.add.push(n.q);return{id:uid8(),...n,src:1}}if(!same([x.q,x.o,x.a,x.s],[n.q,n.o,n.a,n.s]))out.fix.push(n.q);return{id:x.id,...n,src:1}});
  for(const x of left){const h=held.find(h=>h.q===x.q);if(canRemove&&(h?h.hide:fromSheet(x)))out.gone.push(x.q);else qs.push(x)}
  const pos=new Map(d.qs.map((x,i)=>[x.id,i]));d.qs=qs.map((x,i)=>[pos.has(x.id)?pos.get(x.id):1e6+i,x]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);const ex=(t.examples||[]).map(x=>({q:x[0],s:x.slice(1)}));
  if(t.notes.length&&!same(t.notes,d.notes)){d.notes=t.notes;out.notes=true}if(ex.length&&!same(ex.map(e=>[e.q,e.s]),d.examples.map(e=>[e.q,e.s]))){d.examples=ex;out.notes=true}if(t.example&&t.example!==d.example){d.example=t.example;out.notes=true}
  return{d,out}}
const kind=r=>{const h=r[0]||{};return'correct answer'in h?0:'note'in h?1:'example'in h?2:-1};
async function makePlan(tables,canRemove){const by=[[],[],[]];for(const t of tables){const k=kind(t);if(k<0)throw Error('One of the tabs does not have the right headings in its first row, or it is empty.');by[k]=t}
  const c=buildContent(...by),items=[];for(const h of c.skipped)if(h.subject&&h.topic){let x=c.subs.find(x=>x.id===slug(h.subject));if(!x)c.subs.push(x={id:slug(h.subject),name:h.subject,topics:[]});if(!x.topics.some(t=>t.id===slug(h.topic)))x.topics.push({id:slug(h.topic),name:h.topic,video:'',notes:[],example:'',examples:[],qs:[]})}
  for(const x of c.subs)for(const t of x.topics){const old=topics().find(y=>slug(y.s.name)===x.id&&slug(y.t.name)===t.id),held=c.skipped.filter(h=>slug(h.subject||'')===x.id&&slug(h.topic||'')===t.id).map(h=>({q:h.q,hide:h.hide}));
    if(!old&&!t.qs.length&&!t.notes.length&&!t.examples.length&&!t.example)continue;const remove=canRemove&&by[0].length>0;
    const {out}=merge(old?await loadTopic(old.id):null,t,held,remove),video=t.video&&(!old||old.t.video!==t.video);
    if(!old||out.add.length||out.fix.length||out.gone.length||out.notes||video)items.push({s:x.name,t,id:old?old.id:slug(x.name+' '+t.name).slice(0,60)+'-'+uid8(),isNew:!old,held,remove,out,video})}
  return{items,skipped:c.skipped}}
async function applyPlan(){const n=plan.items.length;for(const i of plan.items)await change(i.id,(idx,d)=>{const sub=subjectIn(idx,i.s);let e=idx.subjects.flatMap(x=>x.topics).find(x=>x.id===i.id);if(!e)sub.topics.push(e={id:i.id,name:i.t.name,n:0,video:''});if(i.t.video)e.video=i.t.video;return merge(d,i.t,i.held,i.remove).d});plan=null;return n}
const goodLink=l=>/^https:\/\/docs\.google\.com\/spreadsheets\/d\/e\/[\w-]+\/pub\?\S*output=csv/.test(l);
async function readLinks(){return Promise.all(links.map(async l=>{let x;try{const r=await fetch(l,{cache:'no-store',signal:AbortSignal.timeout(30000)});if(!r.ok)throw 0;x=await r.text()}catch(e){throw Error('Google did not open one of the links. Check your internet and that the sheet is still published.')}if(/^\s*</.test(x))throw Error('One of the links did not give a CSV file. Publish that tab again and choose Comma-separated values.');return parseCSV(x)}))}

// ---------- student logins ----------
const mail=(sid,v)=>`${sid}.${v}@students.${FIREBASE.projectId}.firebaseapp.com`;
const newPass=()=>{const a='abcdefghjkmnpqrstuvwxyz23456789',r=crypto.getRandomValues(new Uint32Array(8));return[...r].map(x=>a[x%a.length]).join('')};
async function withMaker(fn){const a2=initializeApp(FIREBASE,'maker-'+uid8()),au=initializeAuth(a2,{persistence:inMemoryPersistence});testAuth(au);try{return await fn(au)}finally{await deleteApp(a2)}}
async function makeLogin(au,sid,v,own){const pass=own||newPass();for(let i=0;i<30;i++,v++)try{const c=await createUserWithEmailAndPassword(au,mail(sid,v),pass);return{pass,v,uid:c.user.uid}}catch(e){if(e.code!=='auth/email-already-in-use')throw e}throw Error('Could not make a login for '+sid)}
async function addStudents(names,cls){const out=[];try{await withMaker(async au=>{for(const line of names){const i=line.indexOf(','),name=(i<0?line:line.slice(0,i)).trim(),own=i<0?'':line.slice(i+1).trim();
  const base=slug(name).split('-').slice(0,2).join('.')||'student';let sid=base,n=2;while(students.some(s=>s.sid===sid))sid=base+n++;
  const k=await makeLogin(au,sid,1,own),b=writeBatch(db),rec={name,cls,uid:k.uid,v:k.v};b.set(ref('students',sid),rec);b.set(ref('users',k.uid),{sid});b.set(ref('logins',sid),{v:k.v});await b.commit();
  students.push({sid,...rec});out.push({name,sid,pass:k.pass})}})}finally{if(out.length)made=out}}
async function resetPass(sid,own){const s=students.find(x=>x.sid===sid);await withMaker(async au=>{const k=await makeLogin(au,sid,s.v+1,own),b=writeBatch(db);
  b.delete(ref('users',s.uid));b.set(ref('users',k.uid),{sid});b.update(ref('students',sid),{uid:k.uid,v:k.v});b.set(ref('logins',sid),{v:k.v});await b.commit();Object.assign(s,{uid:k.uid,v:k.v});made=[{name:s.name,sid,pass:k.pass}]})}
async function removeStudent(sid){const s=students.find(x=>x.sid===sid);
  let b=writeBatch(db);b.delete(ref('users',s.uid));b.delete(ref('logins',sid));await b.commit();
  const r=(await getDocs(query(collection(db,'results'),where('sid','==',sid)))).docs;for(let i=0;i<r.length;i+=400){b=writeBatch(db);r.slice(i,i+400).forEach(d=>b.delete(d.ref));await b.commit()}
  b=writeBatch(db);b.delete(ref('students',sid));await b.commit();students=students.filter(x=>x.sid!==sid);results=results.filter(x=>x.sid!==sid)}

// ---------- page pieces ----------
const fld=(id,lab,val='',x='')=>`<label for="${id}">${lab}<input id="${id}" value="${esc(val)}" ${x}></label>`;
const area=(id,lab,val='',x='')=>`<label for="${id}">${lab}<textarea id="${id}" ${x}>${esc(val)}</textarea></label>`;
const bar=p=>`<div class="bar"><i style="width:${p||0}%"></i></div>`;
const choose=(id,val)=>`<select id="${id}">${IDX.subjects.map(s=>`<optgroup label="${esc(s.name)}">${s.topics.map(t=>`<option value="${esc(t.id)}" ${val===t.id?'selected':''}>${esc(t.name)}</option>`).join('')}</optgroup>`).join('')}</select>`;
const vid=t=>/^https:\/\//.test(t.video||'')?`<a class="btn" href="${esc(t.video)}" target="_blank" rel="noopener">Watch the video</a>`:'';
const saveRow='<div class="row"><button class="main" type="submit">Save</button><button type="button" data-do="cancel">Cancel</button></div>';
const notes=a=>{let h='',u=[];const end=()=>{if(u.length)h+='<ul>'+u.join('')+'</ul>';u=[]};a.forEach(n=>{if(n.startsWith('# ')){end();h+='<h2>'+esc(n.slice(2))+'</h2>'}else u.push('<li>'+esc(n)+'</li>')});end();return h};
const steps=a=>a.length?`<ol>${a.map(s=>`<li>${esc(s)}</li>`).join('')}</ol>`:'';
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const list=(h,act,word)=>`<h1 tabindex="-1">${h}</h1>${topics().length?'':'<p>Your teacher has not added any topics yet.</p>'}${IDX.subjects.filter(s=>s.topics.length).map(s=>`<h2>${esc(s.name)}</h2>${s.topics.map(t=>`<div class="it"><div>${esc(t.name)}<br><span class="mute">${t.n} questions</span></div><button data-do="${act}" data-k="${esc(t.id)}" ${act==='start'&&!t.n?'disabled':''}>${word}</button></div>`).join('')}`).join('')}`;
const MENU={admin:[['dash','Dashboard'],['topics','Subjects and topics'],['bank','Question bank'],['sheet','Google Sheet'],['videos','Videos'],['students','Students'],['results','Results']],
 student:[['home','Home'],['study','Study'],['practice','Practice'],['fix','Corrections'],['scores','My scores']]};

const LOOK=[[/english/i,'Aa','#d6336c','#8b2fd0'],[/math/i,'∑','#3b35d9','#1c7ed6'],[/phys/i,'⚛','#087f8c','#1c7ed6'],[/chem/i,'⚗','#d9480f','#c2255c'],[/bio/i,'🌿','#2b8a3e','#087f8c']];
const look=n=>LOOK.find(l=>l[0].test(n))||[0,'📘','#6741d9','#3b35d9'],icon=n=>look(n)[1],tone=n=>`--a:${look(n)[2]};--b:${look(n)[3]}`;
const ring=(p,word)=>`<div class="ring" style="--p:${Math.round(p)}"><div><b>${Math.round(p)}%</b><span>${word}</span></div></div>`;
const lesson=a=>{const g=[];a.forEach(n=>{if(n.startsWith('# '))g.push({h:n.slice(2),u:[]});else{if(!g.length)g.push({h:'Key points',u:[]});g[g.length-1].u.push(n)}});return g.map(x=>`<section class="note"><h2>${esc(x.h)}</h2><ul>${x.u.map(l=>`<li>${esc(l)}</li>`).join('')}</ul></section>`).join('')};
const V={
login(){return `<div class="login"><h1 tabindex="-1">Sign in</h1><form id="flogin">${fld('loginuser','Username or email','','autocomplete="username" autocapitalize="none" spellcheck="false" required')}${fld('loginpass','Password','','type="password" autocomplete="current-password" required')}<label class="check"><input type="checkbox" id="showpass">Show password</label><label class="check"><input type="checkbox" id="keep">Keep me signed in on this device</label><button class="main" type="submit">Sign in</button></form><p class="bad" role="alert">${esc(loginMsg)}</p><p class="mute">Students: ask your teacher for your username, or for a new password if you forgot yours.</p></div>`},
dash(){const p=pct(results);return `<h1 tabindex="-1">Dashboard</h1>${topics().length?'':'<p>There are no topics yet. You can start with the 8 topics and 55 questions from the sample.</p><div class="row"><button class="go" data-do="starter">Load the starter content</button></div>'}
<div class="nums"><div><b>${students.length}</b>students</div><div><b>${topics().length}</b>topics</div><div><b>${topics().reduce((a,x)=>a+x.t.n,0)}</b>questions</div><div><b>${p==null?'–':p+'%'}</b>average score</div></div>
${topics().length?`<h2>Average score by subject</h2>${IDX.subjects.map(s=>{const p=pct(results.filter(r=>r.subject===s.name));return `<p>${esc(s.name)}: ${p==null?'no scores yet':p+'%'}${bar(p)}</p>`}).join('')}`:''}${results.length>=500?'<p class="mute">Averages use the latest 500 practices.</p>':''}`},
topics(){const e=S.edit,x=e&&e.k?find(e.k):null,d=x?T[x.id]:null;return `<h1 tabindex="-1">Subjects and topics</h1>${e&&(!e.k||d)?`<form id="ftopic">${x?'':`<label for="tsub">Subject<select id="tsub">${IDX.subjects.map(s=>`<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}</select></label>`}${fld('tname','Topic name',x?x.t.name:'','required')}${area('tnotes','Notes, one point on each line. Start a line with # to make it a heading',d?d.notes.join('\n'):'','rows="12"')}${area('texs','Worked examples, one on each line. Put | between the question and each step',d?d.examples.map(e=>[e.q,...e.s].join(' | ')).join('\n'):'','rows="6"')}${fld('tex','Short example',d?d.example:'')}${saveRow}</form>`:`<div class="row"><button class="main" data-do="newtopic" ${IDX.subjects.length?'':'disabled'}>Add a topic</button></div><form id="fsub">${fld('sname','Add a subject','','required placeholder="For example, Biology"')}<div><button type="submit">Save subject</button></div></form>`}
${IDX.subjects.map(s=>`<h2>${esc(s.name)}</h2>${s.topics.map(t=>`<div class="it"><div>${esc(t.name)}<br><span class="mute">${t.n} questions</span></div><div><button data-do="edtopic" data-k="${esc(t.id)}">Edit</button> <button data-do="deltopic" data-k="${esc(t.id)}">Delete</button></div></div>`).join('')||`<p class="mute">No topics yet.</p><button data-do="delsub" data-k="${esc(s.id)}">Delete subject</button>`}`).join('')}`},
bank(){const e=S.edit,d=T[S.filter],x=find(S.filter);if(!x)return '<h1 tabindex="-1">Question bank</h1><p>Add a subject and a topic first.</p><button class="main" data-view="topics">Subjects and topics</button>';
if(e&&d){const q=e.i?d.qs.find(q=>q.id===e.i):{q:'',o:['','','',''],a:0,s:[]};if(q)return `<h1 tabindex="-1">${e.i?'Edit question':'Add a question'}</h1><p>${esc(x.s.name)}: ${esc(x.t.name)}</p><form id="fq">${area('qtext','Question',q.q,'required')}<div class="two">${q.o.map((o,i)=>fld('q'+L[i],'Option '+L[i],o,'required')).join('')}</div><label for="qans">Correct answer<select id="qans">${[0,1,2,3].map(i=>`<option value="${i}" ${q.a===i?'selected':''}>${L[i]}</option>`).join('')}</select></label>${area('qsteps','Explanation, one step on each line',q.s.join('\n'))}${saveRow}</form>`}
return `<h1 tabindex="-1">Question bank</h1><label for="filter">Topic${choose('filter',S.filter)}</label><div class="row"><button class="main" data-do="newq">Add a question to this topic</button></div>
${d?d.qs.map(q=>`<div class="it"><div>${esc(q.q)}<br><span class="good">${L[q.a]}: ${esc(q.o[q.a])}</span></div><div><button data-do="edq" data-i="${esc(q.id)}">Edit</button> <button data-do="delq" data-i="${esc(q.id)}">Delete</button></div></div>`).join('')||'<p class="mute">No questions yet.</p>':''}
<h2>Using your Google Sheet</h2><div class="row"><button data-view="sheet">Update from Google Sheet</button></div>`},
sheet(){const li=a=>`<ul>${a.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`;
if(plan){const p=plan,all=k=>p.items.flatMap(i=>i.out[k].map(q=>i.t.name+': '+q)),add=all('add'),fix=all('fix'),gone=all('gone'),nt=p.items.filter(i=>i.out.notes||i.video).map(i=>i.s+': '+i.t.name),bad=p.skipped,sec=(n,a,open)=>a.length?`<details ${open?'open':''}><summary>${n}: ${a.length}</summary>${li(a)}</details>`:'';
return `<h1 tabindex="-1">Check the changes</h1><p>${p.items.length?'Nothing has been saved yet. Read the list, then save.':'The site already matches the sheet. There is nothing to change.'}</p>${sec('New questions',add)}${sec('Corrected questions',fix,1)}${sec('Questions to remove from the site',gone,1)}${sec('Topics with changed notes, examples or video',nt)}${sec('Rows in the sheet that need attention',bad.map(b=>`Row ${b.row}: ${b.why}`),1)}<div class="row">${p.items.length?'<button class="main" data-do="apply">Save these changes</button>':''}<button data-do="noplan">${p.items.length?'Cancel':'Back'}</button></div>`}
return `<h1 tabindex="-1">Google Sheet</h1>${links.length&&!S.edit?`<p>Brings in new questions and corrections. You see every change before it is saved.</p><div class="row"><button class="go" data-do="sync">Update from Google Sheet</button><button data-do="edlinks">Change the links</button></div><p class="mute">Google can take about 5 minutes to share your latest edits. If a change is missing, wait and try again.</p><p>If you use the sheet, make corrections in the sheet. A correction made only in the Question bank is replaced by what the sheet says. Questions you added only in the Question bank stay as they are.</p>`:`<h2>Connect the sheet once</h2><ol><li>In the sheet, choose File, Share, Publish to web.</li><li>Choose the Questions tab, then Comma-separated values (.csv). Click Publish and copy the link.</li><li>Do the same for the Notes tab and the Worked examples tab.</li><li>Paste the links below, one on each line.</li></ol><p>Anyone who has these links can read those tabs. Do not keep student names or scores in the sheet.</p><form id="flinks">${area('links','Links',links.join('\n'),'rows="5" required')}<div class="row"><button class="main" type="submit">Save links</button>${links.length?'<button type="button" data-do="cancel">Cancel</button>':''}</div></form>`}
<h2>Or choose a downloaded file</h2><p>Download one tab as Comma-separated values and choose it here. This adds and corrects questions but never removes any.</p><label for="csv">CSV file<input type="file" id="csv" accept=".csv,text/csv"></label>`},
videos(){return `<h1 tabindex="-1">Videos</h1><p>Paste a YouTube link beside a topic. Students then see a "Watch the video" button there. Leave it empty to remove the video.</p>${topics().map(x=>`<form data-video="${esc(x.id)}">${fld('v-'+esc(x.id),esc(x.s.name)+': '+esc(x.t.name),x.t.video,'placeholder="https://" inputmode="url"')}<div><button type="submit">Save video</button></div></form>`).join('')||'<p>Add a topic first.</p>'}`},
students(){return `<h1 tabindex="-1">Students</h1>${made?`<div class="ask"><h2>New login details</h2><p><b>Copy these now.</b> The passwords are not shown again.</p><pre id="made">${made.map(m=>esc(`${m.name}  |  username: ${m.sid}  |  password: ${m.pass}`)).join('\n')}</pre><div class="row"><button class="main" data-do="copymade">Copy</button><button data-do="hidemade">I have saved them</button></div></div>`:''}
<form id="fst">${area('stnames','One student on each line: name, then a comma, then the password (at least 6 characters). No password means one is made for you.','','required placeholder="Amina Bello, amina2027"')}${fld('stcls','Class','SS3 A','required')}<div><button class="main" type="submit">Create logins</button></div></form>
${students.map(s=>`<div class="it"><div>${esc(s.name)}<br><span class="mute">${esc(s.cls)}, username: ${esc(s.sid)}</span></div><div><button data-do="newpass" data-k="${esc(s.sid)}">New password</button> <button data-do="delst" data-k="${esc(s.sid)}">Remove</button></div></div>`).join('')||'<p class="mute">No students yet.</p>'}`},
results(){const by=[...new Set(results.map(r=>r.topic))].map(k=>{const r=results.filter(x=>x.topic===k);return{n:r[0].subject+': '+r[0].tname,p:pct(r),c:r.length}}).sort((a,b)=>a.p-b.p);
return `<h1 tabindex="-1">Results</h1>${results.length?'':'<p>No student has practised yet.</p>'}${by.length?`<h2>Topics, weakest first</h2>${by.map(t=>`<p>${esc(t.n)}: ${t.p}% from ${t.c} practice${t.c>1?'s':''}${bar(t.p)}</p>`).join('')}`:''}
${students.length?'<h2>Students</h2>':''}${students.map(s=>{const r=results.filter(x=>x.sid===s.sid),p=pct(r);return `<details><summary>${esc(s.name)}: ${p==null?'not started':p+'%'} <span class="mute">(${esc(s.sid)})</span></summary>${r.map(x=>`<p>${esc(x.tname)}: ${x.m}/${x.n}, ${when(x)}${bar(x.m/x.n*100)}</p>`).join('')}</details>`}).join('')}${results.length>=500?'<p class="mute">Showing the latest 500 practices.</p>':''}`},
home(){const all=topics().filter(x=>x.t.n),done=id=>results.some(r=>r.topic===id),n=all.filter(x=>done(x.id)).length,p=pct(results),got=results.reduce((a,r)=>a+r.n,0);
const next=all.find(x=>!done(x.id))||[...all].sort((a,b)=>pct(results.filter(r=>r.topic===a.id))-pct(results.filter(r=>r.topic===b.id)))[0],first=String(U.name).trim().split(/\s+/)[0];
return `<section class="hero"><div><p class="tag">Your road to 400</p><h1 tabindex="-1">Hello, ${esc(first)} 👋</h1><p>One topic today. Read it, practise it, then correct it.</p><button class="go" data-view="study">Start studying →</button></div>${ring(all.length?n/all.length*100:0,'covered')}</section>
<div class="stats"><div class="s1"><i>📚</i><b>${n}/${all.length}</b><span>topics practised</span></div><div class="s2"><i>✏️</i><b>${got}</b><span>questions answered</span></div><div class="s3"><i>🏆</i><b>${p==null?'–':p+'%'}</b><span>average score</span></div></div>
${next?`<div class="next" style="${tone(next.s.name)}"><span class="badge">${icon(next.s.name)}</span><div><small>${done(next.id)?'Strengthen your weakest topic':'Up next for you'}</small><strong>${esc(next.t.name)}</strong><small>${esc(next.s.name)} · ${next.t.n} questions</small></div><button class="main" data-do="read" data-k="${esc(next.id)}">Open lesson</button></div>`:'<p>Your teacher has not added any topics yet.</p>'}
${all.length?'<h2>Your subjects</h2>':''}<div class="cards">${IDX.subjects.filter(s=>s.topics.length).map(s=>{const d=s.topics.filter(t=>done(t.id)).length;return `<button class="card" style="${tone(s.name)}" data-do="subj" data-k="${esc(s.id)}"><span class="badge">${icon(s.name)}</span><strong>${esc(s.name)}</strong><small>${d} of ${s.topics.length} topics practised</small>${bar(d/s.topics.length*100)}</button>`}).join('')}</div>`},
study(){const x=find(S.topic),d=T[S.topic];
if(!x||!d)return `<section class="hero slim"><div><p class="tag">Library</p><h1 tabindex="-1">Study</h1><p>Choose a topic and read it at your own pace.</p></div></section>${topics().length?'':'<p>Your teacher has not added any topics yet.</p>'}${IDX.subjects.filter(s=>s.topics.length).map(s=>`<section style="${tone(s.name)}" id="s-${esc(s.id)}"><h2 class="sub"><span class="badge">${icon(s.name)}</span>${esc(s.name)}</h2><div class="cards">${s.topics.map((t,i)=>`<button class="card" data-do="open" data-k="${esc(t.id)}"><em>${String(i+1).padStart(2,'0')}</em><strong>${esc(t.name)}</strong><small>${t.n} questions · Read lesson →</small></button>`).join('')}</div></section>`).join('')}`;
return `<div style="${tone(x.s.name)}"><section class="hero lesson"><div><p class="tag">${esc(x.s.name)}</p><h1 tabindex="-1">${esc(x.t.name)}</h1><p>${d.qs.length} practice question${d.qs.length===1?'':'s'}</p></div><span class="big">${icon(x.s.name)}</span></section>${lesson(d.notes)}${d.examples.length?`<h2>Worked examples</h2>${d.examples.map((e,i)=>`<div class="ex"><b><span class="num">${i+1}</span>${esc(e.q)}</b>${steps(e.s)}</div>`).join('')}`:''}${d.example?`<div class="tip"><b>💡 Example</b><p>${esc(d.example)}</p></div>`:''}
<div class="row">${d.qs.length?`<button class="go" data-do="start" data-k="${esc(x.id)}">Practise ${Math.min(10,d.qs.length)} question${d.qs.length===1?'':'s'}</button>`:''}${d.qs.length>10?`<button data-do="start" data-all="1" data-k="${esc(x.id)}">Practise all ${d.qs.length}</button>`:''}${vid(x.t)}<button data-do="ask">Ask AI to explain</button><button data-do="all">All topics</button></div></div>`},
practice(){const z=S.quiz;if(!z)return list('Practice','start','Practise');const q=z.qs[z.i],end=z.i===z.qs.length-1,left=z.qs.filter((q,i)=>z.a[i]==null).length;return `<p class="mute">${esc(z.tname)}</p><h1 tabindex="-1">Question ${z.i+1} of ${z.qs.length}</h1><p id="qt">${esc(q.q)}</p><div role="radiogroup" aria-labelledby="qt">${q.o.map((o,i)=>`<button class="opt" role="radio" aria-checked="${z.a[z.i]===i}" data-do="opt" data-i="${i}">${L[i]}. ${esc(o)}</button>`).join('')}</div><div class="row"><button data-do="back" ${z.i?'':'disabled'}>Back</button>${end?`<button class="main" data-do="mark" ${left?'disabled':''}>Mark my answers</button>`:'<button class="main" data-do="next">Next</button>'}<button data-do="quit">Leave practice</button></div>${end&&left?`<p>${left} still to answer.</p>`:''}`},
fix(){const z=S.last;if(!z)return '<h1 tabindex="-1">Corrections</h1><p>Finish a practice and your corrections appear here.</p><button class="main" data-view="practice">Go to practice</button>';const x=find(z.k);return `<h1 tabindex="-1">Corrections: ${z.m}/${z.qs.length}</h1><p>${esc(z.tname)}</p><div class="row"><button class="go" data-do="start" data-k="${esc(z.k)}">Try again</button>${x?vid(x.t):''}</div>${z.qs.map((q,i)=>{const ok=q.a===z.a[i];return `<h2>${i+1}. ${esc(q.q)}</h2><p class="${ok?'good':'bad'}">${ok?'Correct':'Not correct'}. You chose ${L[z.a[i]]}: ${esc(q.o[z.a[i]])}</p>${ok?'':`<p class="good">Correct answer is ${L[q.a]}: ${esc(q.o[q.a])}</p>`}${steps(q.s)}<button data-do="ask" data-i="${i}">Ask AI to explain</button>`}).join('')}`},
scores(){return `<h1 tabindex="-1">My scores</h1>${results.map(x=>`<p>${esc(x.tname)}: ${x.m}/${x.n}, ${when(x)}${bar(x.m/x.n*100)}</p>`).join('')||'<p>No scores yet.</p>'}`}
};

// ---------- drawing ----------
function draw(focus){const v=U?S.view:'login';$('wrap').classList.toggle('solo',!U);
 $('who').innerHTML=U?`<span>${U.admin?'Admin panel':esc(U.name)}</span><button data-do="out">Sign out</button>`:'';
 $('nav').innerHTML=U?MENU[U.admin?'admin':'student'].map(([k,n])=>`<button data-view="${k}" ${k===v?'aria-current="page"':''}>${n}</button>`).join(''):'';
 $('app').innerHTML=V[v]();if(U)for(const i in S.draft)if($(i))$(i).value=S.draft[i];store();
 if(focus){scrollTo(0,0);$('app').querySelector('h1').focus({preventScroll:true})}}
let tm=0,undo=null;function say(t,u){undo=u||null;$('msg').innerHTML=`<span>${esc(t)}</span>${u?'<button data-do="undo">Undo</button>':''}`;$('msg').hidden=false;clearTimeout(tm);tm=setTimeout(()=>$('msg').hidden=true,9000)}
const plain=e=>({'auth/invalid-credential':'The username or password is not correct.','auth/wrong-password':'The username or password is not correct.','auth/user-not-found':'The username or password is not correct.','auth/invalid-email':'The username or password is not correct.','auth/user-disabled':'This account has been turned off.','auth/too-many-requests':'Too many tries. Wait a few minutes, then try again.','auth/network-request-failed':'There is no internet connection. Try again.','auth/operation-not-allowed':'Email/Password sign-in is not turned on in Firebase.','permission-denied':U&&U.admin?'Firebase refused this. Check that the database rules have been published.':'You do not have access to this. Ask your teacher.','unavailable':'There is no internet connection. Try again.'}[e.code]||e.message||'Something went wrong. Try again.');
async function work(fn){if(busy)return;busy=true;document.body.setAttribute('aria-busy','true');try{await fn()}catch(e){console.error(e);if(U)say(plain(e));else{loginMsg=plain(e);const u=$('loginuser')?.value||'';draw();if($('loginuser'))$('loginuser').value=u}}finally{busy=false;document.body.removeAttribute('aria-busy')}}
// Fresh data each time a page opens
async function need(v){const jobs=[getDoc(ref('site','index')).then(d=>IDX=d.exists()?d.data():{subjects:[]})];
 if(U.admin){if(v==='dash'||v==='students'||v==='results')jobs.push(getDocs(collection(db,'students')).then(q=>students=q.docs.map(d=>({sid:d.id,...d.data()})).sort((a,b)=>a.name.localeCompare(b.name))));
  if(v==='dash'||v==='results')jobs.push(getDocs(query(collection(db,'results'),orderBy('at','desc'),limit(500))).then(q=>results=q.docs.map(d=>d.data())))}
 else if(v==='home'||v==='scores')jobs.push(getDocs(query(collection(db,'results'),where('sid','==',U.sid))).then(q=>results=q.docs.map(d=>d.data()).sort((a,b)=>(b.at?.toMillis()||9e15)-(a.at?.toMillis()||9e15))));
 await Promise.all(jobs);if(v==='sheet'){const d=await getDoc(ref('site','sheet'));links=d.exists()?d.data().links:[]}if(v==='bank'){if(!find(S.filter))S.filter=topics()[0]?.id||'';await loadTopic(S.filter)}if(v==='topics'&&S.edit?.k)await loadTopic(S.edit.k);if(v==='study'&&S.topic)await loadTopic(S.topic)}
async function open(v,keep){if(!keep)Object.assign(S,{edit:null,draft:{},topic:''});if(v!=='students')made=null;plan=null;S.view=v;T={};try{await need(v)}finally{draw(1)}}

// ---------- sign in and out ----------
onAuthStateChanged(auth,user=>{(async()=>{if(!user){U=null;S=blank();T={};students=[];results=[];made=null;IDX={subjects:[]};try{sessionStorage.removeItem('jamb')}catch(e){}return draw()}
 try{if(user.uid===ADMIN_UID)U={uid:user.uid,admin:true,name:'Admin'};
  else{const a=await getDoc(ref('users',user.uid));if(!a.exists()){loginMsg='This account no longer has access. Ask your teacher.';return signOut(auth)}
   const sid=a.data().sid,b=await getDoc(ref('students',sid));U={uid:user.uid,sid,name:b.exists()?b.data().name:sid}}
  loginMsg='';let old=null;try{old=JSON.parse(sessionStorage.getItem('jamb'))}catch(e){}if(old&&old.uid===user.uid)S={...blank(),...old.S};
  const m=MENU[U.admin?'admin':'student'];await open(m.some(x=>x[0]===S.view)?S.view:m[0][0],true)
 }catch(e){console.error(e);if(U)say(plain(e));else{$('app').innerHTML='<h1 tabindex="-1">The site could not open</h1><p></p><button data-do="reload">Try again</button>';$('app').querySelector('p').textContent=plain(e)}}})()});

// ---------- buttons ----------
document.addEventListener('input',e=>{const i=e.target.id;if(U&&i&&!['filter','aitext','csv'].includes(i)){S.draft[i]=e.target.value;store()}});
document.addEventListener('change',e=>{if(e.target.id==='showpass')$('loginpass').type=e.target.checked?'text':'password';
 if(e.target.id==='filter'){S.filter=e.target.value;work(async()=>{await loadTopic(S.filter);draw();$('filter').focus()})}
 if(e.target.id==='csv'&&e.target.files[0]){const f=e.target.files[0];e.target.value='';work(async()=>{plan=await makePlan([parseCSV(await f.text())],false);draw(1)})}});
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||busy)return;const d=b.dataset,k=d.k,i=d.i;
 if(d.view)return work(()=>open(d.view));
 switch(d.do){
 case'out':return work(()=>signOut(auth));
 case'reload':return location.reload();
 case'starter':return work(async()=>{const n=await importSubjects(SUBJECTS);draw(1);say(n+' questions loaded.')});
 case'newtopic':S.edit={k:''};S.draft={};break;
 case'edtopic':return work(async()=>{await loadTopic(k);S.edit={k};S.draft={};draw(1)});
 case'cancel':S.edit=null;S.draft={};break;
 case'edlinks':S.edit={links:1};S.draft={};break;
 case'noplan':plan=null;break;
 case'sync':return work(async()=>{say('Reading the sheet...');T={};const t=await readLinks();plan=await makePlan(t,true);$('msg').hidden=true;draw(1)});
 case'apply':return work(async()=>{say('Saving...');try{const n=await applyPlan();draw(1);say(`Saved. ${n} topic${n>1?'s':''} updated. Students see the changes when they next open a topic.`)}catch(e){plan=null;T={};draw(1);throw e}});
 case'newq':S.edit={i:''};S.draft={};break;
 case'edq':S.edit={i};S.draft={};break;
 case'delq':return work(async()=>{const id=S.filter;let q,p;await change(id,(x,t)=>{p=t.qs.findIndex(y=>y.id===i);q=t.qs[p];t.qs=t.qs.filter(y=>y.id!==i);return t});draw();if(q)say('Question deleted.',()=>change(id,(x,t)=>{t.qs.splice(p,0,q);return t}))});
 case'deltopic':return work(async()=>{let sid,en,old;await change(k,(x,t)=>{old=t;const s=x.subjects.find(s=>s.topics.some(y=>y.id===k));sid=s.id;en=s.topics.find(y=>y.id===k);s.topics=s.topics.filter(y=>y.id!==k);return null});draw();say('Topic deleted.',()=>change(k,x=>{const s=x.subjects.find(s=>s.id===sid);if(!s)throw Error('The subject was deleted, so the topic cannot come back.');s.topics.push(en);return old||newTopic()}))});
 case'delsub':return work(async()=>{await change('',x=>{x.subjects=x.subjects.filter(s=>s.id!==k||s.topics.length)});draw()});
 case'delst':if(!d.sure){d.sure=1;b.textContent='Remove with all scores?';return}return work(async()=>{await removeStudent(k);draw();say('Student and scores removed.')});
 case'newpass':{const p=prompt('Type the new password (at least 6 characters). Leave it empty to have one made for you.');if(p===null)return;const own=p.trim();return work(async()=>{if(own&&own.length<6)throw Error('The password must have at least 6 characters.');await resetPass(k,own);draw(1)})}
 case'copymade':return copy($('made'));
 case'hidemade':made=null;break;
 case'undo':{const f=undo;undo=null;$('msg').hidden=true;return f&&work(async()=>{await f();draw()})}
 case'open':return work(async()=>{await loadTopic(k);S.topic=k;draw(1)});
 case'all':S.topic='';break;
 case'read':return work(async()=>{await open('study');await loadTopic(k);S.topic=k;draw(1)});
 case'subj':return work(async()=>{await open('study');$('s-'+k)?.scrollIntoView()});
 case'start':return work(async()=>{const t=await loadTopic(k),x=find(k);if(!t||!x||!t.qs.length)throw Error('This topic has no questions now.');const q=clone(t.qs);S.quiz={k,tname:x.t.name,subject:x.s.name,i:0,a:[],qs:d.all||q.length<=10?q:shuffle(q).slice(0,10)};S.view='practice';draw(1)});
 case'opt':S.quiz.a[S.quiz.i]=+i;draw();document.querySelector(`.opt[data-i="${i}"]`).focus();return;
 case'next':S.quiz.i++;break;case'back':S.quiz.i--;break;case'quit':S.quiz=null;break;
 case'mark':{const z=S.quiz;z.m=z.qs.filter((q,j)=>q.a===z.a[j]).length;const r={sid:U.sid,topic:z.k,tname:z.tname,subject:z.subject,m:z.m,n:z.qs.length};S.last=z;S.quiz=null;S.view='fix';draw(1);
  addDoc(collection(db,'results'),{...r,at:serverTimestamp()}).then(()=>say('Score saved.')).catch(e=>{console.error(e);say('Your score was not saved. '+plain(e))});return}
 case'ask':{const old=b.nextElementSibling,same=old&&old.className==='ask';document.querySelectorAll('.ask').forEach(x=>x.remove());if(same)return;
  const z=S.last,q=i==null?null:z.qs[i],x=q?null:find(S.topic),text=q?`I am an SS3 student in Nigeria preparing for JAMB. Topic: ${z.tname}.\nQuestion: ${q.q}\n${q.o.map((o,j)=>L[j]+'. '+o).join('\n')}\nI chose ${L[z.a[i]]}. The correct answer is ${L[q.a]}.\nExplain it simply, step by step, then give me one similar question to try.`:`I am an SS3 student in Nigeria preparing for JAMB. Explain ${x.t.name} (${x.s.name}) simply, step by step, with two examples. Then ask me one question to check that I understand.`;
  b.insertAdjacentHTML('afterend',`<div class="ask"><label for="aitext">Your question is ready. You can change it.<textarea id="aitext" rows="7">${esc(text)}</textarea></label><div class="row"><button class="main" data-do="copyai">1. Copy</button><a class="btn" href="https://gemini.google.com/app" target="_blank" rel="noopener">2. Open Gemini</a><a class="btn" href="https://chatgpt.com/" target="_blank" rel="noopener">or ChatGPT</a></div><p class="mute">Paste it there and send. AI can make mistakes, so compare its answer with the explanation here.</p></div>`);return}
 case'copyai':return copy($('aitext'));
 default:return}draw(1)});
function copy(el){(navigator.clipboard?navigator.clipboard.writeText(el.value??el.textContent):Promise.reject()).then(()=>say('Copied.')).catch(()=>{getSelection().selectAllChildren(el);el.select?.();say('Press and hold the selected text, then choose Copy.')})}

// ---------- forms ----------
document.addEventListener('submit',e=>{e.preventDefault();const f=e.target,val=i=>$(i).value.trim();
 if(f.id==='flogin')return work(async()=>{loginMsg='';const u=val('loginuser').toLowerCase(),p=$('loginpass').value;await setPersistence(auth,$('keep').checked?browserLocalPersistence:browserSessionPersistence);let m=u;
  if(!u.includes('@')){if(!/^[a-z0-9.]+$/.test(u))throw{code:'auth/invalid-credential'};const d=await getDoc(ref('logins',u));if(!d.exists())throw{code:'auth/invalid-credential'};m=mail(u,d.data().v)}await signInWithEmailAndPassword(auth,m,p)});
 work(async()=>{let t='Saved.';
 if(f.dataset.video){const id=f.dataset.video,v=val('v-'+id);if(v&&!/^https:\/\//.test(v))throw Error('The link must start with https://');await change('',x=>{x.subjects.flatMap(s=>s.topics).find(y=>y.id===id).video=v});delete S.draft['v-'+id];draw();return say(v?'Video saved.':'Video removed.')}
 if(f.id==='fq'){const q={q:val('qtext'),o:[...L].map(c=>val('q'+c)),a:+val('qans'),s:lines(val('qsteps'))},id=S.edit.i;if(!q.q||q.o.some(x=>!x))throw Error('Fill in the question and all four options.');
  await change(S.filter,(x,d)=>{d=d||newTopic();const o=id&&d.qs.find(y=>y.id===id);if(o){if(fromSheet(o))o.src=1;Object.assign(o,q)}else d.qs.push({id:uid8(),...q});return d});t='Question saved.'}
 if(f.id==='flinks'){const a=[...new Set(lines(val('links')))];if(a.some(l=>/\/edit/.test(l)))throw Error('That is the normal sheet link. Use the link from File, Share, Publish to web.');if(!a.length||!a.every(goodLink))throw Error('Each link must come from Publish to web, with Comma-separated values chosen. It ends with output=csv.');if(a.length>3)throw Error('Paste at most three links, one for each tab.');const b=writeBatch(db);b.set(ref('site','sheet'),{links:a});await b.commit();links=a;t='Links saved. You can now update from the sheet.'}
 if(f.id==='ftopic'){const n=val('tname');if(!n)throw Error('Type a topic name.');const k=S.edit.k,sub=k?'':val('tsub'),id=k||(slug(n)||'topic').slice(0,50)+'-'+uid8(),c={notes:lines(val('tnotes')),example:val('tex'),examples:lines(val('texs')).map(l=>l.split('|').map(p=>p.trim()).filter(Boolean)).filter(a=>a.length).map(a=>({q:a[0],s:a.slice(1)}))};
  await change(id,(x,d)=>{if(k)x.subjects.flatMap(s=>s.topics).find(y=>y.id===k).name=n;else x.subjects.find(s=>s.id===sub).topics.push({id,name:n,n:0,video:''});return{...(d||newTopic()),...c}})}
 if(f.id==='fsub'){const n=val('sname');if(!n)throw Error('Type a subject name.');if(IDX.subjects.some(s=>slug(s.name)===slug(n)))throw Error('That subject is already there.');await change('',x=>{subjectIn(x,n)})}
 if(f.id==='fst'){const n=lines(val('stnames'));if(!n.length)throw Error('Type at least one name.');if(n.length>60)throw Error('Add at most 60 students at a time.');for(const l of n){const i=l.indexOf(','),p=i<0?'':l.slice(i+1).trim();if(i===0)throw Error('Type the name before the comma.');if(p&&p.length<6)throw Error('The password for '+l.slice(0,i)+' must have at least 6 characters.')}try{await addStudents(n,val('stcls'))}catch(e){draw(1);throw Error(`${made?made.length:0} of ${n.length} logins were created. ${plain(e)}`)}t=n.length+(n.length>1?' logins created.':' login created.')}
 S.edit=null;S.draft={};draw(1);say(t)})});
