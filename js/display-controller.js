// Zapnij Pasy vGPT_2.26.0 — explicit display sequence; all durations use timestamp deadlines.
import { CONFIRMATION_STEPS } from './confirmation-animation.js?v=vGPT_2.26.0';
import { EXTRAS_DURATION, PIGGY_DURATION } from './extras-animation.js?v=vGPT_2.26.0';
import { PROHIBITION_ROLL_DURATION } from './prohibition-animation.js?v=vGPT_2.26.0';
export const SOLO_CLOCK_DURATION=120000;
export function minuteSlot(preferred,minimum,offset=54000){
  const target=Math.round((preferred-offset)/60000)*60000+offset;
  return target<minimum?target+Math.ceil((minimum-target)/60000)*60000:target;
}
export const CLOCK_ONLY_KEY='zapnij-pasy-clock-only-v1';
export class DisplayController {
  constructor({ effects, now = () => Date.now(), schedule = (fn, ms) => setTimeout(fn, ms), cancel = id => clearTimeout(id), continuous = () => false, cameraEnabled=()=>true, passengerAllowed=()=>true, align=true, storage = null }) {
    this.effects = effects;this.passengerAllowed=passengerAllowed;
    this.now = now;
    this.schedule = schedule;
    this.cancel = cancel;
    this.state = { kind:'STOPPED' };
    this.nextPair = 0;
    this.manualCycle = false;
    this.soloAfterPassenger = false;
    this.token = 0;
    this.timer = null;
    this.suspended = false;
    this.lastTap = null;
    this.continuous=continuous;this.cameraEnabled=cameraEnabled;this.align=align;
    this.storage=storage;this.clockOnly=false;
    try{this.clockOnly=storage?.getItem(CLOCK_ONLY_KEY)==='true';}catch{/* Local operation remains available. */}
  }
  invalidate() {
    ++this.token;
    if (this.timer !== null) this.cancel(this.timer);
    this.timer = null;
  }
  enter(state) { this.invalidate(); this.state = state; return this.token; }
  valid(token) { return token === this.token && !this.suspended; }
  waitUntil(deadline, action, token = this.token) {
    this.state.deadline = deadline;
    const tick = () => {
      this.timer = null;
      if (!this.valid(token)) return;
      const remaining = deadline - this.now();
      if (remaining <= 0) action();
      else this.timer = this.schedule(tick, Math.min(remaining, 1000));
    };
    tick();
  }
  async reveal(view, token, animate = true) {
    await this.effects.show(view, { animate });
    return this.valid(token);
  }
  start({ nextPair = 0 } = {}) {
    this.nextPair = nextPair === 1 ? 1 : 0;
    this.suspended = false;
    if(!this.passengerAllowed())this.setClockOnly(true);
    if(this.clockOnly)return this.restoreClockOnly(false);
    return this.restoreClock(this.continuous());
  }
  setClockOnly(value){
    this.clockOnly=value;
    try{this.storage?.setItem(CLOCK_ONLY_KEY,String(value));}catch{/* A refused preference cannot disable the clock. */}
    this.effects.clockOnly?.(value);
  }
  enterClockOnly({animate=true}={}){
    if(this.suspended||this.clockOnly&&this.state.kind==='CLOCK_ONLY')return false;
    this.endManualCycle(false);
    this.setClockOnly(true);
    const token=this.enter({kind:'CLOCK_ONLY',phase:'fade'});
    this.effects.cancel();
    return (async()=>{
      const cleared=await this.effects.fadeToBlack?.({animate});
      if(!this.valid(token)||cleared===false)return;
      this.state.phase='transition';
      if(!await this.reveal('solo',token,animate))return;
      this.finishClockOnly();
    })();
  }
  toggleClockOnly(options){
    return this.clockOnly?this.leaveClockOnly(options):this.enterClockOnly(options);
  }
  leaveClockOnly(){
    if(this.suspended||!this.clockOnly)return false;
    return this.beginPresentation();
  }
  canPresent(){return this.manualCycle||this.passengerAllowed();}
  endManualCycle(continuing){
    if(!this.manualCycle)return;
    this.manualCycle=false;
    this.effects.manualFinished?.(continuing);
  }
  async startDiscreetIntro(token){
    if(!this.valid(token))return;
    this.state.phase='darkening';
    this.effects.introStarted?.();
    if(!await this.effects.introFade()||!this.valid(token))return;
    this.state.phase='revealing';
    if(!await this.reveal('rules',token,true))return;
    this.nextPair=1;
    this.enter({kind:'GRAPHIC_PAIR_VISIBLE',pair:0,phase:'hold'});
    this.holdRules();
  }
  async beginPresentation({manual=false,discreet=false}={}){
    if(!manual&&!this.canPresent()){this.enterClockOnly({animate:false});return false;}
    if(this.suspended||this.state.kind.startsWith('PASSENGER'))return false;
    this.showStartedAt=this.now();
    this.nextPair=0;
    this.soloAfterPassenger=false;
    if(manual)this.manualCycle=true;
    if(discreet&&manual&&this.clockOnly){
      this.clockOnlyLayoutPending=false;
      const token=this.enter({kind:'Q4_INTRO',phase:'delay'});
      this.effects.freezeCover?.();this.setClockOnly(false);
      this.effects.manualPlayback?.();
      this.waitUntil(this.now()+4000,()=>this.startDiscreetIntro(token),token);
      return true;
    }
    const wasSolo=this.clockOnly;this.clockOnlyLayoutPending=false;this.setClockOnly(false);
    const token=this.enter({kind:'NORMAL_RESUMING',phase:'clock-hold',view:wasSolo?'solo':'clock'});this.effects.cancel();
    if(manual)this.effects.manualPlayback?.();
    // Preserve the visible clock/date without an entrance, black fade or immediate prohibitions.
    if(!await this.reveal(wasSolo?'solo':'clock',token,false))return false;
    const deadline=this.align&&!this.continuous()?minuteSlot(this.now()+60000,this.now()+30000,5000):this.now()+60000;
    this.waitUntil(deadline,()=>this.showPair(0),token);return true;
  }
  slideDuration(nominal=60000){
    return this.align&&!this.continuous()?minuteSlot(this.now()+nominal,this.now()+Math.min(30000,nominal))-this.now():nominal;
  }
  async restoreClockOnly(animate=false){
    const token=this.enter({kind:'CLOCK_ONLY',phase:'transition'});
    if(!await this.reveal('solo',token,animate))return;
    this.finishClockOnly();
  }
  finishClockOnly(){
    this.state.phase='hold';
    if(this.clockOnlyLayoutPending){this.clockOnlyLayoutPending=false;return this.restoreClockOnly(false);}
    this.effects.idle?.();
    if(!this.continuous()&&this.effects.music)this.waitUntil(this.now()+SOLO_CLOCK_DURATION,()=>this.soloMusic());
  }
  async soloMusic(){
    if(this.suspended||!this.clockOnly||this.continuous())return;
    const token=this.enter({kind:'CLOCK_ONLY',phase:'music'});
    const shown=await this.effects.music({isCurrent:()=>this.valid(token)&&this.clockOnly&&!this.continuous(),duration:()=>this.slideDuration()});
    if(!this.valid(token))return;
    // An unavailable cover leaves the live clock untouched; try at the next solo cycle.
    if(shown)return this.restoreClockOnly(true);
    return this.finishClockOnly();
  }
  async restoreClock(animate = true, {allowMusic=false}={}) {
    if(this.soloAfterPassenger){
      this.soloAfterPassenger=false;
      return this.enterClockOnly({animate});
    }
    if(!this.canPresent()){this.setClockOnly(true);return this.restoreClockOnly(animate);}
    if(allowMusic&&!this.continuous()&&!this.clockOnly&&this.effects.music){
      const token=this.enter({kind:'MUSIC',phase:'presentation'});
      await this.effects.music({isCurrent:()=>this.valid(token),duration:()=>this.slideDuration()});
      if(!this.valid(token))return;
    }
    if(this.clockOnly)return this.restoreClockOnly(animate);
    if(this.continuous()){
      if(await this.showPair(this.nextPair,{animate}))this.effects.idle?.();
      return;
    }
    const token = this.enter({kind:'CLOCK', phase:'transition'});
    if (!await this.reveal('clock', token, animate)) return;
    this.state = {kind:'CLOCK_WAITING_FOR_MINUTE', minute:Math.floor(this.now()/60000)};
    this.effects.idle?.();
  }
  onClockMinute(time, { natural = false, completed = Promise.resolve() } = {}) {
    if(this.clockOnly||this.continuous())return;
    if(!this.suspended&&this.state.kind==='NORMAL_RESUMING'&&natural){
      const token=this.token;Promise.resolve(completed).then(()=>{
        if(!this.valid(token)||this.state.kind!=='NORMAL_RESUMING'||this.state.deadline>=this.now()+5000)return;
        if(this.timer!==null)this.cancel(this.timer);this.waitUntil(this.now()+5000,()=>this.showPair(0),token);
      });return;
    }
    if (this.suspended || this.state.kind !== 'CLOCK_WAITING_FOR_MINUTE') return;
    if (!natural) { this.state.minute = time.minute; return; }
    if (time.minute <= this.state.minute) return;
    const token = this.enter({kind:'CLOCK_POST_MINUTE_WAIT', phase:'digits', minute:time.minute});
    Promise.resolve(completed).then(() => {
      if (!this.valid(token)) return;
      this.state.phase = 'delay';
      this.waitUntil(this.now()+5000, () => this.showPair(this.nextPair), token);
    });
  }
  async showPair(pair,{animate=true}={}) {
    if(!this.canPresent()){this.enterClockOnly({animate:false});return false;}
    if(this.clockOnly)return false;
    const token = this.enter({kind:'GRAPHIC_PAIR_VISIBLE', phase:'transition', pair});
    if (!await this.reveal(pair === 0 ? 'rules' : 'extras', token,animate)) return false;
    this.nextPair = pair === 0 ? 1 : 0;
    if(pair===1){
      this.state.phase='sequence';this.state.startedAt=this.now();this.state.duration=this.slideDuration(this.cameraEnabled()?EXTRAS_DURATION:PIGGY_DURATION);this.state.deadline=this.now()+this.state.duration;
      this.runExtras(token);return true;
    }
    this.state.phase = 'hold';
    this.holdRules();return true;
  }
  holdRules(){
    const token=this.token;
    const end=this.align&&!this.continuous()?minuteSlot(this.now()+64000,this.now()+34000)-4000:this.now()+60000;
    this.waitUntil(end, () => this.finishPair(), token);
    return true;
  }
  finishPair(){
    if(this.state.pair===0&&this.effects.departRules)return this.departRules();
    return this.restoreClock(true);
  }
  async departRules({startedAt=this.now()}={}){
    const token=this.enter({kind:'GRAPHIC_PAIR_VISIBLE',phase:'exit',pair:0,startedAt,deadline:startedAt+PROHIBITION_ROLL_DURATION});
    const completed=await this.effects.departRules({elapsed:Math.max(0,this.now()-startedAt)});
    if(this.valid(token)&&completed!==false)return this.restoreClock(true);
  }
  layoutChanged(){
    if(this.manualCycle&&this.state.kind==='MUSIC')return;
    if(this.state.kind==='MUSIC'){this.enter({kind:'CLOCK',phase:'interrupt'});this.effects.cancel();return this.restoreClock(false);}
    if(this.clockOnly&&this.state.phase==='music'){this.invalidate();this.effects.cancel();if(!this.suspended)return this.restoreClockOnly(false);return;}
    if(this.clockOnly){if(!this.suspended&&this.state.phase==='hold')return this.restoreClockOnly(false);this.clockOnlyLayoutPending=true;return;}
    if(!this.suspended&&this.continuous()&&this.state.kind.startsWith('CLOCK'))return this.restoreClock(true);
  }
  extrasPreferenceChanged(){
    if(!this.suspended&&this.state.kind==='GRAPHIC_PAIR_VISIBLE'&&this.state.pair===1)return this.showPair(1,{animate:false});
  }
  async runExtras(token) {
    const elapsed=Math.max(0,this.now()-this.state.startedAt);
    const completed=await this.effects.extras({elapsed,duration:this.state.duration||EXTRAS_DURATION});
    if(!this.valid(token)||completed===false)return;
    if(!this.manualCycle)return this.restoreClock(true,{allowMusic:true});
    return this.finishManualRound();
  }
  async finishManualRound(){
    if(!this.continuous()&&this.effects.music){
      const musicToken=this.enter({kind:'MUSIC',phase:'manual'});
      await this.effects.music({isCurrent:()=>this.valid(musicToken),duration:()=>this.slideDuration()});
      if(!this.valid(musicToken))return;
    }
    const continuing=this.effects.manualContinue?.()??this.passengerAllowed();
    this.endManualCycle(continuing);
    if(!continuing)return this.enterClockOnly();
    return this.restoreClock(true);
  }
  tap() {
    if (this.suspended) return false;
    const time = this.now();
    if (this.lastTap !== null && time >= this.lastTap && time-this.lastTap < 400) return false;
    this.lastTap = time;
    if (this.state.kind === 'PASSENGER') this.confirmPassenger();
    else this.startPassenger();
    return true;
  }
  startPassenger({animate = true,manual=false} = {}) {
    if(!manual&&!this.canPresent()){this.enterClockOnly({animate:false});return false;}
    if(this.clockOnly){this.nextPair=0;this.showStartedAt=this.now();}
    if(manual)this.manualCycle=true;
    if(this.manualCycle&&this.state.kind==='GRAPHIC_PAIR_VISIBLE')this.nextPair=this.state.pair;
    this.effects.dimBelts?.(true);this.clockOnlyLayoutPending=false;this.setClockOnly(false);
    this.enter({kind:'PASSENGER', phase:'interrupt'});
    if(!this.manualCycle)this.nextPair=0;
    this.effects.cancel();
    return this.passengerOne(animate);
  }
  async passengerOne(animate = true) {
    const token = this.enter({kind:'PASSENGER', phase:'one-transition'});
    if (!await this.reveal('belts', token, animate)) return;
    this.passengerOpen(token);
  }
  passengerOpen(token) {
    if(!this.valid(token))return;
    this.effects.resetInsertion?.();
    this.state.phase = 'one-hold';
    this.waitUntil(this.now()+1000, () => this.passengerTwo(), token);
  }
  async passengerTwo() {
    const token = this.enter({kind:'PASSENGER', phase:'inserting'});
    await this.effects.insert();
    if (!this.valid(token)) return;
    this.state.phase = 'fastened-hold';
    this.waitUntil(this.now()+1000, () => this.passengerRelease(), token);
  }
  async passengerRelease() {
    const token=this.enter({kind:'PASSENGER',phase:'retracting'});
    await this.effects.retract();
    if(this.valid(token))this.passengerOpen(token);
  }
  confirmPassenger({startedAt=this.now(),recover=false} = {}) {
    if(!this.canPresent()){this.enterClockOnly({animate:false});return false;}
    if(this.state.kind==='PASSENGER_CONFIRMED_WAIT')return;
    this.effects.dimBelts?.(false);
    const token=this.enter({kind:'PASSENGER_CONFIRMED_WAIT',confirmedAt:startedAt});
    this.effects.freeze();
    let index=0,phaseStartedAt=startedAt;
    if(recover) {
      while(index<CONFIRMATION_STEPS.length && phaseStartedAt+CONFIRMATION_STEPS[index].duration<=this.now())phaseStartedAt+=CONFIRMATION_STEPS[index++].duration;
      if(index===CONFIRMATION_STEPS.length){this.restoreClock(false);return;}
    }
    // Initialization is synchronous: remote ACK confirms this applied state, not the entire celebration.
    this.confirmationStep(index,token,phaseStartedAt);
  }
  confirmationStep(index,token,phaseStartedAt=this.now()) {
    if(!this.valid(token))return;
    if(index>=CONFIRMATION_STEPS.length)return this.restoreClock();
    const step=CONFIRMATION_STEPS[index];
    Object.assign(this.state,{phase:step.name,stepIndex:index,phaseStartedAt,deadline:phaseStartedAt+step.duration});
    const completed=this.effects.confirmation(step.name,{elapsed:Math.max(0,this.now()-phaseStartedAt),duration:step.duration});
    if(!step.animation) {
      this.waitUntil(phaseStartedAt+step.duration,()=>this.confirmationStep(index+1,token),token);
    } else {
      return Promise.resolve(completed).then(()=>{if(this.valid(token))return this.confirmationStep(index+1,token);});
    }
  }
  suspend() {
    if (this.suspended) return;
    this.suspended = true;
    this.invalidate();
    this.effects.cancel();
  }
  async resume() {
    if (!this.suspended) return;
    this.suspended = false;
    if(!this.canPresent())this.setClockOnly(true);
    if(this.clockOnly)return this.restoreClockOnly(false);
    const saved = {...this.state};
    if (saved.kind === 'PASSENGER') return this.startPassenger({animate:false});
    if (saved.kind === 'PASSENGER_CONFIRMED_WAIT') {
      let index=saved.stepIndex,phaseStartedAt=saved.phaseStartedAt;
      while(index<CONFIRMATION_STEPS.length && phaseStartedAt+CONFIRMATION_STEPS[index].duration<=this.now())phaseStartedAt+=CONFIRMATION_STEPS[index++].duration;
      if(index===CONFIRMATION_STEPS.length)return this.restoreClock(false);
      const token=this.enter(saved);
      this.effects.freeze();
      return this.confirmationStep(index,token,phaseStartedAt);
    }
    if(saved.kind==='Q4_INTRO'){
      const token=this.enter({kind:'Q4_INTRO',phase:'delay'});
      if(!await this.reveal('solo',token,false))return;
      this.waitUntil(Math.max(this.now(),saved.deadline),()=>this.startDiscreetIntro(token),token);return;
    }
    if(saved.kind==='NORMAL_RESUMING'&&saved.phase==='clock-hold'&&saved.deadline>this.now()){
      const token=this.enter(saved);if(!await this.reveal(saved.view||'clock',token,false))return;
      this.waitUntil(saved.deadline,()=>this.showPair(0),token);return;
    }
    if(saved.kind==='GRAPHIC_PAIR_VISIBLE'&&saved.phase==='sequence'&&saved.deadline>this.now()){
      const token=this.enter(saved);
      if(!await this.reveal('extras',token,false))return;
      return this.runExtras(token);
    }
    if(this.manualCycle&&saved.kind==='MUSIC')return this.finishManualRound();
    if(this.manualCycle&&saved.kind==='GRAPHIC_PAIR_VISIBLE'&&(saved.phase==='transition'||saved.pair===1))return this.showPair(saved.pair,{animate:false});
    if(saved.kind==='GRAPHIC_PAIR_VISIBLE'&&saved.phase==='exit'&&saved.deadline>this.now()){
      const token=this.enter(saved);if(!await this.reveal('rules',token,false))return;
      return this.departRules({startedAt:saved.startedAt});
    }
    if (saved.kind === 'GRAPHIC_PAIR_VISIBLE' && saved.phase === 'hold' && saved.deadline > this.now()) {
      const token = this.enter(saved);
      if (!await this.reveal(saved.pair === 0 ? 'rules' : 'extras', token, false)) return;
      this.waitUntil(saved.deadline, () => this.finishPair(), token);
      return;
    }
    if (saved.kind === 'CLOCK_POST_MINUTE_WAIT' && saved.phase === 'delay' && saved.deadline > this.now()) {
      const token = this.enter(saved);
      if (!await this.reveal('clock', token, false)) return;
      this.waitUntil(saved.deadline, () => this.showPair(this.nextPair), token);
      return;
    }
    return this.restoreClock(false);
  }
  snapshot() { return {nextPair:this.nextPair}; }
  get safeToReload() { return !this.manualCycle&&!this.suspended && (this.state.kind==='CLOCK_ONLY'&&this.state.phase==='hold'||this.state.kind === 'CLOCK_WAITING_FOR_MINUTE'||(this.continuous()&&this.state.kind==='GRAPHIC_PAIR_VISIBLE'&&this.state.pair===0&&this.state.phase==='hold')); }
}
