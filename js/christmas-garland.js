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
export function garlandPose(ms) {
  const t = (ms % 20000) / 1000;
  return { t, turn:ease(t-15)*ease((20-t)/1.4),
    smile:ease(t-16)*ease((18.65-t)/.65), flash:Math.pow(Math.max(0,1-Math.abs(t-17.35)/.42),2) };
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

// Clip the actual lit taxi from the tree at rest. The original stays in place.
function taxi(c,source) {
  c.save();
  c.translate(-55,-57);
  c.scale(1.6,1.6);
  c.clip(new Path2D('M1 42 Q-2 23 19 15 L22 6 Q23 0 29 1 L43 1 Q48 0 50 14 Q67 10 66 23 Q72 32 69 47 Q68 57 59 62 L58 67 L50 67 L48 65 L34 65 L33 70 L26 70 L24 65 L13 61 L12 64 L6 62 L5 55 Z'));
  c.drawImage(source,68,307,70,71,0,0,70,71);
  c.restore();
}
function coin(c,y,angle,silver) {
  c.save();
  c.beginPath();c.rect(-30,-96,60,44);c.clip();
  c.translate(0,y);
  c.scale(.52+.48*Math.abs(Math.cos(angle)),1);
  const gold=silver?['#858b9f','#ffffff','#b0bfd0','#455060']:['#b25001','#fff9a3','#ffbd0a','#a14600'];
  oval(c,0,0,13,13,gold[3]);
  oval(c,0,-1,12,12,gradient(c,-5,-7,19,[0,'white'],[.22,gold[1]],[.64,gold[2]],[1,gold[0]]));
  c.strokeStyle=gold[0];c.lineWidth=1.3;c.beginPath();c.arc(0,-1,9,0,tau);c.stroke();
  c.font='bold 14px sans-serif';c.textAlign='center';c.fillStyle=gold[3];c.fillText('1',0,4);
  c.restore();
}

// Project the ears, feet, checker panels and face about the vertical axis.
// The muzzle travels ahead of the eyes, and the rear feet disappear behind the body.
function turningTaxi(c,{turn,smile,flash}) {
  const yaw=(1-turn)*.87, side=Math.sin(yaw),front=Math.cos(yaw);
  const x=side*33;
  const amber=gradient(c,-12,-14,68,[0,'#fff8a0'],[.53,'#ffcf26'],[.82,'#ffa207'],[1,'#aa4501']);
  const glaze=gradient(c,-12,-15,66,[0,'#fffbd3'],[.52,'#ffe268'],[.85,'#ffaf11'],[1,'#d75e00']);
  for(const z of [-1,1]) for(const dir of [-1,1]){
    const foot=dir*front*24+z*side*27;
    oval(c,foot,41+z*4,8,11,z===1?'#ffbf2a':'#d47504');
    if(z===1)oval(c,foot-2,48,3,4,'#fff08c');
  }
  oval(c,-side*9,6,47+side*12,43,amber);
  c.save();c.translate(-side*13,-44);c.transform(1,.12*side,0,1,0,0);
  c.fillStyle='#ffcb1b';c.strokeStyle='#ffef79';c.lineWidth=2;
  c.fill(new Path2D('M-25 8 L-21 -7 Q-20 -12 -15 -12 H15 Q21 -12 22 -6 L25 8 Z'));
  for(let row=0;row<2;row++)for(let j=0;j<7;j++){
    c.fillStyle=(j+row)%2?'#492604':'#ffe77c';
    c.fillRect(-18+5*j,-8+row*6,5,6);
  }
  c.restore();
  for(const dir of [-1,1]){
    c.save();c.translate(side*14+dir*front*33,-22);
    c.rotate(dir*.45);
    oval(c,0,0,13,15,'#ffbd23'); oval(c,0,-1,9,11,'#ff8b38');oval(c,0,0,7,9,'#ffb45c');
    c.restore();
  }
  if(side>.03){
    c.save();c.translate(-45,2);c.transform(side,.17*side,0,1,0,0);
    c.fillStyle='#492600';
    for(let i=0;i<7;i++)c.fillRect(7*i,(i%2)*8,7.2,8.2);
    c.restore();
  }
  c.save();c.translate(x,0);
  oval(c,0,5,43*front+2,41,glaze);
  oval(c,-9,-26,10,3,'#fffdd1b0');
  for(const dir of [-1,1]){
    const eye=dir*front*21+side*3;
    c.lineCap='round';c.lineWidth=3.4;c.strokeStyle='#582301';
    c.beginPath();c.moveTo(eye-6,-6);c.quadraticCurveTo(eye,-17-4*smile,eye+6,-6);c.stroke();
    oval(c,eye,9,7*front,4,'#ff995a');
  }
  c.translate(side*10,-smile*3);
  oval(c,0,6,15*front,10,'#ed7747');oval(c,0,4,15*front,10,'#ffad87');
  oval(c,-3,0,6,2,'#ffd3b1');
  for(const dir of [-1,1])oval(c,dir*5.7*front,5,2.4,4,'#aa4524');
  const w=10+16*smile,h=4+16*smile;
  c.translate(0,18);
  c.beginPath();c.moveTo(-w,0);c.quadraticCurveTo(0,6,w,0);
  c.bezierCurveTo(.8*w,h*1.32,-.8*w,h*1.32,-w,0);
  c.closePath();c.fillStyle='#621e0c';c.fill();
  c.save();c.clip();
  if(smile>.03){
    oval(c,0,h,12,4,'#e96156');
    for(let i=-3;i<3;i++){
      const left=w*i/3;
      c.fillStyle=i===1?'#ffbf00':'#fffffa';
      c.fillRect(left+.34,-1,w/3-.68,5+8*smile-Math.abs(i+.5));
    }
  }
  c.restore();
  if(flash>0)sparkle(c,13,6,16*flash);
  c.restore();
}
function paintPig(c,source,pose) {
  c.clearRect(-88,-96,176,168);
  const {t,turn}=pose;
  oval(c,0,-2,84,74,gradient(c,0,0,78,[0,'#ffad0066'],[.6,'#fa9b0038'],[1,'#ffab0000']));
  c.save();
  c.translate(0,1.1*Math.sin(t*2.1));
  if(turn<.28){
    c.globalAlpha=1-ease(turn/.28);
    taxi(c,source);
    c.globalAlpha=1;
  }
  if(turn>0){
    c.globalAlpha=ease(turn/.28);
    turningTaxi(c,pose);
    c.globalAlpha=1;
  }
  if(t<10||t>=19.65) {
    c.globalAlpha=t<10?1:ease((t-19.65)/.35);
    coin(c,-72+1.5*Math.sin(t*2.1),0,false);
  } else if(t<15){
    const n=Math.min(14,Math.floor((t-10)*3));
    const a=(t-10)*3-n;
    coin(c,(n===0?-72:-100)+(n===0?36:64)*a*a,a*3.14,n%2===1);
  }
  c.restore();
}

// Draw once, with irregular needle tips rather than a straight edge over the taxi.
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
    this.top=canvas(0,0,719,161,1);
    this.tree=canvas(0,161,150,246,1);
    this.tree.translate(0,-161);
    this.lamps=bulbs.filter(([,y])=>y<161);
    this.treeLamps=bulbs.filter(([,y])=>y>=161);
    this.sprite=bulbSprite(doc);
  }
  start(source,reduced) {
    this.stop();
    branches(this.patch,source);
    const start=performance.now();
    let last=-100;
    const frame=now=>{
      if(now-last>=1000/30-1){
        last=now;
        const t=(now-start)/1000;
        lights(this.top,this.lamps,this.sprite,t);
        lights(this.tree,this.treeLamps,this.sprite,t);
        paintPig(this.pig,source,garlandPose(now-start));
      }
      if(!reduced)this.raf=requestAnimationFrame(frame);
    };
    frame(start);
  }
  stop(){cancelAnimationFrame(this.raf);}
  remove(){
    this.stop();
    for(const c of [this.top,this.tree,this.patch,this.pig])c.canvas.remove();
  }
}
