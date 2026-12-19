// Paired TBox only. Shared metadata/MODE watch and one short-lived local PLAY.
export const MUSIC_KEY='zapnij-pasy-music-v1';
export const MUSIC_DURATION=60000;
const BASE='http://127.0.0.1:48321';
export const MODE_EVENT_KEY='zapnij-pasy-mode-event-v1';
export function freshModeEvent(v,now){return !!v&&/^[A-Za-z0-9_-]{22}$/.test(v.id)&&['SOLO','PRESENTATION'].includes(v.action)&&Number.isSafeInteger(v.createdAt)&&Number.isSafeInteger(v.expiresAt)&&v.createdAt<=now+1000&&v.createdAt>=now-15000&&v.expiresAt>now&&v.expiresAt<=v.createdAt+15000;}
const secret=value=>typeof value==='string'&&/^[A-Za-z0-9_-]{43}$/.test(value);
export function validMusic(value){return value?.protocol===1&&typeof value.playing==='boolean'&&typeof value.revision==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(value.revision)&&typeof value.title==='string'&&value.title.length<=300&&typeof value.artist==='string'&&value.artist.length<=300&&typeof value.art==='boolean';}
export class MusicSlide{
  constructor({document=globalThis.document,window=globalThis.window,storage,eligible=()=>true,onMode=null,needSolo=null}={}){
    this.document=document;this.window=window;this.eligible=eligible;this.onMode=onMode;this.needSolo=needSolo;this.modeEpoch=0;this.modeRetry=null;this.modeAbort=null;this.modeListeners=new Set();this.active=false;this.generation=0;this.inFlight=null;this.enabled=true;this.token='';this.invitation='';
    try{this.storage=storage===undefined?window.localStorage:storage;const saved=JSON.parse(this.storage?.getItem(MUSIC_KEY)||'{}');if(secret(saved.token))this.token=saved.token;this.enabled=typeof saved.enabled==='boolean'?saved.enabled:saved.interval!==0;}catch{/* Keep the clock usable if local storage is unavailable. */}
    // Only a single-use invitation enters a URL. Remove it before other app startup.
    const match=/^#music-invite=([A-Za-z0-9_-]{43})$/.exec(window.location.hash);
    if(match){this.invitation=match[1];window.history.replaceState(null,'',window.location.pathname+window.location.search);}
    this.createUI();
    document.addEventListener('zp-music-settings',()=>this.open());
    window.addEventListener('storage',e=>{if(e.key===MUSIC_KEY){this.cancel();try{const saved=JSON.parse(this.storage?.getItem(MUSIC_KEY)||'{}');this.token=secret(saved.token)?saved.token:'';this.enabled=typeof saved.enabled==='boolean'?saved.enabled:saved.interval!==0;this.renderSettings();this.startModeWatch();}catch{this.token='';this.stopModeWatch();}}});
    document.addEventListener('visibilitychange',()=>{if(document.hidden){this.cancel();this.stopModeWatch();}else this.startModeWatch();});
    window.addEventListener('pageshow',()=>{if(!document.hidden&&!this.modeAbort)this.startModeWatch();});
    window.addEventListener('pagehide',()=>this.stopModeWatch());
    if(this.invitation)this.open();
    this.startModeWatch();
  }
  createUI(){
    const d=this.document;
    this.view=d.createElement('section');this.view.className='music-slide';this.view.hidden=true;this.view.setAttribute('aria-label','Aktualnie odtwarzana muzyka');
    this.image=d.createElement('img');this.image.alt='Okładka aktualnego utworu';this.title=d.createElement('p');this.title.className='music-title';this.artist=d.createElement('p');this.artist.className='music-artist';
    const text=d.createElement('div');text.className='music-text';text.append(this.title,this.artist);this.view.append(this.image,text);
    this.panel=d.createElement('section');this.panel.className='music-settings pairing-panel';this.panel.hidden=true;this.panel.setAttribute('role','dialog');this.panel.setAttribute('aria-modal','true');this.panel.setAttribute('aria-label','Muzyka TBox');
    const heading=d.createElement('h1');heading.textContent='Pokaz muzyki — TBox';
    this.status=d.createElement('p');this.status.setAttribute('role','status');
    const help=d.createElement('p');help.textContent='Okładka w poziomie przez 60 sekund po dodatkach. W trybie Jadę sam po 2 minutach zegara. Podczas pracy zegar wznawia muzykę po ruszeniu z Q3 lub stuknięciu Q4. Pasy mają pierwszeństwo.';
    const label=d.createElement('label');label.textContent='Pokaz okładki: ';this.select=d.createElement('select');this.select.setAttribute('aria-label','Pokaz okładki');
    for(const [value,text] of [['1','Włączony'],['0','Wyłączony']]){const o=d.createElement('option');o.value=value;o.textContent=text;this.select.append(o);}label.append(this.select);
    const button=(text,fn)=>{const b=d.createElement('button');b.type='button';b.textContent=text;b.onclick=()=>this.action(fn);return b;};
    this.connect=button('POŁĄCZ LOKALNY POKAZ',()=>this.enroll());
    this.check=button('SPRAWDŹ POŁĄCZENIE',async()=>{const c=new AbortController();try{const value=await this.statusRequest(c.signal);this.startModeWatch();this.status.textContent=value.playing&&value.title&&value.art?'Połączono. Muzyka i okładka dostępne.':'Połączono. Pokaz poczeka na odtwarzany utwór z okładką.';}finally{c.abort();}});
    const save=button('ZAPISZ I WRÓĆ',()=>{this.enabled=this.select.value==='1';this.save();this.close();});
    const forget=button('ODŁĄCZ POKAZ W TEJ PRZEGLĄDARCE',()=>{this.cancel();this.stopModeWatch();this.token='';this.save();this.renderSettings();});
    const close=button('WRÓĆ BEZ ZMIAN',()=>this.close());
    this.panel.append(heading,this.status,help,label,this.connect,this.check,save,forget,close);
    this.panel.addEventListener('pointerdown',e=>e.stopPropagation());this.panel.addEventListener('pointerup',e=>e.stopPropagation());
    d.querySelector('.stage').append(this.view);d.body.append(this.panel);this.renderSettings();
  }
  renderSettings(){this.select.value=this.enabled?'1':'0';this.connect.hidden=!this.invitation;this.check.disabled=!this.token;this.status.textContent=this.invitation?'Jednorazowe zaproszenie bez limitu czasu oczekiwania. Kliknij POŁĄCZ i osobiście zezwól w Chrome na połączenie lokalne.':this.token?'Pokaz połączony lokalnie. Okładki są wyświetlane tylko w układzie poziomym.':'Brak połączenia. Otwórz ZP — Media na TBoxie i wybierz POŁĄCZ POKAZ MUZYKI Z ZP.';}
  save(){this.storage?.setItem(MUSIC_KEY,JSON.stringify({token:this.token,enabled:this.enabled}));}
  open(){this.cancel();this.renderSettings();this.panel.hidden=false;this.select.focus();}
  close(){this.panel.hidden=true;}
  async action(fn){if(this.busy)return;this.busy=true;try{await fn();}catch{this.status.textContent='Brak połączenia lub zgody lokalnej. Sprawdź ZP — Media i uprawnienia witryny Chrome. Nieaktualne zaproszenie utwórz ponownie. Zegar i pasy działają niezależnie.';}finally{this.busy=false;}}
  async request(path,{signal,method='GET',body,timeout=4000}={}){
    const controller=new AbortController(),abort=()=>controller.abort();signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)controller.abort();const timer=this.window.setTimeout(abort,timeout);
    try{
      const headers=body?{'Content-Type':'text/plain;charset=UTF-8'}:{};
      if(path!=='/v1/claim')headers.Authorization='Bearer '+this.token;
      const response=await this.window.fetch(BASE+path,{method,body,signal:controller.signal,credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',targetAddressSpace:'loopback',headers});
      if(!response.ok)throw new Error('LOCAL_MUSIC_UNAVAILABLE');
      const max=path.startsWith('/v1/art?')?524288:8192;
      if(Number(response.headers.get('Content-Length'))>max)throw new Error('OVERSIZE');
      const bytes=await response.arrayBuffer();if(bytes.byteLength>max)throw new Error('OVERSIZE');
      if(path.startsWith('/v1/art?')){if(response.headers.get('Content-Type')!=='image/jpeg')throw new Error('INVALID_ART');return new this.window.Blob([bytes],{type:'image/jpeg'});}
      return JSON.parse(new TextDecoder().decode(bytes));
    }finally{this.window.clearTimeout(timer);signal?.removeEventListener('abort',abort);}
  }
  async resumeMusic(isCurrent){
    if(!secret(this.token)||this.document.hidden||!isCurrent())return false;
    const issued=Date.now(),token=this.token;
    try{
      const permission=this.modePermission||await this.localPermission();
      if(permission.state!=='granted'||this.document.hidden||this.token!==token||!isCurrent()||Date.now()-issued>1500)return false;
      const bytes=globalThis.crypto.getRandomValues(new Uint8Array(16));
      const id=btoa(String.fromCharCode(...bytes)).slice(0,22).replaceAll('+','-').replaceAll('/','_');
      const reply=await this.request('/v1/play',{method:'POST',body:'PLAY:'+issued+':'+id,timeout:2000});
      return reply?.accepted===true;
    }catch{return false;} // A failure must never delay slides or enqueue a later PLAY.
  }
  async enroll(){
    if(!secret(this.invitation))throw new Error('INVITATION_REQUIRED');
    const value=await this.request('/v1/claim',{method:'POST',body:JSON.stringify({invitation:this.invitation})});
    if(value.protocol!==1||!secret(value.token))throw new Error('INVALID_CLAIM');
    this.token=value.token;this.invitation='';this.save();this.renderSettings();this.startModeWatch();
  }
  async statusRequest(signal,after=''){
    if(!secret(this.token))throw new Error('NOT_PAIRED');
    const value=await this.request('/v1/status'+(after?'?after='+after:''),{signal,timeout:after?22000:4000});if(!validMusic(value))throw new Error('INVALID_METADATA');return value;
  }
  async localPermission(){
    const permissions=this.window.navigator.permissions;
    try{return await permissions.query({name:'loopback-network'});}
    catch(error){
      if(error.name!=='TypeError'&&error.name!=='NotSupportedError')throw error;
      return permissions.query({name:'local-network-access'});
    }
  }
  acceptStatus(value){
    const since=this.soloSince?.(),at=value.lastSoloAt;
    // A confirmed pause may have occurred while Chrome was suspended. Only reconcile
    // the same still-running cycle, never apply an old pause to a newer tap.
    if(Number.isSafeInteger(at)&&at>0&&at<=Date.now()&&since&&at>=since&&at>(this.handledSoloAt||0)&&!this.document.hidden){
      this.handledSoloAt=at;
      this.onMode?.('SOLO');
    }
    this.acceptMode(value.control);
  }
  acceptMode(event){
    if(!freshModeEvent(event,Date.now())||this.document.hidden||!this.onMode)return;
    if(event.action==='SOLO'&&(event.createdAt< (this.soloSince?.()||0)||event.createdAt<=(this.handledSoloAt||0)))return;
    // Record a physical gesture once, even when both foreground reads see it.
    try{
      const seen=JSON.parse(this.storage.getItem(MODE_EVENT_KEY)||'[]');
      if(!Array.isArray(seen)||seen.includes(event.id))return;
      this.storage.setItem(MODE_EVENT_KEY,JSON.stringify([...seen.slice(-31),event.id]));
    }catch{if(this.lastControl===event.id)return;}
    this.lastControl=event.id;
    if(event.action==='SOLO')this.handledSoloAt=event.createdAt;
    this.onMode(event.action);
  }
  stopModeWatch(){this.modePermission?.removeEventListener?.('change',this.permissionChanged);this.modePermission=null;this.window.clearTimeout(this.modeCheck);++this.modeEpoch;this.modeAbort?.abort();this.modeAbort=null;this.window.clearTimeout(this.modeRetry);this.modeRetry=null;}
  startModeWatch(){
    this.stopModeWatch();if(!this.onMode||!this.token||this.document.hidden||!this.window.navigator?.permissions?.query||!this.storage?.setItem)return;
    const epoch=this.modeEpoch,abort=new AbortController();this.modeAbort=abort;let authorized=false;
    (async()=>{
      const permission=await this.localPermission();
      if(abort.signal.aborted||epoch!==this.modeEpoch)return;
      this.modePermission=permission;
      this.permissionChanged=()=>this.startModeWatch();
      permission.addEventListener?.('change',this.permissionChanged);
      if(permission.state!=='granted')return;
      authorized=true;
      // One long poll only. While showing slides, recover a missed reply before the 15 s event expires.
      let lastStatus=Date.now();
      const check=async()=>{
        if(abort.signal.aborted||epoch!==this.modeEpoch||this.document.hidden)return;
        if(this.needSolo?.()&&Date.now()-lastStatus>=3000){
          try{
            const value=await this.statusRequest(abort.signal);
            if(!abort.signal.aborted&&epoch===this.modeEpoch)this.acceptStatus(value);
          }catch{/* The main reader owns reconnect. */}
        }
        if(!abort.signal.aborted&&epoch===this.modeEpoch)this.modeCheck=this.window.setTimeout(check,3000);
      };
      if(this.needSolo)this.modeCheck=this.window.setTimeout(check,3000);
      let revision='';while(!abort.signal.aborted&&epoch===this.modeEpoch){
        const value=await this.statusRequest(abort.signal,revision);revision=value.revision;
        if(abort.signal.aborted||epoch!==this.modeEpoch||this.document.hidden)return;
        lastStatus=Date.now();
        this.acceptStatus(value);
        for(const listener of this.modeListeners)listener(value);
      }
    })().catch(()=>{if(!abort.signal.aborted&&epoch===this.modeEpoch)for(const listener of this.modeListeners)listener(null);}).finally(()=>{if(!abort.signal.aborted&&epoch===this.modeEpoch&&!this.document.hidden){
      this.window.clearTimeout(this.modeCheck);
      this.modeAbort=null;
      if(authorized||!this.modePermission)this.modeRetry=this.window.setTimeout(()=>this.startModeWatch(),authorized?1200:5000);
    }});
  }
  async update(value,signal,generation){
    if(!value.playing||!value.title.trim()||!value.art)throw new Error('NOT_PLAYING');
    if(value.revision===this.revision)return;
    const blob=await this.request('/v1/art?revision='+value.revision,{signal});
    if(signal.aborted||generation!==this.generation)return;
    const url=this.window.URL.createObjectURL(blob);let loaded=false;
    try{await new Promise((resolve,reject)=>{const image=new this.window.Image();image.onload=()=>{loaded=true;resolve();};image.onerror=reject;image.src=url;signal.addEventListener('abort',()=>reject(new Error('CANCELED')),{once:true});});
      if(signal.aborted||generation!==this.generation)return;
      const previous=this.artUrl;this.artUrl=url;this.image.src=url;this.title.textContent=value.title;this.artist.textContent=value.artist;this.revision=value.revision;if(previous)this.window.URL.revokeObjectURL(previous);
    }finally{if(!loaded||signal.aborted||generation!==this.generation)this.window.URL.revokeObjectURL(url);}
  }
  async play({isCurrent=()=>true,duration=MUSIC_DURATION}={}){
    const eligible=()=>isCurrent()&&this.eligible()&&this.panel.hidden&&!this.document.hidden;
    if(!this.token||!this.enabled||!eligible())return false;
    this.cancel();const generation=this.generation;const abort=new AbortController();this.inFlight=abort;
    try{
      if((await this.localPermission()).state!=='granted'||abort.signal.aborted||generation!==this.generation||!eligible())return false;
      const value=await this.statusRequest(abort.signal);await this.update(value,abort.signal,generation);
      if(abort.signal.aborted||!eligible()||generation!==this.generation)return false;
      this.active=true;this.view.hidden=false;
      await new Promise(resolve=>{this.finish=resolve;this.timer=this.window.setTimeout(resolve,Math.max(30000,Math.min(120000,typeof duration==='function'?duration():duration)));this.watch(value.revision,abort.signal,generation,isCurrent).catch(resolve);});
      return true;
    }catch{return false;}
    finally{if(generation===this.generation)this.cancel();}
  }
  async watch(revision,signal,generation,isCurrent){
    if(this.onMode&&this.modeAbort&&!this.modeAbort.signal.aborted){
      return new Promise(resolve=>{
        let newest=null,working=false;
        const done=()=>{this.modeListeners.delete(receive);resolve();};
        const receive=value=>{
          if(!value){done();return;}newest=value;if(working)return;working=true;
          (async()=>{while(newest&&!signal.aborted&&generation===this.generation){const current=newest;newest=null;
            if(!isCurrent()||!this.eligible())throw new Error('PRIORITY');await this.update(current,signal,generation);
          }})().catch(done).finally(()=>{working=false;});
        };
        this.modeListeners.add(receive);signal.addEventListener('abort',done,{once:true});if(signal.aborted)done();
      });
    }
    while(!signal.aborted&&generation===this.generation){
      const value=await this.statusRequest(signal,revision);
      if(!isCurrent()||!this.eligible())throw new Error('PRIORITY');
      await this.update(value,signal,generation);revision=value.revision;
    }
  }
  freezeCover(){
    if(!this.active)return;
    ++this.generation;
    this.window.clearTimeout(this.timer);this.timer=null;
    this.inFlight?.abort();this.inFlight=null;this.finish?.();this.finish=null;
    // Keep the loaded artwork until the screen is black or this intro is cancelled.
  }
  cancel(){
    ++this.generation;this.window.clearTimeout(this.timer);this.timer=null;this.inFlight?.abort();this.inFlight=null;this.finish?.();this.finish=null;
    this.active=false;this.view.hidden=true;this.revision='';if(this.artUrl)this.window.URL.revokeObjectURL(this.artUrl);this.artUrl=null;this.image.removeAttribute('src');
  }
}
