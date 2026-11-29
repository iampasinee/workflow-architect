const fs=require('fs'),a=require('assert/strict'),p=require('path');
const root='docs/architecture';
const read=n=>fs.readFileSync(p.join(root,n),'utf8');
const d=JSON.parse(read('openapi.yaml'));
let schemaRef=0;
function scan(x){
 if(!x||typeof x!=='object')return;
 if(x.$ref){let v=d;for(const key of x.$ref.slice(2).split('/'))v=v?.[key];a.ok(v,x.$ref);schemaRef++}
 for(const v of Object.values(x))scan(v)
}
a.match(d.openapi,/^3\.1\.\d+$/);a.ok(d.info.title&&d.info.version);scan(d);
const api=read('08_API_CONTRACTS.md'), tx=read('06_TRANSACTION_CONCURRENCY_MATRIX.md');
const ids=new Set(), signatures=new Set(), txs=new Set([...tx.matchAll(/^\|(T\d\d)\|/gm)].map(x=>x[1]));
for(const [path,ops] of Object.entries(d.paths)){
 for(const [m,o] of Object.entries(ops)){
  a.match(m,/^(get|post|put|patch|delete)$/);a.ok(path.startsWith('/'));
  const sig=m.toUpperCase()+' '+path;
  a.ok(!ids.has(o.operationId)&&o['x-actor'],sig);ids.add(o.operationId);signatures.add(sig);
  a.ok(api.includes('| '+String.fromCharCode(96)+sig+String.fromCharCode(96)+' |'),sig);
  const want=[...path.matchAll(/\{(\w+)\}/g)].map(x=>x[1]).sort();
  a.deepEqual((o.parameters||[]).filter(x=>x.in==='path'&&x.required===true).map(x=>x.name).sort(),want,sig);
  const pp=(o.parameters||[]).map(x=>x.in+':'+x.name);a.equal(new Set(pp).size,pp.length,sig);
  for(const tx of o['x-transaction'].split('/'))a.ok(tx==='—'||txs.has(tx),sig);
  if(m!=='get')a.ok(o['x-transaction']!=='—'||o.operationId==='previewExamRoster',sig);
  a.ok(Object.keys(o.responses).some(x=>/^2\d\d|303$/.test(x)),sig);
  if(o.responses['204'])a.equal(o.responses['204'].content,undefined,sig);
  if(o.security)for(const s of o.security)for(const k of Object.keys(s))a.ok(d.components.securitySchemes[k],k);
 }
}
for(const [_,method,path] of api.matchAll(/\x60(GET|POST|PUT|PATCH|DELETE) (\/[^ \x60]*)\x60/g))a.ok(signatures.has(method+' '+path),path);
const model={};const dd=read('05_DATA_DICTIONARY.md');
for(const m of dd.matchAll(/^\| \x60(\w+)\x60 \| ([^|]*) \| ([^|]*) \| ([^|]*) \| ([^|]*) \|/gm)){
 const [_,n,pk,columns,fk,cons]=m;
 a.ok(!model[n]);const cols=Object.fromEntries(columns.trim().split('; ').map(x=>x.split(' ')));
 const relation=[...fk.matchAll(/([\w,]+) → (\w+)\(([\w,]+)\)/g)].map(x=>x.slice(1));
 for(const k of pk.trim().split(','))a.ok(cols[k]&&!cols[k].endsWith('?'),n+'.'+k);
 model[n]={pk:pk.trim(),cols,relation,cons};
}
let count=0;const erd=read('04_DATABASE_ERD.md');
for(const [t,o] of Object.entries(model))for(const [k,parent,target] of o.relation){
 a.ok(model[parent],parent);
 const from=k.split(','),to=target.split(',');a.equal(from.length,to.length,t);
 a.ok(model[parent].pk===target||model[parent].cons.includes('U('+target+')'),t+' -> '+parent+'('+target+') must be unique');
 for(let j=0;j<from.length;j++)a.equal(o.cols[from[j]]?.replace('?',''),model[parent].cols[to[j]],t+'.'+from[j]);
 const optional = from.some(column => o.cols[column].endsWith('?'));
 const uniqueKeys = [o.pk, ...[...o.cons.matchAll(/(?:^|;\s*)U\(([\w,]+)\)/g)].map(match => match[1])];
 const unique = uniqueKeys.some(key => key.split(',').every(column => from.includes(column))) ||
  t === 'computer_device' && k === 'seat_id';
 const edge = parent + ' ' + (optional ? '|o' : '||') + '..' + (unique ? 'o|' : 'o{') + ' ' + t + ' : "' + k + '"';
 a.ok(erd.includes(edge),edge);
 count++;
}
const fences=[...erd.matchAll(/\x60\x60\x60mermaid\n([\s\S]+?)\n\x60\x60\x60/g)];
let lines=0;for(const [_,diagram] of fences){
 const [head,...rest]=diagram.split('\n');a.equal(head,'erDiagram');let open=false;
 for(let line of rest){line=line.trim();if(!line)continue;lines++;
 const edge=/^(\w+) (\|\||\|o)(?:\.\.|--)(?:o\{|o\|) (\w+) : (?:"[\w,]+"|\w+)$/.exec(line);
 if(edge){a.ok(!open&&model[edge[1]]&&model[edge[3]],line);continue}
 if(line.endsWith(' {')){a.ok(!open&&model[line.slice(0,-2)],line);open=true;continue}
 if(line==='}'){a.ok(open,line);open=false;continue}
 a.ok(open&&/^\w+ \w+ (?:PK|FK|PK, FK)(?: "nullable")?$/.test(line),line)
 }a.ok(!open);
}
let links=0;
const files=fs.readdirSync(root).map(n=>p.join(root,n)).filter(f => fs.statSync(f).isFile()).concat('SECURELAB_AUTONOMOUS_V4_1_PROGRESS.md','SECURELAB_ARCHITECTURE_ACCEPTANCE_CLOSURE_REPORT.md');
for(const f of files){
 const txt=fs.readFileSync(f,'utf8');a.ok(txt.endsWith('\n'),f);a.ok(!/[ \t]+$/m.test(txt),f);
 if(!f.endsWith('.md'))continue;
 for(const [_,href] of txt.matchAll(/\[[^\]\n]+\]\(([^)\s]+)\)/g)){if(href.includes('://')||href.startsWith('#'))continue;a.ok(fs.existsSync(p.resolve(p.dirname(f),href.split('#')[0])),f+' -> '+href);links++}
}
console.log(JSON.stringify({operations:ids.size, paths:Object.keys(d.paths).length, schemas:Object.keys(d.components.schemas).length, localRefs:schemaRef,tables:Object.keys(model).length,foreignKeys:count,erdBlocks:fences.length,erdLines:lines,relativeLinks:links,files:files.length}));

const policy = d['x-upload-completion-policy'];
a.equal(policy.scheduledWindowSeconds,120);
a.equal(policy.scheduledWindowMaximumSeconds,120);
a.equal(policy.scheduledAdmission,'A <= D');
a.equal(policy.scheduledCompletion,'B <= C = D + W');
a.equal(policy.reopeningExtraSeconds,0);
a.equal(policy.reopeningAdmission,'A < R');
a.equal(policy.reopeningCompletion,'B < R');
a.equal(d.components.schemas.CompletionWindow.maximum,120);
a.ok(!d.paths['/attempts/{attemptId}/finalizations']);
for (const path of Object.values(d.paths)) for (const o of Object.values(path)) {
  for (const code of o['x-error-codes']) {
    const status = d['x-error-registry'][code];
    a.ok(status && o.responses[status], o.operationId + ' ' + code);
    a.ok(api.includes('| \x60' + code + '\x60 | ' + status + ' |'));
  }
  if (o['x-actor'].includes('Node')) a.deepEqual(o.security, [{ nodeMutualTLS: [] }]);
}
const adr = read('16_ARCHITECTURE_DECISIONS.md');
for (const policy of ['BP06A', ...Array.from({length:11},(_,i)=>'BP'+String(i+1).padStart(2,'0'))]) {
  a.ok(adr.includes('|'+policy+'|'),policy);
}
const deadline = read('18_DEADLINE_UPLOAD_COMPLETION_POLICY.md');
a.ok(deadline.includes('C = D + W') && deadline.includes('initial W = 120 s'));
a.ok(deadline.includes('B < R') && deadline.includes('B ≤ C'));
for(const f of files.filter(f=>f.endsWith('.md') && f.startsWith(root))){
 for(const line of fs.readFileSync(f,'utf8').split('\n').filter(line=>/\b10\s*(s\b|sec\b|seconds\b)|10[\s-]*วินาที|10-second/.test(line))){
  a.ok(/histori|supersed|former|เดิม|ประวัติ/i.test(line),f+': unqualified historical duration');
 }
}
const scenarios=read('22_ARCHITECTURE_SCENARIO_REVIEW.md');
const cases=[...scenarios.matchAll(/^\| (SC\d\d-\d\d) /gm)].map(x=>x[1]);
a.equal(cases.length,new Set(cases).size);
a.ok(cases.length>=100);
const roadmap=read('17_IMPLEMENTATION_ROADMAP.md');for(let i=21;i<=26;i++) a.ok(roadmap.includes('|WP'+i+' '));
console.log(JSON.stringify({gates:'policy/authorization/errors', scenarioCases:cases.length, txIds:txs.size}));
