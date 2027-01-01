// Login sheet styled like the design video (light, photo above)
(()=>{
const lock='<svg viewBox="0 0 24 24"><path d="M6 11h12v9H6zM9 11V8a3 3 0 016 0v3"/></svg>';
const eyeIcon='<svg viewBox="0 0 24 24"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const prev=login;
login=signup=>{
  prev(signup);
  const sb=$('sb'),box=sb.firstElementChild,q=s=>sb.querySelector(s),sh=$('sh');
  sh.classList.add('auth');
  sh.classList.remove('done');
  if(!sh.querySelector('.ar-photo'))sh.insertAdjacentHTML('afterbegin','<div class="ar-photo"><img src="login-photo.jpg" alt=""></div>');
  box.insertAdjacentHTML('afterbegin','<div class="ar-top"><b>sharemyride</b></div>');
  q('.logincar,.road')?.remove();
  const h=q('h1');
  h.textContent='Share the road. Split the cost.';
  h.insertAdjacentHTML('beforebegin','<p class="ar-sub">Intercity and local pools</p>');
  const ph=$('ph'),wrap=document.createElement('div');
  wrap.className='ar-phone';
  ph.before(wrap);
  wrap.innerHTML=lock+'<span>+91</span>';
  wrap.appendChild(ph);
  ph.type='tel';
  const pw=$('pw'),pwWrap=document.createElement('div');
  pwWrap.className='ar-pw';
  pw.before(pwWrap);
  pwWrap.append(pw);
  const eye=document.createElement('button');
  eye.type='button';eye.className='ar-eye';eye.setAttribute('aria-label','Show password');eye.innerHTML=eyeIcon;
  eye.onclick=()=>{pw.type=pw.type==='password'?'text':'password'};
  pwWrap.append(eye);
  const [go,swap]=box.querySelectorAll(':scope>.main:not(.later)');
  go.id='ar-go';
  go.innerHTML=`<span>${go.textContent}</span><i></i>`;
  swap.className='ar-link';
  swap.removeAttribute('style');
  (q('#gbtn')||swap).after(swap);
  swap.insertAdjacentHTML('afterend','<p class="ar-note">Your data is protected. No spam calls.</p>');
};
// Spinner, then green tick and sunset, then into the app
auth=async signup=>{
  const b=$('ar-go'),er=$('er'),sh=$('sh');
  if(b.classList.contains('busy'))return;
  if(signup&&!$('a').checked)return er.textContent='Confirm that you are 18 or older.';
  er.textContent='';
  // the super admin ID goes through the admin check, then opens the admin page
  if(!signup && $('ph').value.trim()==='82201'){
    b.classList.add('busy');
    try{
      const r=await fetch('/api/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:'82201',password:$('pw').value}),credentials:'same-origin'});
      if(r.status===404) throw new Error('Admin sign-in is not on the live site yet. Push the latest code.');
      const j=await r.json().catch(()=>({}));
      if(!r.ok) throw new Error(j.error||'Wrong admin ID or password');
      location.href='admin.html';
    }catch(e){b.classList.remove('busy');er.textContent=e.message}
    return;
  }
  b.classList.add('busy');
  try{
    me=await api('/api/'+(signup?'signup':'login'),{name:signup?$('nm').value:'',phone:$('ph').value,password:$('pw').value});
    b.classList.replace('busy','ok');
    b.disabled=true;
    $('sh').classList.add('done');
    setTimeout(()=>{ sh.classList.remove('auth','done'); sh.querySelectorAll('.ar-photo').forEach(p=>p.remove()); enter(); },1500);
  }catch(e){b.classList.remove('busy');er.textContent=e.message}
};
})();
