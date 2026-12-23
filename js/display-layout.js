// Zapnij Pasy vGPT_2.29.0 — device-local layout; one live clock, one graphic surface.
export const LAYOUT_KEY='zapnij-pasy-layout-v1';
export const CLOCK_THEME_KEY='zapnij-pasy-clock-theme-v1';
const CHRISTMAS_SCALE=.8;
const CHRISTMAS_FACE_RATIO=.88;
export function layoutGeometry(width,height,portrait,padding){
  const regionHeight=portrait?height/2:height,gap=Math.max(5,Math.min(12,width*.012));
  const usableHeight=Math.max(1,regionHeight-padding.top-padding.bottom),moduleWidth=Math.max(1,(width-padding.left-padding.right-gap)/2);
  const cardHeight=Math.max(1,Math.floor(Math.min(usableHeight,moduleWidth*1.14)));
  const digitSize=Math.max(1,Math.floor(Math.min(cardHeight*1.14,moduleWidth*.94)));
  return {regionHeight,gap,moduleWidth,cardHeight,digitSize,signSize:Math.max(1,Math.floor(Math.min(usableHeight,(width-36)/2)))};
}
export function christmasClockGeometry(normal){
  const digitSize=normal.digitSize*CHRISTMAS_SCALE;
  return {moduleWidth:normal.moduleWidth*CHRISTMAS_SCALE,gap:normal.gap*CHRISTMAS_SCALE,digitSize,
    cardHeight:Math.min(normal.cardHeight*CHRISTMAS_SCALE,Math.ceil(digitSize*CHRISTMAS_FACE_RATIO))};
}
export class DisplayLayout{
  constructor({stage,clock,signs,document,storage=null}){
    Object.assign(this,{stage,clock,signs,storage});this.portrait=false;this.clockTheme='normal';
    try{this.portrait=storage?.getItem(LAYOUT_KEY)==='portrait';}catch{/* Landscape remains the default. */}
    try{const theme=storage?.getItem(CLOCK_THEME_KEY);if(['christmas','christmas2','sylwester'].includes(theme))this.clockTheme=theme;}catch{/* Normal remains available. */}
    this.blank=document.createElement('div');this.blank.className='blank-view';this.blank.setAttribute('aria-hidden','true');stage.append(this.blank);
  }
  bounds(){
    if(this.stage.dataset.festive==='true')return this.clock.getBoundingClientRect();
    const {width,height}=this.stage.getBoundingClientRect();return {width,height:this.portrait?height/2:height};
  }
  allowsClockTheme(width,height){return !this.portrait&&width>height;}
  effectiveClockTheme(width,height,solo){return this.allowsClockTheme(width,height)&&!solo?this.clockTheme:'normal';}
  setClockTheme(theme){
    if(!['normal','christmas','christmas2','sylwester'].includes(theme))return;
    this.clockTheme=theme;
    try{this.storage?.setItem(CLOCK_THEME_KEY,theme);}catch{/* The choice remains available until reload. */}
  }
  apply(transition){
    transition?.finish();this.stage.dataset.layout=this.portrait?'portrait':'landscape';
    transition?.configure(this.stage,{clock:this.portrait?this.blank:this.clock,signs:this.signs});
    if(this.portrait)this.clock.setAttribute('aria-hidden','false');
  }
  toggle(transition){
    this.portrait=!this.portrait;
    try{this.storage?.setItem(LAYOUT_KEY,this.portrait?'portrait':'landscape');}catch{/* Layout still works without persistence. */}
    this.apply(transition);return this.portrait;
  }
}
