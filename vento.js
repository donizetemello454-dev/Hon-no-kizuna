// Vento compartilhado: balanço de grama/árvores no vertex shader + textura de folhas e casca.
import * as THREE from 'three';
export const VENTO = { uT:{value:0}, uF:{value:1} };
// amp: amplitude (unidades do modelo), H: altura em que o balanço chega ao máximo, tex: textura (folha/casca) ou null
export function balancar(mat, amp=0.12, H=5, tex=null, casca=false){
  if(tex){ mat.map = tex; mat.needsUpdate = true; }
  mat.onBeforeCompile = sh => {
    sh.uniforms.uT = VENTO.uT; sh.uniforms.uF = VENTO.uF;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uT; uniform float uF; varying vec3 vObj;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vObj = position;
      float ph = 0.0;
      #ifdef USE_INSTANCING
        ph = instanceMatrix[3].x*0.13 + instanceMatrix[3].z*0.17;
      #endif
      float k = clamp(position.y/${H.toFixed(2)}, 0.0, 1.0); k *= k;
      float ven = sin(uT*1.6+ph) + 0.5*sin(uT*3.1+ph*1.7);
      transformed.x += ven*${amp.toFixed(3)}*uF*k;
      transformed.z += cos(uT*1.3+ph)*${(amp*0.6).toFixed(3)}*uF*k;${tex && !casca ? `
      float fl = smoothstep(${(H*.2).toFixed(2)}, ${(H*.6).toFixed(2)}, position.y);
      transformed += vec3(sin(uT*7.0+position.x*6.0+ph), sin(uT*5.5+position.y*5.0+ph), cos(uT*6.5+position.z*6.0+ph))*0.04*uF*fl;` : ''}`);
    if(tex) sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObj;')
      .replace('#include <map_fragment>', casca
        ? 'diffuseColor *= texture2D(map, vec2((vObj.x+vObj.z)*1.4, vObj.y*0.5));'
        : 'diffuseColor *= texture2D(map, vObj.xz*0.5 + vObj.y*vec2(0.33,0.22));');
  };
  mat.customProgramCacheKey = () => `vento${amp}_${H}_${tex?(casca?'c':'f'):'n'}`;
}
// decide se o material é tronco (escuro e amarronzado) ou folhagem
export function materialArvore(mm, T, bambu){
  const c = mm.color || {r:.5,g:.5,b:.5}, lum = .299*c.r + .587*c.g + .114*c.b;
  const casca = !bambu && lum < .28 && c.r >= c.g;
  balancar(mm, bambu ? .32 : .2, bambu ? 6 : 5, casca ? T.casca : T.folha, casca);
}
