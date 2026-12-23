// Zapnij Pasy vGPT_2.29.0
import { WaterRipple } from './water-ripple.js?v=vGPT_2.29.0';
import { Flap } from './flap.js?v=vGPT_2.29.0';
import { Clock } from './clock.js?v=vGPT_2.29.0';
import { ViewTransition } from './view-transition.js?v=vGPT_2.29.0';
import { SeatBeltAnimation, createSeatBeltSign } from './seat-belt-animation.js?v=vGPT_2.29.0';
import { ConfirmationAnimation } from './confirmation-animation.js?v=vGPT_2.29.0';
import { ExtrasAnimation } from './extras-animation.js?v=vGPT_2.29.0';
import { ProhibitionAnimation, prohibitionGeometry } from './prohibition-animation.js?v=vGPT_2.29.0';
import { DisplayController } from './display-controller.js?v=vGPT_2.29.0';
import { bindHoldControl } from './hold-control.js?v=vGPT_2.29.0';
import { startUpdates } from './updates.js?v=vGPT_2.29.0';
import { BrightnessControl } from './brightness.js?v=vGPT_2.29.0';
import { DisplayLayout, layoutGeometry, christmasClockGeometry } from './display-layout.js?v=vGPT_2.29.0';
import { DateFlap } from './date-flap.js?v=vGPT_2.29.0';
import { SceneBlackout } from './scene-blackout.js?v=vGPT_2.29.0';
import { MusicSlide } from './music-slide.js?v=vGPT_2.29.0';
import { ChristmasDecorations } from './christmas-decorations.js?v=vGPT_2.29.0';

const APP_VERSION='vGPT_2.29.0';
const stage = document.querySelector('.stage');
const root = stage.querySelector('.clock');
const signs = stage.querySelector('.signs');
const toggle = stage.querySelector('.mode-toggle');
const brightnessToggle = stage.querySelector('.brightness-toggle');
const layoutToggle = stage.querySelector('.layout-toggle');
const clockOnlyToggle = stage.querySelector('.clock-only-toggle');
let layoutStorage=null;try{layoutStorage=window.localStorage;}catch{/* Device-local preference is optional. */}
const layout = new DisplayLayout({stage,clock:root,signs,document,storage:layoutStorage});
const brightness = new BrightnessControl({version:APP_VERSION,onCameraSkipChange:()=>controller?.extrasPreferenceChanged(),onClockThemeChange:selectClockTheme});
brightness.attach(root);
brightness.attach(signs);
const modules = Array.from(root.querySelectorAll('.digit'), element => new Flap(element));
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const ripple = new WaterRipple(stage,()=>reducedMotion.matches);
const decorations = new ChristmasDecorations(stage,root,()=>reducedMotion.matches);
brightness.attach(decorations.layer);
const dateFlap = new DateFlap(layout.blank,{reducedMotion:()=>reducedMotion.matches});
brightness.attach(layout.blank);
const blackout = new SceneBlackout(stage,{reducedMotion:()=>reducedMotion.matches});
const UPDATE_STATE = 'zapnij-pasy-update-sequence-v1';
const graphics = {
  rules:[['no-smoking-vaping','Zakaz palenia'],['no-food-drink','Zakaz jedzenia i picia']]
};
let remote=null;
let music=null;
let remoteLoading=null;
let fallbackInteractions=0;
let controller;
let transition;
let currentView = 'clock';
let suspended = false;
let interrupting = false;
let started = false;
let checkForUpdates = () => {};
let visualRevision=0;
let viewportWidth=0,viewportHeight=0;

const hasFrame=theme=>theme==='christmas2'||theme==='sylwester';
function wantsChristmasFrame(){
  return hasFrame(layout.effectiveClockTheme(viewportWidth,viewportHeight,false));
}

function darkenForIntro(){
  const options={duration:1800,aboveCover:true};
  if(wantsChristmasFrame())options.fullStage=true;
  return blackout.play(options);
}

async function revealChristmasFrame(revision){
  const done=await blackout.play({duration:1100,reveal:true,fullStage:true,aboveCover:true});
  if(done&&revision===visualRevision)blackout.clear();
}

// Keep the Q3 schedule, PLAY and belt listener independent of the visual fade.
async function fadeFromSoloClock(revision){
  const done=await darkenForIntro();
  if(!done||revision!==visualRevision)return;
  updateClockTheme();
  await revealChristmasFrame(revision);
}

function updateClockTheme(){
  const intro=controller?.state.kind==='Q4_INTRO';
  const waiting=(intro&&controller.state.phase!=='revealing')||blackout.darkeningStage;
  const effective=layout.effectiveClockTheme(viewportWidth,viewportHeight,!started||controller?.clockOnly!==false||waiting);
  const framed=hasFrame(effective);
  const wasFramed=stage.dataset.festive==='true';
  if(framed!==wasFramed){
    transition.finish();
    stage.dataset.festive=String(framed);
    extras.resize();
    prohibitions.resize();
  }
  if(framed!==wasFramed || (framed && stage.dataset.frameTheme!==effective)){
    stage.dataset.frameTheme=framed?effective:'';
    decorations.setGarland(framed,effective);
  }
  if(framed&&!suspended&&!document.hidden)decorations.show();
  const fadingOut=effective==='normal' && decorations.visible && layout.allowsClockTheme(viewportWidth,viewportHeight);
  if(!fadingOut && root.dataset.clockTheme!==effective){
    modules.forEach(module=>module.finish());
    root.dataset.clockTheme=effective;
  }
  brightness.setClockTheme(layout.clockTheme,layout.allowsClockTheme(viewportWidth,viewportHeight));
}

function showChristmasClock(){
  if(!started||document.hidden||suspended||controller.suspended||controller.clockOnly||transition.busy)return;
  const {kind}=controller.state;
  if((kind.startsWith('CLOCK')||kind==='NORMAL_RESUMING') && layout.clockTheme==='christmas' &&
    root.dataset.clockTheme==='christmas' && stage.dataset.mode==='clock' &&
    (currentView==='clock'||currentView==='solo'))decorations.show();
}

async function selectClockTheme(theme){
  layout.setClockTheme(theme);
  if(theme==='normal' && stage.dataset.festive!=='true'){
    const fade=decorations.hide(true);
    if(fade)await fade;
  }
  updateClockTheme();
  showChristmasClock();
}

function fitViewport() {
  if (transition?.busy) transition.finish();
  const viewport = window.visualViewport;
  const width = viewport ? viewport.width : window.innerWidth;
  const height = viewport ? viewport.height : window.innerHeight;
  viewportWidth=width;viewportHeight=height;
  Object.assign(stage.style, {width:width+'px',height:height+'px',left:(viewport ? viewport.offsetLeft : 0)+'px',top:(viewport ? viewport.offsetTop : 0)+'px'});
  // Measure the full clock even on repeated resize events inside the small window.
  root.classList.add('measure-layout');
  const style = getComputedStyle(root);
  const padding={top:parseFloat(style.paddingTop),bottom:parseFloat(style.paddingBottom),left:parseFloat(style.paddingLeft),right:parseFloat(style.paddingRight)};
  root.classList.remove('measure-layout');
  const geometry=layoutGeometry(width,height,layout.portrait,padding);
  const {gap,cardHeight,digitSize,signSize}=geometry;
  stage.style.setProperty('--gap', gap+'px');
  stage.style.setProperty('--card-height',cardHeight+'px');
  stage.style.setProperty('--digit-size',digitSize+'px');
  const christmas=christmasClockGeometry(geometry);
  for(const [name,value] of [['module-width',christmas.moduleWidth],['gap',christmas.gap],['card-height',christmas.cardHeight],['digit-size',christmas.digitSize]]){
    stage.style.setProperty('--christmas-'+name,value+'px');
  }
  stage.style.setProperty('--christmas-decoration-left',Math.max(0,width-padding.right-2*christmas.moduleWidth-christmas.gap)+'px');
  stage.style.setProperty('--christmas-decoration-top',Math.max(0,height-padding.bottom-christmas.cardHeight)+'px');
  stage.style.setProperty('--window-width',(2*christmas.moduleWidth+christmas.gap)+'px');
  stage.style.setProperty('--window-height',christmas.cardHeight+'px');
  stage.style.setProperty('--window-sign',Math.max(1,Math.floor(Math.min(christmas.cardHeight-8,christmas.moduleWidth-7)))+'px');
  if(!layout.allowsClockTheme(width,height))decorations.hide();
  updateClockTheme();
  showChristmasClock();
  const signStyle=getComputedStyle(signs);
  const landscapeSize=prohibitionGeometry({width,height,size:Math.min(width,height),left:parseFloat(signStyle.paddingLeft)||0,right:parseFloat(signStyle.paddingRight)||0,top:parseFloat(signStyle.paddingTop)||0,bottom:parseFloat(signStyle.paddingBottom)||0,gap:parseFloat(signStyle.columnGap)||6}).size;
  stage.style.setProperty('--sign-size',(layout.portrait?signSize:Math.floor(landscapeSize))+'px');
  Object.assign(toggle.style,{left:width/2+'px',top:height/2+'px',width:width/2+'px',height:height/2+'px'});
  extras.resize();
  prohibitions.resize();
  dateFlap.resize();
}
function image(name, alt = '') {
  const element = document.createElement('img');
  element.src = './Grafiki/signs/'+name+'.png';
  element.alt = alt;
  element.width = element.height = 512;
  return element;
}
function renderGraphic(view) {
  prohibitions.cancel();
  confirmation.cancel();
  extras.cancel();
  buckle.stop(false);
  buckle.stopReminder();
  signs.replaceChildren();
  if(view==='black'){
    signs.setAttribute('aria-label','');
  } else if(view==='extras'){
    extras.prepare();extras.resize();
    signs.setAttribute('aria-label','Monitoring, następnie skarbonka na napiwki');
  } else if (view === 'belts') {
    signs.append(createSeatBeltSign(image('seat-belt','Zapnij pasy')));
    const graphic = document.createElement('div');
    graphic.className = 'buckle';
    graphic.setAttribute('role','img');
    graphic.setAttribute('aria-label','Zapnij pasy — klamra');
    for (const [part,asset] of [['base','base'],['tail','tongue'],['tongue','tongue'],['front','base']]) {
      const layer = image('buckle-'+asset);
      layer.className = 'buckle-'+part;
      layer.setAttribute('aria-hidden','true');
      graphic.append(layer);
    }
    signs.append(graphic);
    signs.setAttribute('aria-label','Zapnij pasy — osoba po lewej, zapinanie klamry po prawej');
  } else {
    for (const [asset,alt] of graphics[view]) signs.append(image(asset,alt));
    signs.setAttribute('aria-label',graphics[view].map(item=>item[1]).join('. '));
  }
  signs.dataset.content = view;if(view==='belts')signs.dataset.alarmBright='true';
  if(view==='rules')prepareProhibitions();
  brightness.attach(signs);
}
function prepareProhibitions(){prohibitions.prepare([...signs.querySelectorAll('img')]);}
const clock = new Clock({update(time,{animate}) {
  modules.forEach((module,index)=>module.setValue(time.digits[index],{animate:animate && !reducedMotion.matches}));
  root.setAttribute('aria-label',time.text);
  if(controller?.clockOnly&&layout.portrait)dateFlap.refresh({animate});
  controller?.onClockMinute(time,{natural:animate,completed:Promise.all(modules.map(module=>module.whenFinished()))});
}});
function settleClock() { clock.stop(); modules.forEach(module=>module.finish()); }
const extras = new ExtrasAnimation(signs,{reducedMotion:()=>reducedMotion.matches,cameraEnabled:()=>!brightness.cameraSkip});
const prohibitions = new ProhibitionAnimation(signs,{reducedMotion:()=>reducedMotion.matches});
const confirmation = new ConfirmationAnimation(signs,{reducedMotion:()=>reducedMotion.matches});
const buckle = new SeatBeltAnimation(signs,{reducedMotion:()=>reducedMotion.matches});
transition = new ViewTransition(stage,{clock:root,signs},{
  measure:()=>layout.bounds(),
  beforeChange:()=>{if(!layout.portrait)settleClock();},
  beforeReveal(mode) { if (mode==='clock'&&!layout.portrait) clock.sync(true); },
  onChange(mode) { stage.dataset.mode=mode;toggle.setAttribute('aria-pressed',String(mode==='signs')); },
  reducedMotion:()=>reducedMotion.matches
});
layout.apply(transition);
layoutToggle.setAttribute('aria-pressed',String(layout.portrait));
function cancelVisuals(completeInsertion=false) {
  music?.cancel();
  interrupting = true;
  ++visualRevision;
  transition.finish();
  blackout.freezeInto(transition.views[transition.mode]);
  dateFlap.cancel();
  prohibitions.cancel();
  extras.cancel();
  confirmation.cancel({preserveBlack:true});
  buckle.stopReminder();
  buckle.stop(completeInsertion && currentView==='belts');
  if(!layout.portrait||document.hidden||suspended)settleClock();
  interrupting = false;
}
controller = new DisplayController({continuous:()=>layout.portrait,cameraEnabled:()=>!brightness.cameraSkip,passengerAllowed:()=>remote?.workAllowed===true,storage:layoutStorage,effects:{
  clockOnly:updateClockOnlyControl,
  manualPlayback:()=>{
    const arm=remote?.manualArm;
    if(!arm)return;
    void music?.resumeMusic?.(()=>remote?.manualArm===arm&&controller.manualCycle&&
      !controller.clockOnly&&!controller.suspended&&!controller.state.kind.startsWith('PASSENGER'));
  },
  introStarted:()=>{
    remote?.renderManualArming?.(false);
    document.documentElement.dataset.driverState=remote?.workAllowed?'ready':'idle';
  },
  freezeCover:()=>music?.freezeCover?.(),
  dimBelts:bright=>{signs.dataset.alarmBright=String(bright);},
  async introFade(){
    const revision=++visualRevision;
    const done=await darkenForIntro();
    if(!done||revision!==visualRevision)return false;
    music.cancel();brightness.close();settleClock();
    return true;
  },
  async fadeToBlack({animate}){
    brightness.close();const revision=++visualRevision;
    const fade=stage.dataset.festive==='true'?null:decorations.hide(animate);
    if(fade)await fade;
    if(revision!==visualRevision)return false;
    const completed=await blackout.play({animate});
    if(revision!==visualRevision||!completed)return false;
    transition.show('signs',{animate:false,force:true,prepare:()=>{renderGraphic('black');dateFlap.hide();}});
    currentView='black';blackout.clear();updateClockTheme();return true;
  },
  async show(view,{animate}) {
    if(view==='belts')brightness.close();
    const revision=++visualRevision;
    const target = view==='clock'||view==='solo' ? 'clock' : 'signs';
    if(target==='signs'&&stage.dataset.festive!=='true'){
      const fade=decorations.hide(animate&&(view==='rules'||view==='extras'));
      if(fade)await fade;
      if(revision!==visualRevision)return;
    } else if(controller.clockOnly)decorations.hide();
    const christmasDeparture=view==='solo'&&controller.manualCycle&&!controller.clockOnly&&
      controller.state.kind==='NORMAL_RESUMING'&&stage.dataset.festive!=='true'&&wantsChristmasFrame();
    if(christmasDeparture)void fadeFromSoloClock(revision);
    else updateClockTheme();
    const rollingEntry=view==='rules'&&animate;
    const mechanical=animate&&view!=='rules'&&!(layout.portrait&&(currentView==='rules'||view==='solo'));
    const changed = currentView!==view || view==='solo' || (view==='belts'&&!!signs.querySelector('.confirmation-blackout'));
    currentView = view;
    toggle.setAttribute('aria-label',view==='solo'&&controller.clockOnly?'Uruchom prezentację teraz':view==='belts'?'Pasażer zapiął pasy — potwierdź':'Nasłuch / STOP');
    const reveal=async()=>{
      let rolling=null,dateReady=null;
      transition.show(target,{animate:mechanical,force:changed,prepare:()=>{
        for(const surface of [root,signs,layout.blank])surface.querySelectorAll('.scene-frozen-blackout').forEach(node=>node.remove());
        if(view==='solo'&&layout.portrait)dateReady=dateFlap.show({animate});else dateFlap.hide();
        if(target==='signs')renderGraphic(view);
        if(rollingEntry){
          rolling=prohibitions.play('enter');
          // Keep the clock covered until both signs are positioned offscreen.
          if(controller.state.kind==='Q4_INTRO'){
            if(stage.dataset.festive==='true')void revealChristmasFrame(revision);
            else blackout.clear();
          }
        }
      }});
      if(view==='rules'&&!animate){prepareProhibitions();prohibitions.rest();}
      await transition.whenFinished();
      if(rolling)await rolling;
      if(dateReady)await dateReady;
    };
    await reveal();
    if(revision!==visualRevision)return;
    if(target==='clock')showChristmasClock();
    if(view==='clock'&&currentView==='clock'){
      confirmation.cancel();
      if(!document.hidden&&!suspended&&!interrupting)clock.start();
    }
    if(view==='solo'&&currentView==='solo'){
      confirmation.cancel();if(!document.hidden&&!suspended&&!interrupting&&!clock.running)clock.start();
    }
    if(layout.portrait&&!document.hidden&&!suspended&&!interrupting&&!clock.running)clock.start();
  },
  extras:options=>extras.play(options),
  music:options=>music?.play(options),
  departRules:options=>{prepareProhibitions();return prohibitions.play('exit',options);},
  insert:()=>buckle.play(),
  retract:()=>buckle.play({reverse:true}),
  resetInsertion:()=>{buckle.stop(false);buckle.startReminder();},
  confirmation:(name,options)=>{brightness.close();return confirmation.play(name,options);},
  freeze:()=>cancelVisuals(true),
  cancel:()=>cancelVisuals(false),
  manualFinished:continuing=>remote?.manualFinished(continuing),
  manualRound:()=>remote?.finishBeltWatch?.(),
  idle:()=>{remote?.clockRestored();remote?.publish?.();checkForUpdates();}
}});
music=new MusicSlide({needSolo:()=>started&&(!controller.clockOnly||!!remote?.manualArm),onMode:action=>{
  if(action!=='SOLO')return;
  ripple.cancel();
  if(remote)remote.cancelPresentation({mode:true});
  else if(controller.state.kind.startsWith('PASSENGER'))controller.soloAfterPassenger=true;
  else controller.enterClockOnly();
},eligible:()=>started&&!layout.portrait&&!controller.suspended&&(controller.clockOnly||controller.manualCycle||!remote?.listening?.active)&&!controller.state.kind.startsWith('PASSENGER')});
music.soloSince=()=>started&&(remote?.manualArm?.at||(!controller.clockOnly&&controller.showStartedAt));
brightness.attach(music.view);
function updateClockOnlyControl(value){
  clockOnlyToggle.setAttribute('aria-pressed',String(value));
  clockOnlyToggle.setAttribute('aria-label',value?'Uzbrój prezentację na następne ruszenie':'Jadę sam — tylko zegar');
  // For a new manual ride, the transition itself switches layout on black.
  if(!value&&controller.manualCycle&&wantsChristmasFrame()&&stage.dataset.festive!=='true')return;
  // Keep the frame through the outgoing fade. Switch to full size on black.
  if(!value||stage.dataset.festive!=='true')updateClockTheme();
}
updateClockOnlyControl(controller.clockOnly);
function suspend() {
  ripple.cancel();
  brightness.suspend();
  remote?.suspend();
  suspended = true;
  decorations.hide();
  controller.suspend();
  cancelVisuals(false);
}
function resume() {
  if(document.hidden) return;
  brightness.resume();
  suspended = false;
  remote?.resume();
  fitViewport();
  if(started) {
    if(controller.suspended) controller.resume();
    else if((layout.portrait||currentView==='clock'||currentView==='solo') && !transition.busy && !clock.running) clock.start();
  }
}
// Keep long presses, MODE and automatic events independent of short taps.
// A changed ride or belt alarm must not turn a pending tap into the opposite command.
function afterWave(action, rideControl=false) {
  return point=>{
    if(suspended||document.hidden)return;
    const solo=controller.clockOnly, arm=remote?.manualArm??null;
    const beltState=()=>controller.state.kind.startsWith('PASSENGER')?controller.state.kind:null;
    const belts=beltState();
    ripple.play(point,()=>{
      if(suspended||document.hidden)return;
      if(rideControl&&(solo!==controller.clockOnly||arm!==(remote?.manualArm??null)||belts!==beltState()))return;
      action();
    });
  };
}
bindHoldControl(toggle,{onTap:afterWave(()=>{
  if(!started)return;
  if(!controller.clockOnly&&controller.state.kind!=='Q4_INTRO')music.cancel();
  if(remote)remote.localPassengerTap();
  else if(controller.clockOnly)loadRemote().then(r=>{if(r&&controller.clockOnly&&!controller.suspended)r.localPassengerTap();});
},true),onHold:()=>loadRemote({show:true})});
bindHoldControl(brightnessToggle,{
  onTap:afterWave(()=>brightness.open()),
  onHold:()=>{brightness.close();loadRemote({show:true});}
});
bindHoldControl(clockOnlyToggle,{onTap:afterWave(()=>{
  if(!started)return;
  if(remote)remote.localToggleClockOnly();
  else if(controller.clockOnly)loadRemote().then(r=>{if(r&&controller.clockOnly&&!controller.suspended)r.localToggleClockOnly();});
  else if(controller.toggleClockOnly())++fallbackInteractions;
},true)});
layoutToggle.addEventListener('click',afterWave(()=>{
  if(!started)return;
  brightness.close();layout.toggle(transition);layoutToggle.setAttribute('aria-pressed',String(layout.portrait));fitViewport();
  if(currentView==='rules'&&!prohibitions.pending){prepareProhibitions();prohibitions.rest();}
  if(layout.portrait&&!document.hidden&&!suspended&&!clock.running)clock.start();
  else if(!layout.portrait&&currentView!=='clock'&&currentView!=='solo')settleClock();
  if(!layout.portrait)dateFlap.hide();
  controller.layoutChanged();
}));
window.addEventListener('resize',fitViewport);
window.addEventListener('orientationchange',fitViewport);
window.visualViewport?.addEventListener('resize',fitViewport);
window.visualViewport?.addEventListener('scroll',fitViewport);
window.addEventListener('pageshow',resume);
window.addEventListener('pagehide',suspend);
window.addEventListener('focus',resume);
document.addEventListener('visibilitychange',()=>document.hidden ? suspend() : resume());
reducedMotion.addEventListener('change',()=>{decorations.hide();extras.updateMotion();prohibitions.updateMotion();if(reducedMotion.matches){modules.forEach(module=>module.finish());dateFlap.cancel();blackout.finish(true);transition.finish();if(signs.classList.contains('is-inserting')||signs.classList.contains('is-retracting'))buckle.stop(signs.classList.contains('is-inserting'));}updateClockTheme();showChristmasClock();});
fitViewport();
clock.start();
if(document.hidden)brightness.suspend();else brightness.requestLocation();
const requiredAssets = ['thumbs-up.svg','seat-belt','no-food-drink','no-smoking-vaping','cctv','tip','buckle-base','buckle-tongue'];
Promise.all(requiredAssets.map(name=>new Promise((resolve,reject)=>{
  const asset = new Image();
  asset.onload = resolve;
  asset.onerror = ()=>reject(new Error('Sign image unavailable: '+name));
  asset.src = './Grafiki/signs/'+name+(name.includes('.')?'':'.png');
}))).then(async()=>{
  let saved = {};
  try { saved = JSON.parse(sessionStorage.getItem(UPDATE_STATE)||'{}'); sessionStorage.removeItem(UPDATE_STATE); } catch { /* Start safely if storage is unavailable. */ }
  started = true;
  toggle.disabled = false;
  layoutToggle.disabled = false;
  clockOnlyToggle.disabled = false;
  if(document.hidden) { controller.nextPair=saved.nextPair===1 ? 1 : 0; controller.state={kind:controller.clockOnly?'CLOCK_ONLY':'CLOCK_WAITING_FOR_MINUTE'}; controller.suspend(); }
  // Pairing must be able to interrupt the first rolling entrance, without waiting for it.
  else controller.start(saved || {}).catch(error=>console.warn(error.message));
  try{if(localStorage.getItem('zapnij-pasy-remote-pair-v1')||/^#supervisor-invite=/.test(location.hash))loadRemote();}catch{/* Local clock remains available. */}
}).catch(error=>console.warn(error.message));
checkForUpdates = startUpdates({
  isBusy:()=>ripple.busy || transition.busy || blackout.busy || dateFlap.busy || decorations.leaving || modules.some(module=>module.pending!==undefined),
  deferReload:()=>!controller.safeToReload || !!remote?.manualArm || !brightness.panel.hidden,
  beforeReload:()=>{try{sessionStorage.setItem(UPDATE_STATE,JSON.stringify(controller.snapshot()));}catch{} suspend();}
}) || (()=>{});

async function loadRemote({show=false}={}) {
  if(remote){if(show)remote.show();return remote;}
  if(!remoteLoading)remoteLoading=(async()=>{
    const {RemoteDisplay}=await import('./remote/display.bundle.js?v=vGPT_2.29.0');
    remote=new RemoteDisplay({controller,preferLocal:fallbackInteractions>0,onListeningActive:()=>{if(!controller.clockOnly&&!controller.manualCycle)music.cancel();}});
    void remote.initialize().catch(()=>remote.notice("Brak łączności z Pilotem."));return remote;
  })().catch(()=>{remoteLoading=null;console.warn('Pilot niedostępny; zegar i lokalny dotyk działają.');return null;});
  const ready=await remoteLoading;
  if(ready&&show)ready.show();
  else if(show){
    const panel=document.createElement('section');panel.className='pairing-panel';panel.setAttribute('role','dialog');
    const text=document.createElement('p');text.textContent='Parowanie niedostępne. Sprawdź połączenie i ponownie otwórz aplikację. Zegar działa lokalnie.';
    const close=document.createElement('button');close.textContent='Wróć do zegara';close.onclick=()=>panel.remove();
    const musicButton=document.createElement('button');musicButton.textContent='Pokaz muzyki TBox';musicButton.onclick=()=>{panel.remove();music.open();};
    panel.append(text,musicButton,close);document.body.append(panel);
  }
  return ready;
}
