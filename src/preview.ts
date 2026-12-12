import type {Viewport} from './interaction';

interface Rect {left:number; top:number; width:number; height:number}

// Coordinates are CSS pixels relative to the map. A tall card keeps its title
// visible. Merely opening or closing the reader must not change the scale.
export function revealCard(camera:Viewport, card:Rect, space:Rect, title?:{top:number;height:number}):Viewport {
 const offset=(start:number,size:number,edge:number,span:number)=>{
  if(size>span)return edge-start;
  return Math.min(Math.max(0,edge-start),edge+span-start-size);
 };
 // On short screens the card's heading may itself start below the visible
 // space. Crop the metadata above it first, never the beginning of the title.
 const crop=title&&card.height>space.height
  ? Math.max(0,Math.min(title.top,title.top+title.height-space.height))
  : 0;
 return {
  x:camera.x+offset(card.left,card.width,space.left,space.width),
  y:camera.y+offset(card.top,card.height,space.top,space.height)-crop,
  zoom:camera.zoom
 };
}
