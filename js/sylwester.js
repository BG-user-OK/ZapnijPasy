// Sylwester. The 719 × 166 header and the fireworks have independent timelines.
import { coinBatch, garlandPose, paintPig } from './christmas-garland.js?v=vGPT_2.29.0';
import { Fireworks } from './fireworks.js?v=vGPT_2.29.0';

export const SCENE_SECONDS=175;
const tau=Math.PI*2;
const clamp=t=>Math.max(0,Math.min(1,t));
const ease=t=>(1-Math.cos(Math.PI*clamp(t)))/2;
const mix=(a,b,t)=>a+(b-a)*t;
const oldX=i=>257.5+68*i;
const finalX=359.5;

export function seasonYear(date){
  return date.getFullYear()-(date.getMonth()===11?0:1);
}

export function sceneAt(seconds){
  const t=seconds%SCENE_SECONDS;
  const n=clamp((t-15)/12)*4,i=Math.min(3,Math.floor(n)),p=n-i;
  const chew=u=>Math.sin(Math.PI*clamp(u));
  const tug=i===3?chew((p-.14)/.23):0;
  const bite=chew((p-.33)/.33)+.45*chew((p-.69)/.22)+tug*.55;
  const arrival=clamp((t-5)/10),haul=clamp((t-27)/6),exit=clamp((t-43.9)/6.1);
  // Feet advance by distance. They come to rest for each mouthful.
  const approach=oldX(i)-71;
  let x=t<15?mix(-91,oldX(0)-71,arrival*(1.36-.36*arrival)):
    t<27?approach-(i===0?0:68)*(1-ease(p/.41)):
    mix(oldX(3)-71,628.5,haul*haul*(3-2*haul));
  x+=186*exit*exit*(2-exit);
  const walking=(t>5&&t<15)||(t>=15&&t<27&&i>0&&p<.41)||(haul>0&&haul<1)||(exit>0&&exit<1);
  const phase=(x+91)/36;
  const step=walking?Math.sin(phase*tau*2):0;
  const drag=walking?(1-Math.cos(phase*tau*2))*1.12*ease((33-t)/.8):0;
  // Use the existing right-to-front turn, smile and front-to-right exit.
  const pose=t>=33&&t<43?garlandPose((t<41.6?t-3:t-23)*1000):null;
  return {t,i,p,bite,walking,phase,step,
    x:x+14*chew((p-.31)/.36)-8*tug,
    yearX:Math.min(finalX,x-269-drag),yearY:77+drag*.65,
    harness:1-ease((t-43)/.9),alpha:ease((t+.1)/1.6)*(1-ease((t-170)/2.4)),
    pigVisible:t>=5&&t<50,flashAge:t-40.35,pose};
}

function line(c,x,y,u,v,colors){
  const g=c.createLinearGradient(x,y,u,v);
  for(const [at,color] of colors)g.addColorStop(at,color);
  return g;
}
function haze(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}
function star(c,x,y,r){
  if(r<.25)return;
  c.save();c.translate(x,y);haze(c,0,0,r*1.25,'#ffb635ba');c.rotate(.19);
  c.fillStyle='#fffee6';c.beginPath();
  for(let i=0;i<4;i++){c.moveTo(-r*.16,0);c.lineTo(0,-r);c.lineTo(r*.16,0);c.rotate(Math.PI/2);}
  c.fill();c.restore();
}
function canvas(doc,w,h){
  const el=doc.createElement('canvas');el.width=w*2;el.height=h*2;
  const c=el.getContext('2d');c.scale(2,2);
  return c;
}

// Pre-render bevels, distressed metal and a mask for the moving reflections once per season.
function numeral(doc,digit,bright){
  const c=canvas(doc,104,144),w=bright?73:55,h=bright?101:76;
  c.translate(52,68);
  c.font='900 124px "Arial Black",Arial,sans-serif';c.textAlign='center';c.lineJoin='round';
  const m=c.measureText(digit);
  const sy=h/(m.actualBoundingBoxAscent+m.actualBoundingBoxDescent);
  c.scale(w/(m.actualBoundingBoxLeft+m.actualBoundingBoxRight),sy);
  const x=(m.actualBoundingBoxLeft-m.actualBoundingBoxRight)/2,y=(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2;
  const face=stops=>line(c,0,-h/2/sy,0,h/2/sy,stops);
  const side=face(bright?[[0,'#74330b'],[.27,'#fed578'],[.51,'#8e3b03'],[.83,'#ffd64e'],[1,'#a84c0b']]:
    [[0,'#514239'],[1,'#392218']]);
  for(let j=bright?8:5;j>=0;j--){
    c.strokeStyle=side;c.lineWidth=6;c.strokeText(digit,x+j*.22,y+j);
  }
  c.strokeStyle=bright?'#ffe9a4':'#92806b';c.lineWidth=5;c.strokeText(digit,x,y);
  c.strokeStyle=bright?'#aa5207':'#4e4039';c.lineWidth=2.2;c.strokeText(digit,x,y+1);
  c.fillStyle=face(bright?[[0,'#fffdda'],[.08,'#ffeb83'],[.28,'#ffbc27'],[.43,'#fff7b2'],[.49,'#fffcd6'],
    [.505,'#eda010'],[.72,'#ffca28'],[.93,'#fff180'],[1,'#ffae14']]:
    [[0,'#d7c6ab'],[.32,'#807568'],[.65,'#b3a38e'],[1,'#78604d']]);
  c.fillText(digit,x,y);
  c.globalCompositeOperation='source-atop';
  let seed=Number(digit)+12;
  const rand=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
  for(let i=0;i<(bright?320:940);i++){
    const r=rand()*(bright?1.15:3.3);
    c.fillStyle=bright?'#fffbd9ad':i%3?'#46261663':'#eec78b66';
    c.fillRect(rand()*90-45,rand()*100-50,r,r*.75);
  }
  if(!bright){
    for(let i=0;i<4;i++){
      let a=rand()*60-30,b=rand()*65-49;
      c.beginPath();c.moveTo(a,b);
      for(let j=0;j<7;j++)c.lineTo(a+=rand()*14-7,b+=rand()*6);
      c.lineWidth=1.7;c.strokeStyle='#251810cf';c.stroke();
    }
  }
  return c.canvas;
}

function title(doc,year){
  const row=canvas(doc,360,144);
  [...String(year+1)].forEach((d,i)=>row.drawImage(numeral(doc,d,true),2+i*84,0,104,144));
  const points=[],mask=row.getImageData(0,0,720,288).data;
  for(let i=0;i<12;i++){
    const y=[-44,8,48][Math.floor(i/4)],cx=54+84*(i%4);
    for(let j=0;j<42;j++){
      const x=cx+((i%3===0?1:-1)*(39-j));
      if(mask[((72+y)*2*720+x*2)*4+3]>200){points.push([x-180,y]);break;}
    }
  }
  return {old:[...String(year)].map(d=>numeral(doc,d,false)),gold:row.canvas,points,shine:canvas(doc,360,144)};
}

function newDigits(c,art,s){
  if(s.yearX< -180)return;
  c.save();c.translate(s.yearX,s.yearY);c.rotate(-s.step*.006*(s.t<33?1:0));
  c.save();c.scale(1,.43);haze(c,0,79,224,'#be520751');c.restore();
  c.save();c.translate(0,70);c.scale(1,-.125);c.globalAlpha*=.21;
  c.drawImage(art.gold,-180,-72,360,144);c.restore();
  c.drawImage(art.gold,-180,-72,360,144);
  const sweep=(s.t+2.7)%7.8;
  if(sweep<2.8){
    const g=art.shine,px=-95+sweep*200;
    g.globalCompositeOperation='source-over';g.clearRect(0,0,360,144);g.drawImage(art.gold,0,0,360,144);
    g.globalCompositeOperation='source-atop';
    g.fillStyle=line(g,px,0,px+85,35,[[0,'#fff0'],[.39,'#ffffe539'],[.5,'#fffde6c9'],[.75,'#fffbe835'],[1,'#fff0']]);
    g.fillRect(0,0,360,144);c.drawImage(g.canvas,-180,-72,360,144);
  }
  for(let j=0;j<art.points.length;j++){
    const pulse=Math.max(0,Math.cos((s.t*.79+j*.618)*tau));
    star(c,...art.points[j],(9+6*(j%3))*pulse**18);
  }
  c.restore();
}

function oldDigits(c,art,s){
  if(s.t>=27)return;
  for(let i=0;i<4;i++){
    const time=s.t-15-3*i;
    const gulp=ease((time-1.23)/.67);
    const tug=i===3?Math.sin(Math.PI*clamp((time-.42)/.69)):0;
    const x=oldX(i);
    if(time<1.9){
      c.save();c.translate(x-16*tug-12*gulp,83+20*gulp);
      c.rotate(.054*Math.sin(i*12+1)+.24*tug+gulp*.49+
        (time>0?.048*Math.sin(time*38)*Math.min(1,time*2):0));
      c.scale(1-.5*gulp,1-gulp*.95);c.drawImage(art.old[i],-52,-68,104,144);c.restore();
    }
    for(let k=0;k<23;k++){
      const dt=time-1.38-(k%6)*.051;
      if(dt<=0||dt>1)continue;
      c.save();c.globalAlpha*=1-dt*dt;
      c.translate(x+(k%4*21-25)*dt,101-(35+k%7*17)*dt+174*dt*dt);
      c.rotate(k+dt*9);c.fillStyle=['#a17a50','#ddbf80','#fff2c4'][k%3];
      c.fillRect(-1,-1,2+k%4,2+k%3);c.restore();
    }
  }
}

function cord(c,x,y,slack){
  c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x*.46,y*.5+slack,17,5);
  for(const [w,color] of [[5,'#5d2509'],[3.2,'#e3a853'],[1.4,'#fff5b0']]){
    c.strokeStyle=color;c.lineWidth=w;c.stroke();
    if(w===3.2)c.setLineDash([2,4]);
  }
  c.setLineDash([]);
}
function ring(c,x,y){
  c.beginPath();c.arc(x,y,5,0,tau);c.lineWidth=3.6;c.strokeStyle='#7d370c';c.stroke();
  c.lineWidth=2;c.strokeStyle='#ffe393';c.stroke();
}
function yoke(c,profile){
  // The collar rotates behind the cheeks as the money box turns.
  c.save();
  c.translate(-42*Math.sqrt(1-profile*profile),0);c.scale(.46+.54*profile,.78+.22*profile);
  c.globalAlpha*=.47+.53*profile;
  c.beginPath();c.moveTo(12*profile,-39);c.bezierCurveTo(25*profile,-24,24*profile,19,12*profile,35);
  for(const [w,color] of [[12,'#632208'],[10,'#ffc450'],[7,'#ad1718'],[3,'#ec3d27']]){
    c.strokeStyle=color;c.lineWidth=w;c.stroke();
  }
  for(const y of [-20,20]){
    c.fillStyle='#ffed87';c.beginPath();c.arc(19*profile,y,1.9,0,tau);c.fill();
  }
  ring(c,17*profile,5);c.restore();
}

function pig(c,art,s){
  if(!s.pigVisible)return;
  const {pose}=s;
  const profile=pose?(pose.frame>224?0:Math.sin(1.505*clamp(-Math.cos(Math.PI*pose.frame/224)))):1;
  const scale=.9, py=99-1.6*s.step;
  c.save();
  if(s.harness>0){
    // The four figures share a gilded runner with a towing eye at the front.
    c.save();c.translate(s.yearX,s.yearY+61);c.globalAlpha*=s.harness;
    c.beginPath();c.moveTo(-168,-3);c.quadraticCurveTo(-161,5,-150,5);c.lineTo(151,5);
    c.quadraticCurveTo(168,4,171,-6);
    c.strokeStyle='#7b3810';c.lineWidth=7;c.stroke();
    c.strokeStyle='#ffdc78';c.lineWidth=3.5;c.stroke();c.restore();
  }
  c.translate(s.x,py);
  c.save();c.scale(1,.09);haze(c,0,630,74,'#ffb61b55');c.restore();
  c.scale(scale,scale);
  if(s.harness>0){
    c.save();c.globalAlpha*=s.harness;
    const tow=(s.yearX+171-s.x)/scale,dy=(s.yearY+54-py)/scale;
    cord(c,tow,dy,13+2*s.step+12*(1-profile));ring(c,tow,dy);c.restore();
  }
  c.rotate(s.step*.027+s.bite*.09);
  if(pose||!art.stride.naturalWidth){
    if(art.model.naturalWidth)paintPig(c,art.model,pose||{frame:224,smile:0,flash:0,t:0},art.coins);
  }else{
    haze(c,0,0,74,'#ffb30083');
    const frame=s.walking?Math.floor(s.phase*30)%30:30+Math.round(14*s.bite);
    c.drawImage(art.stride,(frame%15)*200,Math.floor(frame/15)*176,200,176,-80,-70.4,160,140.8);
  }
  if(s.harness>0){
    c.save();c.globalAlpha*=s.harness;yoke(c,profile);c.restore();
  }
  c.restore();
}

function header(c,art,s){
  c.clearRect(0,0,719,166);c.save();c.globalAlpha=s.alpha;
  c.fillStyle=line(c,140,0,620,0,[[0,'#05081700'],[.11,'#050817'],[1,'#02040d']]);
  c.fillRect(140,0,579,166);
  c.save();c.translate(390,85);c.scale(1,.34);
  haze(c,0,0,334,'#29246273');c.restore();
  for(let i=0;i<140;i++){
    const x=150+(i*327.17)%564;
    const y=5+((i*i*3.873+i*17.67)%155);
    const f=.53+.47*Math.cos(i*44+s.t*(.62+i%4*.3));
    c.globalAlpha=s.alpha*f;
    if(i%13===0)star(c,x,y,2+3*f);
    else {c.fillStyle=i%3?'#acccff':'#ffd470';c.fillRect(x,y,1.15,1.15);}
  }
  c.globalAlpha=s.alpha;
  oldDigits(c,art,s);
  newDigits(c,art,s);
  pig(c,art,s);
  c.restore();
}

export class Sylwester {
  constructor(layer){
    const doc=layer.ownerDocument;
    const add=(w,h,width,height)=>{
      const ctx=canvas(doc,w,h);
      Object.assign(ctx.canvas.style,{position:'absolute',top:'0',left:'0',width,height});
      layer.insertBefore(ctx.canvas,layer.querySelector('.content-dimmer'));
      return ctx;
    };
    this.left=add(151,407,'var(--christmas-decoration-left)','100%');
    this.top=add(719,166,'100%','var(--frame-top)');
    this.show=new Fireworks(this.left.canvas);
    this.art={model:doc.createElement('img'),stride:doc.createElement('img')};
    this.art.model.src='./Grafiki/seasonal/skarbonka.webp';
    this.art.stride.src='./Grafiki/seasonal/sylwester.webp';
  }
  draw(ms,year,reduced=false){
    const seconds=ms/1000,batch=Math.floor(seconds/SCENE_SECONDS);
    if(year!==this.year){
      this.year=year;
      Object.assign(this.art,title(this.top.canvas.ownerDocument,year));
    }
    if(this.batch!==batch){this.batch=batch;this.art.coins=coinBatch();}
    const pose=sceneAt(reduced?62:seconds);
    this.show.draw(reduced?1.95:seconds,pose.flashAge);
    header(this.top,this.art,pose);
  }
  start(reduced){
    this.stop();
    let start=performance.now(),last=-Infinity;
    const render=now=>{
      if(now-last>=1000/30-1){
        const date=new Date(),year=seasonYear(date);
        if(this.year!==undefined&&year!==this.year)start=now;
        this.draw(now-start,year,reduced);
        last=now;
        if(reduced){
          const midnight=new Date(date.getFullYear(),date.getMonth(),date.getDate()+1);
          this.timer=setTimeout(()=>render(performance.now()),midnight-date+50);
        }
      }
      if(!reduced)this.raf=requestAnimationFrame(render);
    };
    render(start);
  }
  stop(){cancelAnimationFrame(this.raf);clearTimeout(this.timer);}
  remove(){this.stop();this.left.canvas.remove();this.top.canvas.remove();}
}
