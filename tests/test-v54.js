const fs=require('fs'),assert=require('assert');
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
const sw=fs.readFileSync(__dirname+'/../sw.js','utf8');
[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].forEach(m=>new Function(m[1]));
assert(html.includes('var APP_VERSION=57'));
assert(sw.includes('yumarib-pos-v57'));
// preserved behavior
assert(html.includes('splitPayments=[{method:"",amount:0}]'),'blank Select split');
assert(html.includes('autoPrintEnabled')&&html.includes('yumarib-auto-print'),'auto-print toggle');
assert(html.includes('device-manifest')&&html.includes('mergeBackupFiles')&&html.includes('syncAlert'),'v53 recovery/sync');
// perf guards
assert(!html.includes('new Intl.DateTimeFormat'),'no Intl formatter per record');
assert(html.includes('function customerBalances()'));
assert(html.includes('Showing latest')&&html.includes('jobsShowAll'));
assert(html.includes('render only visible view'));
assert(html.includes('hash stable content only'));
assert(html.includes('manifest counts are enough for shrink guard'));
assert(!html.includes('<img src="logo-color.png"'),'no external 205KB logo download');
assert(html.length<300000,'index shrunk: '+html.length);
// date semantics
function extract(name){const s=html.indexOf('function '+name+'(');let i=html.indexOf('{',s),d=0;for(let j=i;j<html.length;j++){if(html[j]=='{')d++;else if(html[j]=='}'){d--;if(!d)return html.slice(s,j+1)}}}
eval(['lagosDateObj','pad2','todayStr','dateOf','lagosDT'].map(extract).join('\n'));
assert.strictEqual(dateOf('2026-12-28T23:30:00.000Z'),'2026-12-29'); // 00:30 Lagos
assert.strictEqual(dateOf('2026-12-28T22:59:00.000Z'),'2026-12-28'); // 23:59 Lagos
assert.strictEqual(dateOf('2026-12-28'),'2026-12-28');
assert.strictEqual(dateOf('2026-12-28T12:00:00'),'2026-12-28');
assert.strictEqual(lagosDT('2026-12-28T23:30:00.000Z'),'2026-12-29 00:30');
console.log('all v54 performance tests pass on v55, index bytes',html.length);
