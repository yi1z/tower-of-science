import {DoubleSide,Mesh,PlaneGeometry,Scene,ShaderMaterial,Vector2,WebGLRenderer,Camera} from 'three';
import type {Discipline} from './types';
import type {AtlasProjection} from './strataCamera';
import type {AtlasTile} from './useAtlasTerrain';

// Use the same homogeneous projection as the DOM markers. Keep q as clip w
// so the depth buffer can resolve steep cliffs and the closer shorelines.
const vertexShader=`
  uniform vec2 center;
  uniform vec2 scaleXY;
  uniform vec2 viewport;
  uniform vec2 pitch;
  uniform float focal;
  varying vec3 ground;
  varying vec3 slope;
  varying vec2 region;
  void main(){
    region=uv;
    ground=position;
    slope=-normal;
    vec2 plane=(position.xy-center)*scaleXY;
    float h=position.z*scaleXY.y;
    float q=1.0-(plane.y*pitch.x+h*pitch.y)/focal;
    gl_Position=vec4(2.0*vec2(plane.x,h*pitch.x-plane.y*pitch.y)/viewport,q-.5,q);
  }`;

const fragmentShader=`
  varying vec3 ground;
  varying vec3 slope;
  varying vec2 region;
  uniform float selectedField;
  void main(){
    float h=region.x;
    float stepSize=clamp(fwidth(h),.0003,.065);
    if(h<-.195) discard;
    if(h<0.){
      float edge=1.-smoothstep(.0,.045,abs(h+.066));
      float depth=smoothstep(-.15,.0,h);
      float ring=1.-smoothstep(.0,stepSize*.9,abs(h+.14));
      vec3 sea=mix(vec3(.035,.052,.056),vec3(.51,.62,.61),ring*.55);
      gl_FragColor=vec4(sea, max(.75*depth+.07*edge,.43*ring)*smoothstep(.0,.06,region.y));
      return;
    }
    vec3 face=normalize(cross(dFdy(ground),dFdx(ground)));
    vec3 n=normalize(mix(slope,face,.24));
    vec3 sun=normalize(vec3(-.72,-.64,.91));
    float light=clamp(dot(n,sun),-.75,1.);
    float strata=h*9.;
    float phase=fract(strata);
    float ledge=1.-smoothstep(.0,stepSize*6.2,abs(phase-.68));
    float coast=1.-smoothstep(.016,.028+stepSize,h);
    float fade=1.-smoothstep(.016,.068,stepSize);
    vec3 stone=mix(vec3(.335,.407,.42),vec3(.76,.797,.755),smoothstep(-.03,.92,h));
    stone+=vec3((.5-phase)*.044*fade);
    stone*=.64+.56*light-.15*smoothstep(.66,.88,phase)*fade;
    // Subtle engraving and grain are locked to the rock, never to camera pixels.
    float ink=(ground.x+ground.y)*114.;
    float hatch=1.-smoothstep(.0,.17,abs(fract(ink)-.5));
    float grain=fract(52.982*fract(dot(floor(ground.xy*923.),vec2(.06711,.00584))));
    stone+=vec3((grain-.5)*.057*fade);
    stone-=vec3(.078*hatch*(1.-smoothstep(.0,.45,h))*(1.-smoothstep(.12,.8,fwidth(ink))));
    stone+=vec3(.145*ledge*(.45+.55*fade));
    stone=mix(stone,vec3(.15,.205,.225),coast*.62);
    float rim=1.-smoothstep(.0,.001+stepSize*.84,abs(h-.042));
    stone=mix(stone,mix(vec3(.70,.79,.775),vec3(1.,.885,.16),selectedField),rim*(.6+selectedField*.34));
    gl_FragColor=vec4(stone,1.);
  }`;

function meshFor(tile:AtlasTile,uniforms:ShaderMaterial['uniforms']){
  const geometry=new PlaneGeometry(tile.span,tile.span,tile.steps,tile.steps);
  const {position,uv}=geometry.attributes;
  for(let i=0;i<position.count;i++){
    position.setXYZ(i,tile.x+position.getX(i),tile.y-position.getY(i),tile.z[i]);
    const edge=.5-Math.max(Math.abs(uv.getX(i)-.5),Math.abs(uv.getY(i)-.5));
    uv.setXY(i,tile.level[i],edge);
  }
  // Atlas y increases towards the viewer, so the stored normals point down.
  geometry.computeVertexNormals();
  const material=new ShaderMaterial({
    uniforms:{...uniforms,selectedField:{value:0}},vertexShader,fragmentShader,
    side:DoubleSide,transparent:true,forceSinglePass:true
  });
  const mesh=new Mesh(geometry,material);
  mesh.frustumCulled=false;
  return {tile,mesh,dispose:()=>{geometry.dispose();material.dispose()}};
}

export function createAtlasRelief(base:HTMLCanvasElement,restore:()=>void){
  const layer=document.createElement('canvas');
  layer.setAttribute('aria-hidden','true');
  const gl=layer.getContext('webgl2',{alpha:true,antialias:false,powerPreference:'low-power'});
  if(!gl)return;
  const renderer=new WebGLRenderer({canvas:layer,context:gl,alpha:true,antialias:false});
  renderer.setClearColor(0,0);
  const camera=new Camera(),scene=new Scene();
  const meshes=new Map<Discipline,ReturnType<typeof meshFor>>();
  const uniforms={
    center:{value:new Vector2()},scaleXY:{value:new Vector2()},
    viewport:{value:new Vector2()},pitch:{value:new Vector2()},focal:{value:1}
  };
  layer.addEventListener('webglcontextlost',restore);
  base.after(layer);
  return {
    paint(p:AtlasProjection,tiles:AtlasTile[],active?:Discipline){
      if(gl.isContextLost())throw new Error('WebGL context lost');
      if(layer.width!==base.width||layer.height!==base.height)
        renderer.setSize(base.width,base.height,false);
      uniforms.center.value.set(p.cx,p.cy);
      uniforms.scaleXY.value.set(p.sx,p.sy);
      uniforms.viewport.value.set(p.width,p.height);
      uniforms.pitch.value.set(p.sin,p.cos);
      uniforms.focal.value=p.focal;
      scene.clear();
      for(const tile of tiles){
        let entry=meshes.get(tile.id);
        if(entry?.tile!==tile){
          entry?.dispose();
          entry=meshFor(tile,uniforms);
          meshes.set(tile.id,entry);
        }
        entry.mesh.material.uniforms.selectedField.value=Number(active===tile.id);
        scene.add(entry.mesh);
      }
      renderer.render(scene,camera);
    },
    dispose(){
      layer.removeEventListener('webglcontextlost',restore);
      layer.remove();
      for(const entry of meshes.values())entry.dispose();
      renderer.dispose();
      if(!gl.isContextLost())renderer.forceContextLoss();
    }
  };
}
