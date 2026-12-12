import type {ReactNode} from 'react';
import type {Discipline} from './types';

// Identical linework at all three scales: land, navigation badge and locator.
function dots(points: number[][]) {
  return points.map(([cx, cy, r], i) =>
    <circle key={i} cx={cx} cy={cy} r={r} fill="currentColor" stroke="none"/>);
}

const emblems: Record<Discipline, ReactNode> = {
  physics: <>
    <path d="M-37 0H37" strokeWidth={2}/>
    <path d="M-33 0C-22 31 -11 31 0 0S22 -31 33 0" strokeWidth={5}/>
    <path d="M-33 0C-22 -19 -11 -19 0 0S22 19 33 0" strokeWidth={3}/>
    {dots([[0,0,5]])}
  </>,
  methods: <>
    <circle r={25} strokeWidth={5}/><circle r={12} strokeWidth={2}/>
    <path d="M-36 0H-17M17 0H36M0 -36V-17M0 17V36"/>
    {dots([[0,0,5]])}
  </>,
  astronomy: <>
    <ellipse rx={38} ry={16} transform="rotate(-31)"/>
    {dots([[-7,4,11],[21,-22,5],[-21,-21,3],[19,19,2.5]])}
  </>,
  materials: <>
    <path d="M0 -30L26 -15V15L0 30L-26 15V-15ZM-26 -15L0 0L26 -15M0 0V30"/>
    {dots([[0,-30,4],[26,-15,4],[26,15,4],[0,30,4],[-26,15,4],[-26,-15,4],[0,0,4]])}
  </>,
  mathematics: <path fill="currentColor" stroke="none"
    d="M-23 -25H21V-10H18L13 -19H-8L9 -2L-12 18H14L19 8H22L20 24H-24V21L-2 0L-23 -22Z"/>,
  earth: [0,13,26,39].map(y =>
    <path key={y} transform={'translate(0 '+y+')'} strokeWidth={y===39?3:5} d="M-32 -14L-11 -27L10 -13L30 -23"/>),
  chemistry: <>
    <path d="M-26 14L0 -16L26 14" strokeWidth={5}/>
    {dots([[-26,14,9],[0,-16,13],[26,14,9]])}
  </>,
  computing: <>
    <path d="M0 -24V-11M-17 5V-11H17V5M-17 5V14M17 5V14M-28 26V14H-6V26M6 26V14H28V26"/>
    {dots([[0,-24,8],[-17,5,6],[17,5,6],[-28,26,5],[-6,26,5],[6,26,5],[28,26,5]])}
  </>,
  engineering: <>
    <path d="M-35 -9H-10M11 -9H35M26 -9V17H-22V-9M5 11L-3 17L5 23"/>
    <rect x={-10} y={-20} width={21} height={22}/>
    {dots([[-22,-9,6],[26,-9,6]])}
  </>,
  biology: <g transform="rotate(27)">
    <path d="M-16 -32H16M-11 -24H11M-11 -8H11M-16 0H16M-11 8H11M-11 24H11M-16 32H16" strokeWidth={2}/>
    <path d="M-16 -32C-16 -17 16 -15 16 0S-16 17 -16 32M16 -32C16 -17 -16 -15 -16 0S16 17 16 32" strokeWidth={4.5}/>
  </g>,
  society: <>
    <path d="M-28 -5L-6 -26L24 -16L29 15L-9 26ZM-28 -5L0 -2L-6 -26M-9 26L0 -2L24 -16" strokeWidth={3}/>
    {dots([[-28,-5,6],[-6,-26,6],[24,-16,6],[29,15,6],[-9,26,6],[0,-2,9]])}
  </>,
  medicine: <path d="M-34 3H-21L-15 -9L-6 23L4 -29L12 12L17 3H34" strokeWidth={5}/>
};

export function FieldEmblem({field, className}: {field: Discipline; className?: string}) {
  return <svg className={className} aria-hidden="true" width="1em" height="1em" viewBox="0 0 90 90"
    fill="none" stroke="currentColor" strokeWidth={4} strokeLinejoin="round" strokeLinecap="round">
    <g transform="translate(45 45)">{emblems[field]}</g>
  </svg>;
}
