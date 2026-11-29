import { criarTexturas } from './texturas.js';
// Mundo aberto de Hon no Kizuna: terreno, água, castelo, observatório, floresta e inimigos.
const sm = (a,b,x) => { x = Math.min(1,Math.max(0,(x-a)/(b-a))); return x*x*(3-2*x); };
const mix = (a,b,t) => a+(b-a)*t;
export const CASTELO = {x:25, z:-250}, OBS = {x:-120, z:-80}, LAGO = {x:-90, z:120};
const rioX = z => 95 + 18*Math.sin(z/40);
// Estradas e trilhas (linhas): largura da faixa de caminho
export const ESTRADAS = [
  {w:2.4, p:[[0,-32],[5,-90],[-20,-150],[10,-190],[25,-216]]},
  {w:2.2, p:[[0,20],[10,70],[60,45],[95,40]]},
  {w:0.9, p:[[-30,-20],[-60,-60],[-100,-75],[-120,-80]]},   // trilha do observatório
  {w:0.8, p:[[40,60],[55,100],[75,135]]}                      // trilha escondida
];
function distSeg(x,z,a,b){
  const dx=b[0]-a[0], dz=b[1]-a[1], t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));
  return Math.hypot(x-a[0]-t*dx, z-a[1]-t*dz);
}
export function distCaminho(x,z){
  let m = 99;
  for(const e of ESTRADAS) for(let i=1;i<e.p.length;i++) m = Math.min(m, distSeg(x,z,e.p[i-1],e.p[i]) - e.w);
  return m; // < 0 = em cima do caminho
}
export function alt(x,z){
  const r = Math.hypot(x,z);
  let h = 3 + 3*Math.sin(x*.021)*Math.cos(z*.017) + 1.8*Math.sin(x*.047+z*.031) + 1.2*Math.sin(x*.11)*Math.sin(z*.09);
  h += 30*sm(90,310,r)*(0.65+0.35*Math.sin(x*.013+1)*Math.sin(z*.011+2)); // montanhas ao redor
  let d = Math.hypot(x-CASTELO.x, z-CASTELO.z);
  h += 80*Math.exp(-((d/105)**2));                                           // montanha do castelo
  h = mix(66, h, sm(50,64,d));                                            // platô do castelo
  d = Math.hypot(x-OBS.x, z-OBS.z);
  h += 34*Math.exp(-((d/38)**2));
  const topo = alt0(OBS.x,OBS.z); h = d<14 ? topo : mix(topo, h, sm(14,22,d));
  h *= sm(42,78,r);                                                       // vila plana
  const rio = 1 - sm(4,13,Math.abs(x-rioX(z)));
  h = mix(h, -1.1, rio*sm(-190,-150,z)*(1-sm(190,230,z)));                // rio
  h = mix(h, -2.6, 1-sm(18,36,Math.hypot(x-LAGO.x, z-LAGO.z)));           // lago
  return h;
}
function alt0(x,z){ // altura do morro do observatório sem o platô (evita recursão)
  const r = Math.hypot(x,z), d = Math.hypot(x-OBS.x, z-OBS.z);
  let h = 3+3*Math.sin(x*.021)*Math.cos(z*.017)+1.8*Math.sin(x*.047+z*.031)+1.2*Math.sin(x*.11)*Math.sin(z*.09);
  h += 30*sm(90,310,r)*(0.65+0.35*Math.sin(x*.013+1)*Math.sin(z*.011+2));
  return (h + 34*Math.exp(-((d/38)**2))) * sm(42,78,r);
}

export function montarMundo(C){
  const {THREE, cena, camera, sol, paredes, por, chao, ferir, balancar} = C;
  let s = 7; const R = () => (s = s*16807 % 2147483647)/2147483647, sorte = (a,b) => a+R()*(b-a);
  const T = C.T || criarTexturas(THREE);
  const mat = (c,o={}) => new THREE.MeshLambertMaterial({color:c, ...o});

  // ---- céu, neblina e luz ----
  const bruma = 0xb9cfdc;
  cena.background = new THREE.Color(0x8fbfe6);
  cena.fog = new THREE.FogExp2(bruma, 0.0042);
  camera.far = 900; camera.updateProjectionMatrix();
  sol.shadow.camera.far = 120; sol.shadow.camera.updateProjectionMatrix();

  // ---- terreno único (vertex colors: grama, terra, rocha) ----
  const N = 200, S = 640;
  const g = new THREE.PlaneGeometry(S,S,N,N); g.rotateX(-Math.PI/2);
  const pos = g.attributes.position, cor = new Float32Array(pos.count*3), peso = new Float32Array(pos.count*3), c = new THREE.Color();
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i), z=pos.getZ(i), y=alt(x,z);
    pos.setY(i, y-0.03);
    const incl = Math.hypot(alt(x+2,z)-y, alt(x,z+2)-y)/2, ruido = Math.sin(x*.3)*Math.sin(z*.27)*.5+.5;
    c.setRGB(mix(.7,1,ruido), mix(.85,1.05,ruido), mix(.7,.95,ruido));      // grama (multiplica a textura)
    const rocha = Math.max(sm(.55,1.05,incl), sm(42,62,y)), cm = distCaminho(x,z);
    const terra = Math.max(1-sm(-1,1,cm), sm(.3,-.6,y)*.9);              // caminho e margens
    peso[i*3] = terra*(1-rocha); peso[i*3+1] = rocha; c.multiplyScalar(1-.25*rocha);
    cor.set([c.r,c.g,c.b], i*3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(cor,3)); g.setAttribute('peso', new THREE.BufferAttribute(peso,3)); g.computeVertexNormals();
  const tex = chao.material.map.clone(); tex.repeat.set(170,170); tex.needsUpdate = true;
  const mt = new THREE.MeshLambertMaterial({map:tex, vertexColors:true});
  mt.onBeforeCompile = sh => { // mistura grama / terra / rocha por vértice
    sh.uniforms.tTerra = {value:T.terra}; sh.uniforms.tRocha = {value:T.rocha};
    sh.vertexShader = sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 peso; varying vec3 vPeso;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvPeso = peso;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D tTerra; uniform sampler2D tRocha; varying vec3 vPeso;')
      .replace('#include <map_fragment>',`vec4 gr = texture2D(map, vMapUv); vec4 te = texture2D(tTerra, vMapUv*0.7); vec4 ro = texture2D(tRocha, vMapUv*0.5);
      diffuseColor *= mix(mix(gr, te, vPeso.x), ro, vPeso.y);`);
  };
  const terreno = new THREE.Mesh(g, mt);
  terreno.receiveShadow = true; cena.add(terreno);

  // ---- água (rio, lago) ----
  const agua = new THREE.Mesh(new THREE.PlaneGeometry(S,S),
    new THREE.MeshStandardMaterial({map:T.agua, color:0xcfeaf5, transparent:true, opacity:.74, roughness:.08, metalness:.35}));
  agua.rotation.x = -Math.PI/2; agua.position.y = -0.4; cena.add(agua);

  // ---- floresta variada (escala/giro aleatórios, longe de água, caminhos, vila e castelo) ----
  const livre = (x,z,e=4) => Math.abs(x)<300 && Math.abs(z)<300 && alt(x,z)>0.2 && distCaminho(x,z)>e &&
    Math.hypot(x,z)>44 && Math.hypot(x-CASTELO.x,z-CASTELO.z)>62 && Math.hypot(x-OBS.x,z-OBS.z)>20 &&
    Math.hypot(alt(x+2,z)-alt(x,z), alt(x,z+2)-alt(x,z))<1.2;
  const espalhar = (n,e) => { const l=[]; let t=0; while(l.length<n && t++<n*30){ const x=sorte(-300,300), z=sorte(-300,300);
    if(livre(x,z,e)) l.push([x,z,sorte(0,360),sorte(.7,1.5)]); } return l; };
  por('pine_tree_japanese', espalhar(330,4), 1.7, 2);
  por('cherry_tree', espalhar(45,4), 1.5, 2);
  por('maple_tree', espalhar(40,4), 1.5, 2);
  por('bamboo_cluster', espalhar(150,3).filter(p => Math.sin(p[0]*.02)*Math.cos(p[1]*.025)>0), 1.5, 2);
  por('moss_boulder', espalhar(45,2), 1.6, 1);
  por('garden_rock_set', espalhar(18,2), 1.4, 1);
  por('wooden_bridge', [[rioX(40)-2,40,90]], 1.6, 0);
  por('torii_gate', [[3,-48,0],[-3,-128,10],[8,-200,0]], 1.6, 0);   // torii ao longo da estrada do castelo
  por('stone_lantern', [[-90,-70],[-96,-74],[8,-70],[-8,-110]], 1.2, 0);

  // ---- neblina baixa nas montanhas e floresta ----
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const cg = cv.getContext('2d'), gr = cg.createRadialGradient(32,32,2,32,32,32);
  gr.addColorStop(0,'rgba(255,255,255,.5)'); gr.addColorStop(1,'rgba(255,255,255,0)'); cg.fillStyle=gr; cg.fillRect(0,0,64,64);
  const nt = new THREE.CanvasTexture(cv), nm = new THREE.MeshBasicMaterial({map:nt, transparent:true, depthWrite:false, fog:false, opacity:.55});
  const neblinas = [];
  for(let i=0;i<14;i++){
    const x=sorte(-280,280), z=sorte(-280,280), m = new THREE.Mesh(new THREE.PlaneGeometry(sorte(60,110),sorte(60,110)), nm);
    m.rotation.x = -Math.PI/2; m.position.set(x, Math.max(alt(x,z),0)+sorte(4,10), z); cena.add(m); neblinas.push(m);
  }

  // ---- CASTELO (arquitetura japonesa feudal) ----
  const cx=CASTELO.x, cz=CASTELO.z, y0=alt(cx,cz);
  const caixa = (w,h,p,cl,x,y,z,pai=cena) => { const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,p),cl); m.position.set(x,y+h/2,z);
    m.castShadow=m.receiveShadow=true; pai.add(m); return m; };
  const mt2 = t => new THREE.MeshLambertMaterial({map:t});
  const pedra = mt2(T.muro), branco = mt2(T.reboco), madeira = mt2(T.madeira), telha = mt2(T.telha), vermelho = mat(0x9b1c1c);
  const barreira = (x,z,w,p,h) => paredes.push({x,z,l:w/2+.3,p:p/2+.3,h});
  const telhado = (x,y,z,w,h) => { // beiral largo e curvado (duas camadas) em cima de cada andar
    const a = new THREE.Mesh(new THREE.ConeGeometry(w*.78,h,4), telha); a.rotation.y=Math.PI/4; a.position.set(x,y+h/2+.6,z); a.castShadow=true; cena.add(a);
    caixa(w+2.6,.6,w+2.6,telha,x,y,z); const b = caixa(w+.8,.5,w+.8,madeira,x,y-.4,z); return a; };
  // montanha-base de pedra e muralhas
  const H = 34, Hm = 9;
  for(const [x,z,w,p] of [[0,-H,2*H,3],[-H,0,3,2*H],[H,0,3,2*H],[-H/2-3,H,H-6,3],[H/2+3,H,H-6,3]]){
    caixa(w,Hm,p,pedra,cx+x,y0,cz+z); barreira(cx+x,cz+z,w,p,y0+Hm);
    for(let i=-w/2+1;i<w/2;i+=2.4) if(w>p) caixa(1.2,1.2,p,pedra,cx+x+i,y0+Hm,cz+z); // ameias
  }
  caixa(14,.8,3,pedra,cx,y0+Hm-.8,cz+H); // lintel do portão
  for(const [x,z] of [[-H,-H],[H,-H],[-H,H],[H,H],[-5.5,H],[5.5,H]]){ // torres de vigilância
    const t = x===-5.5||x===5.5; caixa(t?5:9,13,t?5:9,branco,cx+x,y0,cz+z); barreira(cx+x,cz+z,t?5:9,t?5:9,y0+13);
    telhado(cx+x,y0+13,cz+z,t?5:9,t?4:6);
  }
  // portão gigante (duas colunas + telhado)
  caixa(1.4,10,1.4,vermelho,cx-5,y0,cz+H+2); caixa(1.4,10,1.4,vermelho,cx+5,y0,cz+H+2); caixa(13,1.2,2,vermelho,cx,y0+9,cz+H+2);
  telhado(cx,y0+10.2,cz+H+2,11,2.6);
  // torre de menagem de 5 andares
  caixa(30,9,30,pedra,cx,y0,cz); barreira(cx,cz,30,30,y0+9);
  let y = y0+9;
  for(let i=0;i<5;i++){ const w = 24-4*i; caixa(w,6.5,w,branco,cx,y,cz); caixa(w+.2,.5,w+.2,madeira,cx,y+3,cz);
    telhado(cx,y+6.5,cz,w,i==4?7:3.4); y += 6.5+3.2; if(i<4) y -= 1.2; }
  const topo = new THREE.Mesh(new THREE.ConeGeometry(.6,2.4,6), mat(0xd9b24c)); topo.position.set(cx,y+7,cz); cena.add(topo); // ornamento dourado
  // pátios internos: pavilhões
  for(const [x,z] of [[-22,-6],[22,-6],[-20,20],[20,20]]){ caixa(9,5,7,branco,cx+x,y0,cz+z); barreira(cx+x,cz+z,9,7,y0+5); telhado(cx+x,y0+5,cz+z,8,3); }
  // bandeiras (animadas)
  const bandeiras = [], pano = new THREE.MeshLambertMaterial({color:0xa01818, side:THREE.DoubleSide});
  for(const [x,z] of [[-H,-H],[H,-H],[-H,H],[H,H],[0,0],[-5,H+4],[5,H+4]]){
    const alto = (x==0&&z==0) ? y+3 : y0+22; caixa(.3,8,.3,madeira,cx+x,alto-8+(x==0&&z==0?4:0),cz+z);
    const b = new THREE.Mesh(new THREE.PlaneGeometry(4,2.6), pano); b.position.set(cx+x+2,alto+(x==0&&z==0?-0.5:-1.8),cz+z); cena.add(b); bandeiras.push(b);
  }
  // escadaria extensa até o portão (degraus em cima do terreno) e ponte de acesso
  for(let i=0;i<30;i++){ const t=i/29, x=mix(cx-1,cx,t)+0, z=mix(cz+H+30,cz+H+3,t);
    caixa(8,.5,1.2,pedra,x,alt(x,z)-.1,z); }
  for(const ox of [-4.6,4.6]) for(let i=0;i<30;i+=5){ const z=mix(cz+H+30,cz+H+3,i/29); caixa(.5,1.2,.5,pedra,cx+ox,alt(cx,z),z); }

  // ---- OBSERVATÓRIO (morro alto, vista panorâmica) ----
  const oy = alt(OBS.x,OBS.z), ox = OBS.x, oz = OBS.z;
  caixa(14,.6,14,pedra,ox,oy-.3,oz);
  for(const [x,z] of [[-5,-5],[5,-5],[-5,5],[5,5]]){ caixa(.7,10,.7,madeira,ox+x,oy,oz+z); barreira(ox+x,oz+z,.7,.7,oy+10); }
  caixa(11.5,.5,11.5,madeira,ox,oy+4.6,oz); caixa(11.5,.5,11.5,madeira,ox,oy+9.6,oz);   // plataformas elevadas
  for(let i=0;i<10;i++) caixa(2.2,.4,1.1,madeira,ox,oy+i*.5,oz+8+i*-.8+3.2-i*0); // escada de acesso
  telhado(ox,oy+10.2,oz,11,3);
  const lun = new THREE.Mesh(new THREE.CylinderGeometry(.25,.4,2.4,8), mat(0x555555)); lun.position.set(ox,oy+10.9,oz); lun.rotation.z=1; cena.add(lun);
  // caverna escondida (entrada de pedra com abertura escura)
  const cvx=-60, cvz=-165, cvy=alt(cvx,cvz);
  const entrada = new THREE.Mesh(new THREE.SphereGeometry(4,10,8,0,Math.PI*2,0,Math.PI/2), mt2(T.rocha)); entrada.position.set(cvx,cvy-.5,cvz); entrada.castShadow=true; cena.add(entrada);
  const boca = new THREE.Mesh(new THREE.CircleGeometry(1.6,12), new THREE.MeshBasicMaterial({color:0x050505})); boca.position.set(cvx,cvy+1.4,cvz+3.6); cena.add(boca);

  // ---- INIMIGOS ----
  const gc = {corpo:new THREE.BoxGeometry(.7,.9,.4), cab:new THREE.SphereGeometry(.26,8,6), chap:new THREE.ConeGeometry(.55,.35,8),
    perna:new THREE.BoxGeometry(.26,.9,.26), braco:new THREE.BoxGeometry(.2,.8,.2), lan:new THREE.CylinderGeometry(.04,.04,2.6,5)};
  const mArm = mat(0x7a1414), mEsc = mat(0x201a1a), mPele = mat(0xd9ad84), mMad = mat(0x6b4a2a);
  const inimigos = [];
  function criar(x,z,opt={}){
    const gp = new THREE.Group(), add = (geo,m,px,py,pz) => { const o=new THREE.Mesh(geo,m); o.position.set(px,py,pz); o.castShadow=true; gp.add(o); return o; };
    add(gc.corpo,mArm,0,1.35,0); add(gc.cab,mPele,0,1.95,0); add(gc.chap,mEsc,0,2.2,0); add(gc.lan,mMad,.5,1.3,.1);
    const mb = (px,py,geo,m) => { const j=new THREE.Group(); j.position.set(px,py,0); gp.add(j); const o=new THREE.Mesh(geo,m); o.position.y=-.4*(geo===gc.perna?1.1:1); o.castShadow=true; j.add(o); return j; };
    const parts = [mb(-.18,.9,gc.perna,mEsc), mb(.18,.9,gc.perna,mEsc), mb(-.45,1.7,gc.braco,mArm), mb(.45,1.7,gc.braco,mArm)];
    gp.position.set(x, 0, z); cena.add(gp);
    const e = Object.assign({gp, parts, x, z, dy:0, rot:Math.random()*6.28, vida:40, estado:'patrulha', i:0, fase:Math.random()*6, cd:0, morto:0, spawn:[x,z], wps:null, scan:false, raio:0}, opt);
    inimigos.push(e); return e;
  }
  const ci = alt(cx,cz);
  for(const dx of [-3.5,3.5]) criar(cx+dx, cz+H+5, {rot:0});                       // guardas do portão
  criar(cx-9, cz+H+10, {wps:[[cx-9,cz+H+10],[cx-9,cz+H-12],[cx-9,cz+H+10]]});
  criar(cx+9, cz+H+10, {wps:[[cx+9,cz+H+10],[cx+9,cz+H-12],[cx+9,cz+H+10]]});
  for(const [x,z] of [[-H+3,0],[H-3,0],[0,-H+3],[-14,H-3],[14,H-3]]) criar(cx+x,cz+z,{dy:Hm,scan:true,rot:Math.PI/2}); // sentinelas nas muralhas
  criar(cx-12,cz+6,{wps:[[cx-12,cz+6],[cx-12,cz+24],[cx+12,cz+24],[cx+12,cz+6]]});    // patrulha do pátio
  criar(cx+12,cz+24,{wps:[[cx+12,cz+24],[cx+12,cz+6],[cx-12,cz+6],[cx-12,cz+24]]});
  for(const [px,pz] of [[10,-190],[-20,-150],[5,-90]]){                                  // patrulhas na estrada
    criar(px,pz,{wps:[[px,pz],[px+6,pz+14],[px-4,pz+28],[px+6,pz+14]]});
  }
  for(const [kx,kz] of [[-40,-175],[65,-125]]){                                          // acampamentos
    const k = alt(kx,kz); const tenda = new THREE.Mesh(new THREE.ConeGeometry(3,3.2,6), mat(0x6a2a20)); tenda.position.set(kx,k+1.6,kz); tenda.castShadow=true; cena.add(tenda);
    const fg = new THREE.Mesh(new THREE.ConeGeometry(.4,.9,6), new THREE.MeshBasicMaterial({color:0xff8a1e})); fg.position.set(kx+4,k+.5,kz+2); cena.add(fg);
    paredes.push({x:kx,z:kz,l:3.2,p:3.2,h:0});
    for(let i=0;i<3;i++) criar(kx+sorte(-5,5),kz+sorte(2,7),{raio:6});
  }

  // ---- grama em volta do jogador: 5000 folhas re-espalhadas conforme ele anda ----
  const folha = new THREE.BufferGeometry();
  folha.setAttribute('position', new THREE.Float32BufferAttribute([-.06,0,0,.06,0,0,.02,.5,.05],3));
  folha.setAttribute('normal', new THREE.Float32BufferAttribute([0,1,0,0,1,0,0,1,0],3));
  const mg = new THREE.MeshLambertMaterial({color:0x7fb04a, side:THREE.DoubleSide}); balancar(mg,.16,.5);
  const NG = 5000, grama = new THREE.InstancedMesh(folha, mg, NG), mol = new THREE.Object3D(), cgr = new THREE.Color();
  grama.frustumCulled = false; cena.add(grama); let gx = 1e9, gz = 1e9;
  function espalharGrama(px,pz){
    gx = px; gz = pz;
    for(let i=0;i<NG;i++){
      const a = R()*6.283, r = 3+Math.sqrt(R())*38, x = px+Math.cos(a)*r, z = pz+Math.sin(a)*r, y = alt(x,z);
      const ok = y>.25 && Math.hypot(x,z)>3 && distCaminho(x,z)>.6 && y<45;
      mol.position.set(x,y,z); mol.rotation.y = R()*6.3; mol.scale.setScalar(ok ? .7+R()*1.1 : 0); mol.updateMatrix();
      grama.setMatrixAt(i, mol.matrix); cgr.setHSL(.22+R()*.07,.5,.3+R()*.15); grama.setColorAt(i, cgr);
    }
    grama.instanceMatrix.needsUpdate = true; if(grama.instanceColor) grama.instanceColor.needsUpdate = true;
  }
  const jog = {hp:100}; let tempo = 0;
  function atualizar(dt, jogador){
    if(Math.hypot(jogador.position.x-gx, jogador.position.z-gz) > 7) espalharGrama(jogador.position.x, jogador.position.z);
    tempo += dt; T.agua.offset.set(tempo*.004, tempo*.0025);
    // sombra acompanha o jogador
    sol.position.set(jogador.position.x-12, jogador.position.y+24, jogador.position.z+10);
    sol.target.position.copy(jogador.position); sol.target.updateMatrixWorld();
    for(const b of bandeiras) b.rotation.y = Math.sin(tempo*2+b.position.x)*.35;
    for(const n of neblinas) n.position.x += Math.sin(tempo*.05+n.position.z)*dt*.6;
    const px=jogador.position.x, pz=jogador.position.z;
    for(const e of inimigos){
      const dx=px-e.x, dz=pz-e.z, d=Math.hypot(dx,dz);
      e.gp.visible = d<150 && (e.morto===0 || e.morto<4);
      if(d>170) continue;                                         // longe: IA desligada
      e.cd -= dt;
      if(e.morto>0){ e.morto += dt; e.gp.rotation.x += (-1.5-e.gp.rotation.x)*Math.min(1,dt*8);
        if(e.morto>45){ e.morto=0; e.vida=40; e.gp.rotation.x=0; e.estado='patrulha'; e.x=e.spawn[0]; e.z=e.spawn[1]; } continue; }
      const fx=Math.sin(e.rot), fz=Math.cos(e.rot);
      const viu = d<5 || (d<(e.estado==='caça'?26:15) && (dx*fx+dz*fz)/d>.25);
      if(viu && jog.hp>0) e.estado='caça'; else if(e.estado==='caça' && d>30) e.estado='patrulha';
      let vel = 0, alvoRot = e.rot;
      if(e.estado==='caça'){
        alvoRot = Math.atan2(dx,dz);
        if(d>1.8){ vel = 4.3; } else if(e.cd<=0){ e.cd = 1.1; ferir(8); }
      } else if(e.wps){
        const w = e.wps[e.i], wx=w[0]-e.x, wz=w[1]-e.z;
        if(Math.hypot(wx,wz)<1) e.i=(e.i+1)%e.wps.length; else { alvoRot=Math.atan2(wx,wz); vel=1.7; }
      } else if(e.scan) alvoRot = e.rot + Math.sin(tempo*.6+e.fase)*.03;
      else if(e.raio){ if(Math.sin(tempo*.3+e.fase)>.6){ alvoRot=e.rot+dt*2; vel=.8; } }
      const dif = Math.atan2(Math.sin(alvoRot-e.rot),Math.cos(alvoRot-e.rot)); e.rot += dif*Math.min(1,dt*6);
      if(vel){ const nx=e.x+Math.sin(e.rot)*vel*dt, nz=e.z+Math.cos(e.rot)*vel*dt;
        if(!paredes.some(w=>w.h<e.dy+1 && w.h>0 && Math.abs(nx-w.x)<w.l && Math.abs(nz-w.z)<w.p) || e.dy>0){ e.x=nx; e.z=nz; } if(e.estado!=='caça'&&e.raio&&Math.hypot(e.x-e.spawn[0],e.z-e.spawn[1])>e.raio) e.rot+=Math.PI; }
      e.fase += vel*dt*2.4;
      const yy = e.dy ? alt(e.x,e.z)+e.dy : alt(e.x,e.z);
      e.gp.position.set(e.x, yy, e.z); e.gp.rotation.y = e.rot;
      const sw = Math.sin(e.fase)*(vel?.6:0);
      e.parts[0].rotation.x=sw; e.parts[1].rotation.x=-sw; e.parts[2].rotation.x=-sw; e.parts[3].rotation.x=sw;
    }
  }
  // golpe do jogador: atinge inimigos à frente
  function golpe(pos, rot, dano){
    let acertou = 0;
    for(const e of inimigos){ if(e.morto>0) continue;
      const dx=e.x-pos.x, dz=e.z-pos.z, d=Math.hypot(dx,dz);
      if(d<2.6 && (dx*Math.sin(rot)+dz*Math.cos(rot))/(d||1)>.4){
        e.vida -= dano; e.estado='caça'; acertou = Math.max(acertou, e.vida<=0 ? 2 : 1); e.x += dx/(d||1)*.8; e.z += dz/(d||1)*.8;
        if(e.vida<=0) e.morto = .01;
      } }
    return acertou;
  }
  const pontos = {castelo:CASTELO, observatorio:OBS};
  return {atualizar, golpe, pontos, inimigos};
}
