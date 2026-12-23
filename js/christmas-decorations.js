import { Garland } from './christmas-garland.js?v=vGPT_2.29.0';
import { Sylwester } from './sylwester.js?v=vGPT_2.29.0';

const GIF = './Grafiki/seasonal/christmas-toyota.gif';
const STILL = './Grafiki/seasonal/christmas-toyota-still.png';
const CLOCK_LEAD = 120;
const FADE_OUT = 400;

export class ChristmasDecorations {
  constructor(stage, clock, reducedMotion) {
    this.reducedMotion = reducedMotion;
    this.layer = stage.ownerDocument.createElement('div');
    this.image = stage.ownerDocument.createElement('img');
    this.layer.className = 'christmas-decoration';
    this.image.alt = '';
    this.layer.hidden = true;
    this.layer.setAttribute('aria-hidden', 'true');
    this.layer.style.setProperty('--decoration-fade-out', FADE_OUT + 'ms');
    this.layer.append(this.image);
    stage.insertBefore(this.layer, clock);
  }

  get visible() {
    return this.layer.dataset.visible === 'true' || Boolean(this.leaving);
  }

  setGarland(enabled,theme) {
    this.hide();
    this.garland?.remove();
    this.newYear = enabled && theme==='sylwester';
    this.image.style.display=this.newYear?'none':'';
    this.garland = this.newYear ? new Sylwester(this.layer) : enabled ? new Garland(this.layer) : null;
  }

  show() {
    if (this.leaving) {
      this.layer.dataset.visible = 'true';
      this.finishLeaving();
      return;
    }
    if (this.visible || this.waiting) return;
    if(this.newYear){
      this.garland.start(this.reducedMotion());
      this.layer.hidden=false;
      this.layer.dataset.visible='true';
      return;
    }
    const source = this.reducedMotion() ? STILL : GIF;
    this.waiting = true;
    const ready = () => {
      this.image.onload = null;
      this.image.onerror = null;
      this.garland?.start(this.image,this.reducedMotion());
      this.layer.hidden = false;
      this.timer = setTimeout(() => {
        this.waiting = false;
        this.layer.dataset.visible = 'true';
      }, this.garland ? 0 : CLOCK_LEAD);
    };
    if (this.source === source && this.image.complete && this.image.naturalWidth) {
      ready();
    } else {
      this.image.onload = ready;
      this.image.onerror = () => { this.waiting = false; };
      if (this.source !== source || this.image.complete) this.image.src = source;
      this.source = source;
    }
  }

  hide(animate = false) {
    this.garland?.stop();
    if (this.waiting) {
      clearTimeout(this.timer);
      this.image.onload = null;
      this.image.onerror = null;
      this.waiting = false;
    }
    if (animate && !this.reducedMotion() && this.visible) {
      if (!this.leaving) {
        this.layer.dataset.visible = 'false';
        const leaving = {};
        leaving.promise = new Promise(resolve => { leaving.resolve = resolve; });
        leaving.timer = setTimeout(() => {
          this.layer.hidden = true;
          this.finishLeaving();
        }, FADE_OUT);
        this.leaving = leaving;
      }
      return this.leaving.promise;
    }
    this.layer.hidden = true;
    this.layer.dataset.visible = 'false';
    this.finishLeaving();
    return null;
  }

  finishLeaving() {
    if (!this.leaving) return;
    const { timer, resolve } = this.leaving;
    this.leaving = null;
    clearTimeout(timer);
    resolve();
  }
}
