import assert from 'node:assert/strict';
import test from 'node:test';
import {atlas} from '../src/data/atlas';
import {journeyFrame,journeySites} from '../src/strataJourneyMap';
import {terrainAspect} from '../src/strataMap';
import {heightMap,terrainBounds} from '../src/strataTerrain';
import type {Tour} from '../src/types';

const concepts=new Map(atlas.concepts.map(idea=>[idea.id,idea]));
const sizes=[[320,116],[320,520],[390,183],[602,318],[1135,720],[960,190]];
const ideas=(tour:Tour)=>tour.steps.map(step=>concepts.get(step.conceptId)!);
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-7,`${a} differs from ${b}`);

test('all journey previews fit their route and marker targets to the same undistorted terrain at any size',()=>{
  for(const tour of atlas.tours){
    const stops=ideas(tour);
    const sites=journeySites(stops);
    const baseline=journeyFrame(stops,sites,1135,720);
    for(const [w,h] of sizes){
      const {regions,points,segments,labels,ring,radius}=journeyFrame(stops,sites,w,h);
      assert.equal(points.length,stops.length);
      assert.equal(segments.length,points.length-1);
      const ratio=regions[0].rx*w/(baseline.regions[0].rx*1135);
      for(const label of labels){
        assert.ok(label.x>=0&&label.x+label.width<=w);
        assert.ok(label.y>=0&&label.y+label.height<=h);
      }
      points.forEach((p,i)=>{
        const field=stops[i].discipline;
        const rect=terrainBounds(regions.find(r=>r.id===field)!);
        close(rect.width*w/(rect.height*h),terrainAspect);
        close(p.x-w/2,(baseline.points[i].x-1135/2)*ratio);
        close(p.y-h/2,(baseline.points[i].y-720/2)*ratio);
        assert.ok(heightMap(field)((p.x/w-rect.x)/rect.width,(p.y/h-rect.y)/rect.height)>0,tour.id);
        for(const label of labels){
          const gap=Math.hypot(Math.max(0,label.x-p.x,p.x-label.x-label.width),Math.max(0,label.y-p.y,p.y-label.y-label.height));
          assert.ok(gap>ring,tour.id+' labels');
        }
        for(const q of points){
          if(p!==q)assert.ok(Math.hypot(p.x-q.x,p.y-q.y)>ring+radius+1,tour.id+' pins');
        }
      });
    }
  }
});

test('heart journey retains one row and all six Life sciences stops on the narrowest phone',()=>{
  const stops=ideas(atlas.tours.find(t=>t.id==='journey-heartbeat')!);
  const {regions,points,segments}=journeyFrame(stops,journeySites(stops),320,116);
  assert.deepEqual(regions.map(r=>r.id),['methods','biology','medicine']);
  assert.ok(regions.every(r=>r.y===50));
  assert.equal(points.length,8);
  assert.equal(points.filter(p=>p.x>320/3&&p.x<640/3).length,6);
  for(let i=0;i<segments.length;i++){
    const [x,y,cx,cy,endX,endY]=segments[i].slice(1).split(/[ Q]/).map(Number);
    close(x,points[i].x);
    close(y,points[i].y);
    close(endX,points[i+1].x);
    close(endY,points[i+1].y);
    // A detour must not pass through another stop or its selection ring.
    for(let s=0;s<=30;s++){
      const t=s/30,u=1-t;
      const a=u*u*x+2*t*u*cx+t*t*endX,b=u*u*y+2*t*u*cy+t*t*endY;
      points.forEach((p,j)=>{
        if(i!==j&&i+1!==j)assert.ok(Math.hypot(a-p.x,b-p.y)>8,`leg ${i+1} covers stop ${j+1}`);
      });
    }
  }
});
