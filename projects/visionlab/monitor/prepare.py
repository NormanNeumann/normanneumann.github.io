"""Validate the frozen VisionLab dataset and produce an offline dashboard payload."""
import csv, hashlib, json, math, statistics as st
from pathlib import Path
from itertools import product

ROOT = Path(__file__).resolve().parent
scores = 'miou building sky window stairs dark_recall bright_recall'.split()
headers = dict(training='seed arm step mean_l1 init_sha256 device'.split(),
               selection='seed appearance region'.split()+scores,
               evaluation='role arm seed config'.split()+scores)
keys = {'training':3,'selection':3,'evaluation':4}
seeds = [0,1,42]
arms = ['single','multi']
expected = dict(training=set(product(seeds,arms,[128,256,384,512])),
                selection=set(product(seeds,range(3,9),range(4,9))),
                evaluation=set(product(['confirmation','heldout'],arms,seeds,['baseline','selected'])))

def clean(name, lines):
    reader=csv.DictReader(lines)
    if reader.fieldnames!=headers[name]: raise ValueError('header mismatch: '+name)
    rows={}
    audit=dict(raw=0,duplicates=0,invalid=0)
    for row in reader:
        audit['raw']+=1
        try:
            if None in row: raise ValueError()
            for k,v in row.items():
                if not v or not v.strip(): raise ValueError()
                v=v.strip()
                if k in ['seed','appearance','region','step']: v=int(v)
                if k in scores+['mean_l1']:
                    v=float(v)
                    if not math.isfinite(v) or v<0 or (k in scores and v>1): raise ValueError()
                if k=='init_sha256' and (len(v)!=64 or any(c not in '0123456789abcdef' for c in v)): raise ValueError()
                row[k]=v
            key=tuple(row[k] for k in headers[name][:keys[name]])
            if key not in expected[name]: raise ValueError()
            if name!='training' and abs(st.mean(row[k] for k in scores[1:5])-row['miou'])>1e-6: raise ValueError()
        except (ValueError, TypeError):
            audit['invalid']+=1
            continue
        if key in rows:
            if rows[key]!=row: raise ValueError(f'conflict: {key}')
            audit['duplicates']+=1
        else: rows[key]=row
    if rows.keys()!=expected[name]: raise ValueError(f'incomplete {name} {len(rows)}')
    return [rows[k] for k in sorted(rows)],dict(audit,valid=len(rows))

def build():
    result={'audit':{}}
    for name in headers:
        path=ROOT/'data'/(name+'.csv')
        with path.open(encoding='utf-8-sig') as f:
            result[name],result['audit'][name]=clean(name,f)
        result['audit'][name]['sha256']=hashlib.sha256(path.read_bytes()).hexdigest()
    for seed in seeds:
        if len({x['init_sha256'] for x in result['training'] if x['seed']==seed})!=1:
            raise ValueError('unmatched initial weights')
    errors=[]
    for seed,arm in product(seeds,arms):
        a,b,c,d=[x['mean_l1'] for x in result['training'] if x['seed']==seed and x['arm']==arm]
        pred=max(0,c+(c-a)/2)
        errors.append(dict(seed=seed,arm=arm,forecast=pred,actual=d,error=abs(pred-d),naive=abs(c-d)))
    result['backtest']=errors
    result['fields']=headers
    return result

if __name__=='__main__':
    data=build()
    (ROOT/'data'/'clean.js').write_text('window.VL_DATA='+json.dumps(data,separators=(',',':'),allow_nan=False)+';\n')
    print(data['audit'])
    for key in ['error','naive']: print(key,st.mean(x[key] for x in data['backtest']))
    for arm in arms:
        print(arm,[st.mean(x['mean_l1'] for x in data['training'] if x['arm']==arm and x['step']==s) for s in [128,256,384,512]])
    for arm,role in product(arms,['confirmation','heldout']):
        for cfg in ['baseline','selected']:
            print(arm,role,cfg,[round(st.mean(x[k] for x in data['evaluation'] if x['arm']==arm and x['role']==role and x['config']==cfg)*100,3) for k in scores])
