// Zapnij Pasy vGPT_2.29.0 — short taps on the four live display quadrants.
export const RIPPLE_MS = 2000;
const TAU = 2*Math.PI;
const clamp = x => Math.max(0, Math.min(1,x));
const smooth = x => clamp(x)**2*(3-2*clamp(x));
const crests = [1, .55, .28, .12];
const spacing = [0, 76, 142, 200];
const widths = [42, 34, 30, 27];

export function waveGeometry(rect, point) {
  const {width:w, height:h} = rect;
  const x = Math.max(0,Math.min(w,point.clientX-rect.left));
  const y = Math.max(0,Math.min(h,point.clientY-rect.top));
  const reach = Math.hypot(Math.max(x,w-x), Math.max(y,h-y));
  return {x,y,w,h,reach,unit:Math.hypot(w,h)/826};
}

// Signed radial slope drives refraction. Each crest has an inner and outer face.
// The tail clears even the farthest corner before the tap is handed off.
export function waveProfile({reach,unit},ms) {
  const t = clamp(ms/RIPPLE_MS);
  // Scale the original impact and travelling crests together.
  const profileMs = t*1400;
  const impact = smooth((profileMs+32)/150)*(1-smooth((profileMs-110)/210));
  const front = (reach/unit+234)*clamp((t-.055)/.945);
  const rings = crests.map((gain,i)=>{
    const r = front-spacing[i];
    return {r, width:widths[i], strength:gain*smooth(r/46)/(1+.0018*Math.max(0,r))};
  }).filter(ring=>ring.strength>0);
  return {impact, bowl:40+42*smooth(profileMs/210), rings};
}

export function radialSlope(distance, {impact,bowl,rings}) {
  let slope = 0;
  if (impact && distance<bowl) slope = .88*impact*Math.sin(Math.PI*distance/bowl)**2;
  for (const {r,width,strength} of rings) {
    const d = (distance-r)/width;
    if (Math.abs(d)<1) slope -= .74*(1-.65*impact)*strength*Math.sin(Math.PI*d)*(1-d*d);
  }
  return clamp(.5+.5*clamp(distance/16)*slope);
}

// Encode (unit normal X, unit normal Y, radius) once. A 256-sample lookup
// changes the radial profile per frame, never copying the screen into a bitmap.
function polarMap(doc) {
  const size=384, canvas=doc.createElement('canvas');
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d'), pixels=ctx.createImageData(size,size);
  for(let y=0,k=0;y<size;y++) for(let x=0;x<size;x++){
    const dx=x+.5-size/2, dy=y+.5-size/2, d=Math.sqrt(dx*dx+dy*dy);
    pixels.data[k++]=127.5+127.5*dx/d;
    pixels.data[k++]=127.5+127.5*dy/d;
    pixels.data[k++]=510*d/size;
    pixels.data[k++]=255;
  }
  ctx.putImageData(pixels,0,0);
  return canvas.toDataURL();
}

function refraction(doc) {
  const node=(name,attrs,parent)=>{
    const el=doc.createElementNS('http://www.w3.org/2000/svg',name);
    for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value);
    parent?.append(el);
    return el;
  };
  const svg=node('svg',{width:0,height:0,'aria-hidden':true,style:'position:absolute;pointer-events:none'});
  const filter=node('filter',{id:'water-refraction',filterUnits:'userSpaceOnUse',x:0,y:0,
    'color-interpolation-filters':'sRGB'},svg);
  const field=node('feImage',{href:polarMap(doc),preserveAspectRatio:'none',result:'polar'},filter);
  node('feColorMatrix',{in:'polar',values:'0 0 1 0 0  0 0 1 0 0  0 0 1 0 0  0 0 0 1 0'},filter);
  const transfer=node('feComponentTransfer',{result:'slope'},filter);
  const channels=['feFuncR','feFuncG'].map(name=>node(name,{type:'table'},transfer));
  // (.5 + 2 * (direction - .5) * (slope - .5)) converts back to vector offsets.
  node('feComposite',{in:'polar',in2:'slope',operator:'arithmetic',k1:2,k2:-1,k3:-1,k4:1},filter);
  const soften=node('feGaussianBlur',{edgeMode:'duplicate',result:'offsets'},filter);
  const bend=node('feDisplacementMap',{in:'SourceGraphic',in2:'offsets',
    xChannelSelector:'R',yChannelSelector:'G'},filter);
  doc.body.append(svg);
  return {
    place({w,h,x,y,unit,reach}){
      const size=reach+12*unit;
      filter.setAttribute('width',w);filter.setAttribute('height',h);
      field.setAttribute('x',x-size);field.setAttribute('y',y-size);
      field.setAttribute('width',2*size);field.setAttribute('height',2*size);
      soften.setAttribute('stdDeviation',size/182);
      bend.setAttribute('scale',52*unit);
      this.step=size/(255*unit);
    },
    draw(profile){
      const table=Array.from({length:256},(_,i)=>radialSlope(i*this.step,profile).toFixed(4)).join(' ');
      for(const fn of channels)fn.setAttribute('tableValues',table);
    }
  };
}

// A narrow cool reflection, a broader trough and a soft secondary reflection.
// Vary their intensity around the circumference as if lit from the top left.
function reflections(ctx,{w,h,unit},{impact,bowl,rings}) {
  ctx.clearRect(-w/unit,-h/unit,2*w/unit,2*h/unit);
  const band=(r,width,alpha,stops)=>{
    const outer=r+width, inner=r-width;
    const g=ctx.createRadialGradient(0,0,Math.max(0,inner),0,0,outer);
    for(const [at,color] of stops){
      const d=inner+at*2*width;
      if(d>=0)g.addColorStop(clamp((d-Math.max(0,inner))/Math.min(outer,2*width)),color);
    }
    ctx.globalAlpha=clamp(alpha);
    ctx.fillStyle=g;
    ctx.beginPath();ctx.arc(0,0,outer,0,TAU);
    if(inner>0)ctx.arc(0,0,inner,0,TAU,true);
    ctx.fill();
  };
  if(impact)band(bowl/2,bowl/2,impact,[
    [0,'#000617b0'],[.37,'#00142799'],[.6,'#010618cf'],[.68,'#4367894d'],[.755,'#81b5cf7a'],
    [.795,'#f5fffff0'],[.82,'#a8defa85'],[.86,'#32759d39'],[.89,'#07233860'],[.96,'#aee7ff40'],[1,'#93ceff00']
  ]);
  for(const {r,width,strength} of rings)band(r,width,Math.pow(strength,.69),[
    [0,'#17233700'],[.105,'#bbe4ff31'],[.155,'#59799123'],[.24,'#02081885'],[.32,'#000314cc'],[.405,'#10213764'],
    [.48,'#629dc341'],[.54,'#b3dff3a8'],[.568,'#faffffff'],[.588,'#daffffda'],[.64,'#72b9dd73'],
    [.69,'#1d57732f'],[.72,'#001a2a76'],[.765,'#93cee74c'],[.83,'#09344d00'],[1,'#00000000']
  ]);
  ctx.globalAlpha=1;
  if(ctx.createConicGradient){
    const light=ctx.createConicGradient(-2.28,0,0);
    for(const [angle,alpha] of [[0,1],[.12,.42],[.25,.29],[.43,.68],[.55,.9],[.67,.33],[.8,.4],[.97,1],[1,1]])
      light.addColorStop(angle,'rgba(255,255,255,'+alpha+')');
    ctx.globalCompositeOperation='destination-in';ctx.fillStyle=light;
    ctx.fillRect(-w/unit,-h/unit,2*w/unit,2*h/unit);
    ctx.globalCompositeOperation='source-over';
  }
}

function surface(stage,rect,geometry,map){
  const doc=stage.ownerDocument;
  const canvas=doc.createElement('canvas');
  canvas.className='water-reflections';
  canvas.setAttribute('aria-hidden','true');
  Object.assign(canvas.style,{left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px'});
  const scale=Math.min(1.5,doc.defaultView.devicePixelRatio||1,1280/Math.max(rect.width,rect.height));
  canvas.width=Math.round(rect.width*scale);canvas.height=Math.round(rect.height*scale);
  const ctx=canvas.getContext('2d');
  ctx.scale(canvas.width/rect.width,canvas.height/rect.height);
  ctx.translate(geometry.x,geometry.y);ctx.scale(geometry.unit,geometry.unit);
  map?.place(geometry);
  doc.body.append(canvas);
  if(map)stage.classList.add('water-active');
  return {
    draw(ms){
      const profile=waveProfile(geometry,ms);
      map?.draw(profile);
      reflections(ctx,geometry,profile);
    },
    clear(){stage.classList.remove('water-active');canvas.remove();}
  };
}

export class WaterRipple {
  constructor(stage,reducedMotion){
    this.stage=stage;
    this.reducedMotion=reducedMotion;
    this.view=stage.ownerDocument?.defaultView;
    this.active=null;
    if(!reducedMotion())this.prepare();
  }
  prepare(){
    if(this.map!==undefined||!this.view?.SVGFEDisplacementMapElement)return;
    try {this.map=refraction(this.stage.ownerDocument);} catch {this.map=null;}
  }
  get busy(){return !!this.active;}
  cancel(){
    const job=this.active;
    if(!job)return;
    this.active=null;
    this.view.cancelAnimationFrame(job.frame);
    job.surface?.clear();
  }
  play(point,action){
    if(this.busy)return;
    if(!this.view||!point||point.detail===0||this.reducedMotion())return action();
    const rect=this.stage.getBoundingClientRect();
    if(!(rect.width&&rect.height))return action();
    this.prepare();
    const job={start:this.view.performance.now()};
    this.active=job;
    const tick=()=>{
      if(this.active!==job)return;
      if(this.stage.ownerDocument.hidden){this.cancel();return;}
      const elapsed=this.view.performance.now()-job.start;
      if(elapsed<RIPPLE_MS&&!this.reducedMotion()){
        try{
          job.surface.draw(elapsed);
          job.frame=this.view.requestAnimationFrame(tick);
          return;
        }catch{/* An unavailable renderer must never block a control. */}
      }
      this.cancel();
      action();
    };
    try {job.surface=surface(this.stage,rect,waveGeometry(rect,point),this.map);}
    catch {this.cancel();return action();}
    tick();
  }
}
