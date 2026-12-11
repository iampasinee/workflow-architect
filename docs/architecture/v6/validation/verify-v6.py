"""Check V6 documentation and candidate API without starting the application."""
from collections import Counter
import json
from pathlib import Path
import re

from jsonschema import Draft202012Validator, FormatChecker

ROOT = Path(__file__).resolve().parents[1]
OLD = ROOT.parent
def read(root, name): return (root / name).read_text(encoding='utf-8-sig')
def operations(spec):
    return {(m.upper(), p): o for p, methods in spec['paths'].items() for m, o in methods.items()
            if m in {'get', 'put', 'post', 'patch', 'delete', 'head', 'options', 'trace'}}

spec = json.loads(read(ROOT, 'openapi.yaml'))
historical = json.loads(read(OLD, 'openapi.yaml'))
ops = operations(spec)
old_ops = operations(historical)
dictionary = read(ROOT, '05_DATA_DICTIONARY.md')
erd = read(ROOT, '04_DATABASE_ERD.md')
tx = read(ROOT, '12_TRANSACTION_CONCURRENCY_MATRIX.md')
contracts = read(ROOT, '10_API_CONTRACTS.md')
requirements = read(ROOT, '01_REQUIREMENTS_TRACEABILITY.md')
changes = read(ROOT, '06_ENTITY_CHANGE_MATRIX.md')
lexer = chr(96)
entities = {}
for block in re.split(r'^## ', dictionary, flags=re.M)[1:]:
    name = block.splitlines()[0].strip(lexer)
    entities[name] = (' · Deferred' in block, block)

expected_edges = Counter()
for name, (deferred, block) in entities.items():
    rows = [re.split(r'\s+\|\s+', l.strip('| ')) for l in block.splitlines() if l.startswith('| '+lexer)]
    attrs = {v[0].strip(lexer):(v[1].strip(lexer),v[2],v[3],v[4]) for v in rows}
    assert attrs and any(v[1]=='PK' for v in attrs.values()),name
    for field, (_,pk,refs,nul) in attrs.items():
        if pk=='PK': assert nul=='NO',(name,field)
        for tgt,key in re.findall(r'\x60(\w+)\(([\w,]+)\)\x60',refs):
            assert tgt in entities and (deferred or not entities[tgt][0]), (name,field,tgt)
            for target_field in key.split(','):
                assert '| '+lexer+target_field+lexer+' |' in entities[tgt][1],(name,tgt,target_field)
historical_entities = re.findall(r'^\| \x60(\w+)\x60 \|',read(OLD,'05_DATA_DICTIONARY.md'),re.M)
assert len(historical_entities)==66
for name in historical_entities: assert f'| {lexer}{name}{lexer} |' in changes,name
blocks = re.findall(r'^\x60{3}mermaid\n(.*?)^\x60{3}$',erd,re.M|re.S)
assert len(blocks)==8
edges = [re.findall(r'^  (\w+) (\|\||\|o)--(o\{|o\|) (\w+) : "([^"]+)"$',b,re.M) for b in blocks]
counts = Counter()
for origin,pm,cm,receiver,cols in [e for group in edges[2:] for e in group]:
    source,child=origin.lower(),receiver.lower()
    targets = cols.replace(' ','').split(',')
    rows=entities[child][1]
    targetrows=entities[source][1]
    refs=[]
    is_nullable=False
    for col in targets:
        data=next(l for l in rows.splitlines() if l.startswith(f'| {lexer}{col}{lexer} |'))
        p=re.split(r'\s+\|\s+',data.strip('| '))
        is_nullable|=p[4]=='YES'
        found=re.findall(r'\x60'+source+r'\(([\w,]+)\)\x60',p[3])
        assert found,(source,child,col)
        refs.append({x for x in found if len(x.split(','))==len(targets)})
    common=set.intersection(*refs)
    assert len(common)==1,(source,child,targets,common)
    fields=common.pop().split(',')
    for col, ref_field in zip(targets,fields,strict=True):
        src_line=next(l for l in rows.splitlines() if l.startswith(f'| {lexer}{col}{lexer} |'))
        tgt_line=next(l for l in targetrows.splitlines() if l.startswith(f'| {lexer}{ref_field}{lexer} |'))
        assert re.split(r'\s+\|\s+',src_line.strip('| '))[1]==re.split(r'\s+\|\s+',tgt_line.strip('| '))[1]
    target_pk=[l.split(lexer)[1] for l in targetrows.splitlines() if l.startswith('| '+lexer) and re.split(r'\s+\|\s+',l.strip('| '))[2]=='PK']
    assert (fields==target_pk or 'U('+','.join(fields)+')' in targetrows),(source,fields)
    assert pm==('|o' if is_nullable else '||')
    child_pk=[l.split(lexer)[1] for l in rows.splitlines() if l.startswith("| "+lexer) and re.split(r"\s+\|\s+",l.strip("| "))[2]=="PK"]
    rules=next(l for l in rows.splitlines() if l.startswith("**Unique / Check / Index** ")).split("** ",1)[1]
    uniques=[x.split(",") for x in re.findall(r"(?:^|; )U\(([^)]+)\)(?=;|$)",rules)]
    assert cm==("o|" if any(set(key)<=set(targets) for key in [child_pk,*uniques]) else "o{"),(source,child,targets,cm)
    counts['deferred' if entities[child][0] else 'initial']+=1
assert counts=={'initial':103,'deferred':28},counts
assert len(edges[1])==counts['initial']
assert sum(not v[0] for v in entities.values())==62 and sum(v[0] for v in entities.values())==13

seen = set()
local_refs = 0
def check_refs(value):
    global local_refs
    if isinstance(value, list):
        for v in value: check_refs(v)
    if isinstance(value, dict):
        if '$ref' in value:
            ref=value['$ref']
            assert ref.startswith('#/'),ref
            v=spec
            for key in ref[2:].split('/'): v=v[key.replace('~1','/').replace('~0','~')]
            local_refs+=1
        for v in value.values(): check_refs(v)
check_refs(spec)
for (m,p),op in ops.items():
    oid = op['operationId']
    assert oid not in seen,oid
    seen.add(oid)
    assert f'| {lexer}{m} {p}{lexer} |' in contracts,(m,p)
    assert not (set(op['x-entities']) - set(entities)),oid
    assert all(not entities[e][0] for e in op['x-entities']),oid
    for t in op['x-transaction'].split('/'):
        assert t=='—' or ('| '+t+' |') in tx,(oid,t)
    assert all(k in op for k in ['x-actor','x-object-authorization','x-validation','x-idempotency','x-audit','x-implementation-phase','x-frontend-consumer']),oid
    assert any(k.startswith('2') for k in op['responses']),oid
    if m!='GET' and op.get('security')!=[]:
        assert any(a.get('name')=='X-CSRF-Token' for a in op.get('parameters',[])),oid
for (m,p),op in old_ops.items():
    assert f'| {lexer}{m} {p}{lexer} {lexer}{op["operationId"]}{lexer} |' in contracts,(m,p)
assert len(old_ops)==106 and len(ops)==117
assert {name for v in spec['x-deferred-operations'] for name in [v['operationId']]}=={o['operationId'] for o in old_ops.values()}-seen
assert len(re.findall(r'^\| (?:R\d{2}|V6-R\d{2}) \|',requirements,re.M))==21
txcase=read(ROOT,'19_TESTING_AND_ACCEPTANCE_STRATEGY.md')
assert sorted(re.findall(r'^\| (\d{2}) \|',txcase,re.M))==[f'{i:02}' for i in range(1,21)]
for eid in re.findall(r'^## \x60(\w+)\x60$',dictionary,re.M):
    assert eid in read(ROOT.parents[2], 'SECURELAB_V6_ENTITY_ATTRIBUTE_SUMMARY.md')
schemas=spec['components']['schemas']
id_='9eb95358-0906-4cca-a12e-5ba3c62220aa'
at='2031-06-01T02:00:00Z'
ad={'id':id_,'attemptId':id_,'manifestVersion':1,'manifestDigest':'a'*64,'basis':'scheduled',
    'effectiveScheduledDeadline':at,'admissionDeadline':at,'completionDeadline':'2031-06-01T02:02:00Z',
    'uploadCompletionWindowSeconds':120,'authorityEpoch':1,'admittedAt':at,'state':'receiving','originAssurance':'unavailable'}
ad_reopen={**ad,'basis':'reopening','uploadCompletionWindowSeconds':0,'completionDeadline':at}
case=[
 ('PasswordLogin',{'email':'academic@example.invalid','password':'ExampleOnly1'},True),
 ('PasswordLogin',{'email':'academic@example.invalid','password':'ExampleOnly1','role':'admin'},False),
 ('SetPassword',{'credential':'synthetic-proof','password':'DemoTest1','passwordConfirmation':'DemoTest1'},True),
 ('SetPassword',{'credential':'synthetic-proof','password':' noNumber ','passwordConfirmation':' noNumber '},False),
 ('DirectoryEntry',{'id':id_,'accountId':None,'code':'QA','fullName':'Synthetic Person','email':'qa@example.invalid','status':'active','version':1},True),
 ('RoomUpdate',{'layoutStatus':'unconfigured','status':'inactive','positions':[]},True),
 ('RoomUpdate',{'layoutStatus':'configured','status':'ready','positions':[]},False),
 ('AttemptStart',{'rulesAccepted':True},True),
 ('AttemptStart',{'rulesAccepted':True,'bindingProof':'demo'},False),
 ('QuestionRequirement',{'questionNo':2,'fileCount':{'mode':'exact','count':2},'allowedExtensions':['.py'],'requiredTypeQuantities':[{'extension':'.py','quantity':2}]},True),
 ('QuestionRequirement',{'questionNo':0,'fileCount':{'mode':'minimum','count':1}},False),
 ('AdmissionView',ad,True),
 ('AdmissionView',{**ad,'uploadCompletionWindowSeconds':10},False),
 ('AdmissionView',ad_reopen,True),
 ('AdmissionView',{**ad_reopen,'uploadCompletionWindowSeconds':120},False),
]
for name,payload,expected in case:
    doc={'$ref':f'#/components/schemas/{name}','components':{'schemas':schemas}}
    actual=Draft202012Validator(doc,format_checker=FormatChecker()).is_valid(payload)
    assert actual==expected,(name,payload,actual)
print(f'V6: {len(entities)} entities, {sum(counts.values())} FK edges, {len(blocks)} Mermaid blocks, {len(ops)} operations, {local_refs} local refs, 21 requirements, 20 scenarios, {len(case)} schema assertions')



plan=json.loads(read(ROOT,'validation/migration-plan.json'))
lookup={x['table']:x for x in plan}
assert set(lookup)=={n for n,(defer,_) in entities.items() if not defer}
assert len(set(x['order'] for x in plan))==62
declared_edges={(parent.lower(),child.lower(),tuple(cols.replace(' ','').split(','))) for parent,_,_,child,cols in edges[1]}
actual_edges=set()
for info in plan:
    for fk in info['fks']:
        trg=lookup[fk['target']]
        assert fk['phase']>=max(trg['createWP'],info['createWP'])
        if fk['phase']==info['createWP']:assert trg['order']<info['order']
        else:assert info['table']=='audit_event'
        actual_edges.add((fk['target'],info['table'],tuple(fk['source'])))
assert declared_edges==actual_edges
assert lookup['audit_event']['createWP']==23
assert {f['target']:f['phase'] for f in lookup['audit_event']['fks']}=={'account':23,'exam':30,'exam_attempt':32,'submission_admission':34}
assert set(p['name'] for p in ops[('GET','/students')]['parameters'] if p['in']=='query') >= {'q','status','registration','faceEnrollment','facultyId','departmentId','majorId','admissionYear','yearLevel','classGroupId','cursor','limit'}
assert 'StudentDirectoryPage' in str(ops[('GET','/students')]['responses']['200'])
assert ('PUT','/exams/{examId}/pilot-release') in ops and 'Scoped Release Administrator'==ops[('PUT','/exams/{examId}/pilot-release')]['x-actor']
assert 'releaseMode' not in schemas['ExamInput']['properties']
assert 'pilot_archived' in str(schemas['Receipt']['allOf']) and 'graded_accepted' in str(schemas['Receipt']['allOf'])
assert all('| '+lexer+n+lexer+' |' in entities['audit_event'][1] for n in ['chain_seq','previous_digest','event_digest','canonical_version'])
print('62 migration nodes / 103 FK introduction phases verified; cardinalities, filters, pilot gate and audit design checks passed')
