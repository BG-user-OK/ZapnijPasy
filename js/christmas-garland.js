// Christmas2. Coordinates follow the original Toyota artwork, 719 x 407.
const tau = 2 * Math.PI;
const ease = x => (1 - Math.cos(Math.PI * Math.max(0, Math.min(1, x)))) / 2;
const bulbs = [
  // The garland, avoiding ornaments and the opening for the coins.
  [18,66],[34,49],[52,37],[59,15],[67,54],[80,29],[90,12],[99,48],[113,25],
  [132,40],[154,32],[172,14],[176,52],[194,27],[211,9],[227,34],[247,18],
  [253,46],[272,24],[281,51],[301,15],[301,67],[313,35],[324,9],[337,25],
  [385,15],[399,33],[414,14],[425,46],[437,68],[448,26],[464,11],[475,38],
  [494,23],[509,44],[523,12],[538,31],[552,50],[567,16],[585,36],[599,11],
  [622,27],[631,54],[648,13],[659,33],[676,57],[692,25],[699,66],
  // Tree lights run in strands, clear of the star, bow and taxi.
  [57,169],[74,169],[85,182],[40,182],[31,191],[25,212],[43,206],[65,214],
  [83,203],[95,215],[108,233],[92,242],[78,234],[63,240],[40,248],[26,240],
  [15,252],[26,269],[49,263],[61,273],[79,261],[97,268],[117,260],[121,285],
  [110,295],[93,286],[77,298],[54,291],[31,302],[14,289],[7,310],[43,316],
  [63,307],[24,343],[14,372],[28,389],[46,379]
];
const CYCLE_MS=20000;
export function garlandPose(ms) {
  const t=(ms%CYCLE_MS)/1000;
  const direction=Math.floor(ms/CYCLE_MS)%2===0?1:-1;
  // Restore the original 1 s turn in and 1.4 s turn out, ending on the opposite side.
  // Each atlas frame is a cosine-spaced angle. Undo that spacing for the timed turn.
  const yaw=ease(t-15)-ease((20-t)/1.4);
  const turn=112+direction*Math.round(224*Math.asin(yaw)/Math.PI);
  const smile=ease(t-16)*ease((18.65-t)/.65);
  const lift=Math.round(15*smile);
  return {t,frame:lift?224+lift:turn,slotX:20*direction,smile,
    flash:Math.pow(Math.max(0,1-Math.abs(t-17.35)/.42),2)};
}

function oval(c,x,y,rx,ry,color) {
  c.beginPath(); c.ellipse(x,y,rx,ry,0,0,tau); c.fillStyle=color; c.fill();
}
function gradient(c,x,y,r,...stops) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  stops.forEach(([at,color])=>g.addColorStop(at,color)); return g;
}
function sparkle(c,x,y,r) {
  c.save();
  c.translate(x,y);
  oval(c,0,0,r,r,gradient(c,0,0,r,[0,'white'],[.3,'#ffffe799'],[1,'#fff0']));
  c.fillStyle='white';
  for(let i=0;i<4;i++){
    c.rotate(Math.PI/2);
    c.beginPath(); c.moveTo(-r*.14,0);c.lineTo(0,-r*1.25);c.lineTo(r*.14,0);c.fill();
  }
  c.restore();
}
function bulbSprite(document) {
  const tile=document.createElement('canvas');
  tile.width=tile.height=48;
  const c=tile.getContext('2d');
  oval(c,24,24,24,24,gradient(c,24,24,24,[0,'#fff'],[.16,'#fff'],[.32,'#fffefebb'],[.6,'#fff9ee38'],[1,'#fff0']));
  return tile;
}
function lights(c,points,sprite,t) {
  c.clearRect(0,0,719,407);
  points.forEach(([x,y],i)=>{
    const phase=t*(.22+(i*17%29)*.012)+i*.618034;
    const strength=Math.pow(.5+.5*Math.cos(tau*phase),3);
    const r=4+(i%3)*.65+strength*5;
    c.globalAlpha=.22+.78*strength;
    c.drawImage(sprite,x-r,y-r,2*r,2*r);
    if(i%4===0&&strength>.71)sparkle(c,x,y,(strength-.71)*25);
  });
  c.globalAlpha=1;
}

// Shuffle whole coins once per cycle so a denomination stays fixed in flight.
export function coinBatch(random=Math.random) {
  const values=[5,5,5,5,5,5,5,2,2,2,2,2,1,1,1];
  for(let i=values.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [values[i],values[j]]=[values[j],values[i]];
  }
  return values;
}
const inShower=t=>t>=10&&t<15;
export function fallingCoin(t,values) {
  if(!inShower(t))return null;
  const n=(t-10)*values.length/5,index=Math.min(values.length-1,Math.floor(n));
  const phase=n-index;
  // Spend most of the fall face-on, between the top edge and the slot.
  const u=2*phase-1;
  return {value:values[index],y:-70+48*u*(.48+.52*u*u),phase};
}
function coin(c,{value,y,phase},slotX) {
  const gold=['#ac5b07','#ffe47b','#e6a51a','#723109'];
  const silver=['#817e89','#fefeff','#d7dde9','#384157'];
  const rim=value===2?gold:silver,center=value===5?gold:silver;
  c.save();
  // Always drop into the slot on the back, without mirroring the denomination.
  c.translate(slotX,0);
  c.beginPath();c.rect(-20,-96,40,51);c.clip();
  c.translate(0,y);
  c.scale((.75+.25*Math.sin(Math.PI*phase))*(1-.84*ease((phase-.54)/.28)),1);
  oval(c,0,0,15,15,rim[3]);
  oval(c,0,-.6,14.4,14.4,gradient(c,-6,-10,23,[0,'white'],[.3,rim[1]],[.68,rim[0]],[1,rim[1]]));
  oval(c,0,-.6,11.4,11.4,center[3]);
  oval(c,0,-.6,10.6,10.6,gradient(c,-4,-7,19,[0,'white'],[.28,center[1]],[.78,center[2]],[1,center[0]]));
  c.font='900 18px sans-serif';c.textAlign='center';c.fillStyle=value===5?'#632600':'#152035';
  c.fillText(String(value),0,5.8);
  c.restore();
}

// Both rows are cut from a single curved grin. The gold tooth follows the upper arc.
function grin(c,smile,flash) {
  c.save();
  c.translate(0,20);
  c.rotate(-.07*smile);
  c.scale(.42+.58*smile,1);
  c.beginPath();
  const left=-3*smile,right=-1-3*smile;
  const a=5-4.4*smile,b=5-3.2*smile;
  c.moveTo(-29,left);
  c.bezierCurveTo(-16,a,13,b,29,right);
  // At rest both curves coincide, leaving just the closed smile.
  c.bezierCurveTo(13+13*smile,b+20*smile,-16-3*smile,a+26*smile,-29,left);
  c.closePath();
  c.lineWidth=2.2+1.3*smile;c.strokeStyle='#7b320a';c.stroke();
  if(!smile){c.restore();return;}
  c.clip();
  c.fillStyle='#fffeef';c.fillRect(-32,-5,64,28);
  c.translate(0,3.3*(1-smile));
  c.scale(1,smile);
  c.fillStyle=gradient(c,11,1,7,[0,'#fffdae'],[.44,'#ffd020'],[1,'#d78400']);
  c.beginPath();c.moveTo(9,-4);c.lineTo(18,-4);c.lineTo(18,5.5);
  c.lineTo(9,8);c.fill();
  c.lineWidth=.85;c.strokeStyle='#c8aaa0';
  c.beginPath();
  for(let i=-2;i<=2;i++){
    c.moveTo(i*9,-4);c.quadraticCurveTo(i*9,8,i*7.7,20);
  }
  c.stroke();
  c.lineWidth=1.35;c.strokeStyle='#a3745f';
  c.beginPath();c.moveTo(-29,2);c.quadraticCurveTo(0,15,29,1);c.stroke();
  c.restore();
  if(flash>0)sparkle(c,13,20,16*flash);
}

// The first 15 rows are the 3D turn. The last row lifts the snout for the smile.
export function paintPig(c,sheet,pose,values) {
  oval(c,0,-2,84,74,gradient(c,0,0,74,[0,'#ffb30083'],[.56,'#ffa50045'],[1,'#ffab0000']));
  const {frame,smile,flash}=pose;
  c.drawImage(sheet,(frame%15)*200,Math.floor(frame/15)*176,200,176,-80,-70.4,160,140.8);
  if(smile>0)grin(c,smile,flash);
  const falling=fallingCoin(pose.t,values);
  if(falling)coin(c,falling,pose.slotX);
}

// Draw once, with irregular needle tips above the lamp.
function branches(c,source){
  c.save();
  c.clip(new Path2D('M0 0 H176 V54 L166 109 H12 L0 77 Z'));
  c.fillStyle='black';c.fillRect(0,0,176,116);
  for(let side=0;side<2;side++){
    c.save();
    if(side){c.translate(176,0);c.scale(-1,1);}
    c.save();
    c.clip(new Path2D('M0 0H89V34 Q61 22 38 41 L29 37 L25 44 L17 39 L1 48 Z'));
    c.drawImage(source,211,0,76,45,0,0,88,47);
    c.restore();
    for(const [x,y,a,l] of [[85,16,2.8,56],[56,25,2.55,43],[34,29,2.02,36],[23,31,1.88,44],[56,18,.57,33]]){
      c.save(); c.translate(x,y); c.rotate(a);
      c.fillStyle='#65360a';c.fillRect(0,-1,l,2);
      for(let j=0;j<68;j++){
        const k=j/68,at=l*k,tip=6+7*(1-k)+3*Math.sin(j*13.7);
        const bend=(j%2?1:-1)*tip*(.5+.47*Math.sin(j*8.6));
        c.fillStyle=['#092d02','#245302','#594604','#397413','#86a940','#172c04','#123e02'][j%7];
        c.beginPath();c.moveTo(at,-.7);
        c.quadraticCurveTo(at+tip*.7,bend*.9,at+tip*1.4,bend);
        c.quadraticCurveTo(at+tip*.7,bend*.9+1,at,1);c.fill();
      }
      c.restore();
    }
    c.restore();
  }
  c.restore();
}

export class Garland {
  constructor(layer) {
    const doc=layer.ownerDocument;
    const canvas=(x,y,w,h,scale)=>{
      const el=doc.createElement('canvas');
      el.width=w*scale;el.height=h*scale;
      Object.assign(el.style,{position:'absolute',left:x/719*100+'%',top:y/407*100+'%',width:w/719*100+'%',height:h/407*100+'%'});
      layer.insertBefore(el,layer.querySelector('.content-dimmer'));
      const c=el.getContext('2d');c.scale(scale,scale);
      return c;
    };
    this.patch=canvas(278,0,176,116,1);
    this.pig=canvas(278,0,176,168,2);
    this.pig.translate(88,96);
    this.sheet=doc.createElement('img');
    this.sheet.decoding='async';
    this.sheet.src='./Grafiki/seasonal/skarbonka.webp';
    this.top=canvas(0,0,719,161,1);
    this.tree=canvas(0,161,150,246,1);
    this.tree.translate(0,-161);
    this.lamps=bulbs.filter(([,y])=>y<161);
    this.treeLamps=bulbs.filter(([,y])=>y>=161);
    this.sprite=bulbSprite(doc);
  }
  start(source,reduced) {
    this.stop();
    const start=performance.now();
    let last=-100,cycle=-1,values,previous;
    const renderPig=now=>{
      if(!this.sheet.complete||!this.sheet.naturalWidth)return;
      if(!previous)branches(this.patch,source);
      const pose=garlandPose(now-start);
      const batch=Math.floor((now-start)/CYCLE_MS);
      if(cycle!==batch){
        cycle=batch;
        values=coinBatch();
      }
      // Include the first frame after the shower so no partial coin remains on screen.
      if(!previous||previous.frame!==pose.frame||previous.smile!==pose.smile||
          previous.flash!==pose.flash||inShower(pose.t)||inShower(previous.t)){
        this.pig.clearRect(-88,-96,176,168);
        paintPig(this.pig,this.sheet,pose,values);
      }
      previous=pose;
    };
    if(!this.sheet.complete)this.sheet.onload=()=>renderPig(reduced?start:performance.now());
    const frame=now=>{
      if(now-last>=1000/30-1){
        last=now;
        const t=(now-start)/1000;
        lights(this.top,this.lamps,this.sprite,t);
        lights(this.tree,this.treeLamps,this.sprite,t);
        renderPig(now);
      }
      if(!reduced)this.raf=requestAnimationFrame(frame);
    };
    frame(start);
  }
  stop(){cancelAnimationFrame(this.raf);this.sheet.onload=null;}
  remove(){
    this.stop();
    for(const c of [this.top,this.tree,this.patch,this.pig])c.canvas.remove();
  }
}
