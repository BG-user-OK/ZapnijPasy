// Zapnij Pasy vGPT_2.29.0 — device-local brightness, coarse location only, no remote writes.
import {KATOWICE,validCoordinates,daylightState} from './solar-times.js?v=vGPT_2.29.0';
export const BRIGHTNESS_LEVELS=Object.freeze([10,20,35,50,75,100]);
export const BRIGHTNESS_KEY='zapnij-pasy-brightness-v1';
export const CAMERA_SKIP_KEY='zapnij-pasy-camera-skip-v1';
export const CHRISTMAS_BRIGHTNESS_KEY='zapnij-pasy-christmas-brightness-v1';
export function readCameraSkip(storage){
  try{
    const current=storage?.getItem(CAMERA_SKIP_KEY);if(current!==null&&current!==undefined)return current!=='true';
    const legacy='zapnij-pasy-'+String.fromCharCode(105,116,97,120,105)+'-v1';
    const saved=storage?.getItem(legacy);if(saved!==null&&saved!==undefined)storage?.setItem(CAMERA_SKIP_KEY,saved==='true'?'true':'false');
    return saved!=='true';
  }catch{return true;}
}
const GPS_INTERVAL=600000,LOCATION_AGE=86400000;
export class BrightnessState{
  constructor({now=Date.now,storage=null}={}){
    this.now=now;this.storage=storage;this.dayLevel=100;this.nightLevel=20;this.location=null;
    try{
      const saved=JSON.parse(storage?.getItem(BRIGHTNESS_KEY)||'{}');
      if(BRIGHTNESS_LEVELS.includes(saved.nightLevel))this.nightLevel=saved.nightLevel;
      if(BRIGHTNESS_LEVELS.includes(saved.dayLevel))this.dayLevel=saved.dayLevel;
      // Keep the last daytime choice when migrating the former boundary-limited override.
      else if(saved.version!==2&&saved.override?.night===false&&BRIGHTNESS_LEVELS.includes(saved.override.level))this.dayLevel=saved.override.level;
      if(validCoordinates(saved.location)&&Number.isFinite(saved.location.at))this.location={latitude:Math.round(saved.location.latitude*100)/100,longitude:Math.round(saved.location.longitude*100)/100,at:saved.location.at};
      if(saved.version!==2&&(BRIGHTNESS_LEVELS.includes(saved.nightLevel)||saved.override))this.save();
    }catch{/* Storage is optional. */}
  }
  save(){try{this.storage?.setItem(BRIGHTNESS_KEY,JSON.stringify({version:2,dayLevel:this.dayLevel,nightLevel:this.nightLevel,location:this.location}));}catch{/* Keep working with memory-only settings. */}}
  current(){
    const now=this.now(),age=this.location?now-this.location.at:Infinity;
    const useLocation=age>=-60000&&age<=LOCATION_AGE;
    const point=useLocation?this.location:KATOWICE,solar=daylightState(now,point);
    if(this.location&&!useLocation){this.location=null;this.save();}
    return {...solar,level:solar.night?this.nightLevel:this.dayLevel,dayLevel:this.dayLevel,nightLevel:this.nightLevel,locationSource:useLocation?'gps':'katowice',locationAge:age};
  }
  choose(level){
    if(!BRIGHTNESS_LEVELS.includes(level))throw new TypeError('Invalid brightness level');
    if(this.current().night)this.nightLevel=level;else this.dayLevel=level;
    this.save();return this.current();
  }
  setLocation(point){
    if(!validCoordinates(point))return false;
    this.location={latitude:Math.round(point.latitude*100)/100,longitude:Math.round(point.longitude*100)/100,at:this.now()};
    this.save();return true;
  }
}
export class BrightnessControl{
  constructor({document=globalThis.document,window=globalThis.window,storage,geolocation,now=Date.now,schedule=(fn,delay)=>window.setTimeout(fn,delay),cancel=id=>window.clearTimeout(id),state,version,onCameraSkipChange=()=>{},onClockThemeChange=()=>{}}={}){
    this.document=document;this.window=window;this.now=now;this.schedule=schedule;this.cancel=cancel;
    if(storage===undefined){try{storage=window.localStorage;}catch{storage=null;}}
    this.cameraSkip=readCameraSkip(storage);this.onCameraSkipChange=onCameraSkipChange;this.preferenceStorage=storage;
    this.state=state||new BrightnessState({storage,now});this.geolocation=geolocation===undefined?window.navigator?.geolocation:geolocation;
    this.timer=null;this.suspended=false;this.locationRevision=0;this.inFlight=false;this.lastAttempt=-Infinity;this.denied=false;this.gpsError='';
    this.panel=document.createElement('section');this.panel.id='brightness-panel';this.panel.className='brightness-panel';this.panel.hidden=true;this.panel.setAttribute('role','dialog');this.panel.setAttribute('aria-modal','true');this.panel.setAttribute('aria-label','Jasność');
    const sheet=document.createElement('div');sheet.className='brightness-sheet';
    const controls=document.createElement('div');controls.className='brightness-controls';
    const heading=document.createElement('div');heading.className='brightness-heading';
    const versionLabel=document.createElement('p');versionLabel.className='brightness-version';versionLabel.textContent=version||document.querySelector('meta[name="app-version"]')?.content||'Wersja nieznana';
    this.title=document.createElement('p');this.title.className='brightness-title';
    const actions=document.createElement('div');actions.className='brightness-header-actions';
    this.cameraButton=document.createElement('button');this.cameraButton.type='button';this.cameraButton.className='camera-skip-toggle';this.cameraButton.textContent='iT';this.updateCameraButton();
    this.cameraButton.addEventListener('click',event=>{event.stopPropagation();this.cameraSkip=!this.cameraSkip;try{this.preferenceStorage?.setItem(CAMERA_SKIP_KEY,String(!this.cameraSkip));}catch{}this.updateCameraButton();this.onCameraSkipChange(this.cameraSkip);});
    heading.append(versionLabel,this.title,actions);controls.append(heading);
    const bar=document.createElement('div');bar.className='brightness-bar';bar.setAttribute('role','group');bar.setAttribute('aria-label','Poziom jasności');
    this.buttons=BRIGHTNESS_LEVELS.map(level=>{const b=document.createElement('button');b.type='button';b.className='brightness-level';b.dataset.level=String(level);b.setAttribute('aria-label','Jasność '+level+' procent');const dot=document.createElement('span');dot.className='brightness-dot';dot.setAttribute('aria-hidden','true');const label=document.createElement('span');label.textContent=level+'%';b.append(dot,label);b.addEventListener('click',event=>{event.stopPropagation();this.state.choose(level);this.refresh();this.close();});bar.append(b);return b;});
    controls.append(bar);this.status=document.createElement('p');this.status.className='brightness-status';controls.append(this.status);
    this.themeOptions=document.createElement('div');this.themeOptions.className='clock-theme-options';this.themeOptions.hidden=true;
    this.themeOptions.setAttribute('role','group');this.themeOptions.setAttribute('aria-label','Wygląd zegara z klientem');
    this.themeButtons=[['normal','v.Normal'],['christmas','v.Christmas'],['christmas2','v.Christmas2'],['sylwester','Sylwester']].map(([theme,label])=>{
      const button=document.createElement('button');button.type='button';button.className='clock-theme-button';
      button.textContent=label;button.dataset.theme=theme;button.setAttribute('aria-pressed',String(theme==='normal'));
      button.addEventListener('click',event=>{event.stopPropagation();if(!this.themeOptions.hidden){onClockThemeChange(theme);this.close();}});
      this.themeOptions.append(button);return button;
    });
    actions.append(this.themeOptions,this.cameraButton);
    this.decorationControl=document.createElement('label');
    this.decorationControl.className='decoration-brightness';this.decorationControl.hidden=true;
    this.decorationLevel=document.createElement('span');
    this.decorationSlider=document.createElement('input');this.decorationSlider.type='range';
    this.decorationSlider.min='10';this.decorationSlider.max='100';this.decorationSlider.step='5';
    this.decorationSlider.setAttribute('aria-label','Jasność ozdób świątecznych');
    let savedDecoration=75;
    try {const saved=Number(storage?.getItem(CHRISTMAS_BRIGHTNESS_KEY));if(saved>=10&&saved<=100&&saved%5===0)savedDecoration=saved;}catch{}
    this.setDecorationBrightness(savedDecoration);
    this.decorationSlider.addEventListener('input',()=>{
      const level=Number(this.decorationSlider.value);
      this.setDecorationBrightness(level);
      try {this.preferenceStorage?.setItem(CHRISTMAS_BRIGHTNESS_KEY,String(level));}catch{}
    });
    this.decorationControl.append(this.decorationLevel,this.decorationSlider);
    controls.append(this.decorationControl);
    const help=document.createElement('div');help.className='brightness-help';
    const shortcuts=document.createElement('div');shortcuts.className='brightness-shortcuts';shortcuts.setAttribute('aria-label','Ukryte przyciski');
    for(const label of ['Lewa górna: Jasność.','Prawa górna: Pion / poziom.','Lewa dolna: Uzbrój prezentację / jadę sam.','Prawa dolna: Start teraz / Pasy.']){const line=document.createElement('p');line.textContent=label;shortcuts.append(line);}
    const legend=document.createElement('div');legend.className='brightness-legend';legend.setAttribute('aria-label','Kropki informacyjne');
    for(const [color,label] of [['idle','Brak potwierdzonej pracy.'],['ready','Praca wg ostatniego stanu Tarczy.'],['armed','Zielona pulsująca: prezentacja uzbrojona.'],['listening','Żółta pulsująca: nasłuch aktywny.']]){
      const line=document.createElement('p');const dot=document.createElement('span');dot.className='brightness-key-dot driver-'+color;dot.setAttribute('aria-hidden','true');
      const text=document.createElement('span');text.textContent=label;line.append(dot,text);legend.append(line);
    }
    help.append(shortcuts,legend);
    sheet.append(controls,help);this.panel.append(sheet);document.body.append(this.panel);
    for(const event of ['pointerdown','pointerup','pointercancel'])this.panel.addEventListener(event,e=>e.stopPropagation());
    this.panel.addEventListener('click',e=>{e.stopPropagation();if(e.target===this.panel)this.close();});
    this.onKey=e=>{if(e.key==='Escape'&&!this.panel.hidden){e.preventDefault();this.close();}};document.addEventListener('keydown',this.onKey);
    this.refresh();
  }
  setClockTheme(theme,visible){
    this.themeOptions.hidden=!visible;
    this.decorationControl.hidden=!visible||!['christmas','christmas2','sylwester'].includes(theme);
    for(const button of this.themeButtons)button.setAttribute('aria-pressed',String(button.dataset.theme===theme));
  }
  updateCameraButton(){
    this.cameraButton.setAttribute('aria-pressed',String(this.cameraSkip));
    this.cameraButton.setAttribute('aria-label',this.cameraSkip?'iTaxi: slajd wideorejestratora pominięty':'Poza iTaxi: slajd wideorejestratora włączony');
    this.cameraButton.dataset.crossed=String(!this.cameraSkip);
  }
  setDecorationBrightness(level){
    this.decorationSlider.value=String(level);
    this.decorationLevel.textContent='Ozdoby '+level+'%';
    this.document.documentElement.style.setProperty('--christmas-darkness',String((100-level)/100));
  }
  attach(view){
    if(!view.querySelector('.content-dimmer')){const dimmer=this.document.createElement('div');dimmer.className='content-dimmer';dimmer.setAttribute('aria-hidden','true');view.append(dimmer);}
  }
  refresh(){
    this.cancel(this.timer);this.timer=null;
    const current=this.state.current();this.document.documentElement.style.setProperty('--content-darkness',String((100-current.level)/100));
    for(const button of this.buttons)button.setAttribute('aria-pressed',String(Number(button.dataset.level)===current.level));
    this.title.textContent='Jasność · '+current.level+'%'+(current.night?' · noc':' · dzień');
    this.status.textContent=current.locationSource==='gps'?(this.gpsError?'Ostatnia lokalizacja GPS':current.locationAge>GPS_INTERVAL?'Ostatnia lokalizacja GPS':'Lokalizacja GPS'):(this.denied?'Katowice · zezwól na lokalizację w przeglądarce':'Katowice · lokalizacja zapasowa');
    if(!this.suspended)this.timer=this.schedule(()=>{this.refresh();this.requestLocation();},Math.max(1,Math.min(60000,current.nextBoundary-this.now())));
    return current;
  }
  requestLocation(force=false){
    if(this.suspended||this.inFlight||!this.geolocation||(this.denied&&!force))return;
    const elapsed=this.now()-this.lastAttempt;if(elapsed>=0&&elapsed<(force?60000:GPS_INTERVAL))return;
    this.lastAttempt=this.now();this.inFlight=true;const revision=++this.locationRevision;
    const finish=()=>{if(revision!==this.locationRevision||this.suspended)return false;this.inFlight=false;return true;};
    try{this.geolocation.getCurrentPosition(position=>{if(!finish())return;this.denied=false;if(this.state.setLocation(position?.coords)){this.gpsError='';}else this.gpsError='unavailable';this.refresh();},error=>{if(!finish())return;this.denied=error?.code===1;this.gpsError=this.denied?'denied':'unavailable';this.refresh();},{enableHighAccuracy:false,maximumAge:300000,timeout:10000});}catch{if(finish()){this.gpsError='unavailable';this.refresh();}}
  }
  open(){this.refresh();this.panel.hidden=false;this.document.querySelector('.brightness-toggle')?.setAttribute('aria-expanded','true');this.requestLocation(true);this.buttons.find(b=>b.getAttribute('aria-pressed')==='true')?.focus();}
  close(){if(this.panel.hidden)return;this.panel.hidden=true;const trigger=this.document.querySelector('.brightness-toggle');trigger?.setAttribute('aria-expanded','false');trigger?.focus();}
  suspend(){this.suspended=true;this.cancel(this.timer);this.timer=null;++this.locationRevision;this.inFlight=false;this.close();}
  resume(){this.suspended=false;this.refresh();this.requestLocation();}
  destroy(){this.suspend();this.document.removeEventListener('keydown',this.onKey);this.panel.remove();}
}
