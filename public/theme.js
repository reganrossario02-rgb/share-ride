(()=>{
const A=k=>`<svg class="ic" viewBox="0 0 24 24"><path d="${k}"/></svg>`,arrow=A('M5 12h14M13 6l6 6-6 6');
const sky=`<svg class="sky" viewBox="0 0 800 260" preserveAspectRatio="xMaxYMid slice" aria-hidden="true"><path fill="#1c1a2a" d="M0 130h60V90h30v40h40V70h36v60h30V95h50v35h30V55h34v75h40V85h44v45h36V40h28v90h50V75h40v55h36V60h44v70h52V95h60v40H0z"/><path fill="none" stroke="#ffc21a" stroke-width="3" d="M330 260C200 180 260 140 560 130M800 215C520 185 450 150 560 130"/><path fill="none" stroke="#ffc21a" stroke-opacity=".2" stroke-width="14" d="M330 260C200 180 260 140 560 130"/><use href="#car" x="520" y="95" width="240" height="120"/></svg>`;
function paint(){
 const n=$('n');
 if(!n.querySelector('.sx'))n.insertAdjacentHTML('beforeend',`<div class="sx promo2"><svg viewBox="0 0 120 60"><use href="#car"/></svg><b>Ride Together.<br><em>Go Further.</em></b><button data-go="post">Post a ride ${arrow}</button></div><div class="sx foot"><button data-go="me">Settings</button><button data-out>Log out</button></div>`);
 n.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go));
 n.querySelector('[data-out]').onclick=async()=>{await api('/api/logout',{});location.reload()};
 if(tab!='home')return;
 const m=$('m'),old=[...m.children],end=old.findIndex(e=>e.classList.contains('bento'));
 if(m.querySelector('.hero')||end<0)return;
 const extra=old.slice(end+1);
 const recent=[['Coimbatore','Gandhipuram, Tamil Nadu'],['Madurai','Mattuthavani, Tamil Nadu']].map(a=>`<button class="row" onclick="list('${a[0]}')">${ic('clock')}<div><b>${a[0]}</b><small>${a[1]}</small></div>›</button>`).join('');
 const card=(x,a,b,c,t,d)=>`<button class="big" onclick="where()">${scene(x,a,b,c)}<span><b>${t}</b><small>${d}</small></span><i>${arrow}</i></button>`;
 const chip=(t,p,on)=>`<button class="chip${on?' on':''}" onclick="where()">${A(p)}${t}</button>`;
 m.innerHTML=`<header class="hero">${sky}<div class="act"><button class="signin" onclick="login()">Log in</button><button aria-label="Notifications" onclick="bell()">${A('M6 17V11a6 6 0 0112 0v6l2 2H4zM10 21h4')}</button><button aria-label="Account" onclick="go('me')">${ic('me')}</button></div><h1>Share <em>Ride</em></h1><p>Travel smarter. Together.</p></header>${tabs()}
<div class="search">${ic('find')}<b><button onclick="where()">Where to?</button></b><button class="round" aria-label="Search" onclick="where()">${arrow}</button></div>${recent}
<div class="head"><h2>Travel your way</h2><button onclick="where()">View all →</button></div><div class="car">${card('car','#ff9a5a','#6b3fa0',1,'Outstation rides','Share the trip to your home town')}${card('bike','#38b6c9','#23396e',2,'College rides','Bike pool, preview only')}${card('car','#8f7cff','#f2a7d8',3,'Pongal home trips','Travel together this festival')}</div>
<div class="head"><h2>Explore</h2></div><div class="chips">${chip('Daily','M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',1)}${chip('Long trips','M8 4L5 20M16 4l3 16M12 5v3M12 11v3M12 17v3')}${chip('Preview','M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12zM12 10a2 2 0 100 4 2 2 0 000-4z')}${chip('Filter','M4 8h16M4 16h16M9 6v4M15 14v4')}</div>`;
 extra.forEach(e=>m.appendChild(e));
}
let pending=null,saved=[];
const need=f=>{pending=f;login()};
const l0=login;login=s=>{l0(s);$('sb').insertAdjacentHTML('beforeend','<button class="main later" data-later>Not now, keep browsing</button>');$('sb').querySelector('[data-later]').onclick=()=>{pending=null;shut()}};
const e0=enter;enter=()=>{const f=pending;pending=null;e0();paint();if(f)f()};
const b0=book;book=id=>me?b0(id):need(()=>b0(id));
$('sh').onclick=e=>{if(e.target==$('sh'))shut()};
function guest(){
 document.body.classList.toggle('guest',!me);
 const out=$('n').querySelector('[data-out]');
 if(out&&!me){out.textContent='Log in';out.onclick=()=>login()}
}
const g=go;go=async t=>{
 if(!me&&(t==='trips'||t==='me'))return need(()=>go(t));
 await g(t);paint();guest();
 if(!me&&tab==='post'){const b=$('m').querySelector('.main');b.onclick=()=>need(async()=>{const vals=saved;await go('post');$('m').querySelectorAll('input:not(.pp-split),select').forEach((el,i)=>el.value=vals[i])});const h=b.onclick;b.onclick=()=>{saved=[...$('m').querySelectorAll('input:not(.pp-split),select')].map(el=>el.value);h()}}
};
paint();guest();
api('/api/me').then(u=>{if(u){me=u;paint();guest()}});
})();

(()=>{
let clientId,script;
const load=()=>script||=new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.onload=ok;s.onerror=()=>{script=null;s.remove();no()};document.head.appendChild(s)});
const signedIn=async r=>{try{me=await api('/api/google',{credential:r.credential});logged=true;enter();login=()=>{}}catch(e){const er=$('er');if(er)er.textContent=e.message}};
const l1=login;login=async s=>{
 l1(s);
 const later=$('sb').querySelector('[data-later]');if(!later)return;
 later.insertAdjacentHTML('beforebegin','<div class="or">or</div><div id="gbtn">Loading Google sign-in…</div>');
 const box=$('gbtn');
 try{
  clientId??=(await api('/api/config')).googleClientId;
  if(!clientId){box.previousElementSibling.remove();box.remove();return}
  await load();
  if(!box.isConnected)return;
  box.textContent='';
  google.accounts.id.initialize({client_id:clientId,callback:signedIn});
  google.accounts.id.renderButton(box,{theme:'outline',size:'large',shape:'pill',text:'continue_with',width:Math.min(box.clientWidth||300,400)});
 }catch{box.textContent='Could not load Google sign-in'}
};
})();

// Car video on the home banner and the login box
(()=>{
const clip=c=>`<video class="${c}" src="car.mp4" autoplay muted loop playsinline aria-hidden="true"></video>`;
const play=v=>{if(v){v.muted=true;v.play().catch(()=>{})}};
function banner(){const s=$('m').querySelector('.hero .sky');if(!s)return;s.outerHTML=clip('herocar');play($('m').querySelector('.herocar'))}
const g2=go;go=async t=>{await g2(t);banner()};
const l2=login;login=s=>{l2(s);const r=$('sb').querySelector('.road');if(!r)return;r.outerHTML=clip('logincar');play($('sb').querySelector('.logincar'))};
banner();
})();

// Light / dark switch at the top right, remembered on this device
(()=>{
const moon='<svg viewBox="0 0 24 24"><path d="M20 14.5A8.5 8.5 0 019.5 4 8.5 8.5 0 1020 14.5z"/></svg>';
const sun='<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/></svg>';
// light is the default; dark only when the user chooses it
let mode='light';
try{if(localStorage.getItem('theme')==='dark')mode='dark'}catch{}
const b=document.createElement('button');b.id='mode';$('app').appendChild(b);
function set(m){
 mode=m;document.documentElement.dataset.mode=m;
 b.innerHTML=m==='dark'?moon:sun;
 b.setAttribute('aria-label',m==='dark'?'Switch to light theme':'Switch to dark theme');

}
b.onclick=()=>{set(mode==='dark'?'light':'dark');try{localStorage.setItem('theme',mode)}catch{}};
set(mode);
})();

/* New "Where to?" screen */
(() => {
  where = () => {
    sheet(`<div class="wt">
      <button class="pill" onclick="shut()">Back</button>
      <h1>Where to?</h1>
      <input id="f" placeholder="Pickup location">
      <div id="stops"></div>
      <input id="t" placeholder="Drop location">
      <button class="addstop" type="button">+ Add stop</button>
      <input type="date" aria-label="Date">
      <button class="main find">Find rides</button>
    </div>`);
    const box = document.getElementById('sb');
    box.querySelector('.addstop').onclick = () => {
      const stops = document.getElementById('stops');
      if (stops.children.length >= 3) return;
      stops.insertAdjacentHTML('beforeend', '<div class="stop"><input placeholder="Stop"><button type="button" aria-label="Remove stop">&times;</button></div>');
      const row = stops.lastElementChild;
      row.querySelector('button').onclick = () => row.remove();
    };
    box.querySelector('.find').onclick = () => {
      const from = document.getElementById('f'), to = document.getElementById('t');
      if (!from.value.trim()) return from.focus();
      if (!to.value.trim()) return to.focus();
      list(to.value.trim());
    };
  };
})();
