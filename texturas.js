// Texturas procedurais (sem arquivos extras): leves para celular, 256px e repetíveis sem emenda.
let sem = 11; const R = () => (sem = sem*16807 % 2147483647)/2147483647;
function tela(THREE, t, desenhar, rep=[1,1]){
  const c = document.createElement('canvas'); c.width = c.height = t;
  const g = c.getContext('2d');
  const w = f => { for(const dx of [-t,0,t]) for(const dy of [-t,0,t]) f(dx,dy); }; // desenha nas bordas: sem emenda
  desenhar(g, w, t);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rep[0], rep[1]); tex.anisotropy = 4; return tex;
}
const pontos = (g, w, t, n, cores, rmin, rmax) => {
  for(let i=0;i<n;i++){ const x=R()*t, y=R()*t, r=rmin+R()*(rmax-rmin); g.fillStyle = cores[i%cores.length];
    w((dx,dy) => { g.beginPath(); g.ellipse(x+dx,y+dy,r,r*(.5+R()*.5),R()*3,0,7); g.fill(); }); }
};
export function criarTexturas(THREE){
  const T = {};
  // terra batida com seixos e marcas
  T.terra = tela(THREE, 256, (g,w,t) => { g.fillStyle='#a8875c'; g.fillRect(0,0,t,t);
    pontos(g,w,t,500,['rgba(90,62,38,.22)','rgba(230,200,150,.22)','rgba(60,42,28,.18)'],1,6);
    pontos(g,w,t,90,['rgba(140,130,118,.7)','rgba(112,104,96,.7)'],1.5,4);
    g.strokeStyle='rgba(70,48,30,.25)'; g.lineWidth=1.4; for(let i=0;i<14;i++){ const y=R()*t; w((dx,dy)=>{g.beginPath();g.moveTo(dx,y+dy);g.bezierCurveTo(dx+80,y+dy+6,dx+170,y+dy-6,dx+t,y+dy);g.stroke();}); } });
  // rocha com rachaduras e manchas de musgo
  T.rocha = tela(THREE, 256, (g,w,t) => { g.fillStyle='#8a8780'; g.fillRect(0,0,t,t);
    pontos(g,w,t,160,['rgba(60,58,54,.25)','rgba(190,186,176,.22)','rgba(105,100,92,.25)'],6,26);
    pontos(g,w,t,26,['rgba(70,100,50,.28)'],8,22);
    g.strokeStyle='rgba(35,33,30,.55)'; g.lineWidth=1.2;
    for(let i=0;i<16;i++){ let x=R()*t, y=R()*t; w((dx,dy)=>{ g.beginPath(); g.moveTo(x+dx,y+dy);
      let px=x,py=y; for(let k=0;k<5;k++){ px+=(R()-.5)*34; py+=(R()-.5)*34; g.lineTo(px+dx,py+dy);} g.stroke(); }); } });
  // blocos de pedra (muralhas)
  T.muro = tela(THREE, 256, (g,w,t) => { g.fillStyle='#8c8a84'; g.fillRect(0,0,t,t);
    const lin=8, h=t/lin; for(let r=0;r<lin;r++){ const n=4, bw=t/n, off=(r%2)*bw/2;
      for(let b=-1;b<=n;b++){ const v=.82+R()*.28; g.fillStyle=`rgb(${140*v|0},${137*v|0},${130*v|0})`;
        g.fillRect(b*bw+off+2, r*h+2, bw-3, h-3); } }
    pontos(g,w,t,220,['rgba(40,38,34,.12)','rgba(220,216,206,.10)'],1,4); }, [3,1.5]);
  // madeira com veios
  T.madeira = tela(THREE, 256, (g,w,t) => { g.fillStyle='#5a3a24'; g.fillRect(0,0,t,t);
    for(let i=0;i<120;i++){ const x=R()*t, a=R(); g.strokeStyle=a<.5?'rgba(35,20,12,.35)':'rgba(150,100,60,.25)'; g.lineWidth=.8+R()*1.6;
      w((dx,dy)=>{ g.beginPath(); g.moveTo(x+dx,dy); g.bezierCurveTo(x+dx+6,dy+80,x+dx-6,dy+170,x+dx+(R()-.5)*4,dy+t); g.stroke(); }); }
    g.strokeStyle='rgba(20,10,6,.6)'; g.lineWidth=2; for(let k=1;k<4;k++){ g.beginPath(); g.moveTo(0,k*t/4); g.lineTo(t,k*t/4); g.stroke(); } }, [1,2]);
  // telhas japonesas (kawara) em ondas
  T.telha = tela(THREE, 256, (g,w,t) => { g.fillStyle='#2b3844'; g.fillRect(0,0,t,t);
    const n=8, cw=t/n; for(let i=0;i<n;i++){ const v=.8+R()*.4; g.fillStyle=`rgb(${48*v|0},${64*v|0},${78*v|0})`; g.fillRect(i*cw+1,0,cw-2,t);
      g.strokeStyle='rgba(10,16,22,.55)'; g.lineWidth=2; for(let y=cw;y<t+cw;y+=cw){ g.beginPath(); g.arc(i*cw+cw/2,y,cw/2-1,0,Math.PI); g.stroke(); } } }, [3,2]);
  // reboco branco das paredes
  T.reboco = tela(THREE, 128, (g,w,t) => { g.fillStyle='#ebe5d5'; g.fillRect(0,0,t,t);
    pontos(g,w,t,160,['rgba(150,140,120,.10)','rgba(255,255,250,.15)'],1,7); }, [3,1]);
  // ondulações da água
  T.agua = tela(THREE, 256, (g,w,t) => { g.fillStyle='#3a8fb0'; g.fillRect(0,0,t,t);
    g.lineWidth=1.5; for(let i=0;i<90;i++){ const x=R()*t, y=R()*t, r=4+R()*14; g.strokeStyle=R()<.5?'rgba(255,255,255,.22)':'rgba(10,60,90,.2)';
      w((dx,dy)=>{ g.beginPath(); g.arc(x+dx,y+dy,r,0,Math.PI*(.8+R()*.6)); g.stroke(); }); } }, [60,60]);
  // folhagem: massas de folhas claras/escuras (multiplica a cor do modelo)
  T.folha = tela(THREE, 256, (g,w,t) => { g.fillStyle='#8c8c8c'; g.fillRect(0,0,t,t);
    for(let i=0;i<300;i++){ const x=R()*t, y=R()*t, a=R()*6.28, l=16+R()*20, v=150+R()*105|0;
      g.fillStyle=`rgb(${v},${v},${v})`; g.strokeStyle='rgba(30,30,30,.5)';
      w((dx,dy) => { g.save(); g.translate(x+dx,y+dy); g.rotate(a); g.beginPath(); g.moveTo(0,0);
        g.quadraticCurveTo(l*.5,-l*.42,l,0); g.quadraticCurveTo(l*.5,l*.42,0,0); g.fill();
        g.lineWidth=.8; g.beginPath(); g.moveTo(0,0); g.lineTo(l*.92,0); g.stroke(); g.restore(); }); }
    pontos(g,w,t,60,['rgba(0,0,0,.28)'],4,10); });
  // casca: sulcos verticais irregulares
  T.casca = tela(THREE, 256, (g,w,t) => { g.fillStyle='#b5a28c'; g.fillRect(0,0,t,t);
    for(let i=0;i<70;i++){ const x=R()*t; g.strokeStyle=R()<.6?'rgba(30,20,12,.5)':'rgba(240,225,200,.3)'; g.lineWidth=1+R()*3;
      w((dx,dy)=>{ g.beginPath(); g.moveTo(x+dx,dy); g.bezierCurveTo(x+dx+8,dy+80,x+dx-8,dy+170,x+dx+(R()-.5)*6,dy+t); g.stroke(); }); }
    pontos(g,w,t,10,['rgba(25,15,8,.55)'],3,7); });
  return T;
}
