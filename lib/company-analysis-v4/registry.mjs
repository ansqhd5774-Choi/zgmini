// #2782 V4 deterministic metric registry. Internal only.
export const VERSION = 'v4.0.0';
export const AXES = Object.freeze({G:20,P:15,C:15,Q:15,S:15,V:12,R:8});
export const METRICS = Object.freeze([
 ['G01',8,1],['G02',6,1],['G03',6,1],['P01',7,1],['P02',8,1],
 ['C01',15,1],['Q01',9,1],['Q03',6,-1],['S01',6,1],['S02',5,-1],
 ['S03',4,1],['V01',5,-1],['V04',0,-1],['V02',4,1],['V03',3,-1],
 ['R01',3,-1],['R02',3,-1],['R03',2,1]
].map(([id,weight,direction])=>Object.freeze({id,axis:id[0],weight,direction})));
export const CAPS = Object.freeze({Normal:100,Caution:65,Danger:45,Severe:25,Excluded:null});
export const PEER_MIN = 30;
export const COVERAGE_MIN = 70;
