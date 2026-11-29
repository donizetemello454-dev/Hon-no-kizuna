// Áudio procedural (WebAudio): vento, folhas, água, pássaros, passos e efeitos. Sem arquivos.
let ac, mestre, ruido, vento, folhas, agua, mudo = false, ave = 4, t = 0;
export const Som = {
  iniciar(){
    if(ac){ ac.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if(!A) return;
    ac = new A(); mestre = ac.createGain(); mestre.gain.value = mudo ? 0 : .8; mestre.connect(ac.destination);
    ruido = ac.createBuffer(1, ac.sampleRate*2, ac.sampleRate);
    const d = ruido.getChannelData(0); for(let i=0;i<d.length;i++) d[i] = Math.random()*2-1;
    const fonte = (f, tipo, q=1) => { const s = ac.createBufferSource(); s.buffer = ruido; s.loop = true;
      const fl = ac.createBiquadFilter(); fl.type = tipo; fl.frequency.value = f; fl.Q.value = q;
      const g = ac.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(mestre); s.start(); return {fl,g}; };
    vento = fonte(400,'bandpass',.7); folhas = fonte(3500,'highpass'); agua = fonte(800,'lowpass');
  },
  mudo(v){ mudo = v; if(mestre) mestre.gain.value = v ? 0 : .8; },
  atualizar(dt, forca, aguaPerto, altura){
    if(!ac) return; t += dt;
    const f = Math.max(0,forca)*(1+Math.max(0,altura)/80);
    vento.fl.frequency.value = 250 + 220*f + 90*Math.sin(t*.7);
    vento.g.gain.value = .05 + .11*f; folhas.g.gain.value = .006 + .03*f; agua.g.gain.value = aguaPerto*.14;
    if((ave -= dt) < 0){ ave = 3 + Math.random()*7; if(aguaPerto < .5) this.passaro(); }
  },
  tom(f0, f1, dur, vol, tipo='sine'){
    if(!ac) return; const o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime;
    o.type = tipo; o.frequency.setValueAtTime(f0,n); o.frequency.exponentialRampToValueAtTime(f1,n+dur);
    g.gain.setValueAtTime(vol,n); g.gain.exponentialRampToValueAtTime(.0001,n+dur); o.connect(g); g.connect(mestre); o.start(n); o.stop(n+dur);
  },
  sopro(dur, f, vol, tipo='lowpass'){
    if(!ac) return; const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(), n = ac.currentTime;
    s.buffer = ruido; fl.type = tipo; fl.frequency.value = f; g.gain.setValueAtTime(vol,n); g.gain.exponentialRampToValueAtTime(.0001,n+dur);
    s.connect(fl); fl.connect(g); g.connect(mestre); s.start(n, Math.random()); s.stop(n+dur);
  },
  passaro(){ const b = 2200 + Math.random()*1800; for(let i=0;i<2+(Math.random()*3|0);i++) setTimeout(() => this.tom(b, b*1.5, .09, .035), i*130); },
  passo(correndo){ this.sopro(.07, 380 + Math.random()*200, correndo ? .16 : .1); },
  golpe(){ this.sopro(.16, 1400, .12, 'bandpass'); this.tom(300, 120, .12, .05, 'triangle'); },
  ferido(){ this.tom(220, 90, .25, .12, 'sawtooth'); },
  sombra(){ this.tom(520, 70, .55, .1, 'sine'); this.sopro(.5, 600, .12, 'bandpass'); }
};
