import assert from 'node:assert/strict';
import test from 'node:test';
import {branches} from '../src/branches';
import {atlas} from '../src/data/atlas';
import {address,around,cameraTarget,fieldCenter,pinLabel,placePins,routeLabelWidth,screen,site} from '../src/strataAtlas';
import {atlasProjection,homeCamera,maxZoom,moveCamera} from '../src/strataCamera';
import {connectedArea,fieldPoint,fields,geography,type XY} from '../src/strataMap';
import {routeGeometry} from '../src/strataRoutes';
import {atlasHeight} from '../src/useAtlasTerrain';

// These dimensions describe the map after the reading panel takes its space.
const stages=[{x:1200,y:680},{x:390,y:490},{x:320,y:190}];
const byId=new Map(atlas.concepts.map(c=>[c.id,c]));
const sites=new Map(atlas.concepts.map(c=>[c.id,address(c.id)]));

function inside(p:XY,size:XY,id:string){
  assert.ok(p.x>0&&p.y>0&&p.x<size.x&&p.y<size.y,
    `${id} at (${p.x}, ${p.y}) outside ${size.x} × ${size.y}`);
}
function near(actual:XY,expected:XY,tolerance=1e-8){
  assert.ok(Math.hypot(actual.x-expected.x,actual.y-expected.y)<tolerance,
    `(${actual.x}, ${actual.y}) expected near (${expected.x}, ${expected.y})`);
}

test('every idea keeps its permanent field coordinates and sits above water on its own terrain',()=>{
  for(const {id,discipline} of atlas.concepts){
    const {x,y,z}=sites.get(id)!;
    assert.deepEqual({x,y},geography.points.get(id),id);
    assert.deepEqual({x:Math.floor(x),y:Math.floor(y)},fieldPoint(discipline),id);
    assert.equal(z,atlasHeight(discipline,{x,y}),id);
    assert.ok(z!==undefined&&z>0,id);
  }
});

test('the overview projects the same landmarks at every size and inverts their elevation',()=>{
  for(const size of stages){
    const view=atlasProjection(size,homeCamera);
    for(const id of fields){
      const center=fieldCenter(id);
      const pin=screen(view,site(center));
      inside(pin,size,id);
      const origin=fieldPoint(id);
      assert.deepEqual(center,{x:origin.x+.5,y:origin.y+.5});
    }
    for(const [id,p] of sites){
      const pin=screen(view,p);
      inside(pin,size,id);
      near(view.unproject(pin,p.z),p);
    }
  }
});

test('zoom eases towards overhead without rotating, and pan and zoom preserve the ground under the pointer',()=>{
  for(const size of stages){
    const view=atlasProjection(size,homeCamera);
    const anchor={x:size.x*.36,y:size.y*.45}, delta={x:size.x*.09,y:-size.y*.06};
    const ground=view.unproject(anchor);
    const closer=moveCamera(size,homeCamera,anchor,{x:0,y:0},2);
    const detail=atlasProjection(size,closer);
    near(detail.project(ground),anchor);
    const moved=moveCamera(size,closer,anchor,delta);
    near(atlasProjection(size,moved).project(ground),{x:anchor.x+delta.x,y:anchor.y+delta.y});
    const closest=moveCamera(size,moved,anchor,{x:0,y:0},maxZoom);
    assert.equal(closest.zoom,maxZoom);
    const zoomed=atlasProjection(size,closest);
    assert.ok(view.tilt>detail.tilt&&detail.tilt>zoomed.tilt&&zoomed.tilt>=0);
    for(const v of [view,detail,zoomed]){
      const east=v.project({x:v.cx+.1,y:v.cy});
      assert.ok(east.x>size.x/2);
      assert.equal(east.y,size.y/2);
      assert.ok(v.project({x:v.cx+.1,y:v.cy+.1}).x>east.x);
    }
    const far=moveCamera(size,homeCamera,anchor,{x:0,y:0},.5);
    assert.equal(far.zoom,homeCamera.zoom);
  }
});

test('field and branch choices keep all their ideas visible, and local focus centers the selected pin',()=>{
  for(const size of stages){
    for(const d of fields){
      const field=atlasProjection(size,cameraTarget(size,d,undefined,undefined,[],[]));
      for(const b of branches.filter(b=>b.discipline===d)){
        const branch=atlasProjection(size,cameraTarget(size,d,b.id,undefined,[],[]));
        inside(screen(field,site(geography.centers.get(b.id)!)),size,b.id);
        for(const c of atlas.concepts.filter(c=>c.branchId===b.id)){
          const p=sites.get(c.id)!;
          inside(screen(field,p),size,c.id);
          inside(screen(branch,p),size,c.id);
          const target=cameraTarget(size,undefined,undefined,c.id,[],[]);
          assert.ok(target.zoom>homeCamera.zoom,c.id);
          const focus=atlasProjection(size,target);
          near(screen(focus,p),{x:size.x/2,y:size.y/2},1);
        }
      }
    }
  }
});

test('inspecting any relationship frames both sites and leaves room for a direction arrow',()=>{
  for(const size of stages)for(const {id,source,target} of atlas.relationships){
    // Either end can be the selected idea, which gets first choice of pin space.
    for(const ids of [[source,target],[target,source]]){
      const camera=cameraTarget(size,undefined,undefined,ids[0],[source,target],[]);
      const view=atlasProjection(size,camera);
      const anchors=new Map(ids.map(key=>[key,screen(view,sites.get(key)!)]));
      for(const p of anchors.values())inside(p,size,id);
      const pins=placePins(anchors,size,true);
      for(const p of pins.values())inside(p,size,id);
      const a=pins.get(source)!,b=pins.get(target)!;
      const blocked=[around(a,14),around(b,14),around({x:(a.x+b.x)/2,y:(a.y+b.y)/2},14)];
      const labels=[...pins.values()].map(p=>{
        const box=pinLabel(p,routeLabelWidth(size),49,size,blocked,true);
        assert.ok(box,'Missing endpoint name for '+id);
        return box;
      });
      const route=routeGeometry(a,b,labels,size,true);
      assert.match(route.d,/^M.+L.+L.+L.+$/);
      // The map hides arrows on paths of 30 pixels or less.
      assert.ok(route.length>30,id);
      inside(route.control,size,id);
      for(const r of labels){
        const {x,y}=route.control;
        assert.ok(x+10<=r.x||x-10>=r.x+r.width||y+10<=r.y||y-10>=r.y+r.height,'Arrow under label for '+id);
      }
    }
  }
});

test('Fit connections includes every linked field and the individual sites behind grouped links',()=>{
  for(const idea of atlas.concepts){
    const {territories,adjacent}=connectedArea(idea,atlas.relationships,byId);
    for(const size of stages){
      const view=atlasProjection(size,cameraTarget(size,undefined,undefined,idea.id,[],[...territories]));
      for(const d of territories)inside(screen(view,site(fieldCenter(d))),size,idea.id+' / '+d);
      for(const id of [idea.id,...adjacent])inside(screen(view,sites.get(id)!),size,id);
    }
  }
});

test('a Tower selection without a common origin frames all endpoints together',()=>{
  const ids=['probability','information-theory','telescope','stellar-parallax'];
  for(const size of stages){
    const view=atlasProjection(size,cameraTarget(size,undefined,undefined,undefined,ids,[]));
    for(const id of ids)inside(screen(view,sites.get(id)!),size,id);
  }
});
