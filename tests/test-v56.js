const fs=require('fs'),assert=require('assert');
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
const sw=fs.readFileSync(__dirname+'/../sw.js','utf8');
[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].forEach(m=>new Function(m[1]));
assert(html.includes('var APP_VERSION=56'));
assert(sw.includes('yumarib-pos-v56'));
assert(!html.includes('return "hidden"'),'hidden tab no longer blocks sync');
assert(html.includes('if(changed){persistState()}'),'pull does not mark dirty');
assert(!html.includes('persistState();markCloudDirty()'),'no viewer dirty loop');
assert(html.includes('Promise.all(payload.chunkDocs.map'),'parallel chunk pull');
assert(html.includes('dashDateManual'),'dashboard date rollover');
assert(html.includes('printStartedAt')&&html.includes('90000'),'stuck print flag auto-clears');
assert(html.includes('yumarib-auto-sync-v56-seeded'),'first v56 run flushes stuck dirty data');
assert(html.includes('splitPayments=[{method:"",amount:0}]'),'blank Select preserved');
assert(html.includes('autoPrintEnabled')&&html.includes('mergeBackupFiles'),'v53/v54 preserved');
function extract(name){let s=html.indexOf('function '+name+'(');assert(s>=0,name);if(html.slice(Math.max(0,s-6),s)==='async ')s-=6;let i=html.indexOf('{',s),d=0;for(let j=i;j<html.length;j++){if(html[j]=='{')d++;else if(html[j]=='}'){d--;if(!d)return html.slice(s,j+1)}}throw new Error(name)}
let store={};let localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=String(v),removeItem:k=>delete store[k]};
let document={visibilityState:'hidden',listeners:{},addEventListener:(e,f)=>document.listeners[e]=f};
let navigator={onLine:true};
let window={listeners:{},addEventListener:(e,f)=>window.listeners[e]=f};
let versionBlocked=false,cloudReady=true,cloudBusy=false,cloudSyncPromise=null,cloudSavePromise=null,chargeInProgress=false;
let syncCalls=0,syncCloud=async()=>{syncCalls++;return true},initCloud=async()=>true,syncAlert=()=>{};
let setInterval=(fn,ms)=>1;
var AUTO_SYNC_MS=10000,AUTO_SYNC_MAX_BACKOFF_MS=60000;
var cloudDirtyGen=0,cloudDirty=false,autoSyncTimer=null,autoSyncBackoffUntil=0,autoSyncFailures=0,printInProgress=false,printStartedAt=0,autoSyncStarted=false,cloudRetryDelay=10000,cloudRetryTimer=null;
eval(['markCloudDirty','clearCloudDirtyIf','autoSyncBlockedReason','noteAutoSyncFailure','noteAutoSyncSuccess','autoSyncTick','startAutoSync','scheduleCloudRetry','queueCloudSync'].map(extract).join('\n'));
(async()=>{
  // hidden tab still syncs (the 30 Dec failure)
  assert.strictEqual(autoSyncBlockedReason(),'','hidden does not block');
  await autoSyncTick();assert.strictEqual(syncCalls,1,'hidden tick syncs');
  // stuck print flag clears after 90s, fresh print still pauses
  printInProgress=true;printStartedAt=Date.now();
  assert.strictEqual(autoSyncBlockedReason(),'printing');
  printStartedAt=Date.now()-91000;
  assert.strictEqual(autoSyncBlockedReason(),'','stuck print cleared');
  assert.strictEqual(printInProgress,false);
  // debt clearing merge still works and counts as changed
  const names=['paymentParts','mergePaymentParts','recordNewer','ledgerParts','addParts','mergeSale','mergeJob','mergeList','mergeTombstones','applyTombstones','dedupeSaleJobs','mergeCloudRecords','mergeDeletedIds'];
  eval(names.map(extract).join('\n'));
  let old={id:'s1',total:1000,paid:0,balance:1000,payment:'Credit',payments:[],_initialPayments:[],_rev:1,_syncAt:1};
  let pay={id:'p1',debt:true,saleId:'s1',amount:1000,method:'Transfer',date:'2026-12-30'};
  let st={sales:[structuredClone(old)],jobs:[],payments:[],expenses:[],customers:[],closings:[],deletedRecordIds:{sales:{},jobs:{},payments:{}}};
  let changed=mergeCloudRecords(st,{sales:[],jobs:[],payments:[pay]});
  assert(changed>0,'payment-only pull counts as changed for render');
  assert.strictEqual(st.sales[0].balance,0);
  mergeCloudRecords(st,{sales:[old],jobs:[],payments:[]});
  assert.strictEqual(st.sales[0].balance,0,'no resurrection');
  console.log('all v56 tests pass');
})().catch(e=>{console.error(e);process.exit(1)});
