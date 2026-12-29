export const criteria = ['Thesis Title','Abstract Density','Clarity of Thesis Presentation','Overall Structure of Thesis','Grammar, Language and Spelling','Use of Terminology','Statement Problems','Reading Review','Study Objectives','Methodology','Data Collected for Analysis','Quantitative/Qualitative Analysis','Interpretation of Data/Information and Conclusion','Discussion','Conclusion','Reference Materials','Novelty of the Study','Entrepreneurship/Innovation'];
export function available(scores) {
 const a = scores.filter(v=>v!==null && v!==undefined && v!=='');
 if(a.some(v=>typeof v!=='number'||!Number.isInteger(v)||v<1||v>5)) throw Error('Invalid score');
 return a.length?a.reduce((s,v)=>s+v,0)/a.length:null;
}
export function thesis(rows,n,mapping){
 if(![2,3].includes(n)||!Array.isArray(rows)||rows.length!==18||rows.some(r=>!Array.isArray(r)||r.length!==n)) throw Error('Invalid rubric');
 if(![8,9].includes(mapping)) throw Error('Thesis mapping not approved');
 const map=[1,5,5,5,5,1,2,9,1,3,6,7,mapping,2,mapping,mapping,2,10];
 const groups={}; rows.forEach((r,i)=>{(groups[map[i]]??=[]).push(available(r));});
 return Object.fromEntries(Object.entries(groups).map(([p,a])=>['PLO'+p,a.some(v=>v===null)?null:a.reduce((s,v)=>s+v,0)/a.length]));
}
export function progress(a){
 if(!Array.isArray(a)||a.length!==5) throw Error('Five criteria required');
 const na=typeof a[2]==='string' && ['na','n/a','not applicable'].includes(a[2].trim().toLowerCase());
 const required=na?[a[0],a[1],a[3],a[4]]:a;
 if(required.some(v=>v===null||v===undefined||v==='')) throw Error('Required score missing');
 return {PLO4:available(na?a.slice(0,2):a.slice(0,3)),PLO8:available(a.slice(3))};
}
