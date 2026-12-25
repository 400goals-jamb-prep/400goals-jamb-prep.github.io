// Reads the Google Sheet and turns its rows into subjects, topics, notes and questions.
const slug=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
function parseCSV(text){const rows=[];let row=[],c='',q=false;text=text.replace(/^\uFEFF/,'');
  for(let i=0;i<text.length;i++){const ch=text[i];
    if(q){if(ch==='"'){if(text[i+1]==='"'){c+='"';i++}else q=false}else c+=ch}
    else if(ch==='"')q=true;else if(ch===','){row.push(c);c=''}
    else if(ch==='\n'){row.push(c);rows.push(row);row=[];c=''}else if(ch!=='\r')c+=ch}
  if(c||row.length){row.push(c);rows.push(row)}
  const head=(rows.shift()||[]).map(h=>h.trim().toLowerCase());
  return rows.map((r,i)=>({row:i+2,...Object.fromEntries(head.map((h,j)=>[h,(r[j]||'').trim()]))})).filter(r=>Object.entries(r).some(([k,v])=>k!=='row'&&v))}
function buildContent(qs,notes,exs){const subs=[],skipped=[];
  const topic=r=>{let s=subs.find(x=>x.id===slug(r.subject));if(!s)subs.push(s={id:slug(r.subject),name:r.subject,topics:[]});
    let t=s.topics.find(x=>x.id===slug(r.topic));if(!t)s.topics.push(t={id:slug(r.topic),name:r.topic,video:'',notes:[],example:'',examples:[],qs:[]});return t};
  const lines=s=>(s||'').split('\n').map(x=>x.trim()).filter(Boolean);
  for(const r of qs){const o=[r.a,r.b,r.c,r.d],a='ABCD'.indexOf((r['correct answer']||'?').toUpperCase());let why='';
    if(!r.subject||!r.topic)why='the subject or topic is empty';else if(!r.question)why='the question is empty';else if(o.some(x=>!x))why='one of the options A to D is empty';
    else if(a<0||r['correct answer'].length!==1)why='the correct answer must be A, B, C or D';else if((r['teacher checked?']||'').toLowerCase()==='needs correction')why='a teacher marked it "Needs correction"';
    if(why)skipped.push({row:r.row,why});else topic(r).qs.push([r.question,o,a,lines(r.explanation)])}
  const last={};
  for(const r of notes){if(!r.subject||!r.topic)continue;const t=topic(r),k=r.subject+r.topic;if(/^https:\/\//.test(r.video||''))t.video=r.video;if(!r.note)continue;
    if(r.heading&&r.heading!=='Notes'&&r.heading!==last[k])t.notes.push('# '+r.heading);last[k]=r.heading;t.notes.push(r.note)}
  for(const r of exs)if(r.subject&&r.topic&&r.example){const t=topic(r),st=lines(r['solution steps']);if(st.length)t.examples.push([r.example,...st]);else t.example=r.example}
  return{subs,skipped}}
async function loadSheet(){const get=async u=>{const c=new AbortController(),t=setTimeout(()=>c.abort(),15000);
    try{const r=await fetch(u,{signal:c.signal});if(!r.ok)throw Error('The sheet did not open');const x=await r.text();if(/^\s*</.test(x))throw Error('The link is not a CSV link');return parseCSV(x)}finally{clearTimeout(t)}};
  const [q,n,e]=await Promise.all([get(SHEET.questions),get(SHEET.notes),get(SHEET.examples)]);
  const out=buildContent(q,n,e);if(!out.subs.some(s=>s.topics.some(t=>t.qs.length)))throw Error('No complete questions were found');return out}
