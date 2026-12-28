import { splitScript, nextAnchor, clamp, buildAnchors } from './core.js';
export class Teleprompter {
  constructor(view,content,onUpdate){
    this.view=view; this.content=content; this.onUpdate=onUpdate; this.running=false;this.speed=45;this.pos=0;this.frame=0;this.last=0;
    this.resize=new ResizeObserver(()=>{this.content.style.setProperty("--prompt-tail",Math.max(0,this.view.clientHeight*.75)+"px");this.update();});this.resize.observe(view);this.resize.observe(content);
    view.addEventListener('scroll',()=>{if(!this.running)this.pos=view.scrollTop;this.notify();},{passive:true});
  }
  setText(text){
    this.pause();this.content.replaceChildren();
    for(const block of splitScript(text)){
      const p=document.createElement('p');p.textContent=block;this.content.append(p);
    }
    if(!this.content.childElementCount){const p=document.createElement('p');p.textContent='Adicione um roteiro para começar.';this.content.append(p);}
    this.reset();
  }
  get max(){return Math.max(0,this.view.scrollHeight-this.view.clientHeight);}
  anchors(){return buildAnchors(Array.from(this.content.children,p=>({top:p.offsetTop,height:p.offsetHeight})),this.max,this.view.clientHeight);}
  update(){this.pos=clamp(this.pos,0,this.max);this.view.scrollTop=this.pos;this.notify();}
  notify(){this.onUpdate?.({playing:this.running,progress:this.max?Math.round(this.view.scrollTop/this.max*100):0});}
  step(direction){this.pos=nextAnchor(this.anchors(),this.view.scrollTop,direction);this.update();}
  reset(){this.pos=0;this.update();}
  play(){
    if(this.running||this.max===0)return;
    if(this.view.scrollTop>=this.max-1)this.reset();
    this.pos=this.view.scrollTop;this.running=true;this.last=0;this.notify();
    const tick=t=>{
      if(!this.running)return;
      if(this.last)this.pos+=this.speed*Math.min((t-this.last)/1000,0.1);
      this.last=t;this.update();
      if(this.pos>=this.max-0.5){this.pause();return;}
      this.frame=requestAnimationFrame(tick);
    };
    this.frame=requestAnimationFrame(tick);
  }
  pause(){this.running=false;cancelAnimationFrame(this.frame);this.pos=this.view.scrollTop;this.notify();}
  toggle(){this.running?this.pause():this.play();}
}
