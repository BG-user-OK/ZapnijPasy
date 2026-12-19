// Zapnij Pasy vGPT_2.27.0 — one cancellable camera/rolling-piggy timeline.
export const EXTRAS_DURATION=60000;
export const PIGGY_DURATION=19000;
export const EXTRAS_STEPS=Object.freeze([
 {name:'camera-enter',start:0,end:4000},{name:'camera-visible',start:4000,end:34000},
 {name:'camera-exit',start:34000,end:38000},{name:'black',start:38000,end:41000},
 {name:'piggy-enter',start:41000,end:45000},{name:'piggy-hold',start:45000,end:56000},
 {name:'piggy-exit',start:56000,end:60000}
]);
export function extrasPhase(elapsed){return EXTRAS_STEPS.find(step=>elapsed<step.end)?.name||'complete';}
export function extrasGeometry({width,height,size,marginX=12,marginY=10}) {
 const diameter=Math.max(1,Math.min(size,width-2*marginX,height-2*marginY));
 const centerX=(width-diameter)/2;
 return {size:diameter,cameraStart:-diameter,cameraTop:marginY,cameraBottom:height-diameter-marginY,cameraEnd:height,
  centerX,piggyStart:width,piggyEnd:-diameter,centerY:(height-diameter)/2,
  rollStart:(width-centerX)/(diameter/2)*180/Math.PI,rollEnd:(-diameter-centerX)/(diameter/2)*180/Math.PI};
}
// The rating is drawn only during the stationary part of the existing roll.
// At 50% the wheel has been upright for exactly half its hold.
function addRating(actor) {
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 512 512');
  svg.setAttribute('aria-hidden','true');
  svg.classList.add('pig-rating');
  // Restore the white field and the green rim behind the six original symbols.
  svg.innerHTML=`
    <path fill="#02f556" d="M29 254H65L95 319H128L165 366H354V344L399 276H410V217H476L482 254C482 376 381 478 255 478S29 376 29 254Z"/>
    <path fill="#fbfcfb" d="M61 243H95L109 300H155L165 313V347H352V309Q371 292 376 263H400V207H443L448 243C448 345 362 427 255 427S61 345 61 243Z"/>
  `;
  const marks=[[107,355],[171,390],[255,406],[337,391],[402,362],[426,274]];
  marks.forEach(([x,y],i)=>{
    const g=document.createElementNS(svg.namespaceURI,'g');
    g.setAttribute('transform','translate('+x+' '+y+')');
    g.style.setProperty('--arrival',String(.52+.037*i));
    const badge=i===5?`
      <path d="M-25 -5Q-5 -19 -2 -32Q2 -37 7 -30Q11 -20 7 -9H25C38 -10 37 6 29 6C37 10 34 20 27 21C32 26 29 34 21 34Q18 41 -1 39L-24 34Z" fill="#fff" stroke="#060607" stroke-width="6" stroke-linejoin="round"/>
      <rect x="-39" y="-8" width="18" height="43" rx="4" fill="#009dff" stroke="#060607" stroke-width="6" transform="rotate(-6)"/>
      <path d="M-16 -32l-5 -9M13 -42l3 -9M30 -30l9 -7M37 -16l11 -2" stroke="#050505" stroke-width="5.5" stroke-linecap="round"/>`:`
      <path fill="#ffca00" stroke="#070501" stroke-width="7" stroke-linejoin="round" d="M0 -37L12 -14L37 -10L19 8L23 34L0 22L-23 34L-19 8L-37 -10L-12 -14Z"/>
      <path fill="#ff8d00" d="M-18 27L0 2L30 -8L15 7L19 27L0 18Z"/>
      <path fill="#fff293" d="M-27 -8L-10 -11L0 -29L-4 -5Z"/>`;
    g.innerHTML='<g class="rating-arrival">'+badge+'</g><g transform="translate(9 -16)"><path class="rating-glint" fill="white" d="M0 -45L6 -6L40 0L6 6L0 45L-6 6L-40 0L-6 -6Z"/></g>';
    svg.append(g);
  });
  actor.append(svg);
}
export class ExtrasAnimation {
 constructor(host,{reducedMotion=()=>false,now=()=>Date.now(),schedule=(fn,ms)=>setTimeout(fn,ms),cancel=id=>clearTimeout(id),measure,cameraEnabled=()=>true}={}) {
  this.cameraEnabled=cameraEnabled;this.host=host;this.reducedMotion=reducedMotion;this.now=now;this.schedule=schedule;this.cancelTimer=cancel;this.pending=null;this.startedAt=0;this.duration=EXTRAS_DURATION;
  this.measure=measure||(()=>{
   const rect=host.getBoundingClientRect(),style=getComputedStyle(host);
   return {width:rect.width,height:rect.height,size:Math.min(rect.width,rect.height),
    marginX:Math.max(parseFloat(style.paddingLeft)||0,parseFloat(style.paddingRight)||0),marginY:Math.max(parseFloat(style.paddingTop)||0,parseFloat(style.paddingBottom)||0)};
  });
  host.addEventListener('animationend',event=>{
   if(this.pending&&event.target===this.host.querySelector('.extras-piggy')&&['extras-piggy-travel','extras-piggy-reduced'].includes(event.animationName)&&this.now()-this.startedAt>=this.duration-32)this.finish(true);
  });
 }
 prepare(){
  let scene=this.host.querySelector('.extras-scene');if(scene)return scene;
  scene=document.createElement('div');scene.className='extras-scene';
  for(const [name,asset,alt] of [['camera','cctv','Monitoring'],['piggy','tip','Skarbonka na napiwki']]){
   const actor=document.createElement('div');actor.className='extras-'+name;
   const img=document.createElement('img');img.src='./Grafiki/signs/'+asset+'.png';img.alt=alt;img.width=img.height=512;
   actor.append(img);
   if(name==='piggy'&&this.host.parentElement?.dataset.festive==='true')addRating(actor);
   scene.append(actor);
  }
  this.host.append(scene);return scene;
 }
 configure(){
  const scene=this.prepare(),g=extrasGeometry(this.measure());
  for(const [name,value]of Object.entries({size:g.size,'camera-start':g.cameraStart,'camera-top':g.cameraTop,'camera-bottom':g.cameraBottom,'camera-end':g.cameraEnd,'center-x':g.centerX,'piggy-start':g.piggyStart,'piggy-end':g.piggyEnd,'center-y':g.centerY}))scene.style.setProperty('--extras-'+name,value+'px');
  scene.style.setProperty('--extras-roll-start',g.rollStart+'deg');scene.style.setProperty('--extras-roll-end',g.rollEnd+'deg');
 }
 apply(elapsed){
  const scene=this.prepare();scene.classList.remove('is-extras-running');
  for(const actor of scene.querySelectorAll('.extras-camera,.extras-piggy,.extras-piggy img')){actor.style.removeProperty('transform');actor.style.removeProperty('opacity');}
  const camera=this.cameraEnabled();scene.classList.toggle('is-piggy-only',!camera);
  scene.style.setProperty('--extras-delay',-elapsed+'ms');scene.style.setProperty('--piggy-delay',((camera?41000*this.duration/EXTRAS_DURATION:0)-elapsed)+'ms');scene.style.setProperty('--camera-duration',(38000*this.duration/EXTRAS_DURATION)+'ms');scene.style.setProperty('--piggy-duration',(camera?19000*this.duration/EXTRAS_DURATION:this.duration)+'ms');
  scene.classList.toggle('is-extras-reduced',this.reducedMotion());this.configure();
  void scene.offsetHeight;scene.classList.add('is-extras-running');
 }
 play({elapsed=0,duration=this.cameraEnabled()?EXTRAS_DURATION:PIGGY_DURATION}={}) {
  this.cancel();this.duration=Number.isFinite(duration)?Math.max(this.cameraEnabled()?30000:PIGGY_DURATION,Math.min(120000,duration)):EXTRAS_DURATION;elapsed=Math.max(0,Math.min(this.duration,elapsed));this.startedAt=this.now()-elapsed;
  this.apply(elapsed);
  if(elapsed>=this.duration){this.finish(true);return Promise.resolve(true);}
  return new Promise(resolve=>{this.pending={resolve,timer:this.schedule(()=>this.finish(true),this.duration-elapsed+150)};});
 }
 finish(completed){
  if(completed){
   const scene=this.host.querySelector('.extras-scene');
   if(scene){
    // Snapshot clones must retain the final black frame, never restart CSS travel.
    for(const actor of scene.querySelectorAll('.extras-camera,.extras-piggy,.extras-piggy img'))actor.style.opacity='0';
    scene.classList.remove('is-extras-running');
   }
  }
  const pending=this.pending;this.pending=null;if(pending){this.cancelTimer(pending.timer);pending.resolve(completed);}
 }
 cancel(){
  const scene=this.host.querySelector('.extras-scene');
  if(scene){
   // Preserve the current pose in the outgoing mechanical-flap snapshot.
   for(const actor of scene.querySelectorAll('.extras-camera,.extras-piggy,.extras-piggy img')){
    const style=getComputedStyle(actor);actor.style.transform=style.transform;actor.style.opacity=style.opacity;
   }
   scene.classList.remove('is-extras-running');
  }
  this.finish(false);
 }
 resize(){
  const scene=this.host.querySelector('.extras-scene');
  if(!scene)return;
  this.configure();
  if(this.host.parentElement?.dataset.festive==='true'&&!scene.querySelector('.pig-rating')){
   addRating(scene.querySelector('.extras-piggy'));
   if(this.pending)this.updateMotion();
  }
 }
 updateMotion(){if(this.pending)this.apply(Math.max(0,Math.min(this.duration,this.now()-this.startedAt)));}
}
