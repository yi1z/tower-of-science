import test from 'node:test';
import assert from 'node:assert/strict';
import {fields,terrainAspect,frame} from '../src/strataMap';
import {heightMap,terrainBounds} from '../src/strataTerrain';
import {reliefGeometry} from '../src/strataRelief';
import {allowsRelief} from '../src/useRelief';

test('only visible atlas sizes and large previews are eligible for live terrain',()=>{
  assert.ok(allowsRelief('atlas',320,318));
  assert.ok(allowsRelief('preview',1135,720));
  assert.ok(!allowsRelief('preview',320,640));
  assert.ok(!allowsRelief('preview',1140,110));
  assert.ok(!allowsRelief('story',900,210));
  for(const kind of ['atlas','preview','story'] as const){
    assert.ok(!allowsRelief(kind,0,650));
    assert.ok(!allowsRelief(kind,1250,0));
  }
});

test('both relief meshes use the shaded coastline without moving any projected vertex',()=>{
  for(const field of fields){
    const elevation=heightMap(field);
    for(const detail of [false,true]){
      const geometry=reliefGeometry(field,detail);
      const {position,uv,normal}=geometry.attributes;
      let summit=0;
      for(let i=0;i<position.count;i++){
        const u=uv.getX(i),v=uv.getY(i);
        assert.ok(Math.abs(position.getX(i)/terrainAspect+.5-u)<1e-6);
        assert.ok(Math.abs(position.getY(i)+.5-v)<1e-6);
        const z=position.getZ(i);
        assert.equal(z>0,elevation(u,1-v)>0,field);
        assert.ok(normal.getZ(i)>0);
        summit=Math.max(summit,z);
      }
      assert.ok(summit>0,field);
      geometry.dispose();
    }
  }
});

test('branch magnification and the Astronomy bay offset remain local to the field',()=>{
  for(const id of fields){
    const local=(w:number,h:number)=>{
      const {regions,cellW,cellH,left,top}=frame([id],w,h);
      const bounds=terrainBounds(regions[0],true);
      return [(bounds.x*w-left)/cellW,(bounds.y*h-top)/cellH,
        bounds.width*w/cellW,bounds.height*h/cellH];
    };
    const wide=local(1600,510),tall=local(320,760);
    wide.forEach((v,i)=>assert.ok(Math.abs(v-tall[i])<1e-8,id));
    assert.ok(Math.abs(tall[2]-tall[3])<1e-8,id);
  }
});
