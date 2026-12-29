const fs=require('fs'),assert=require('assert');
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
// syntax check all inline scripts (skip huge data? still parse)
const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
scripts.forEach((s,i)=>{new Function(s);});
console.log('syntax ok scripts',scripts.length);
function extract(name){
  const start=html.indexOf('function '+name+'(');assert(start>=0,name);
  let i=html.indexOf('{',start),depth=0;
  for(let j=i;j<html.length;j++){if(html[j]=='{')depth++;else if(html[j]=='}'){depth--;if(!depth)return html.slice(start,j+1)}}
  throw new Error(name);
}
const names=['paymentParts','mergePaymentParts','recordNewer','ledgerParts','addParts','mergeSale','mergeJob','mergeList','mergeTombstones','applyTombstones','dedupeSaleJobs','mergeCloudRecords','mergeDeletedIds'];
eval(names.map(extract).join('\n'));
// debt clearing does not resurrect: old sale paid0, new sale+ledger paid full, merge old again
let saleOld={id:'s1',total:1000,paid:0,balance:1000,payment:'Credit',payments:[],_initialPayments:[],_rev:1,_syncAt:1,customerName:'A'};
let saleNew={...saleOld,paid:1000,balance:0,payment:'Transfer',payments:[{method:'Transfer',amount:1000}],_rev:2,_syncAt:2};
let pay={id:'p1',debt:true,saleId:'s1',amount:1000,method:'Transfer',date:'2026-12-29'};
let st={sales:[structuredClone(saleNew)],jobs:[],payments:[pay],expenses:[],customers:[],closings:[],deletedRecordIds:{sales:{},jobs:{},payments:{}}};
mergeCloudRecords(st,{sales:[saleOld],jobs:[],payments:[]});
assert.strictEqual(st.sales[0].balance,0,'debt resurrect');
assert.strictEqual(st.sales[0].paid,1000);
// multi-device: A sale, B debt payment only
let st2={sales:[structuredClone(saleOld)],jobs:[],payments:[],expenses:[],customers:[],closings:[],deletedRecordIds:{sales:{},jobs:{},payments:{}}};
mergeCloudRecords(st2,{sales:[],jobs:[],payments:[pay]});
assert.strictEqual(st2.sales[0].balance,0,'ledger from other device');
// duplicate jobs dedupe + tombstone prevents return
let j1={id:'job-sale-s1-0',saleId:'s1',saleItemIndex:0,total:1000,paid:0,balance:1000,status:'Pending',history:[]};
let j2={id:'random2',saleId:'s1',saleItemIndex:0,total:1000,paid:500,balance:500,status:'Ready',history:[{at:'2026-12-29',action:'x',detail:'y'}]};
let st3={sales:[],jobs:[structuredClone(j1),structuredClone(j2)],payments:[],expenses:[],customers:[],closings:[],deletedRecordIds:{sales:{},jobs:{},payments:{}}};
assert.strictEqual(dedupeSaleJobs(st3),1);assert.strictEqual(st3.jobs.length,1);assert.strictEqual(st3.jobs[0].id,'job-sale-s1-0');assert.strictEqual(st3.jobs[0].status,'Ready');
mergeCloudRecords(st3,{sales:[],jobs:[j2],payments:[]});assert.strictEqual(st3.jobs.length,1,'tombstoned duplicate returned');
// correction newer total wins (not max)
let corrected=mergeSale({id:'s2',total:1000,paid:0,payments:[],_rev:1,_syncAt:1},{id:'s2',total:800,paid:0,payments:[],_rev:2,_syncAt:2},[]);
assert.strictEqual(corrected.total,800);
// split blank + auto-print preserved in source
assert(html.includes('splitPayments=[{method:"",amount:0}]'));
assert(html.includes('autoPrintEnabled'));
assert(html.includes('device-manifest')&&html.includes('syncAlert')&&html.includes('mergeBackupFiles'));
console.log('all v53 tests pass');
