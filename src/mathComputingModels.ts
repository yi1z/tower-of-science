type Point = [number, number];
/** Diagram coordinates for a Koch island. Every third of a side becomes one
 * segment, except the middle third, which becomes two sides of a triangle. */
export function shoreline(depth:number):Point[] {
  const h = 108 * Math.sqrt(3) / 2;
  let path:Point[] = [[157,12],[157+h,174],[157-h,174]];
  for (let i=0;i<depth;i++) {
    path = path.flatMap(([x,y],j):Point[] => {
      const [u,v] = path[(j+1)%path.length];
      const dx = (u-x)/3, dy = (v-y)/3;
      return [[x,y],[x+dx,y+dy],
        [x+1.5*dx+Math.sqrt(3)*dy/2, y+1.5*dy-Math.sqrt(3)*dx/2],
        [x+2*dx,y+2*dy]];
    });
  }
  return path;
}
export const rulers = [9,3,1];
export const surveys = rulers.map((km,i)=>{
  const vertices=shoreline(i);
  return {vertices,km,length:vertices.length*km};
});

// Park–Miller has 2,147,483,646 nonzero states, divisible by six.
// The count selects a prefix of one stream, even after visiting a shared URL.
export function diceTrials(count:number,seed:number) {
  function die(){
    seed=seed*16807%2147483647;
    return 1+Math.floor((seed-1)/357913941);
  }
  // Discard the first steps so nearby small seeds do not all start with a one.
  die();
  die();
  let hits=0,twelves=0;
  const estimates=Array.from({length:count},(_,i)=>{
    const sum=die()+die();
    if(sum===7)hits++;
    if(sum===12)twelves++;
    return hits/(i+1);
  });
  return {hits,estimates,twelves};
}

export const fruit = [
  {grams:86, apple:true},{grams:98, apple:true},{grams:108, apple:true},
  {grams:113, apple:false},{grams:120, apple:true},{grams:128, apple:true},
  {grams:135, apple:false},{grams:143, apple:true},{grams:145, apple:false},
  {grams:154, apple:false},{grams:161, apple:false},{grams:170, apple:false}
];
export function splitFruit(threshold:number) {
  const samples=fruit.map(item=>({...item,miss:(item.grams<threshold)!==item.apple}));
  return {samples,errors:samples.filter(f=>f.miss).length,appleBin:samples.filter(f=>f.grams<threshold).length};
}

// The fixed cycle gives every page an outgoing link. Optional links point
// to the opposite page. Each iteration starts with a uniform 15% restart.
export function pageRanks(mask:number){
  const links = Array.from({length:4},(_,i)=>[
    (i+1)%4,...(mask&(1<<i)?[(i+2)%4]:[])
  ]);
  let ranks=[.25,.25,.25,.25];
  for(let iteration=0;iteration<200;iteration++){
    const next=links.map(()=>.15/4);
    links.forEach((targets,i)=>{
      for(const j of targets)next[j]+=.85*ranks[i]/targets.length;
    });
    if(next.every((n,i)=>Math.abs(n-ranks[i])<1e-12))return next;
    ranks=next;
  }
  return ranks;
}
