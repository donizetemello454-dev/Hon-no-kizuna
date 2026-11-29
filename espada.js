// Habilidade do Yuto: manifestar a espada de escuridão.
// Sequência: braço estendido, portal de escuridão na palma -> espada sai pela ponta -> chega ao cabo -> ele segura.
import * as THREE from 'three';
const SL = 1.5;                       // comprimento da espada (do cabo até a ponta)
const suave = t => t*t*(3-2*t), lim = (x,a=0,b=1) => Math.min(b, Math.max(a,x));
export function criarEspada({cena, yuto, Som}){
  const plano = new THREE.Plane(new THREE.Vector3(0,0,1), 1e4);        // esconde o trecho da espada que ainda está "dentro" do portal
  const mLam = new THREE.MeshStandardMaterial({color:0x14101f, metalness:.65, roughness:.3, emissive:0x4a1f9a, emissiveIntensity:.9, transparent:true, clippingPlanes:[plano]});
  const mAura = new THREE.MeshBasicMaterial({color:0x8a5cf0, transparent:true, opacity:.32, blending:THREE.AdditiveBlending, depthWrite:false, clippingPlanes:[plano]});
  const espada = new THREE.Group(), add = (geo, m, z, sombra=true) => { const o = new THREE.Mesh(geo, m); o.position.z = z; o.castShadow = sombra; espada.add(o); return o; };
  add(new THREE.CylinderGeometry(.035,.035,.32,8).rotateX(Math.PI/2), mLam, 0);          // cabo
  add(new THREE.BoxGeometry(.36,.05,.07), mLam, .17);                                    // guarda
  add(new THREE.BoxGeometry(.075,.022,1.1), mLam, .17+.55);                              // lâmina
  const ponta = add(new THREE.ConeGeometry(.043,.22,4).rotateX(Math.PI/2), mLam, .17+1.1+.11); ponta.scale.y = .3;
  add(new THREE.BoxGeometry(.12,.05,1.25), mAura, .17+.65, false);                       // brilho sombrio
  espada.visible = false; espada.frustumCulled = false; cena.add(espada);
  // portal de escuridão
  const portal = new THREE.Group();
  const disco = new THREE.Mesh(new THREE.CircleGeometry(.4,28), new THREE.MeshBasicMaterial({color:0x07040c, side:THREE.DoubleSide, depthWrite:false}));
  const aro = new THREE.Mesh(new THREE.RingGeometry(.38,.5,32), new THREE.MeshBasicMaterial({color:0x8a5cf0, side:THREE.DoubleSide, transparent:true, opacity:.85, blending:THREE.AdditiveBlending, depthWrite:false}));
  const giro = new THREE.Mesh(new THREE.RingGeometry(.2,.26,6), aro.material);
  portal.add(disco, aro, giro); portal.visible = false; cena.add(portal);

  const S = {estado:'guardada', t:0, pitch:1, yaw:0, k:0};
  const mao = new THREE.Vector3(), f = new THREE.Vector3(), dir = new THREE.Vector3(), q = new THREE.Quaternion(), z = new THREE.Vector3(0,0,1);
  function alternar(){
    if(!yuto.mao || S.estado==='invocando' || S.estado==='dissolvendo') return;
    if(S.estado==='guardada'){ S.estado = 'invocando'; S.t = 0; Som.invocar(); }
    else { S.estado = 'dissolvendo'; S.t = 0; Som.guardar(); }
  }
  function atualizar(dt, golpe){
    const r = yuto.rotation.y; f.set(Math.sin(r), 0, Math.cos(r));
    espada.visible = S.estado!=='guardada' && !(yuto.afund > .1);
    if(S.estado==='guardada'){ portal.visible = false; return; }
    yuto.mao.getWorldPosition(mao);
    let pose = 0;
    if(S.estado==='invocando'){
      S.t += dt;
      const t = S.t;                                                   // 0-.45 braço+portal | .45-1.35 espada sai | 1.35-1.75 segura
      pose = suave(lim(t/.45));
      const pAb = suave(lim(t/.45)) * (1 - suave(lim((t-1.35)/.4)));
      portal.visible = pAb > .01; portal.scale.setScalar(Math.max(.01,pAb));
      portal.position.copy(mao).addScaledVector(f, .12); portal.rotation.set(0, r, 0);
      aro.rotation.z += dt*3; giro.rotation.z -= dt*5;
      const u = suave(lim((t-.45)/.9));                                // 0 = toda dentro do portal, 1 = cabo na palma
      dir.copy(f);                                                     // espada apontada para o oponente, ponta primeiro
      espada.position.copy(mao).addScaledVector(f, -SL*(1-u));
      espada.quaternion.setFromUnitVectors(z, dir);
      plano.normal.copy(f); plano.constant = -f.dot(portal.position); // só aparece o que passou do portal
      S.pitch = 0; S.yaw = 0;
      if(t>1.35) pose = 1 - suave(lim((t-1.35)/.4))*.6;
      if(t>=1.35 && u>=1){ plano.constant = 1e4; }
      if(t>=1.75){ S.estado = 'armada'; S.t = 0; plano.constant = 1e4; portal.visible = false; Som.sacar(); S.pitch = 0; }
    } else if(S.estado==='armada' || S.estado==='dissolvendo'){
      // espada na mão: cortes com arco mais amplo e resposta mais rápida
      let pt = 0.95, yw = 0, avanco = 0;
      if(golpe){
        const s = lim(golpe.t), e = suave(s);
        if(golpe.n===2){                          // estocada
          pt = 0.08 + 0.22*Math.sin(Math.PI*s);
          avanco = 0.58 * Math.sin(Math.PI * s);
        } else if(golpe.n===0){                    // corte direito
          pt = 1.18 - 1.6*e;
          yw =  1.0 * (1 - e*0.8);
          avanco = 0.2 * Math.sin(Math.PI * s);
        } else {                                  // corte esquerdo
          pt = 1.18 - 1.6*e;
          yw = -1.0 * (1 - e*0.8);
          avanco = 0.2 * Math.sin(Math.PI * s);
        }
      }
      const a = 1 - Math.exp(-34 * dt);            // resposta mais rápida
      S.pitch += (pt - S.pitch) * a;
      S.yaw   += (yw - S.yaw) * a;
      const ang = r + S.yaw;
      dir.set(Math.sin(ang)*Math.cos(S.pitch), Math.sin(S.pitch), Math.cos(ang)*Math.cos(S.pitch));
      espada.position.copy(mao).addScaledVector(f, avanco);
      espada.quaternion.setFromUnitVectors(z, dir);
      if(S.estado==='armada') pose = golpe ? 0 : Math.max(0, 1 - S.t*2.8), S.t += dt;
      else {
        S.t += dt; const k = lim(S.t / 0.38);
        mLam.opacity = 1 - k; mAura.opacity = .32*(1-k); espada.scale.setScalar(1 + k*.18);
        if(k>=1){ S.estado = 'guardada'; espada.visible = false; mLam.opacity = 1; mAura.opacity = .32; espada.scale.setScalar(1); }
      }
    }
    if(pose>0 && yuto.posarInvocar) yuto.posarInvocar(pose);
  }
  return {atualizar, alternar, get armada(){ return S.estado==='armada'; }, get invocando(){ return S.estado==='invocando'; }, get estado(){ return S.estado; }};
}
