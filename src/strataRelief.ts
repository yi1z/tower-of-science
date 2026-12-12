import {
  CanvasTexture, Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, WebGLRenderer
} from 'three';
import {heightMap, terrainTile, type Territory} from './strataTerrain';
import {terrainAspect} from './strataMap';

// Mesh coordinates use the original tile aspect. The camera looks straight
// down the Z axis, so elevation can change the lighting but never the coast.
export function reliefGeometry(id:Territory['id'],detail:boolean){
  const rows=detail?100:42;
  const plane=new PlaneGeometry(terrainAspect,1,Math.round(rows*terrainAspect),rows);
  const {uv,position}=plane.attributes;
  const sample=heightMap(id);
  for(let i=0;i<uv.count;i++){
    const z=Math.max(0,sample(uv.getX(i),1-uv.getY(i)));
    position.setZ(i,z*.086);
  }
  plane.computeVertexNormals();
  return plane;
}

function surface(region:Territory, image:HTMLCanvasElement){
  const plane=reliefGeometry(region.id,image.width>400);
  const texture=new CanvasTexture(image);
  const material=new ShaderMaterial({
    uniforms:{chart:{value:texture},sweep:{value:2},intensity:{value:0}},
    vertexShader:`
      varying vec2 coord;
      varying vec3 slope;
      varying vec2 screen;
      varying float height;
      void main(){
        coord=uv;
        slope=normalize(normalMatrix*normal);
        height=position.z;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        screen=gl_Position.xy*.5+.5;
      }`,
    fragmentShader:`
      uniform sampler2D chart;
      uniform float sweep;
      uniform float intensity;
      varying vec2 coord;
      varying vec2 screen;
      varying vec3 slope;
      varying float height;
      void main(){
        vec4 paper=texture2D(chart,coord);
        // Leave the sea, soundings and translucent outer contours on the
        // permanent canvas underneath. Write opaque land on every frame.
        if(paper.a<.94) discard;
        vec3 n=normalize(slope);
        float phase=screen.x-.105*(screen.y-.5)-sweep;
        float ray=exp(-phase*phase*44.)*intensity;
        vec3 sunlight=normalize(vec3(-.77+ray*1.45,.56,.93));
        float diffuse=dot(n,sunlight);
        float crest=pow(max(0.,dot(n,normalize(sunlight+vec3(0.,0.,1.)))),12.);
        float surf=1.-smoothstep(0.,.012,height);
        vec3 shadow=vec3(.09,.16,.20);
        vec3 ink=mix(paper.rgb,shadow,.11+.08*surf);
        vec3 relief=ink*(.77+.36*diffuse)+vec3(.02,.034,.04)*crest;
        relief+=ray*vec3(.20,.15,.075)*(.56+crest);
        gl_FragColor=vec4(relief,1.);
      }`
  });
  const mesh=new Mesh(plane,material);
  return {mesh,dispose:()=>{plane.dispose();texture.dispose();material.dispose()}};
}

// STRATA displays one atlas or preview at a time. Reuse a single WebGL
// context across selections and release it after leaving the maps.
function createEngine(){
  const canvas=document.createElement('canvas');
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,powerPreference:'low-power'});
  if(!gl)return;
  const renderer=new WebGLRenderer({canvas,context:gl,alpha:true,antialias:false});
  renderer.setClearColor(0,0);
  const camera=new OrthographicCamera(0,1,0,-1,.1,2000);
  camera.position.z=1000;
  const scene=new Scene();
  const cache=new Map<HTMLCanvasElement,ReturnType<typeof surface>>();
  function prepare(w:number,h:number,regions:Territory[],branch:boolean){
    scene.clear();
    const ratio=Math.min(devicePixelRatio,2,Math.sqrt(2400000/(w*h)));
    const width=Math.round(w*ratio),height=Math.round(h*ratio);
    if(canvas.width!==width||canvas.height!==height)renderer.setSize(width,height,false);
    camera.right=w;
    camera.bottom=-h;
    camera.updateProjectionMatrix();
    for(const region of regions){
      const tile=terrainTile(region,w,h,branch);
      const entry=cache.get(tile.image)??surface(region,tile.image);
      cache.delete(tile.image);
      cache.set(tile.image,entry);
      entry.mesh.position.set(tile.x+tile.width/2,-tile.y-tile.height/2,0);
      entry.mesh.scale.setScalar(tile.height);
      scene.add(entry.mesh);
    }
    // Up to 12 overview and 6 detailed textures, matching the canvas cache.
    while(cache.size>18){
      const [key,entry]=cache.entries().next().value!;
      entry.dispose();
      cache.delete(key);
    }
  }
  function paint(target:CanvasRenderingContext2D,t:number){
    const sweep=1.25*(1-Math.pow(1-t,1.65))-.125;
    for(const {mesh} of cache.values()){
      if(mesh.parent!==scene)continue;
      mesh.material.uniforms.sweep.value=sweep;
      mesh.material.uniforms.intensity.value=t===1?0:Math.min(1,t*10,(1-t)*10);
    }
    renderer.render(scene,camera);
    // Copy into the existing map so CSS zoom transforms, controls and SVG
    // paths remain synchronized, including during a fallback or resize.
    target.save();
    target.resetTransform();
    target.drawImage(canvas,0,0,target.canvas.width,target.canvas.height);
    target.restore();
  }
  function dispose(){
    for(const entry of cache.values())entry.dispose();
    cache.clear();
    renderer.dispose();
    renderer.forceContextLoss();
  }
  return {gl,canvas,prepare,paint,dispose};
}

let engine:ReturnType<typeof createEngine>;
let release:number|undefined;
let disabled=false;

export function illuminate(canvas:HTMLCanvasElement,w:number,h:number,regions:Territory[],
  branch:boolean,start:number|null,restore:()=>void){
  if(disabled)return;
  window.clearTimeout(release);
  let frame=0;
  function lost(){
    cancelAnimationFrame(frame);
    disabled=true;
    restore();
  }
  try{
    const active=engine??=createEngine();
    if(!active){disabled=true;return}
    const target=canvas.getContext('2d')!;
    active.canvas.addEventListener('webglcontextlost',lost);
    active.prepare(w,h,regions,branch);
    function render(){
      if(!active||active.gl.isContextLost()){lost();return}
      const t=start===null?1:Math.min(1,(performance.now()-start)/520);
      try{
        active.paint(target,t);
        if(canvas.dataset.terrain!=='relief')canvas.dataset.terrain='relief';
        if(t<1)frame=requestAnimationFrame(render);
      }catch{lost()}
    }
    render();
  }catch{lost()}
  return ()=>{
    cancelAnimationFrame(frame);
    engine?.canvas.removeEventListener('webglcontextlost',lost);
    release=window.setTimeout(()=>{
      engine?.dispose();
      engine=undefined;
    },5000);
  };
}
