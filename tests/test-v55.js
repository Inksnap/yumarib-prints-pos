const fs=require('fs'),assert=require('assert');
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
const sw=fs.readFileSync(__dirname+'/../sw.js','utf8');
[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].forEach(m=>new Function(m[1]));
assert(html.includes('var APP_VERSION=57'));
assert(sw.includes('yumarib-pos-v57'));
assert(html.includes('var AUTO_SYNC_MS=10000'));
assert(html.includes('setInterval(function(){autoSyncTick()},AUTO_SYNC_MS)'));
assert(!html.includes('},120000)'),'old 120s timer removed');
assert(!html.includes('saveCloud()},6000)'),'old 6s upload timer removed');
assert(html.includes('if(cloudDirty){ok=await saveCloud()}'),'dirty-only upload');
assert(html.includes('Last successful cloud sync:'));
assert(html.includes('seenCloudDocs')&&html.includes('unchanged device'));

assert(html.includes('splitPayments=[{method:"",amount:0}]'),'blank Select preserved');
assert(html.includes('autoPrintEnabled')&&html.includes('mergeBackupFiles')&&html.includes('device-manifest'),'v53/v54 preserved');
function extract(name){let s=html.indexOf('function '+name+'(');assert(s>=0,name);if(html.slice(Math.max(0,s-6),s)==='async ')s-=6;let i=html.indexOf('{',s),d=0;for(let j=i;j<html.length;j++){if(html[j]=='{')d++;else if(html[j]=='}'){d--;if(!d)return html.slice(s,j+1)}}throw new Error(name)}
// Scheduler unit test with mocks
let store={};let localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=String(v),removeItem:k=>delete store[k]};
let document={visibilityState:'visible',listeners:{},addEventListener:(e,f)=>document.listeners[e]=f};
let navigator={onLine:true};
let window={listeners:{},addEventListener:(e,f)=>window.listeners[e]=f};
let versionBlocked=false,cloudReady=true,cloudBusy=false,cloudSyncPromise=null,cloudSavePromise=null,chargeInProgress=false;
let syncCalls=0,syncResult=true,initCalls=0,alerts=[];
let syncCloud=async()=>{syncCalls++;return syncResult};
let initCloud=async()=>{initCalls++;cloudReady=true;return true};
let syncAlert=m=>alerts.push(m);
let intervalMs=null,intervalFn=null;
let setInterval=(fn,ms)=>{intervalFn=fn;intervalMs=ms;return 1};
var AUTO_SYNC_MS=10000,AUTO_SYNC_MAX_BACKOFF_MS=60000;
var cloudDirtyGen=0,cloudDirty=false,autoSyncTimer=null,autoSyncBackoffUntil=0,autoSyncFailures=0,printInProgress=false,printStartedAt=0,autoSyncStarted=false,cloudRetryDelay=10000,cloudRetryTimer=null;
eval(['markCloudDirty','clearCloudDirtyIf','autoSyncBlockedReason','noteAutoSyncFailure','noteAutoSyncSuccess','autoSyncTick','startAutoSync','scheduleCloudRetry','queueCloudSync'].map(extract).join('\n'));
(async()=>{
 startAutoSync();assert.strictEqual(intervalMs,10000,'10 second interval');
 queueCloudSync();assert.strictEqual(cloudDirty,true);let gen=cloudDirtyGen;
 markCloudDirty();clearCloudDirtyIf(gen);assert.strictEqual(cloudDirty,true,'newer dirty survives upload');
 clearCloudDirtyIf(cloudDirtyGen);assert.strictEqual(cloudDirty,false);
 // blocked states
 document.visibilityState='hidden';assert.strictEqual(await autoSyncTick(),true,'v56 hidden syncs');document.visibilityState='visible';
 navigator.onLine=false;assert.strictEqual(autoSyncBlockedReason(),'offline');
 cloudDirty=true;window.listeners.offline();assert(alerts.join(' ').includes('offline'));
 navigator.onLine=true;syncResult=true;let before=syncCalls;await window.listeners.online();assert(syncCalls>before,'online retry');
 printInProgress=true;assert.strictEqual(autoSyncBlockedReason(),'printing');printInProgress=false;
 chargeInProgress=true;assert.strictEqual(autoSyncBlockedReason(),'charging');chargeInProgress=false;
 cloudSyncPromise=new Promise(()=>{});assert.strictEqual(autoSyncBlockedReason(),'busy','overlap guard');cloudSyncPromise=null;
 // failure backoff 10s,20s,40s,60s cap, success resets
 syncResult=false;
 for(const expected of [10000,20000,40000,60000]){autoSyncBackoffUntil=0;let t0=Date.now();await autoSyncTick();let d=autoSyncBackoffUntil-t0;assert(d>expected-100&&d<=expected+100,'backoff '+expected+' got '+d)}
 autoSyncBackoffUntil=0;syncResult=true;await autoSyncTick();assert.strictEqual(autoSyncFailures,0);assert.strictEqual(autoSyncBackoffUntil,0);
 // debt clearing still does not resurrect
 const names=['paymentParts','mergePaymentParts','recordNewer','ledgerParts','addParts','mergeSale','mergeJob','mergeList','mergeTombstones','applyTombstones','dedupeSaleJobs','mergeCloudRecords','mergeDeletedIds'];
 eval(names.map(extract).join('\n'));
 let old={id:'s1',total:1000,paid:0,balance:1000,payment:'Credit',payments:[],_initialPayments:[],_rev:1,_syncAt:1};
 let pay={id:'p1',debt:true,saleId:'s1',amount:1000,method:'Transfer',date:'2026-12-29'};
 let st={sales:[structuredClone(old)],jobs:[],payments:[],expenses:[],customers:[],closings:[],deletedRecordIds:{sales:{},jobs:{},payments:{}}};
 mergeCloudRecords(st,{sales:[],jobs:[],payments:[pay]});
 assert.strictEqual(st.sales[0].balance,0,'debt clearing from other device');
 mergeCloudRecords(st,{sales:[old],jobs:[],payments:[]});
 assert.strictEqual(st.sales[0].balance,0,'debt does not resurrect');
 console.log('all v55 tests pass');
})().catch(e=>{console.error(e);process.exit(1)});
