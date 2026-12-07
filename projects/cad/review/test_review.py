from pathlib import Path
import csv, io, json, os, subprocess, tempfile, unittest, zipfile, hashlib
from unittest.mock import patch
import ezdxf
import build,serve
root=Path(__file__).parent

class Review(unittest.TestCase):
    def test_source(self):
        data=json.loads((root/'data.js').read_text().split('=',1)[1].strip().rstrip(';'))
        self.assertEqual(hashlib.sha256((root/'sample.zip').read_bytes()).hexdigest(),data['sha256'])
        with zipfile.ZipFile(root/'sample.zip') as z:
            rows=list(csv.DictReader(io.StringIO(z.read('raw.csv').decode())))
            for r in rows:
                r['locked']=int(r['locked'])
                for k in 'xywh':r[k]=float(r[k])
            valid,audit=build.clean(rows)
            self.assertEqual((valid,audit),(data['rows'],data['audit']))
            with self.assertRaises(ValueError):build.clean(valid+[dict(valid[0],grade='B' if valid[0]['grade']=='A' else 'A')])

    def test_roundtrip(self):
        with tempfile.TemporaryDirectory() as tmp,zipfile.ZipFile(root/'sample.zip') as z:
            subprocess.run(['node','test.js',tmp],cwd=root,check=True)
            labels=list(csv.DictReader(io.StringIO(z.read('reference.csv').decode())))
            self.assertEqual(len(list(Path(tmp).glob('*.dxf'))),12)
            for p in Path(tmp).glob('*.dxf'):
                orig=ezdxf.read(io.StringIO(z.read(p.name).decode()))
                new=ezdxf.readfile(p)
                self.assertFalse(new.audit().errors)
                ref={r['handle']:r for r in labels if r['sheet']==p.stem}
                self.assertEqual(len(new.modelspace().query('TEXT')),35)
                for e in orig.modelspace():
                    n=new.entitydb[e.dxf.handle]
                    self.assertEqual(e.dxf.layer,n.dxf.layer)
                    if e.dxftype()=='TEXT':
                        self.assertEqual(e.dxf.insert,n.dxf.insert)
                        r=ref[e.dxf.handle]
                        exp=e.dxf.text
                        if r['kind']=='B' and r['locked']=='0' and exp.endswith(' A'):exp=exp[:-1]+'B'
                        self.assertEqual(exp,n.dxf.text)
                    else:self.assertEqual(list(e.points()),list(n.points()))

    def test_adapter(self):
        out={k:'样本测试' for k in serve.KEYS}
        for p in ('openai','compatible'):
            v=json.dumps(out)
            payload={'output':[{'content':[{'type':'output_text','text':v}]}]} if p=='openai' else {'choices':[{'message':{'content':v}}]}
            with patch.dict(os.environ,dict(VL_PROVIDER=p,VL_BASE_URL='https://example.org/v1',VL_MODEL='sample',VL_API_KEY='mock-b',OPENAI_API_KEY='mock-a')),patch('urllib.request.urlopen',return_value=io.BytesIO(json.dumps(payload).encode())) as mock:
                self.assertEqual(serve.analyze({'n':210}),out)
                self.assertEqual(mock.call_args.args[0].get_header('Authorization'),'Bearer mock-'+('a' if p=='openai' else 'b'))
if __name__=='__main__':unittest.main()
