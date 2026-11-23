const Q=["Quarter","Half","Full"],NE=["Veg","Egg","Chicken","Beef"],O4=["Option 1","Option 2","Option 3","Option 4"];
/* Item format: [name, price or [prices], [labels for each price]] */
const MENU=[
{c:"Breads",i:[["Porotta",15],["Wheat porotta",18],["Chapathi",12],["Rumali",18],["Appam",12],["Neypathal",12],["Puttu",12],["Kappa",40]]},
{c:"Curry",i:[["Chicken curry",80],["Beef curry",100],["Chicken parts",60]]},
{c:"Chinese",i:[["Chicken chilly",[120,220,420],Q],["Chicken dry fry",[110,200,400],Q],["Beef fry",[140,280,520],Q],["Noodles",[130,140,170,190],NE],["Fried rice",[130,140,170,190],NE]]},
{c:"Arabic dishes & shawarma",i:[["Rumali roll",80],["Rumali cheese roll",100],["Rumali peri roll",100],["Rumali kanthari roll",100],["Rumali full meat roll",140],["Kuboos roll",70],["Rumali plate",120],["Rumali peri plate",140],["Rumali cheese plate",140],["Rumali kanthari plate",140],["Rumali full meat plate",180],["Shawayi",[120,240,480],Q],["Alfaham",[120,240,480],Q],["Alfaham peri",[140,280,540],Q],["Alfaham cheese",[160,320,640],Q],["Alfaham honey",[140,280,540],Q],["Alfaham kanthari",[140,280,540],Q]]},
{c:"Appam polichath",i:[["Alfaham",[180,200,220,240],O4],["Peri",[200,220,240,260],O4],["Honey",[200,220,240,260],O4],["Cheese",[220,240,260,280],O4],["Shawayi",[180,200,220,240],O4]]},
{c:"Mandhi",i:[["Alfaham mandhi",[190,380,760],Q],["Honey mandhi",[210,420,840],Q],["Peri mandhi",[210,420,840],Q],["Cheese mandhi",[230,460,920],Q],["Shawayi mandhi",[190,380,760],Q],["Mandhi rice",90]]},
{c:"Hot drinks",i:[["Tea",12],["Coffee",20],["Horlicks",20],["Boost",20],["Lime tea",20]]}
];
const LINES={};
MENU.forEach((g,gi)=>g.i.forEach((x,xi)=>[].concat(x[1]).forEach((p,k)=>{LINES[gi+"."+xi+"."+k]={n:x[0]+(x[2]?" ("+x[2][k]+")":""),l:x[2]?x[2][k]:"",p}})));
const FEE=30,STEPS=["new","preparing","ready","way","done"];
const LBL={new:"Received",preparing:"Being prepared",ready:"Ready for pickup",way:"On the way",done:"Delivered"};
const NEXT={new:["preparing","Accept &amp; start cooking"],preparing:["ready","Mark ready"],ready:["way","Picked up – on the way"],way:["done","Mark delivered"]};
const $=s=>document.querySelector(s);
const esc=t=>String(t).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const inr=n=>"₹"+n.toLocaleString("en-IN");
let cart={},loc=null,db=null,uid=null,canEdit=false,all={},ready=false;

/* views */
document.querySelectorAll("nav button").forEach(b=>b.onclick=()=>show(b.dataset.v));
function show(v){
  document.querySelectorAll("nav button").forEach(b=>b.setAttribute("aria-selected",b.dataset.v===v));
  ["order","mine","rider"].forEach(s=>$("#"+s).hidden=s!==v);
  $("#bar").hidden=v!=="order";
}

/* menu + cart */
function drawMenu(){
  $("#menu").innerHTML=MENU.map((g,gi)=>`<h2>${esc(g.c)}</h2>`+g.i.map((x,xi)=>{
    const ks=Object.keys(LINES).filter(k=>k.startsWith(gi+"."+xi+"."));
    return `<div class="item"><b>${esc(x[0])}</b><div class="vs">${ks.map(k=>{const L=LINES[k],q=cart[k]||0;
      return `<div class="v"><span>${L.l?esc(L.l)+" ":""}${inr(L.p)}</span>${q?`<span class="qty"><button aria-label="Remove one ${esc(L.n)}" data-m="${k}" data-d="-1">−</button><span aria-live="polite">${q}</span><button aria-label="Add one ${esc(L.n)}" data-m="${k}" data-d="1">+</button></span>`:`<button class="add" aria-label="Add ${esc(L.n)}" data-m="${k}" data-d="1">Add</button>`}</div>`}).join("")}</div></div>`}).join("")).join("");
  $("#menu").querySelectorAll("button").forEach(b=>b.onclick=()=>{const k=b.dataset.m;cart[k]=Math.max(0,(cart[k]||0)+ +b.dataset.d);if(!cart[k])delete cart[k];drawMenu();});
  const n=Object.values(cart).reduce((a,b)=>a+b,0);
  const sub=Object.entries(cart).reduce((a,[k,q])=>a+q*LINES[k].p,0);
  $("#cnt").textContent=n?`${n} item${n>1?"s":""} + ${inr(FEE)} delivery`:"Cart is empty";
  $("#tot").textContent=inr(n?sub+FEE:0);
  $("#place").disabled=!n;
}

/* location */
$("#gl").onclick=()=>{
  const m=$("#lm");
  if(!navigator.geolocation){m.className="note err";m.textContent="Location isn’t available here. Type your address instead.";return}
  m.className="note";m.textContent="Finding you…";
  navigator.geolocation.getCurrentPosition(p=>{
    loc={lat:+p.coords.latitude.toFixed(6),lng:+p.coords.longitude.toFixed(6),acc:Math.round(p.coords.accuracy)};
    m.className="note ok";m.textContent=`Location shared (accurate to about ${loc.acc} m). You can still add landmarks above.`;
  },e=>{loc=null;m.className="note err";m.textContent=e.code===1?"Location permission was denied. Allow it in your browser, or type your address.":"Couldn’t get your location. Type your address instead."},
  {enableHighAccuracy:true,timeout:15000,maximumAge:30000});
};

/* place order */
$("#place").onclick=async()=>{
  const pm=$("#pm");pm.className="note";
  const name=$("#nm").value.trim(),phone=$("#ph").value.trim(),address=$("#ad").value.trim();
  if(!db||!uid){pm.className="note err";pm.textContent="Ordering isn’t connected. Open this page while signed in to Claude.";return}
  if(!name||!phone){pm.className="note err";pm.textContent="Add your name and phone so the rider can reach you.";return}
  if(!address&&!loc){pm.className="note err";pm.textContent="Share your location or type your address.";return}
  const items=Object.entries(cart).map(([k,q])=>({n:LINES[k].n,q,p:LINES[k].p}));
  const total=items.reduce((a,i)=>a+i.q*i.p,0)+FEE;
  $("#place").disabled=true;
  try{
    const ref=db.doc("orders/"+uid),s=await ref.get();
    const cur=(s.exists&&s.data().orders)||{};
    const id="o"+Date.now().toString(36);
    const o={id,items,total,name,phone,address,note:$("#nt").value.trim(),loc,status:"new",at:Date.now()};
    await ref.set({orders:{...JSON.parse(JSON.stringify(cur)),[id]:o}});
    cart={};drawMenu();pm.className="note ok";pm.textContent="Order placed. Track it in My orders.";show("mine");
  }catch(e){pm.className="note err";pm.textContent="Couldn’t place the order. Check your connection and try again.";$("#place").disabled=false}
};

/* status */
function stepsBar(s){const i=STEPS.indexOf(s);return `<div class="steps" aria-hidden="true">${STEPS.map((_,k)=>`<i class="${k<=i?"on":""}"></i>`).join("")}</div>`}
function when(t){return new Date(t).toLocaleString("en-IN",{day:"numeric",month:"short",hour:"numeric",minute:"2-digit"})}
function itemsHtml(o){return `<ul>${o.items.map(i=>`<li>${i.q} × ${esc(i.n)}</li>`).join("")}</ul>`}

function drawMine(){
  const list=Object.values(all[uid]||{}).sort((a,b)=>b.at-a.at);
  $("#mineList").innerHTML=list.length?list.map(o=>`<div class="card"><div class="top"><h3>Order ${esc(o.id.slice(-4).toUpperCase())}</h3><span class="badge ${o.status==="done"?"done":""}">${LBL[o.status]}</span></div>
  ${stepsBar(o.status)}${itemsHtml(o)}<div class="sum t"><span>${when(o.at)}</span><span>${inr(o.total)}</span></div>
  <p class="note">${o.status==="way"?"Your rider is on the way. Keep your phone nearby.":esc(o.address||"Location shared")}</p></div>`).join(""):`<p class="empty">No orders yet. Pick something from the menu.</p>`;
}

function mapLink(o){return o.loc?`https://www.google.com/maps/dir/?api=1&destination=${o.loc.lat},${o.loc.lng}`:`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(o.address)}`}
function drawRider(){
  const list=[];
  Object.entries(all).forEach(([c,m])=>Object.values(m).forEach(o=>{if(o.status!=="done")list.push({c,o})}));
  list.sort((a,b)=>a.o.at-b.o.at);
  $("#riderList").innerHTML=list.length?list.map(({c,o})=>{const nx=NEXT[o.status];return `<div class="card"><div class="top"><h3>${esc(o.name)}</h3><span class="badge">${LBL[o.status]}</span></div>
  ${stepsBar(o.status)}${itemsHtml(o)}
  <p style="margin:6px 0"><b>${esc(o.address||"No written address")}</b></p>
  ${o.note?`<p class="note">Note: ${esc(o.note)}</p>`:""}
  <p class="note ${o.loc?"ok":""}">${o.loc?`Live location shared (±${o.loc.acc} m)`:"No location shared. Use the address."} · ${inr(o.total)} to collect</p>
  <div class="acts"><a class="btn alt" href="${mapLink(o)}" target="_blank" rel="noopener">Navigate</a><a class="btn alt" href="tel:${esc(o.phone)}">Call ${esc(o.phone)}</a>
  ${nx?`<button class="btn" data-c="${esc(c)}" data-o="${esc(o.id)}" data-s="${nx[0]}">${nx[1]}</button>`:""}</div></div>`}).join(""):`<p class="empty">No active deliveries. New orders appear here instantly.</p>`;
  $("#riderList").querySelectorAll("button[data-o]").forEach(b=>b.onclick=async()=>{
    b.disabled=true;
    try{
      const ref=db.doc("orders/"+b.dataset.c),s=await ref.get();
      const m=JSON.parse(JSON.stringify(s.data().orders));
      m[b.dataset.o].status=b.dataset.s;await ref.set({orders:m});
    }catch(e){b.disabled=false;b.textContent="Couldn’t update. Tap to retry"}
  });
}

function onData(snap){
  all={};
  if(snap.docs)snap.docs.forEach(d=>all[d.id]=(d.data()||{}).orders||{});
  else if(snap.exists)all[uid]=snap.data().orders||{};
  drawMine();if(canEdit)drawRider();
}

drawMenu();drawMine();
(async()=>{
  try{
    if(!window.claude)throw 0;
    const u=await claude.use("user");
    if(u){uid=await u.id();canEdit=await u.canEdit()}
    const d=await claude.use("db");
    if(d&&uid){
      db=d;
      if(canEdit){$("nav button[data-v=rider]").hidden=false;drawRider();db.collection("orders").onSnapshot(onData,()=>{})}
      else db.doc("orders/"+uid).onSnapshot(onData,()=>{});
    }
  }catch(e){}
  if(!db){$("#pm").className="note err";$("#pm").textContent="Sign in to Claude to place orders."}
})();
