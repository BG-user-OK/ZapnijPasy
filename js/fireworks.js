// Seconds, in the left 151 x 407 strip. Each act owns its timing and its shells.
export const SHOW_SECONDS=240;
const tau=Math.PI*2;
const acts=[
  ['comet','crown','comet'],
  ['peony','chrysanthemum','double'],
  ['willow','rain'],
  ['palm','crown','palm'],
  ['ring','double','ring'],
  ['bouquet','chrysanthemum'],
  ['rain','willow','rain'],
  ['double','bouquet','peony','palm','ring']
];
const gold='#ffc04b',white='#eafaff',red='#ff385c',aqua='#36e9ff',green='#4aff96',pink='#ff67ec',blue='#697fff';
const palettes=[[gold,'#ff791f',white],[pink,aqua,gold,green,red],[white,'#8dcfff',white],
  [red,green,gold],[blue,pink,aqua],[pink,gold,red,aqua,green],[gold,'#ff9426',gold],[aqua,white,pink,green,gold,red]];
const clamp=x=>Math.max(0,Math.min(1,x));

export function makeShow(random=Math.random){
  const events=[];
  for(let act=0;act<8;act++){
    const styles=acts[act],colors=palettes[act];
    const spacing=[1.91,1.79,3.27,2.16,1.93,2.38,2.8,1.24][act];
    for(let i=0;i*spacing<29;i++){
      const time=act*30+i*spacing,kind=styles[i%styles.length];
      const x=61+random()*29, y=59+random()*62;
      const add=(start,shape,cx,cy,size)=>events.push({start,kind:shape,x:cx,y:cy,
        from:26+random()*98,flight:1.15+random()*.46,size,seed:random()*tau,
        color:colors[i%colors.length],accent:colors[(i+1)%colors.length]});
      add(time,kind,x,y,.91+random()*.16);
      if(kind==='crown'||kind==='double'||(act===7&&i%2===0)){
        add(time+.33,'peony',x<75?113:38,y+68,.53);
      }
    }
  }
  return events;
}

// Exponential drag separates the initial expansion from the long falling embers.
function burst(e,t,kind,x,y,size,color,accent){
  const curtain=kind==='willow'||kind==='rain',ring=kind==='ring'||kind==='double';
  const n=({palm:14,comet:26,ring:42,double:64,bouquet:34,rain:57,willow:48,crown:38})[kind]||75;
  const rays=[];
  for(let i=0;i<n;i++){
    const seed=Math.sin(47*i+e.seed)*13113.379;
    const scatter=seed-Math.floor(seed);
    const a=tau*i/(kind==='double'?32:n)+e.seed+(ring?0:.098*(scatter-.5));
    const r=ring?(kind==='double'&&i>=32?.57:1):curtain?.53+scatter*.49:
      kind==='palm'?1:kind==='chrysanthemum'?.67+.34*scatter:.15+.88*Math.sqrt(scatter);
    const radius=(kind==='palm'?72:kind==='comet'?49:62)*size*r;
    const life=curtain?3.35+scatter*1.44:(kind==='palm'?3.45:1.55)+scatter*.97;
    const tint=(i%5===0||kind==='double'&&i>=32||kind==='peony'&&r<.84)?accent:color;
    rays.push({vx:radius*Math.cos(a),vy:radius*Math.sin(a)*(ring?.87:1)-(curtain?34:kind==='palm'?23:4),
      life,tint,delay:scatter*.09,phase:scatter*17+i,drift:(scatter-.5)*7});
  }
  return {t,x,y,rays,curtain,palm:kind==='palm',color,size,ring};
}

function prepare(e){
  const t=e.start+e.flight;
  e.bursts=[burst(e,t,e.kind,e.x,e.y,e.size,e.color,e.accent)];
  if(e.kind==='bouquet'){
    for(let i=0;i<5;i++){
      const a=i/5*tau+e.seed;
      e.bursts.push(burst(e,t+.66+i*.06,'comet',e.x+Math.cos(a)*39,e.y+Math.sin(a)*39+6,
        .49,i%2?e.accent:e.color,white));
    }
  }
  if(e.kind==='chrysanthemum'||e.kind==='crown')
    e.bursts.push(burst(e,t+.23,'ring',e.x,e.y,.45,e.accent,white));
}

export class Fireworks {
  constructor(canvas){
    this.c=canvas.getContext('2d');
    this.c.setTransform(canvas.width/151,0,0,canvas.height/407,0,0);
    this.sprites=new Map();
    this.lastCycle=-1;
    this.sky=canvas.ownerDocument.createElement('canvas');
    this.sky.width=151;this.sky.height=407;
    const c=this.sky.getContext('2d');
    const g=c.createLinearGradient(0,0,0,407);
    g.addColorStop(0,'#030612');g.addColorStop(.7,'#080c1a');g.addColorStop(.93,'#21152b');g.addColorStop(1,'#020308');
    c.fillStyle=g;c.fillRect(0,0,151,407);
    for(let i=0;i<70;i++){
      c.fillStyle=i%4?'#6575a655':'#d8dcf193';c.fillRect((i*97)%151,(i*i*31+52)%355,1,1);
    }
    for(let i=0;i<18;i++){
      const x=i*9,y=369+Math.round(11*Math.cos(i*13.9));
      c.fillStyle='#030511';c.fillRect(x,y,10,407-y);
      if(i%3===0)c.fillRect(x+4,y-8,1,9);
      for(let j=0;j<12;j++)if((i*23+j*7)%11<4){
        c.fillStyle=j%3?'#ffc579ac':'#8fcaff8c';c.fillRect(x+2+j%2*4,y+3+4*Math.floor(j/2),1.6,1.5);
      }
    }
  }
  glow(x,y,r,color,alpha){
    if(alpha<=.005||r<=0)return;
    let tile=this.sprites.get(color);
    if(!tile){
      tile=this.sky.ownerDocument.createElement('canvas');tile.width=tile.height=64;
      const c=tile.getContext('2d'),g=c.createRadialGradient(32,32,0,32,32,32);
      for(const [at,a] of [[0,'ff'],[.12,'a0'],[.42,'38'],[1,'00']])g.addColorStop(at,color+a);
      c.fillStyle=g;c.fillRect(0,0,64,64);this.sprites.set(color,tile);
    }
    this.c.globalAlpha=clamp(alpha);this.c.drawImage(tile,x-r,y-r,r*2,r*2);
  }
  rocket(e,t){
    const c=this.c;
    for(let i=0;i<44;i++){
      const u=(t-i*.015)/e.flight;
      if(u<0||u>1)continue;
      const y=390+(e.y-390)*u*(1.55-.55*u);
      const x=e.from+(e.x-e.from)*u+Math.sin(Math.PI*u)*Math.cos(e.seed)*16;
      const power=(1-i/44)**2;
      if(i===0){this.glow(x,y,17,e.color,1);this.glow(x,y,7,white,1);}
      this.glow(x,y,4.4,e.color,power*.9);
      c.globalAlpha=power;c.fillStyle=i%4?white:gold;
      c.fillRect(x-.65+i*.135*Math.sin(i*57+e.seed),y,1.3,1.8+power*4);
    }
  }
  bloom(b,now){
    const c=this.c,t=now-b.t;
    if(t<0||t>5)return;
    this.glow(b.x,b.y+11*t,94*b.size,b.color,.26*clamp(1-t/2));
    this.glow(b.x,b.y,42*b.size,white,clamp(1-t/.24));
    const trail=b.curtain?.73:b.palm?.56:b.ring?.27:.49;
    const gravity=b.curtain?20:b.palm?21:15;
    const drag=b.curtain?2.45:1.98;
    for(const ray of b.rays){
      const age=t-ray.delay;
      if(age<=0||age>ray.life)continue;
      const power=clamp((ray.life-age)*1.6)*(.8+.2*Math.sin(ray.phase+age*18));
      const d=1-Math.exp(-age*drag);
      const x=b.x+ray.vx*d+ray.drift*age,y=b.y+ray.vy*d+gravity*age*age;
      if(x<-10||x>161||y>450)continue;
      c.strokeStyle=ray.tint;c.lineWidth=b.palm?1.9:b.curtain?1.05:.86;
      let px=x,py=y;
      for(let i=1;i<=3;i++){
        const s=Math.max(0,age-i*trail/3),f=1-Math.exp(-s*drag);
        const tx=b.x+ray.vx*f+ray.drift*s,ty=b.y+ray.vy*f+gravity*s*s;
        c.globalAlpha=power*(i===1?.92:i===2?.43:.15);
        c.beginPath();c.moveTo(px,py);c.lineTo(tx,ty);c.stroke();
        if((b.palm||b.curtain)&&Math.sin(ty+ray.phase)>-.15){
          const sx=tx+Math.sin(s*22+ray.phase)*2;
          c.fillStyle=white;c.fillRect(sx,ty,1,1.3);
          this.glow(sx,ty,3,ray.tint,power*.72);
        }
        px=tx;py=ty;if(!s)break;
      }
      this.glow(x,y,b.palm?10:6.5,ray.tint,power);
      c.fillStyle=white;c.globalAlpha=power;c.fillRect(x-.62,y-.62,1.25,1.25);
      if(!b.ring&&age>.3){
        // Fine embers trail below the heavier stars and fade independently.
        for(let k=1;k<=4;k++){
          const s=Math.max(0,age-k*.115),f=1-Math.exp(-s*drag);
          const a=ray.phase+k*2.7;
          c.globalAlpha=power*(.5+.45*Math.sin(16*age+a))*(1-k*.13);
          c.fillStyle=k%2?white:ray.tint;
          c.fillRect(b.x+ray.vx*f+ray.drift*s+k*Math.cos(a),b.y+ray.vy*f+gravity*s*s+2*k+k*Math.sin(a),1.25,1.6);
        }
      }
    }
  }
  draw(seconds,flashAge){
    const c=this.c,cycle=Math.floor(seconds/SHOW_SECONDS);
    if(cycle!==this.lastCycle){
      this.previous=cycle===this.lastCycle+1?this.show:null;
      this.show=makeShow();this.lastCycle=cycle;
    }
    c.drawImage(this.sky,0,0);c.save();c.globalCompositeOperation='lighter';
    const render=(show,now)=>{
      for(const e of show){
        const age=now-e.start;
        if(age<0||age>7)continue;
        if(!e.bursts)prepare(e);
        this.rocket(e,age);
        for(const b of e.bursts)this.bloom(b,now);
      }
    };
    const t=seconds%SHOW_SECONDS;
    if(this.previous&&t<7)render(this.previous,t+SHOW_SECONDS);
    render(this.show,t);
    if(flashAge>=0&&flashAge<4){
      if(!this.finale)this.finale=burst({seed:0},0,'chrysanthemum',77,91,1.12,gold,white);
      this.bloom(this.finale,flashAge);
    }
    c.restore();
  }
}
