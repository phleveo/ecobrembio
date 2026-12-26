(()=>{
const test=document.getElementById('pushTest'),button=document.getElementById('pushEnable'),status=document.getElementById('pushStatus'),install=document.getElementById('installInfo');
let registration;
const base=(window.ECOBREMBIO_PUSH_URL||'').replace(/\/$/,'');
const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
install.hidden=standalone;
const supported='serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
const say=(message)=>{status.textContent=message};
let busy=false;
const token=()=>{let value=localStorage.getItem('eco-push-token');if(!value){value=Array.from(crypto.getRandomValues(new Uint8Array(24)),x=>x.toString(16).padStart(2,'0')).join('');localStorage.setItem('eco-push-token',value)}return value};
const bytes=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0));
async function api(path,body){let response=await fetch(base+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'});if(!response.ok)throw Error('Servizio non disponibile');return response.json()}
async function refresh(){
 if(!base){say('Notifiche in preparazione: il servizio di invio non è ancora collegato.');button.disabled=true;return}
 if(!supported){say('Per ricevere le notifiche su iPhone, aggiungi EcoBrembio alla schermata Home e riaprila dalla sua icona.');button.disabled=true;return}
 if(Notification.permission==='denied'){say('Notifiche disattivate nelle impostazioni del dispositivo.');button.disabled=true;return}
 if(!registration){say('Caricamento…');button.disabled=true;return}
 let subscription=await registration.pushManager.getSubscription();
 if(subscription&&localStorage.getItem('eco-push-enabled')==='1'){test.hidden=false;button.textContent='Disattiva notifiche';say('Notifiche attive: alle 17:00, solo se domani è prevista una raccolta.')}
 else{test.hidden=true;button.textContent='Attiva notifiche';say('Ricevi un avviso alle 17:00 quando il giorno successivo sono previsti rifiuti da esporre.')}
 button.disabled=false;
}
button.addEventListener('click',async()=>{
 if(busy||button.disabled||!registration||!base)return;
 busy=true;button.disabled=true;
 try{
  // La richiesta di permesso parte direttamente dal tocco sul pulsante.
  let enabled=localStorage.getItem('eco-push-enabled')==='1';
  if(!enabled&&Notification.permission!=='granted'&&await Notification.requestPermission()!=='granted')throw Error('Permesso non concesso.');
  let subscription=await registration.pushManager.getSubscription();
  if(enabled&&subscription){
   await api('/unsubscribe',{endpoint:subscription.endpoint,token:token()});
   await subscription.unsubscribe();localStorage.removeItem('eco-push-enabled');
  }else{
   const {publicKey}=await api('/public-key');
   subscription=subscription||await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes(publicKey)});
   await api('/subscribe',{subscription:subscription.toJSON(),token:token()});
   localStorage.setItem('eco-push-enabled','1');
  }
  await refresh();
 }catch(e){button.disabled=false;say(e.message||'Riprova tra poco.')}
 finally{busy=false}
});
test.addEventListener('click',async()=>{if(test.disabled||!registration||!base)return;test.disabled=true;try{let sub=await registration.pushManager.getSubscription();if(!sub)throw Error('Attiva prima le notifiche.');await api('/test',{endpoint:sub.endpoint,token:token()});say('Notifica di prova inviata. Controlla il telefono!')}catch(e){say('Non siamo riusciti a inviare la prova. Riprova tra un minuto.')}finally{test.disabled=false}});
if('serviceWorker' in navigator){navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(r=>{registration=r;return refresh()}).catch(()=>say('Non è stato possibile avviare il servizio dell’app.'))}
refresh().catch(()=>say('Notifiche non disponibili.'));
})();
