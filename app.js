// KasRumah - semua data lokal (IndexedDB), jalan offline
const $=s=>document.querySelector(s);
const rp=n=>(n<0?'-':'')+'Rp'+String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g,'.');
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const today=()=>ymd(new Date());
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const esc=s=>String(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const BLN=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const DEF=[['🍲','Belanja Dapur'],['🎒','Uang Sekolah/SPP'],['🍭','Jajan Anak'],['💡','Token Listrik'],['💌','Kondangan'],['🤝','Arisan'],['💳','Cicilan'],['🏦','Tabungan Qurban']].map(([e,n],i)=>({id:'c'+i,e,n,t:'out'})).concat([{id:'c8',e:'💰',n:'Gaji',t:'in'}]);
let S={tx:[],cats:DEF,goals:[],cfg:{awal:0,jatah:0,wa:'',backup:0}},V='home',M=today().slice(0,7),A=null,db;
// ---- Penyimpanan ----
const open=()=>new Promise((r,j)=>{const q=indexedDB.open('kasrumah',1);q.onupgradeneeded=()=>{q.result.createObjectStore('tx',{keyPath:'id'});q.result.createObjectStore('set',{keyPath:'k'})};q.onsuccess=()=>{db=q.result;r()};q.onerror=j});
const os=(n,m)=>db.transaction(n,m||'readonly').objectStore(n);
const getAll=n=>new Promise(r=>{const q=os(n).getAll();q.onsuccess=()=>r(q.result)});
const put=(n,v)=>new Promise(r=>{const q=os(n,'readwrite').put(v);q.onsuccess=r});
const del=(n,k)=>new Promise(r=>{const q=os(n,'readwrite').delete(k);q.onsuccess=r});
const saveSet=()=>Promise.all(['cats','goals','cfg'].map(k=>put('set',{k,v:S[k]})));
async function init(){
  await open();
  (await getAll('set')).forEach(r=>S[r.k]=r.v);S.tx=await getAll('tx');
  if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();
  if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
  render();
}
// ---- Hitungan (selalu dari transaksi) ----
const sum=(l,t)=>l.filter(x=>x.t===t).reduce((a,x)=>a+x.amt,0);
const saldo=()=>(+S.cfg.awal||0)+sum(S.tx,'in')-sum(S.tx,'out');
const cat=id=>S.cats.find(c=>c.id===id)||{e:'❓',n:'Lainnya'};
function ago(d){const n=Math.round((new Date(today())-new Date(d))/864e5);return n<=0?'hari ini':n==1?'kemarin':n+' hari lalu'}
const txRow=x=>{const c=cat(x.cat);return `<div class="tx" onclick="openAdd('${x.t}','${x.id}')"><span class="e">${c.e}</span><div class="x"><div>${esc(x.note)||c.n}</div><div class="m">${c.n} · ${ago(x.date)}</div></div><b class="${x.t=='in'?'in':'out'}">${x.t=='in'?'+':'−'}${rp(x.amt)}</b></div>`};
const byDate=l=>[...l].sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id));
// ---- Tampilan ----
function render(){
  $('#app').innerHTML=({home,all,rekap,goals,set})[V]();
  $('#nav').innerHTML=[['home','🏠','Beranda'],['all','📒','Catatan'],['rekap','📊','Rekap'],['goals','🎯','Impian'],['set','⚙️','Atur']].map(([k,i,n])=>`<button class="${V==k?'on':''}" onclick="go('${k}')">${i}<br>${n}</button>`).join('');
}
const go=v=>{V=v;render();scrollTo(0,0)};
function home(){
  const mm=today().slice(0,7),ml=S.tx.filter(x=>x.date.slice(0,7)==mm);
  const out=S.tx.filter(x=>x.t=='out'&&x.date==today()).reduce((a,x)=>a+x.amt,0),j=+S.cfg.jatah||0,sisa=j-out,p=j?Math.min(100,out/j*100):0;
  const col=!j?'var(--g)':out>j?'var(--r)':out>j*.8?'var(--y)':'var(--g)';
  const warn=j&&out<=j&&out>j*.8?`<div class="warn">Hati-hati, jatah hari ini tinggal ${rp(sisa)}</div>`:j&&out>j?`<div class="warn">Jatah hari ini sudah lewat ${rp(out-j)}</div>`:'';
  const bk=Date.now()-(S.cfg.backup||0)>6048e5?`<div class="warn">Sudah seminggu belum dicadangkan. <button onclick="exportData()">Cadangkan sekarang</button></div>`:'';
  return `<h1>KasRumah</h1>${bk}<div class="cols"><div>
  <div class="card"><div class="m">Uang di tangan sekarang</div><div class="big">${rp(saldo())}</div>
  <div class="row2" style="margin-top:10px"><div><div class="m">Masuk bulan ini</div><b class="in">${rp(sum(ml,'in'))}</b></div><div><div class="m">Keluar bulan ini</div><b class="out">${rp(sum(ml,'out'))}</b></div></div></div>
  <div class="card"><div class="m">Sisa jatah hari ini</div><div class="big" style="font-size:1.6rem">${j?rp(sisa)+' <span class="m">dari '+rp(j)+'</span>':'<span class="m">Atur jatah harian di menu Atur</span>'}</div>
  <div class="bar" style="margin-top:8px"><i style="width:${p}%;background:${col}"></i></div>${warn}</div>
  <div class="row2"><button class="bt red" onclick="openAdd('out')">− Uang Keluar</button><button class="bt pri" onclick="openAdd('in')">+ Uang Masuk</button></div></div>
  <div class="card" style="margin-top:14px"><h2>Catatan Terakhir</h2>${byDate(S.tx).slice(0,8).map(txRow).join('')||'<p class="m">Belum ada catatan. Ketuk tombol di atas untuk mulai.</p>'}<button style="width:100%;margin-top:8px" onclick="go('all')">Lihat semua</button></div></div>`;
}
function all(){
  const f=A_f||{m:'',c:''};
  const l=byDate(S.tx).filter(x=>(!f.m||x.date.slice(0,7)==f.m)&&(!f.c||x.cat==f.c));
  return `<h1>Semua Catatan</h1><div class="card"><div class="row2"><input type="month" value="${f.m}" onchange="A_f.m=this.value;render()"><select onchange="A_f.c=this.value;render()"><option value="">Semua kategori</option>${S.cats.map(c=>`<option value="${c.id}" ${f.c==c.id?'selected':''}>${c.e} ${esc(c.n)}</option>`).join('')}</select></div></div><div class="card">${l.map(txRow).join('')||'<p class="m">Tidak ada catatan.</p>'}</div>`;
}
let A_f={m:'',c:''};
function rekap(){
  const l=S.tx.filter(x=>x.date.slice(0,7)==M),i=sum(l,'in'),o=sum(l,'out'),[y,m]=M.split('-');
  const per=S.cats.map(c=>({c,v:l.filter(x=>x.cat==c.id&&x.t=='out').reduce((a,x)=>a+x.amt,0)})).filter(x=>x.v).sort((a,b)=>b.v-a.v);
  return `<h1>Rekap Bulanan</h1><div class="card"><div class="row2"><button onclick="mv(-1)">◀</button><b style="text-align:center;align-self:center;flex:2">${BLN[m-1]} ${y}</b><button onclick="mv(1)">▶</button></div>
  <p>Masuk: <b class="in">${rp(i)}</b><br>Keluar: <b class="out">${rp(o)}</b><br>Sisa bulan ini: <b>${rp(i-o)}</b><br>Uang di tangan: <b>${rp(saldo())}</b></p></div>
  <div class="card"><h2>Pengeluaran per kategori</h2>${per.map(x=>`<div style="margin:10px 0"><div style="display:flex;justify-content:space-between"><span>${x.c.e} ${esc(x.c.n)}</span><b>${rp(x.v)}</b></div><div class="bar"><i style="width:${x.v/o*100}%;background:var(--r)"></i></div></div>`).join('')||'<p class="m">Belum ada pengeluaran.</p>'}</div>
  <button class="bt pri" onclick="sendWA()">Kirim ke WA</button>`;
}
function mv(d){const[y,m]=M.split('-').map(Number),n=new Date(y,m-1+d,1);M=n.getFullYear()+'-'+pad(n.getMonth()+1);render()}
function sendWA(){
  const l=S.tx.filter(x=>x.date.slice(0,7)==M),[y,m]=M.split('-');
  let t=`*Rekap KasRumah ${BLN[m-1]} ${y}*\nMasuk: ${rp(sum(l,'in'))}\nKeluar: ${rp(sum(l,'out'))}\nSisa: ${rp(sum(l,'in')-sum(l,'out'))}\n\nPer kategori:\n`;
  S.cats.forEach(c=>{const v=l.filter(x=>x.cat==c.id&&x.t=='out').reduce((a,x)=>a+x.amt,0);if(v)t+=`${c.e} ${c.n}: ${rp(v)}\n`});
  if(navigator.share)navigator.share({text:t}).catch(()=>{});
  else open_('https://wa.me/'+(S.cfg.wa||'').replace(/\D/g,'')+'?text='+encodeURIComponent(t));
}
const open_=u=>window.open(u,'_blank');
function goals(){
  return `<h1>Tabungan Impian</h1>${S.goals.map(g=>{
    const left=Math.max(1,Math.ceil((new Date(g.date)-new Date(today()))/864e5)),need=Math.max(0,g.target-g.saved),p=Math.min(100,g.saved/g.target*100);
    return `<div class="card"><h2>${g.e} ${esc(g.name)}</h2><div class="big" style="font-size:1.5rem">${Math.round(p)}% <span class="m">${rp(g.saved)} dari ${rp(g.target)}</span></div><div class="bar"><i style="width:${p}%"></i></div>
    <p>${need?`± ${rp(need/left)}/hari · sisa ${left} hari`:'Target tercapai! 🎉'}</p><div class="row2"><button class="pri" onclick="setor('${g.id}')">Setor</button><button onclick="delGoal('${g.id}')">Hapus</button></div></div>`}).join('')||'<p class="m">Belum ada impian.</p>'}<button class="bt pri" onclick="addGoal()">+ Tambah Impian</button>`;
}
const num=s=>parseInt(String(s||'').replace(/\D/g,''))||0;
async function addGoal(){
  const name=prompt('Nama impian (mis. Qurban, Motor)');if(!name)return;
  const e=prompt('Emoji','🎯')||'🎯',target=num(prompt('Nominal target (angka saja)'));
  const date=prompt('Tanggal target (TTTT-BB-HH), mis. '+(new Date().getFullYear()+1)+'-06-01');
  if(!target||!date||isNaN(new Date(date)))return alert('Nominal dan tanggal harus diisi dengan benar.');
  S.goals.push({id:uid(),name,e,target,date,saved:0});await saveSet();render();
}
async function setor(id){const v=num(prompt('Setor berapa? (angka saja)'));if(v>0){S.goals.find(g=>g.id==id).saved+=v;await saveSet();render()}}
async function delGoal(id){if(confirm('Hapus impian ini?')){S.goals=S.goals.filter(g=>g.id!=id);await saveSet();render()}}
function set(){
  return `<h1>Pengaturan</h1><div class="card"><label>Saldo awal (uang di tangan saat mulai)</label><input id="s1" inputmode="numeric" value="${S.cfg.awal||''}"><label>Jatah belanja per hari</label><input id="s2" inputmode="numeric" value="${S.cfg.jatah||''}"><label>Nomor WA pasangan (opsional, 628...)</label><input id="s3" inputmode="numeric" value="${esc(S.cfg.wa)}"><button class="pri" style="margin-top:12px;width:100%" onclick="saveCfg()">Simpan</button></div>
  <div class="card"><h2>Cadangan & berdua</h2><p class="m">Kirim file cadangan ke pasangan, lalu ia pilih Impor. Data digabung tanpa dobel.</p><div class="row2"><button onclick="exportData()">Cadangkan sekarang</button><button onclick="$('#imp').click()">Impor / Gabungkan</button></div><input id="imp" type="file" accept=".json" hidden onchange="importData(this.files[0])"></div>
  <div class="card"><h2>Bantuan</h2><p>1. Ketuk <b>Uang Keluar/Masuk</b>, isi angka, pilih kategori, Simpan.<br>2. Atur jatah harian di sini.<br>3. Taruh di iPad: Safari → Bagikan → Tambah ke Layar Utama.</p><div class="row2"><button onclick="sample()">Coba data contoh</button><button class="red" onclick="reset()">Hapus semua data</button></div></div>`;
}
async function saveCfg(){S.cfg.awal=num($('#s1').value);S.cfg.jatah=num($('#s2').value);S.cfg.wa=$('#s3').value;await saveSet();go('home')}
// ---- Catat uang ----
function openAdd(t,id){
  const x=id&&S.tx.find(z=>z.id==id);
  A=x?{...x,amt:String(x.amt),edit:1}:{t,amt:'',cat:'',note:'',date:today()};
  drawAdd();
}
function drawAdd(){
  const m=$('#modal');m.hidden=false;
  const cs=S.cats.filter(c=>c.t==A.t);
  m.innerHTML=`<div class="sheet"><h2 class="${A.t}">${A.t=='in'?'+ Uang Masuk':'− Uang Keluar'}</h2><div class="big" style="text-align:center">${rp(+A.amt||0)}</div>
  <div class="kp">${[1,2,3,4,5,6,7,8,9,'000',0,'⌫'].map(k=>`<button onclick="key('${k}')">${k}</button>`).join('')}</div>
  <label>Kategori</label><div class="cats">${cs.map(c=>`<button class="${A.cat==c.id?'on':''}" onclick="A.cat='${c.id}';drawAdd()">${c.e}<br>${esc(c.n)}</button>`).join('')}<button onclick="newCat()">➕<br>Baru</button></div>
  <label>Catatan (boleh kosong)</label><input value="${esc(A.note)}" oninput="A.note=this.value"><label>Tanggal</label><input type="date" value="${A.date}" onchange="A.date=this.value">
  <div class="row2" style="margin-top:12px"><button onclick="closeM()">Batal</button>${A.edit?'<button class="red" onclick="delTx()">Hapus</button>':''}<button class="pri" id="sv" onclick="saveTx()">Simpan</button></div></div>`;
}
const closeM=()=>{$('#modal').hidden=true;A=null};
function key(k){if(k=='⌫')A.amt=A.amt.slice(0,-1);else if((A.amt+k).length<=11)A.amt=String(+(A.amt+k)||'');drawAdd()}
async function newCat(){const n=prompt('Nama kategori');if(!n)return;const e=prompt('Emoji','📦')||'📦';const c={id:uid(),e,n,t:A.t};S.cats.push(c);A.cat=c.id;await saveSet();drawAdd()}
async function saveTx(){
  const b=$('#sv');if(b.disabled)return;
  if(!(+A.amt>0))return alert('Isi nominal dulu ya.');if(!A.cat)return alert('Pilih kategori dulu ya.');if(!A.date)return alert('Tanggal belum diisi.');
  b.disabled=true;
  const x={id:A.id||uid(),t:A.t,amt:+A.amt,cat:A.cat,note:A.note,date:A.date};
  await put('tx',x);S.tx=S.tx.filter(z=>z.id!=x.id).concat(x);closeM();render();
}
async function delTx(){if(!confirm('Hapus catatan ini?'))return;await del('tx',A.id);S.tx=S.tx.filter(z=>z.id!=A.id);closeM();render()}
// ---- Cadangan ----
function exportData(){
  const b=new Blob([JSON.stringify({v:1,tx:S.tx,cats:S.cats,goals:S.goals,cfg:S.cfg})],{type:'application/json'});
  const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='kasrumah-'+today()+'.json';a.click();
  S.cfg.backup=Date.now();saveSet().then(render);
}
async function importData(f){
  if(!f)return;try{
    const d=JSON.parse(await f.text());
    for(const x of d.tx||[])if(!S.tx.some(z=>z.id==x.id)){await put('tx',x);S.tx.push(x)}
    (d.cats||[]).forEach(c=>{if(!S.cats.some(z=>z.id==c.id))S.cats.push(c)});
    (d.goals||[]).forEach(g=>{if(!S.goals.some(z=>z.id==g.id))S.goals.push(g)});
    await saveSet();alert('Data berhasil digabung.');render();
  }catch(e){alert('File tidak bisa dibaca.')}
}
async function sample(){
  const d=new Date(),c=[['c0',45000,'Pasar'],['c2',8000,'Es krim'],['c1',150000,'SPP'],['c3',100000,'Token']];
  for(let i=0;i<c.length;i++){const t=new Date(d);t.setDate(d.getDate()-i);const x={id:'demo'+i,t:'out',amt:c[i][1],cat:c[i][0],note:c[i][2],date:ymd(t)};await put('tx',x);S.tx.push(x)}
  const g={id:'demo9',t:'in',amt:3000000,cat:'c8',note:'Gaji',date:today()};await put('tx',g);S.tx.push(g);go('home');
}
async function reset(){
  if(!confirm('Yakin hapus SEMUA data?')||!confirm('Sekali lagi: data tidak bisa dikembalikan. Lanjut hapus?'))return;
  for(const x of S.tx)await del('tx',x.id);S={tx:[],cats:DEF,goals:[],cfg:{awal:0,jatah:0,wa:'',backup:0}};await saveSet();go('home');
}
init();
