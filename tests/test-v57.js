const fs=require('fs'),assert=require('assert');
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
const sw=fs.readFileSync(__dirname+'/../sw.js','utf8');
[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].forEach(m=>new Function(m[1]));
assert(html.includes('var APP_VERSION=57'));
assert(sw.includes('yumarib-pos-v57'));
// Dashboard button exists inside dashboard view, before Jobs, not in Admin
const dash=html.indexOf('id="view-dashboard"'),btn=html.indexOf('id="dashSyncBtn"'),jobs=html.indexOf('id="view-jobs"'),admin=html.indexOf('id="view-admin"');
assert(dash>0&&btn>dash&&btn<jobs,'sync button on Dashboard');
assert(html.includes('id="dashSyncStatus"'),'dashboard sync status line');
assert(html.includes('_dashSyncBtn.onclick=function(){dashboardSyncNow()}'),'click handler wired');
// No role gate: handler/render never check role, renderDashboard refreshes for all
const seg=html.slice(html.indexOf('function renderDashSync'),html.indexOf('var _dashSyncBtn'));
assert(!/role|isAdmin|currentUser/.test(seg),'dashboard sync has no role gate');
assert(html.includes('renderDashSync();/* v57: every user/role'),'renderDashboard refreshes sync for all roles');
// Preserved behaviour
assert(html.includes('AUTO_SYNC_MS=10000')&&!html.includes('return "hidden"'),'10s hidden-tab auto sync preserved');
assert(html.includes('splitPayments=[{method:"",amount:0}]'),'blank Select preserved');
assert(html.includes('autoPrintEnabled')&&html.includes('mergeBackupFiles'),'auto-print + recovery preserved');
assert(html.includes('syncAlert(s);if(typeof dashSyncState'),'red failure banner preserved');
assert(html.includes('yumarib-auto-sync-v57-seeded'),'first v57 run flushes dirty data');

function extract(name){let s=html.indexOf('function '+name+'(');assert(s>=0,name);if(html.slice(Math.max(0,s-6),s)==='async ')s-=6;let i=html.indexOf('{',s),d=0;for(let j=i;j<html.length;j++){if(html[j]=='{')d++;else if(html[j]=='}'){d--;if(!d)return html.slice(s,j+1)}}throw new Error(name)}

// Fake DOM + cloud for handler tests, for each role
let els={};
let document={getElementById:id=>els[id]||null};
let navigator={onLine:true};
let versionBlocked=false,cloudReady=true,cloudDb={},cloudBusy=false,cloudSyncPromise=null,cloudSavePromise=null;
let chargeInProgress=false,printInProgress=false,printStartedAt=0,autoSyncBackoffUntil=0;
let lastSyncOkAt=Date.now()-60000,cloudStatusText='',alerts=[];
let syncAlert=m=>alerts.push(m),updateSyncCounts=()=>{};
let syncCalls=0,syncResult=true,initCloud=async()=>true;
let syncCloud=async()=>{syncCalls++;if(syncResult)lastSyncOkAt=Date.now();else cloudStatusText='Cloud sync failed: test';return syncResult};
var dashSyncState='idle',dashSyncMessage='';
eval(['autoSyncBlockedReason','renderDashSync','setDashSyncState','dashboardSyncNow'].map(extract).join('\n'));

(async()=>{
  for(const role of ['admin','staff']){
    els={dashSyncBtn:{disabled:false,textContent:'',onclick:null},dashSyncStatus:{textContent:''}};
    let currentUser={name:'Test',role}; // handler must ignore role entirely
    dashSyncState='idle';renderDashSync();
    assert.strictEqual(els.dashSyncBtn.textContent,'Sync now',role+' sees Sync now');
    assert.strictEqual(els.dashSyncBtn.disabled,false,role+' button enabled');
    assert(/Last successful cloud sync:/.test(els.dashSyncStatus.textContent),role+' sees last sync time');
    syncResult=true;const before=syncCalls;
    assert.strictEqual(await dashboardSyncNow(),true,role+' sync succeeds');
    assert.strictEqual(syncCalls,before+1,role+' called safe sync once');
    assert(/^Synced\. Last successful/.test(els.dashSyncStatus.textContent),role+' success state');
    assert.strictEqual(els.dashSyncBtn.disabled,false);
  }
  // failure state
  syncResult=false;
  assert.strictEqual(await dashboardSyncNow(),false);
  assert(/Sync failed: Cloud sync failed: test/.test(els.dashSyncStatus.textContent),'failure state shown');
  // printing / charging pause with clear message, no sync call
  syncResult=true;let c=syncCalls;
  printInProgress=true;printStartedAt=Date.now();
  assert.strictEqual(await dashboardSyncNow(),false);
  assert(/paused while printing/.test(els.dashSyncStatus.textContent));
  printInProgress=false;chargeInProgress=true;
  assert.strictEqual(await dashboardSyncNow(),false);
  assert(/paused while charging/.test(els.dashSyncStatus.textContent));
  chargeInProgress=false;assert.strictEqual(syncCalls,c,'paused sync never calls cloud');
  // offline: failure + red banner alert
  navigator.onLine=false;alerts=[];
  assert.strictEqual(await dashboardSyncNow(),false);
  assert(/Sync failed: Internet is offline/.test(els.dashSyncStatus.textContent));
  assert(alerts.length===1&&/offline/.test(alerts[0]),'red banner on offline');
  navigator.onLine=true;
  // no overlap: busy cloud and double-click while syncing
  cloudSyncPromise=Promise.resolve(true);c=syncCalls;
  assert.strictEqual(await dashboardSyncNow(),false);
  assert(/already running/.test(els.dashSyncStatus.textContent));
  cloudSyncPromise=null;
  let release;syncCloud=()=>{syncCalls++;return new Promise(r=>release=()=>r(true))};
  const p1=dashboardSyncNow();
  await new Promise(r=>setImmediate(r));
  assert.strictEqual(dashSyncState,'syncing');
  assert.strictEqual(els.dashSyncBtn.disabled,true,'button disabled while syncing');
  assert.strictEqual(els.dashSyncBtn.textContent,'Syncing...');
  assert.strictEqual(await dashboardSyncNow(),false,'second click blocked');
  assert.strictEqual(dashSyncState,'syncing','second click keeps syncing state');
  release();assert.strictEqual(await p1,true);
  assert.strictEqual(syncCalls,c+1,'exactly one cloud sync for double click');
  console.log('all v57 tests pass');
})().catch(e=>{console.error(e);process.exit(1)});
