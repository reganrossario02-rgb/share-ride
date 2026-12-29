// Login box styled like the design video
(()=>{
const lock='<svg viewBox="0 0 24 24"><path d="M6 11h12v9H6zM9 11V8a3 3 0 016 0v3"/></svg>';
const prev=login;
login=signup=>{
  prev(signup);
  const sb=$('sb'),box=sb.firstElementChild,q=s=>sb.querySelector(s);
  $('sh').classList.add('auth');
  $('sh').classList.remove('done');
  box.insertAdjacentHTML('afterbegin','<div class="ar-top"><b>Share Ride</b><button type="button" aria-label="Close">×</button></div>');
  q('.ar-top button').onclick=()=>q('[data-later]').click();
  q('.logincar,.road').outerHTML='<div class="ar-car"><img src="login-car.png" alt=""></div>';
  const h=q('h1');
  h.textContent='Share the road. Split the cost.';
  h.insertAdjacentHTML('beforebegin','<p class="ar-sub">Intercity and local pools</p>');
  const ph=$('ph'),wrap=document.createElement('div');
  wrap.className='ar-phone';
  ph.before(wrap);
  wrap.innerHTML=lock+'<span>+91</span>';
  wrap.appendChild(ph);
  ph.type='tel';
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
  const b=$('ar-go'),er=$('er');
  if(b.classList.contains('busy'))return;
  if(signup&&!$('a').checked)return er.textContent='Confirm that you are 18 or older.';
  er.textContent='';
  b.classList.add('busy');
  try{
    me=await api('/api/'+(signup?'signup':'login'),{name:signup?$('nm').value:'',phone:$('ph').value,password:$('pw').value});
    b.classList.replace('busy','ok');
    b.disabled=true;
    $('sh').classList.add('done');
    setTimeout(enter,1500);
  }catch(e){b.classList.remove('busy');er.textContent=e.message}
};
})();
