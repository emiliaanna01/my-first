{
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const num=v=>{const n=parseFloat(String(v??'').replace(/,/g,''));return n>0?Math.round(n*100)/100:0};
const pad=n=>String(n).padStart(2,'0'),dayOf=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const toDate=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const addDays=(s,n)=>{const d=toDate(s);d.setDate(d.getDate()+n);return dayOf(d)};
const clock=t=>new Date(t).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
const dueText=t=>/^\d\d:\d\d$/.test(t||'')?clock(new Date(2000,0,1,...t.split(':').map(Number))):'';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const PAY={cash:'Cash',mobile:'Mobile pay',card:'Card'};
const ST={new:'New',cooking:'Cooking',ready:'Ready',out:'Out for delivery',done:'Done',cancelled:'Cancelled'};
const next=o=>o.type==='delivery'?{new:['cooking','Start cooking'],cooking:['ready','Food is ready'],ready:['out','Send out'],out:['done','Delivered']}[o.status]:{new:['cooking','Start cooking'],cooking:['ready','Food is ready'],ready:['done','Picked up']}[o.status];
const flags=(status,paid)=>({status,paid,open:status!=='done'&&status!=='cancelled',owed:!paid&&status!=='cancelled'});
const blank=()=>({id:null,edit:null,chat:null,type:'stand',meal:'',lines:{},name:'',phone:'',address:'',due:'',note:'',fee:null,pay:''});
const FIELDS=['name','phone','address','due','note','fee'];
let db=false,draft=blank(),view='orders',filter='all',today=dayOf(new Date()),shown=today,menu=[],menuReady=false,ordersReady=false,shop={name:'',cur:'',fee:0},busy=false,editItem=null,payFor=null,sumDay='',setTouched=false;
let book=new Map,check=[],chatOpen=null,chatRows=null,stamp=0,setup=null,plan=null,replies=[],canSend=false,tp=null,replyTo=null,lastReply='';
const money=n=>(shop.cur||'')+Number(n||0).toLocaleString(undefined,{maximumFractionDigits:2});
const all=()=>[...book.values()];
const find=id=>all().find(o=>o.id===id);
const items=o=>Array.isArray(o.items)?o.items:[];
const live=()=>all().filter(o=>o.open).sort((a,b)=>a.at-b.at);

/* put new HTML in only when it changed, and keep keyboard focus */
function paint(el,html){if(el._h===html)return;const f=el.contains(document.activeElement)?document.activeElement.dataset:null,k=f&&[f.a,f.id,f.v].join();const op=[...el.querySelectorAll('details')].map(d=>d.open);el._h=html;el.innerHTML=html;if(el.id==='check'||el.id==='fromchat')el.querySelectorAll('details').forEach((d,i)=>{if(op[i])d.open=true});if(k)[...el.querySelectorAll('button')].find(b=>[b.dataset.a,b.dataset.id,b.dataset.v].join()===k)?.focus({preventScroll:true})}
let tt;function toast(msg,undo){const t=$('toast'),b=t.lastElementChild;t.firstElementChild.textContent=msg;b.hidden=!undo;b.onclick=()=>{t.hidden=true;undo?.()};t.hidden=false;clearTimeout(tt);tt=setTimeout(()=>t.hidden=true,undo?8000:5000)}
const why=e=>e?.message||'Something went wrong. Try again.';
async function api(path,method='GET',body){
 let r;try{r=await fetch('/api/'+path,{method,headers:method==='GET'?{}:{'content-type':'application/json'},body:body?JSON.stringify(body):undefined})}catch{throw new Error("Couldn't reach the order list. Check your internet and try again.")}
 const j=await r.json().catch(()=>({}));if(r.status===401&&path!=='login')gate(true);if(!r.ok)throw new Error(j.error||'Something went wrong. Try again.');return j}
const put=o=>{stamp++;book.set(o.id,o);drawAll();return o};
const patch=async(o,f)=>put(await api('orders/'+encodeURIComponent(o.id),'PATCH',f));
async function change(o,f,msg){if(!db)return;const old={};for(const k in f)old[k]=o[k]??'';try{await patch(o,f);toast(msg,()=>patch(find(o.id)||o,old).catch(e=>toast(why(e))))}catch(e){toast(why(e))}}

/* new order */
const sum=()=>{const l=Object.values(draft.lines),fee=draft.type==='delivery'?num(draft.fee??shop.fee):0;return{l,fee,n:l.reduce((a,x)=>a+x.qty,0),total:Math.round((l.reduce((a,x)=>a+x.qty*x.price,0)+fee)*100)/100}};
function drawItems(){
 const extra=Object.entries(draft.lines).filter(([id])=>!menu.some(m=>m.id===id&&m.on!==false)).map(([id,l])=>({id,name:l.name,price:l.price,cat:'Also in this order'}));
 const list=[...menu.filter(m=>m.on!==false),...extra],cats=[...new Set(list.map(m=>m.cat||'Menu'))];
 paint($('items'),list.length?cats.map(c=>`<div class="group"><h3>${esc(c)}</h3><div class="items">${list.filter(m=>(m.cat||'Menu')===c).map(m=>{const n=draft.lines[m.id]?.qty||0;return`<div class="item${n?' in':''}"><button type="button" class="add" data-a="add" data-id="${esc(m.id)}">${esc(m.name)}<span>${esc(money(m.price))}</span></button>${n?`<div class="step"><button type="button" data-a="less" data-id="${esc(m.id)}" aria-label="One less ${esc(m.name)}">−</button><b>${n}</b><button type="button" data-a="add" data-id="${esc(m.id)}" data-v="p" aria-label="One more ${esc(m.name)}">+</button></div>`:''}${m.options?.length?`<button type="button" class="text" data-a="opts" data-id="${esc(m.id)}">With choices</button>`:''}</div>`}).join('')}</div></div>`).join(''):menuReady?`<div class="empty"><h2>Your menu is empty</h2><p>Add your first item and it will show here to tap.</p><button type="button" class="hot" data-a="view" data-v="menu" style="margin-top:12px">Add menu items</button></div>`:'<p class="muted">Loading your menu…</p>')}
function drawForm(fill){
 for(const b of document.querySelectorAll('[data-a=type]'))b.setAttribute('aria-pressed',b.dataset.v===draft.type);
 for(const e of document.querySelectorAll('.deliv'))e.hidden=draft.type!=='delivery';
 paint($('paySeg'),[['','Not paid'],...Object.entries(PAY)].map(([v,t])=>`<button type="button" data-a="pay" data-v="${v}" aria-pressed="${v===draft.pay}">${t}</button>`).join(''));
 const on=plan?.set?plan.meals.filter(m=>m.on).map(m=>m.name):[];if(draft.meal&&!on.includes(draft.meal))on.push(draft.meal);$('mealbox').hidden=!on.length;paint($('mealSeg'),on.map(n=>`<button type="button" data-a="meal" data-v="${esc(n)}" aria-pressed="${n===draft.meal}">${esc(n)}</button>`).join(''));
 if(fill)$('faremsg').textContent='';if(fill)for(const f of FIELDS)$(f).value=draft[f]??(f==='fee'&&shop.fee?shop.fee:'');
 const s=sum();$('total').textContent=money(s.total);$('qty').textContent=s.n?s.n+(s.n===1?' item':' items'):'No items yet';
 $('editbar').hidden=!draft.edit;$('edittitle').textContent=draft.edit?'Editing order '+draft.edit.no:'';$('clear').hidden=!!draft.edit||!!draft.chat||!s.n;const dc=draft.chat;$('fromchat').hidden=!dc;if(dc)paint($('fromchat'),`<h3>From ${esc(dc.name||'Facebook')}</h3>${points(dc)}<details><summary>Read the chat</summary>${talk(dc.lines)}</details>`);$('stopedit').textContent=dc?'Not now':'Stop editing';if(dc&&!draft.edit){$('editbar').hidden=false;$('edittitle').textContent='Check this order'}
 $('save').textContent=busy?'Saving…':draft.edit?'Save changes':'Save order';$('save').disabled=busy||!db;drawItems();keep()}
function keep(){try{localStorage.setItem('foodDraft',JSON.stringify(draft))}catch{}}
function reset(){draft=blank();$('ai').value='';$('aimsg').textContent='';$('aireply').hidden=true;$('aibox').open=false;drawForm(true)}
async function save(){
 if(busy||!db)return;const s=sum(),d=draft;
 const newId=()=>[...crypto.getRandomValues(new Uint8Array(12))].map(x=>x.toString(16).padStart(2,'0')).join('');
 if(!s.n)return toast('Tap at least one item first.');
 if(d.type==='delivery'&&!d.address.trim()&&!d.phone.trim())return $('address').focus(),toast('Add an address or a phone number for the delivery.');
 busy=true;drawForm();const slow=setTimeout(()=>toast('Still saving. Keep this page open.'),9000);
 try{
  const f={type:d.type,items:Object.entries(d.lines).map(([id,l])=>({id,name:l.name,price:l.price,qty:l.qty})),fee:s.fee,total:s.total,name:d.name.trim(),phone:d.phone.trim(),address:d.type==='delivery'?d.address.trim():'',due:d.due,note:d.note.trim(),meal:d.meal,pay:d.pay};
  const chat=d.chat&&{id:d.chat.id,ver:d.chat.ver};
  if(d.edit){const o=find(d.edit.id)||d.edit,n=await patch(o,{...f,paid:!!d.pay,...(chat?{chat}:{})}),more=Math.round((n.total-(o.total||0))*100)/100;
   toast(o.paid&&d.pay&&more>0?`Order ${n.no} saved. Collect ${money(more)} more.`:`Order ${n.no} saved.`);reset();go('orders')}
  else{d.id??=newId();const n=put(await api('orders','POST',{...f,id:d.id,day:dayOf(new Date()),...(chat?{chat}:{})}));toast(`Order ${n.no} saved. Total ${money(n.total)}.`);reset();$('new').scrollTop=0;if(chat)go('orders')}
  if(chat){check=check.filter(c=>c.id!==chat.id);drawAll();load()}
 }catch(e){toast(why(e));if(d.chat)load()}
 clearTimeout(slow);busy=false;drawForm()}
function edit(o){draft={...blank(),edit:o,type:o.type,meal:o.meal||'',name:o.name||'',phone:o.phone||'',address:o.address||'',due:o.due||'',note:o.note||'',fee:o.fee??0,pay:o.paid?o.pay||'cash':'',lines:Object.fromEntries(items(o).map((l,i)=>[l.id||'x'+i,{name:l.name,price:l.price,qty:l.qty}]))};drawForm(true);go('new');$('new').scrollTop=0}

/* AI reads a pasted message */
function fill(r){draft.lines=Object.fromEntries(r.items.map(i=>[i.id,{name:i.name,price:i.price,qty:i.qty}]));for(const k of['type','meal','name','phone','address','due','note'])draft[k]=r[k]||'';draft.fee=r.fee??null}
async function readMessage(){
 const text=$('ai').value.trim(),m=$('aimsg');if(!text)return;
 $('aigo').disabled=true;m.textContent='Reading the message…';
 try{const r=await api('read','POST',{text});fill(r);
  m.textContent=(r.items.length?'Filled in below. Check it before you save.':'No menu items found in that message.')+(r.missing.length?' Not on your menu: '+r.missing.join(', ')+'.':'')+(r.unclear.length?' '+r.unclear.join(' '):'')+(r.reply?'\n\nReply to the customer:\n'+r.reply:'');lastReply=r.reply;$('aireply').hidden=!r.reply;drawForm(true)
 }catch(e){m.textContent=why(e)}
 $('aigo').disabled=false}

/* orders found in Facebook chats */
const talk=l=>`<div class="talk">${(l||[]).map(x=>`<div class="say${x.shop?' shop':''}">${esc(x.text)}</div>`).join('')}</div>`;
const points=c=>{const p=[...c.data.missing.map(x=>'Not on your menu: '+x),...c.data.unclear];return p.length?`<ul class="points">${p.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''};
function foundCard(c){const d=c.data,o=c.orderId&&find(c.orderId),t={order:'New order',change:o?'Change to order '+o.no:'Changed order',cancel:o?'Cancel order '+o.no+'?':'Wants to cancel',look:'Needs you to read it'}[c.kind];
 return`<article class="card found"><div class="row apart"><h3>${esc(t)}</h3><span class="small muted" data-t="${+c.lastIn||0}">${mins(+c.lastIn||0)}</span></div><p><b>${esc(c.name||d.name||'Facebook customer')}</b></p><p>${esc(d.summary)}</p>${d.items.length&&c.kind!=='cancel'?`<p>${d.meal?esc(d.meal)+', ':''}${d.type==='delivery'?'delivery'+(d.fee!=null?' '+esc(money(d.fee)):''):'pickup'}</p>`:''}${d.items.length&&c.kind!=='cancel'?`<p><b>${d.items.map(i=>esc(i.qty)+'× '+esc(i.name)).join(', ')}</b></p>`:''}${points(c)}<details><summary>Read the chat</summary>${talk(c.lines)}</details>${replyPart(c.psid)}
<div class="row" style="margin-top:10px">${c.kind==='cancel'&&o?`<button class="hot" data-a="okcancel" data-id="${esc(c.id)}">Cancel order ${esc(o.no)}</button>`:`<button class="hot" data-a="review" data-id="${esc(c.id)}">${c.kind==='look'||c.kind==='cancel'?'Write the order':'Check and save'}</button>`}<button class="text" data-a="ignore" data-id="${esc(c.id)}">Ignore</button></div></article>`}
const replyPart=id=>{const r=replies.find(x=>x.psid===id);return r?`<div class="reply"><b>Reply ready to send</b><div class="say shop" style="justify-self:stretch;max-width:none;margin:6px 0">${esc(r.text)}</div>${r.error?`<p class="owe small">${esc(r.error)}</p>`:''}<div class="row">${canSend?`<button class="line" data-a="rnow" data-id="${esc(id)}">Send reply</button>`:`<button class="line" data-a="rcopy" data-id="${esc(id)}">Copy reply</button>`}<button class="text" data-a="redit" data-id="${esc(id)}">Edit</button><button class="text" data-a="rskip" data-id="${esc(id)}">Don't send</button></div></div>`:''};
function drawCheck(){const alone=replies.filter(r=>!check.some(c=>c.psid===r.psid));
 paint($('check'),(check.length?`<h2>To check ${check.length}</h2>`+check.map(foundCard).join(''):'')+(alone.length?`<h2>Replies ${alone.length}</h2>`+alone.map(r=>`<article class="card"><div class="row apart"><b>${esc(r.name||'Facebook customer')}</b><span class="small muted" data-t="${+r.lastIn||0}">${mins(+r.lastIn||0)}</span></div><details><summary>Read the chat</summary>${talk(r.lines)}</details>${replyPart(r.psid)}</article>`).join(''):''))}

/* what is on offer today */
const HOW={both:'pickup or delivery',pickup:'pickup only',delivery:'delivery only'};
function drawToday(){if(!plan)return;const line=m=>`<div><b>${esc(m.name)}:</b> ${m.on?HOW[m.how]+(m.until?', order by '+esc(dueText(m.until)):'')+(m.items?`, ${m.items.filter(i=>menu.some(x=>x.id===i&&x.on!==false)).length} items`:''):'not taking orders'}</div>`;
 paint($('todaybox'),plan.set?`<div class="card row apart"><div>${plan.meals.map(line).join('')}</div><button class="line" data-a="today">Change today</button></div>`:`<div class="card found"><h3>Are you taking orders today?</h3><p style="margin:6px 0 12px">Choose lunch, dinner or both. Until you do, the bot won't offer customers any food.</p><button class="hot" data-a="today">Set up today</button></div>`)}
function drawMeals(){const f=document.activeElement?.dataset,k=f&&[f.a,f.id,f.v].join();
 $('meals').innerHTML=tp.meals.map((m,i)=>`<fieldset class="meal"><legend>${esc(m.name)}</legend><div class="seg" style="border:1.5px solid var(--line)">${[['1','Taking orders'],['','Not today']].map(([v,t])=>`<button data-a="ton" data-id="${i}" data-v="${v}" aria-pressed="${!!v===m.on}">${t}</button>`).join('')}</div>${m.on?`<div class="two" style="margin-top:10px"><label>How<select data-meal="${i}" data-f="how">${[['both','Pickup or delivery'],['pickup','Pickup only'],['delivery','Delivery only']].map(([v,t])=>`<option value="${v}"${v===m.how?' selected':''}>${t}</option>`).join('')}</select></label><label>Order by<input type="time" data-meal="${i}" data-f="until" value="${esc(m.until)}"></label></div><div class="chips" style="margin-top:10px">${menu.map(x=>{const on=x.on!==false&&(!m.items||m.items.includes(x.id));return`<button data-a="titem" data-id="${i}" data-v="${esc(x.id)}" aria-pressed="${on}"${x.on===false?' disabled':''}>${esc(x.name)}${x.on===false?', sold out':''}</button>`}).join('')||'<p class="small">Add your menu in Setup first.</p>'}</div>`:''}</fieldset>`).join('');
 if(k)[...$('meals').querySelectorAll('button')].find(b=>[b.dataset.a,b.dataset.id,b.dataset.v].join()===k)?.focus({preventScroll:true})}
async function sendReply(id,text){const r=replies.find(x=>x.psid===id);if(!r)return;try{await api('send','POST',{psid:id,at:r.at,text});toast('Reply sent.')}catch(e){toast(why(e))}replies=replies.filter(x=>x.psid!==id);stamp++;drawAll();load()}
function drawChats(){const b=$('chatbox');
 if(chatOpen)return paint(b,`<div class="row apart"><button data-a="chatback">All chats</button><button class="text" data-a="chatdel">Delete chat</button></div><div class="card" style="margin-top:14px"><h2>${esc(chatOpen.name||'Facebook customer')}</h2>${chatOpen.lines?talk(chatOpen.lines):'<p>Loading…</p>'}</div>`);
 paint(b,!chatRows?'<p class="muted">Loading chats…</p>':chatRows.length?`<div class="card"><h3>Facebook chats</h3><div class="list">${chatRows.map(c=>`<div><button class="wide" data-a="chat" data-id="${esc(c.psid)}"><b>${esc(c.name||'Facebook customer')}</b><div class="small muted">${esc(String(c.last||'').slice(0,90))}</div></button><div class="small" style="text-align:end;white-space:nowrap">${mins(c.ts)}<br><b>${c.waiting?'To check':c.stuck?'AI failed, read it':c.unread?'Being read':c.orders?c.orders+(c.orders===1?' order':' orders'):''}</b></div></div>`).join('')}</div></div>`:'<div class="empty"><h2>No chats yet</h2><p>Once Facebook is connected in Setup, each new message to your Page shows up here.</p></div>')}
const loadChats=()=>api('chats').then(r=>{chatRows=r;drawChats()},e=>toast(why(e)));

/* board */
const mins=t=>{const m=Math.max(0,Math.floor((Date.now()-t)/6e4));return m<60?m+' min':m<1440?Math.floor(m/60)+' h '+m%60+' min':Math.floor(m/1440)+(m<2880?' day':' days')};
function ticket(o){const n=next(o),tel=String(o.phone||'').replace(/[^\d+]/g,'');
 return`<article class="ticket"><div class="row apart"><span class="no">${esc(o.no)}</span><span class="row"><span class="small muted" data-t="${+o.at||0}">${mins(+o.at||0)}</span>${o.psid?'<span class="tag">Facebook</span>':''}<span class="tag ${o.type==='delivery'?'delivery':''}">${o.type==='delivery'?'Delivery':'Pickup'}</span></span></div>
<ul>${items(o).map(l=>`<li><b>${esc(l.qty)}×</b><span>${esc(l.name)}</span></li>`).join('')}</ul>
<div class="who">${o.meal||o.due?`<div><b>${esc([o.meal,o.due&&(o.meal?'needed':'Needed')+' by '+dueText(o.due)].filter(Boolean).join(', '))}</b></div>`:''}${o.name?`<div>${esc(o.name)}</div>`:''}${tel?`<div><a href="tel:${esc(tel)}">${esc(o.phone)}</a></div>`:''}${o.address?`<div>${esc(o.address.replace(/\s*https?:\S+/g,''))} <a href="${esc(/https:\/\/maps\.google\.com\/\?q=[-\d.,]+/.exec(o.address)?.[0]||'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(o.address))}" target="_blank" rel="noopener">Open map</a></div>`:''}${o.note?`<div><b>Note:</b> ${esc(o.note)}</div>`:''}</div>
<div class="row apart"><b>${esc(money(o.total))}</b>${o.paid?`<span>Paid, ${esc((PAY[o.pay]||'Cash').toLowerCase())}</span>`:`<span class="owe">Not paid</span>`}</div>
<div class="row" style="margin-top:8px">${n?`<button class="hot go" data-a="next" data-id="${esc(o.id)}">${n[1]}</button>`:''}${o.paid?'':`<button class="line${n?'':' go'}" data-a="askpay" data-id="${esc(o.id)}">Take payment</button>`}</div>
<div class="row"><button class="text" data-a="edit" data-id="${esc(o.id)}">Edit</button>${o.psid?`<button class="text" data-a="chat" data-id="${esc(o.psid)}">Chat</button>`:''}${o.open?`<button class="text" data-a="cancel" data-id="${esc(o.id)}">Cancel order</button>`:`<button class="text" data-a="reopen" data-id="${esc(o.id)}">Reopen</button>`}</div></article>`}
function drawBoard(){
 const l=live(),c=t=>l.filter(o=>o.type===t).length;
 paint($('filter'),[['all','All '+l.length],['stand','Pickup '+c('stand')],['delivery','Delivery '+c('delivery')]].map(([v,t])=>`<button data-a="filter" data-v="${v}" aria-pressed="${v===filter}">${t}</button>`).join(''));
 drawToday();drawCheck();$('count').textContent=ordersReady?[check.length&&check.length+' to check',replies.length&&!check.length&&replies.length+(replies.length===1?' reply':' replies'),l.length&&l.length+' to finish'].filter(Boolean).join(', ')||'All done':'';
 const s=$('find').value.trim().toLowerCase(),ok=o=>(filter==='all'||o.type===filter)&&(!s||String(o.no)===s||[o.name,o.phone,o.address].some(x=>String(x||'').toLowerCase().includes(s)));
 const g=(t,a,wrap)=>a.length?wrap?`<details class="group"${s?' open':''}><summary><h2>${t} ${a.length}</h2></summary><div class="tickets">${a.map(ticket).join('')}</div></details>`:`<div class="group"><h2>${t} ${a.length}</h2><div class="tickets">${a.map(ticket).join('')}</div></div>`:'';
 const rest=all().filter(o=>o.status==='done').sort((a,b)=>b.at-a.at).filter(ok),cur=l.filter(ok);
 const h=['ready','out','new','cooking'].map(k=>g(ST[k],cur.filter(o=>o.status===k))).join('')+g('Done but not paid',rest.filter(o=>o.owed))+g('Finished today',rest.filter(o=>!o.owed&&o.day===today),true);
 const was=$('board').querySelector('details')?.open;
 paint($('board'),h||(!ordersReady?'<p class="muted">Loading orders…</p>':s||filter!=='all'?'<div class="empty"><h2>Nothing matches</h2><p>Try another number, name or phone.</p></div>':'<div class="empty"><h2>No orders waiting</h2><p>Each order you save appears here as a ticket with its own number. Move it along as you cook, hand over and get paid.</p></div>'));
 if(was){const d=$('board').querySelector('details');if(d)d.open=true}}

/* day */
const dayOrders=()=>all().filter(o=>o.day===shown).sort((a,b)=>a.at-b.at);
const sold=os=>{const m={};for(const o of os)for(const l of items(o))m[l.name]=(m[l.name]||0)+(+l.qty||0);return Object.entries(m).sort((a,b)=>b[1]-a[1])};
const tot=os=>os.reduce((a,o)=>a+(+o.total||0),0);
function drawDay(){
 $('dayname').textContent=shown===today?'Today':toDate(shown).toLocaleDateString([],{weekday:'short',day:'numeric',month:'short'});$('nextday').disabled=shown>=today;
 const os=dayOrders(),ok=os.filter(o=>o.status!=='cancelled'),del=ok.filter(o=>o.type==='delivery'),st=ok.filter(o=>o.type!=='delivery'),owe=ok.filter(o=>!o.paid),best=sold(ok).slice(0,8),mx=Math.max(1,tot(st),tot(del)),top=best[0]?.[1]||1;
 const fig=(n,t,c='')=>`<div class="${c}"><div class="big">${esc(n)}</div><div class="small muted" style="font-size:14px">${t}</div></div>`;
 paint($('stats'),ok.length?`<div class="card stack"><div class="figs"><div class="lead"><div class="big" style="font-size:inherit">${esc(money(tot(ok)))}</div><div class="small muted">Sales from ${ok.length} ${ok.length===1?'order':'orders'}</div></div>${fig(money(tot(ok)-tot(owe)),'Collected')}${fig(money(tot(owe)),'Still owed')}${Object.entries(PAY).filter(([k])=>ok.some(o=>o.paid&&(o.pay||'cash')===k)).map(([k,t])=>fig(money(tot(ok.filter(o=>o.paid&&(o.pay||'cash')===k))),t)).join('')}</div></div>
<div class="card"><h3>Pickup and delivery sales</h3>${[['Pickup',st],['Delivery',del]].map(([t,a])=>`<div class="barrow" style="grid-template-columns:5em 1fr auto"><span>${t}</span><i style="width:${tot(a)/mx*100}%"></i><b>${esc(money(tot(a)))}</b></div>`).join('')}</div>
<div class="card"><h3>Best sellers</h3>${best.map(([n,c])=>`<div class="barrow"><span>${esc(n)}</span><i style="width:${c/top*100}%"></i><b>${c}</b></div>`).join('')}</div>`:`<div class="empty"><h2>No sales ${shown===today?'yet today':'on this day'}</h2><p>Totals, best sellers and money still owed show here once orders are saved.</p></div>`);
 paint($('daylist'),os.map(o=>`<div class="${o.status==='cancelled'?'off':''}"><div><b>${esc(o.no)}</b> at ${esc(clock(o.at))}${o.name?', '+esc(o.name):''}<div class="small muted">${esc(items(o).map(l=>l.qty+' '+l.name).join(', '))}</div></div><div style="text-align:end;white-space:nowrap"><b>${esc(money(o.total))}</b><div class="small ${o.owed?'owe':'muted'}">${o.status==='cancelled'?'Cancelled':o.paid?'Paid':'Not paid'}</div>${o.status==='cancelled'?`<button class="text" data-a="reopen" data-id="${esc(o.id)}">Reopen</button>`:`<button class="text" data-a="edit" data-id="${esc(o.id)}">Edit</button>`}</div></div>`).join('')||'<p class="muted">None.</p>');
 if(sumDay!==shown){$('sumtext').textContent='';sumDay=shown}}
const fetchRange=(a,b)=>api(`orders?from=${a}&to=${b}`);
async function summary(){const day=shown,t=$('sumtext');$('sumgo').disabled=true;t.textContent='Looking at your orders…';let s;try{s=(await api('summary','POST',{day})).text}catch(e){s=why(e)}if(shown===day)t.textContent=s;$('sumgo').disabled=false}
const HEAD=['Date','Time','Order no','Type','Status','Items','Delivery fee','Total','Paid','Payment','Name','Phone','Address','Needed by','Note','Meal'];
const safe=s=>{s=String(s??'').replace(/[\t\r\n]+/g,' ');return/^[=+\-@]/.test(s)?"'"+s:s};
const cells=o=>[o.day,new Date(o.at).toTimeString().slice(0,5),o.no,o.type==='delivery'?'Delivery':'Pickup',ST[o.status]||'',safe(items(o).map(l=>l.qty+' x '+l.name).join('; ')),o.fee||0,o.total||0,o.paid?'Yes':'No',o.paid?PAY[o.pay]||'Cash':'',safe(o.name),/^[\d+\-() ]+$/.test(o.phone||'')?`="${o.phone}"`:safe(o.phone),safe(o.address),o.due||'',safe(o.note),safe(o.meal)];
async function csv(){try{const n=+$('range').value,os=(await fetchRange(addDays(shown,1-n),shown)).sort((a,b)=>a.at-b.at);if(!os.length)return toast('There are no orders in that period.');
 const u=URL.createObjectURL(new Blob(['\ufeff'+[HEAD,...os.map(cells)].map(r=>r.map(c=>'"'+String(c).replace(/"/g,'""')+'"').join(',')).join('\r\n')],{type:'text/csv'})),l=document.createElement('a');l.href=u;l.download=`orders-${addDays(shown,1-n)}-to-${shown}.csv`;l.click();setTimeout(()=>URL.revokeObjectURL(u),1e4)}catch(e){toast(why(e))}}

/* menu */
const optText=m=>(m.options||[]).map(o=>o.name+(o.price?' +'+o.price:'')).join('\n');
const readOpts=t=>t.split('\n').map(l=>{const m=/^(.*\S)\s*\+\s*([\d.,]+)\s*$/.exec(l);return m?{name:m[1].trim(),price:num(m[2])}:{name:l.trim(),price:0}}).filter(o=>o.name);
const setMenu=l=>{stamp++;menu=l;menuReady=true;drawItems();drawMenu()};
function drawMenu(){paint($('menulist'),menu.map(m=>`<div><div class="${m.on===false?'off':''}"><b>${esc(m.name)}</b><div class="small muted">${esc(money(m.price))}${m.cat?', '+esc(m.cat):''}${m.options?.length?'<br>'+esc(optText(m).replace(/\n/g,', ')):''}</div></div><div class="row" style="justify-content:end"><button class="line" data-a="sold" data-id="${esc(m.id)}">${m.on===false?'Back on sale':'Sold out'}</button><button class="text" data-a="medit" data-id="${esc(m.id)}">Edit</button><button class="text" data-a="mdel" data-id="${esc(m.id)}">Remove</button></div></div>`).join('')||'<p class="muted">'+(menuReady?'Nothing here yet. Add your first item above.':'Loading…')+'</p>')}
function menuMode(m){editItem=m?.id||null;$('mtitle').textContent=m?'Edit '+m.name:'Add a menu item';$('msave').textContent=m?'Save item':'Add item';$('mcancel').hidden=!m}
async function saveItem(){if(!db)return;const name=$('mName').value.trim(),price=num($('mPrice').value),cat=$('mCat').value.trim();if(!name||!price)return toast('Add a name and a price.');const id=editItem;
 try{setMenu(await api(id?'menu/'+encodeURIComponent(id):'menu',id?'PATCH':'POST',{name,price,cat,options:readOpts($('mOpts').value)}));toast(name+' saved.');menuMode();$('mName').value=$('mPrice').value=$('mOpts').value='';$('mName').focus()}catch(e){toast(why(e))}}

function go(v){view=v;document.body.dataset.view=v;for(const b of document.querySelectorAll('nav button'))b.dataset.v===v?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current');if(v==='chats'&&db&&!chatOpen)loadChats();if(v==='menu'&&db)loadSetup()}
function drawAll(){drawBoard();drawDay()}
const act={
 view:v=>go(v),type:v=>{draft.type=v;drawForm()},pay:v=>{draft.pay=v;drawForm()},
 add:(v,id)=>{const m=menu.find(x=>x.id===id),l=draft.lines[id];if(l)l.qty++;else if(m)draft.lines[id]={name:m.name,price:+m.price||0,qty:1};drawForm()},
 less:(v,id)=>{const l=draft.lines[id];if(l&&--l.qty<1)delete draft.lines[id];drawForm()},
 custom:()=>{const n=$('cName').value.trim(),p=num($('cPrice').value);if(!n||!p)return toast('Add a name and a price.');draft.lines['c'+Date.now()]={name:n,price:p,qty:1};$('cName').value=$('cPrice').value='';drawForm()},
 clear:()=>{const old=draft;reset();toast('Order cleared.',()=>{draft=old;drawForm(true)})},stopedit:()=>{reset();go('orders')},
 review:(v,id)=>{const c=check.find(x=>x.id===id),o=c?.orderId&&find(c.orderId);if(!c)return;draft=blank();
  if(c.kind==='change'&&o){edit(o);draft.lines=Object.fromEntries(c.data.items.map(i=>[i.id,{name:i.name,price:items(o).find(x=>x.id===i.id)?.price??i.price,qty:i.qty}]));for(const k of['type','meal','name','phone','address','due','note'])if(c.data[k])draft[k]=c.data[k];if(c.data.fee!=null)draft.fee=c.data.fee}
  else{fill(c.data);draft.name||=c.name||''}
  draft.chat=c;drawForm(true);go('new');$('new').scrollTop=0},
 ignore:async(v,id)=>{const c=check.find(x=>x.id===id);if(!c)return;try{await api('ignore','POST',{id,ver:c.ver});check=check.filter(x=>x.id!==id);stamp++;drawAll();toast('Ignored. The chat is still under Chats.')}catch(e){toast(why(e));load()}},
 okcancel:async(v,id)=>{const c=check.find(x=>x.id===id),o=c&&find(c.orderId);if(!o)return;try{await patch(o,{status:'cancelled',chat:{id,ver:c.ver}});check=check.filter(x=>x.id!==id);drawAll();toast(`Order ${o.no} cancelled.`);load()}catch(e){toast(why(e));load()}},
 chat:(v,id)=>{const c=chatRows?.find(x=>x.psid===id);chatOpen={psid:id,name:c?.name||all().find(o=>o.psid===id)?.name};go('chats');drawChats();$('chats').scrollTop=0;api('chats/'+encodeURIComponent(id)).then(l=>{if(chatOpen?.psid===id){chatOpen.lines=l;drawChats()}},e=>toast(why(e)))},
 chatback:()=>{chatOpen=null;drawChats();loadChats()},
 chatdel:()=>{const c=chatOpen;$('paytitle').textContent='Delete this chat?';$('paybtns').innerHTML='<p>Its messages are removed for good. Saved orders stay.</p><button class="hot" style="width:100%" data-a="chatgone">Delete chat</button><button class="line" style="width:100%" data-a="nopay">Keep it</button>';$('pay').showModal()},
 chatgone:()=>{$('pay').close();const c=chatOpen;if(c)api('chats/'+encodeURIComponent(c.psid),'DELETE').then(()=>{chatOpen=null;check=check.filter(x=>x.psid!==c.psid);drawAll();drawChats();loadChats();toast('Chat deleted.')},e=>toast(why(e)))},
 copyval:v=>clip($(v).value),copyscript:()=>setup&&clip(setup.script),signout:()=>api('logout','POST',{}).then(()=>location.reload(),e=>toast(why(e))),ai:readMessage,sum:summary,csv,
 filter:v=>{filter=v;drawBoard()},
 next:(v,id)=>{const o=find(id),n=o&&next(o);if(n)change(o,flags(n[0],!!o.paid),`Order ${o.no}: ${ST[n[0]].toLowerCase()}`+(n[0]==='done'&&!o.paid?', not paid yet.':'.'))},
 cancel:(v,id)=>{const o=find(id);if(o)change(o,flags('cancelled',!!o.paid),`Order ${o.no} cancelled.`)},
 reopen:(v,id)=>{const o=find(id);if(o)change(o,flags('ready',!!o.paid),`Order ${o.no} is back under Ready.`)},
 edit:(v,id)=>{const o=find(id);if(o)edit(o)},
 askpay:(v,id)=>{const o=find(id);if(!o)return;payFor=id;$('paytitle').textContent=`Order ${o.no}: ${money(o.total)}`;$('paybtns').innerHTML=Object.entries(PAY).map(([k,t])=>`<button class="hot" style="width:100%" data-a="took" data-v="${k}">${t}</button>`).join('')+'<button class="line" style="width:100%" data-a="nopay">Not yet</button>';$('pay').showModal()},
 nopay:()=>$('pay').close(),took:v=>{$('pay').close();const o=find(payFor);if(o)change(o,{paid:true,owed:false,pay:v},`Order ${o.no} paid.`)},
 shift:v=>{const d=addDays(shown,+v);if(d<=today){shown=d;drawDay();load()}},
 copy:()=>{const os=dayOrders();if(!os.length)return toast('There are no orders on this day.');navigator.clipboard.writeText([HEAD,...os.map(cells)].map(r=>r.join('\t')).join('\n')).then(()=>toast(`${os.length} ${os.length===1?'order':'orders'} copied. Paste into your sheet.`),()=>toast("Copying isn't allowed here. Use Download file."))},
 sold:(v,id)=>{const m=menu.find(x=>x.id===id);if(m&&db)api('menu/'+encodeURIComponent(id),'PATCH',{on:m.on===false}).then(setMenu).catch(e=>toast(why(e)))},
 medit:(v,id)=>{const m=menu.find(x=>x.id===id);if(!m)return;menuMode(m);$('mName').value=m.name;$('mPrice').value=m.price;$('mCat').value=m.cat||'';$('mOpts').value=optText(m);$('menu').scrollTop=0;$('mName').focus()},
 mdel:(v,id)=>{const m=menu.find(x=>x.id===id);if(!m||!db)return;api('menu/'+encodeURIComponent(id),'DELETE').then(l=>{setMenu(l);if(editItem===id)menuMode();toast(m.name+' removed.',()=>api('menu','POST',m).then(setMenu).catch(e=>toast(why(e))))},e=>toast(why(e)))},
 mcancel:()=>{menuMode();$('mName').value=$('mPrice').value=$('mCat').value=$('mOpts').value=''},
 meal:v=>{draft.meal=draft.meal===v?'':v;drawForm()},
 opts:(v,id)=>{const m=menu.find(x=>x.id===id);if(!m)return;$('paytitle').textContent=m.name;$('paybtns').innerHTML=m.options.map((o,i)=>`<label class="pick"><input type="checkbox" value="${i}"> ${esc(o.name)}${o.price?' +'+esc(money(o.price)):''}</label>`).join('')+`<button class="hot" style="width:100%" data-a="withopts" data-id="${esc(id)}">Add to order</button><button class="line" style="width:100%" data-a="nopay">Close</button>`;$('pay').showModal()},
 withopts:(v,id)=>{const m=menu.find(x=>x.id===id),o=[...$('paybtns').querySelectorAll(':checked')].map(c=>m.options[+c.value]);$('pay').close();if(!o.length)return act.add('',id);const k=[id,...o.map(x=>x.name)].join('|');if(draft.lines[k])draft.lines[k].qty++;else draft.lines[k]={name:`${m.name} (${o.map(x=>x.name).join(', ')})`,price:Math.round((+m.price+o.reduce((a,x)=>a+x.price,0))*100)/100,qty:1};drawForm()},
 fare:async()=>{const a=$('address').value.trim(),t=$('faremsg');if(!a)return $('address').focus(),toast('Write the address first.');$('farego').disabled=true;t.textContent='Looking at the map…';
  try{const p=await api('distance','POST',{address:a}),km=p.km!=null?`About ${p.km.toFixed(1)} km${p.guess?' (estimate)':''}. `:'';t.textContent=km+({off:'Add your shop location in Setup first.',none:'Write the address first.',unclear:"That place wasn't found for sure. Paste a Google Maps link in the address.",far:'That is outside your delivery area.',ok:p.fee==null?'Add your delivery prices in Setup.':'Fee filled in.'}[p.state]);if(p.fee!=null){draft.fee=p.fee;$('fee').value=p.fee;drawForm()}}catch(e){t.textContent=why(e)}$('farego').disabled=false},
 today:()=>{tp=JSON.parse(JSON.stringify(plan));$('tNote').value=tp.note||'';$('tNew').value='';drawMeals();$('today').showModal()},
 tclose:()=>$('today').close(),ton:(v,i)=>{tp.meals[i].on=!!v;drawMeals()},
 titem:(v,i)=>{const m=tp.meals[i],l=new Set(m.items||menu.map(x=>x.id));l.has(v)?l.delete(v):l.add(v);m.items=menu.every(x=>l.has(x.id))?null:[...l];drawMeals()},
 tadd:()=>{const n=$('tNew').value.trim();if(!n)return $('tNew').focus();if(tp.meals.some(m=>m.name.toLowerCase()===n.toLowerCase()))return toast(n+' is already there.');tp.meals.push({id:'m'+Date.now(),name:n,on:true,how:'both',until:'',items:null});$('tNew').value='';drawMeals()},
 tsave:async()=>{const bad=tp.meals.find(m=>m.on&&m.items&&!m.items.some(i=>menu.some(x=>x.id===i&&x.on!==false)));if(bad)return toast(`Pick at least one item for ${bad.name}.`);tp.note=$('tNote').value.trim();try{plan=await api('today','PUT',tp);stamp++;$('today').close();drawForm();drawAll();toast(plan.meals.some(m=>m.on)?"Today's menu is ready.":'Saved. No orders today.')}catch(e){toast(why(e))}},
 rnow:(v,id)=>sendReply(id,''),rcopy:(v,id)=>{const r=replies.find(x=>x.psid===id);if(r)clip(r.text)},copyreply:()=>clip(lastReply),rclose:()=>$('replybox').close(),
 redit:(v,id)=>{const r=replies.find(x=>x.psid===id);if(!r)return;replyTo={...r};$('rText').value=r.text;$('rgo').textContent=canSend?'Send':'Copy';$('replybox').showModal()},
 rsend:()=>{const t=$('rText').value.trim();if(!t)return;$('replybox').close();if(!canSend)return clip(t);const now=replies.find(x=>x.psid===replyTo.psid);if(!now||now.at!==replyTo.at)return toast('The customer wrote more. Look at the new reply.');sendReply(replyTo.psid,t)},
 rskip:async(v,id)=>{try{await api('skip','POST',{psid:id});replies=replies.filter(x=>x.psid!==id);stamp++;drawAll()}catch(e){toast(why(e))}},
 here:()=>{if(!navigator.geolocation)return toast("This browser can't share its place. Paste a Google Maps link.");toast('Finding this place…');navigator.geolocation.getCurrentPosition(p=>{$('dPlace').value=p.coords.latitude.toFixed(6)+', '+p.coords.longitude.toFixed(6);toast('Found. Now save the delivery prices.')},()=>toast("Couldn't get this place. Allow location, or paste a Google Maps link."),{enableHighAccuracy:true,timeout:15000})}
};
document.addEventListener('change',e=>{const d=e.target.dataset;if(d?.meal)tp.meals[d.meal][d.f]=e.target.value});
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b&&!b.disabled)act[b.dataset.a]?.(b.dataset.v,b.dataset.id)});
for(const f of FIELDS)$(f).addEventListener('input',()=>{draft[f]=$(f).value;f==='fee'?drawForm():keep()});
$('form').addEventListener('submit',e=>{e.preventDefault();save()});$('form').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT')e.preventDefault()});
$('itemform').addEventListener('submit',e=>{e.preventDefault();saveItem()});
$('setform').addEventListener('input',()=>setTouched=true);
$('setform').addEventListener('submit',e=>{e.preventDefault();if(db)api('shop','PATCH',{name:$('sName').value.trim(),cur:$('sCur').value.trim(),fee:num($('sFee').value)}).then(s=>{setTouched=false;setShop(s);toast('Shop details saved.')},x=>toast(why(x)))});
$('find').addEventListener('input',drawBoard);

const clip=t=>navigator.clipboard.writeText(t).then(()=>toast('Copied.'),()=>toast("Copying isn't allowed here. Select the text and copy it."));
function drawDelivery(d){$('placestate').innerHTML=(d.map?`Your shop is set. <a href="${esc(d.map)}" target="_blank" rel="noopener">See it on the map</a>`:'Not set yet. The bot needs your shop location to work out distances.')+`<br><span class="small">${d.lookup?'Written addresses are looked up on Google Maps.':'Works with map links and pins, and estimates the road distance. To look up written addresses too, add GOOGLE_MAPS_KEY in Netlify.'}</span>`;
 if($('delform').contains(document.activeElement)&&$('bands').children.length)return;if(document.activeElement!==$('dPlace'))$('dPlace').value='';$('bands').innerHTML=Array.from({length:Math.max(5,d.bands.length)},(_,i)=>`<div class="two" style="margin-bottom:8px"><label>Up to km<input inputmode="decimal" value="${esc(d.bands[i]?.km??'')}"></label><label>Price<input inputmode="decimal" value="${esc(d.bands[i]?.fee??'')}"></label></div>`).join('')}
$('delform').addEventListener('submit',async e=>{e.preventDefault();document.activeElement?.blur();const v=[...$('bands').querySelectorAll('input')].map(i=>i.value),bands=[];for(let i=0;i<v.length;i+=2)if(v[i].trim())bands.push({km:num(v[i]),fee:num(v[i+1])});
 try{drawDelivery(await api('delivery','PATCH',{place:$('dPlace').value.trim(),bands}));toast('Delivery prices saved.')}catch(x){toast(why(x))}});
$('replyform').addEventListener('submit',async e=>{e.preventDefault();try{await api('replies','PATCH',{mode:$('rMode').value,lang:$('rLang').value});toast('Saved.')}catch(x){toast(why(x))}});
function loadSetup(){api('setup').then(s=>{setup=s;$('rMode').value=s.replies.mode;$('rLang').value=s.replies.lang;$('sendstate').textContent=s.canSend?'':'To send from here, add PAGE_ACCESS_TOKEN in Netlify. Until then you can copy each reply into Messenger.';drawDelivery(s.delivery);$('ainame').textContent='Chats are read by '+s.ai+'.';$('hook').value=s.webhook;$('verify').value=s.verify;$('privacy').value=s.privacy;if(document.activeElement!==$('sheetUrl'))$('sheetUrl').value=s.sheetUrl;
 $('sheetgo').textContent=s.sheetUrl?'Save and send again':'Connect the sheet';
 $('fbstate').textContent=!s.hasSecret?'Not ready: add META_APP_SECRET in Netlify and deploy again.':s.facebook?'Connected. Last message came in '+new Date(s.facebook).toLocaleString()+'.':'Waiting for the first message from Facebook.'},e=>toast(why(e)))}
$('sheetform').addEventListener('submit',async e=>{e.preventDefault();$('sheetgo').disabled=true;try{const r=await api('setup','PATCH',{sheetUrl:$('sheetUrl').value.trim()});toast(`Connected. ${r.sent} ${r.sent===1?'order':'orders'} sent to the sheet.`);loadSetup()}catch(x){toast(why(x))}$('sheetgo').disabled=false});

/* live data: ask the server every 20 seconds while the page is on screen */
const banner=t=>{$('banner').textContent=t||'';$('banner').hidden=!t};
function gate(on){db=!on;$('login').hidden=!on;document.body.toggleAttribute('data-gate',on);if(on)$('password').focus()}
function setShop(s){shop={name:'',cur:'',fee:0,...s};$('shop').textContent=shop.name||'Food order board';if(!setTouched){$('sName').value=shop.name;$('sCur').value=shop.cur;$('sFee').value=shop.fee||''}if(draft.fee==null&&document.activeElement!==$('fee'))$('fee').value=shop.fee||'';drawForm();drawAll();drawMenu()}
let loading=false,again=false;
async function load(){
 if(loading)return void(again=true);loading=true;const seen=stamp,day=shown;
 try{const s=await api(`state?today=${today}&day=${day}`);
  if(seen!==stamp||day!==shown)again=true; // something changed here meanwhile, so this answer is old
  else{if(!db)gate(false);book=new Map(s.orders.map(o=>[o.id,o]));const old=check.length;check=s.check;menu=s.menu;plan=s.plan;replies=s.replies;canSend=s.canSend;menuReady=ordersReady=true;banner();setShop(s.shop);if(check.length>old&&old+1&&view!=='orders')toast('A new Facebook order is waiting to be checked.')}
 }catch(e){if(db)banner(why(e)+' What you see may be out of date.')}
 loading=false;if(again){again=false;load()}}
$('login').firstElementChild.addEventListener('submit',async e=>{e.preventDefault();$('loginmsg').textContent='';try{await api('login','POST',{password:$('password').value,tz:Intl.DateTimeFormat().resolvedOptions().timeZone});$('password').value='';await load();go(view)}catch(x){$('loginmsg').textContent=why(x)}});
try{draft={...blank(),...JSON.parse(localStorage.getItem('foodDraft')||'null')};if(draft.edit||draft.chat)draft=blank()}catch{}
$('aibox').hidden=$('sumcard').hidden=$('dl').hidden=false;
go('orders');drawForm(true);drawAll();drawMenu();load();
setInterval(()=>{if(document.hidden)return;for(const e of document.querySelectorAll('[data-t]'))e.textContent=mins(+e.dataset.t);const t=dayOf(new Date());if(t!==today){if(shown===today)shown=t;today=t}if(db){load();if(view==='chats'&&!chatOpen)loadChats()}},20000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&db)load()});
}
