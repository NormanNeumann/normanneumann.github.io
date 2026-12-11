import io, json, os, tempfile, unittest, statistics
from unittest.mock import patch
from pathlib import Path
import tracker, prepare, server

class TestMonitor(unittest.TestCase):
    def setUp(self):
        d=tempfile.TemporaryDirectory()
        self.addCleanup(d.cleanup)
        env=patch.dict(os.environ,{'VL_DB':str(Path(d.name)/'db')})
        env.start()
        self.addCleanup(env.stop)

    def test_all_filters(self):
        data=prepare.build()
        self.assertEqual(sum(x['valid'] for x in data['audit'].values()),138)
        for role in ['heldout','confirmation']:
            for arm in prepare.arms:
                for s in [None,0,1,42]:
                    group=[r for r in data['evaluation'] if r['role']==role and r['arm']==arm and (s is None or r['seed']==s)]
                    self.assertEqual(len(group),6 if s is None else 2)
                    for c in ['selected','baseline']:
                        self.assertEqual(len([r for r in group if r['config']==c]),len(group)//2)
        g=[r for r in data['evaluation'] if r['role']=='confirmation' and r['arm']=='multi']
        for metric,expect in [('miou',9.90),('sky',-9.96)]:
            a,b=[statistics.mean(r[metric] for r in g if r['config']==c) for c in ('baseline','selected')]
            self.assertEqual(round((b-a)*100,2),expect)

    def test_clean(self):
        lines=(prepare.ROOT/'data/training.csv').read_text().splitlines()
        row=lines[1].split(',')
        row[3]='NaN'
        _,audit=prepare.clean('training',lines+[lines[1],','.join(row)])
        self.assertEqual((audit['invalid'],audit['duplicates']),(1,1))
        row[3]='0.1'
        with self.assertRaises(ValueError):prepare.clean('training',lines+[','.join(row)])
        with self.assertRaises(ValueError):prepare.clean('training',lines[:-1])

    def test_prediction(self):
        d=prepare.build()
        self.assertAlmostEqual(statistics.mean(r['error'] for r in d['backtest']),.017936279)
        for r in d['backtest']:
            x=[v['mean_l1'] for v in d['training'] if v['arm']==r['arm'] and v['seed']==r['seed'] and v['step']<512]
            self.assertAlmostEqual(r['forecast'],max(0,x[-1]+(x[-1]-x[0])/2))

    def test_sampling(self):
        for i in range(1,13):tracker.log_epoch('seg',i,12,1/i,None if i==10 else .2,every=5)
        self.assertEqual([r['step'] for r in tracker.query()['events']],[5,10,12])
        self.assertIsNone(tracker.query('seg',5)['events'][0]['val_loss'])
        self.assertFalse(tracker.log_epoch('seg',12,12,1/12,.2,every=5))
        self.assertFalse(tracker.query('seg',12)['events'])

    def test_visual_only_run_and_independent_panels(self):
        image = (prepare.ROOT / 'data/building.jpg').read_bytes()
        for name in ['projection', 'reconstruction']:
            self.assertTrue(tracker.log_visual('vision', name, 1, image))
        self.assertTrue(tracker.log_visual('vision', 'projection', 2, image))
        self.assertFalse(tracker.log_visual('vision', 'projection', 1, image))
        self.assertFalse(tracker.log_visual('vision', 'projection', 2, image))
        with self.assertRaises(ValueError):
            tracker.log_visual('vision', 'projection', 2, image + b'changed')
        result = tracker.query()
        self.assertEqual(result['run'], 'vision')
        self.assertEqual(result['events'], [])
        self.assertEqual(result['visuals'], [
            {'name': 'projection', 'step': 2}, {'name': 'reconstruction', 'step': 1}
        ])
        self.assertEqual(tracker.visual_frame('vision', 'projection', 2)['mime'], 'image/jpeg')
        self.assertIsNone(tracker.visual_frame('vision', 'projection', 1))

    def test_conflict(self):
        tracker.log_epoch('seg',5,10,.2,.4)
        for args in [(4,10,.1,.2),(5,10,.1,.2),(6,11,.2,.4),(6,10,.1,float('nan'))]:
            with self.assertRaises(ValueError):tracker.log_epoch('seg',*args)
        with self.assertRaises(ValueError):tracker.log('seg',6,10,.2)
        with self.assertRaises(ValueError):tracker.log_epoch('seg',6,10,.2,every=0)

    def test_batch(self):
        tracker.parse_line('t','batch 30/100 loss: 10.6')
        self.assertEqual(tracker.query('t')['events'][0]['loss'],10.6)
        with self.assertRaises(ValueError):tracker.parse_line('t','batch 3/4 loss: NaN')

    def test_providers(self):
        out={k:'样本不足' for k in server.KEYS}
        for provider in ['openai','compatible']:
            payload={'output':[{'content':[{'type':'output_text','text':json.dumps(out)}]}]} if provider=='openai' else {'choices':[{'message':{'content':json.dumps(out)}}]}
            with patch.dict(os.environ,dict(VL_PROVIDER=provider,VL_BASE_URL='https://example.org/v1',VL_MODEL='test',VL_API_KEY='mock-b',OPENAI_API_KEY='mock-a')),patch('urllib.request.urlopen',return_value=io.BytesIO(json.dumps(payload).encode())) as mock:
                self.assertEqual(server.analyze({'step':1}),out)
                req=mock.call_args.args[0]
                self.assertEqual(req.get_header('Authorization'),'Bearer mock-'+('a' if provider=='openai' else 'b'))
                if provider=='openai':self.assertFalse(json.loads(req.data)['store'])

    def test_bad_response(self):
        with patch.dict(os.environ,dict(VL_PROVIDER='openai',OPENAI_API_KEY='mock')),patch('urllib.request.urlopen',return_value=io.BytesIO(b'{"output":[{"content":[{"type":"output_text","text":"{}"}]}]}')):
            with self.assertRaises(ValueError): server.analyze({'step':1})

    def test_notebook(self):
        book=json.loads((prepare.ROOT/'VisionLab_Colab.ipynb').read_text())
        for cell in book['cells']:
            if cell['cell_type']=='code':compile(''.join(cell['source']),'notebook','exec')
