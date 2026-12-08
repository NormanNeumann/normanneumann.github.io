"""Rebuild the synthetic CAD benchmark. Requires ezdxf 1.4.5."""
from pathlib import Path
import base64, csv, gzip, hashlib, io, json, random, zipfile
import ezdxf

root=Path(__file__).parent
types={'B':'BEAM','S':'SLAB','C':'COLUMN'}
def layout():
    for y in range(3):
        for x in range(3):yield 'B',x*200+100,y*160,156,22
    for y in range(2):
        for x in range(4):yield 'B',x*200,y*160+80,22,116
    for y in range(2):
        for x in range(3):yield 'S',x*200+100,y*160+80,128,84
    for y in range(3):
        for x in range(4):yield 'C',x*200,y*160,38,38

def make(block,floor):
    rng=random.Random(ord(block)*100+floor)
    name=f'{block}-{floor:02}'
    doc=ezdxf.new('R12')
    msp=doc.modelspace()
    for layer,color in [('BEAM',5),('COLUMN',7),('SLAB',4),('MISC',8),('OUTLINE',8)]:
        doc.layers.add(layer,color=color)
    truth=[]
    for i,(kind,x,y,w,h) in enumerate(layout(),1):
        material='A' if rng.random()<.78 else 'B'
        locked=rng.random()<.12
        uid=f'{name}-{i:02}'
        # Observations are deliberately imperfect. Never infer the reference from them.
        layer=types[kind];tag=kind;ref=uid
        noise=rng.random()
        if noise<.09:layer='MISC'
        elif noise<.17:tag='?'
        elif noise<.25:layer='COLUMN' if kind=='B' else 'BEAM'
        elif noise<.30:ref='-'
        elif noise<.34:layer,tag=('COLUMN','C') if kind=='B' else ('BEAM','B')
        msp.add_polyline2d([(x-w/2,y-h/2),(x+w/2,y-h/2),(x+w/2,y+h/2),(x-w/2,y+h/2)],close=True,dxfattribs={'layer':'OUTLINE'})
        t=msp.add_text(f'{tag}{i:02} {material}',dxfattribs={'insert':(x-6,y-4),'layer':layer,'height':9})
        truth.append(dict(sheet=name,handle=t.dxf.handle,uid=uid,reference=ref,locked=int(locked),kind=kind))
    out=io.StringIO();doc.write(out)
    return out.getvalue(),truth

def extract(sheet,raw,index):
    doc=ezdxf.read(io.StringIO(raw));assert not doc.audit().errors
    m=doc.modelspace();boxes=[]
    for p in m.query('POLYLINE'):
        vs=list(p.points());xs=[v.x for v in vs];ys=[v.y for v in vs]
        boxes.append((min(xs),min(ys),max(xs),max(ys)))
    rows=[]
    for t in m.query('TEXT'):
        h=t.dxf.handle;k=(sheet,h);rec=index[k]
        x,y=tuple(t.dxf.insert)[:2]
        (x1,y1,x2,y2),=[b for b in boxes if b[0]<=x<=b[2] and b[1]<=y<=b[3]]
        tag,grade=t.dxf.text.split()
        rows.append(dict(**rec,layer=t.dxf.layer,tag=tag,grade=grade,x=(x1+x2)/2,y=(y1+y2)/2,w=x2-x1,h=y2-y1))
    assert len(rows)==len(boxes)==35
    return rows

def clean(raw):
    valid={};bad=dup=0
    for r in raw:
        try:
            r={k:(v.strip() if isinstance(v,str) else v) for k,v in r.items()}
            key=(r['sheet'],r['handle'])
            if not all(str(v) for v in r.values()) or r['grade'] not in ['A','B'] or r['kind'] not in types or r['locked'] not in [0,1] or min(r['w'],r['h'])<=0:raise ValueError
        except (ValueError,TypeError,KeyError):
            bad+=1;continue
        if key in valid:
            if valid[key]!=r:raise ValueError('conflicting handle')
            dup+=1
        else:valid[key]=r
    return list(valid.values()),dict(raw=len(raw),duplicates=dup,invalid=bad,valid=len(valid))

def csvfile(rows):
    s=io.StringIO();w=csv.DictWriter(s,fieldnames=list(rows[0]));w.writeheader();w.writerows(rows);return s.getvalue()

def build():
    drawings={};labels=[]
    for block in 'ABC':
        for floor in range(1,5):
            raw,ref=make(block,floor);drawings[ref[0]['sheet']]=raw;labels+=ref
    index={(r['sheet'],r['handle']):r for r in labels}
    rows=[r for sheet,raw in drawings.items() for r in extract(sheet,raw,index)]
    dirty=[dict(r) for r in rows]
    for r in dirty[::11]:r['layer']=' '+r['layer']+' '
    dirty+=dirty[:6]+[dict(r,grade='') for r in dirty[6:9]]
    cleanrows,audit=clean(dirty)
    assert rows==cleanrows and len(rows)==420
    with zipfile.ZipFile(root/'sample.zip','w',zipfile.ZIP_DEFLATED) as z:
        for name,raw in drawings.items():z.writestr(name+'.dxf',raw)
        for name,data in [('reference',labels),('raw',dirty),('clean',rows)]:z.writestr(name+'.csv',csvfile(data))
    packed={k:base64.b64encode(gzip.compress(v.encode(),mtime=0)).decode() for k,v in drawings.items()}
    bundle=dict(rows=[{k:v for k,v in r.items() if k!="kind"} for r in rows],audit=audit,files=packed,sha256=hashlib.sha256((root/'sample.zip').read_bytes()).hexdigest())
    (root/'data.js').write_text('window.CAD='+json.dumps(bundle,separators=(',',':'))+';\n')
    print(audit)
if __name__=='__main__':build()
