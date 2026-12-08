import os,tempfile,unittest,threading,json,http.client,xml.etree.ElementTree as ET
from unittest.mock import patch
from pathlib import Path
from visionlab import Monitor
import server

class InlineTests(unittest.TestCase):
    def setUp(self):
        d=tempfile.TemporaryDirectory()
        self.addCleanup(d.cleanup)
        env=patch.dict(os.environ,{'VL_DB':str(Path(d.name)/'metrics.db')})
        env.start()
        self.addCleanup(env.stop)

    def test_sampling(self):
        frames=[]
        m=Monitor(12,5,render=frames.append)
        for i in range(1,13):
            m.log(i,1/i,None if i==10 else .1,i/12)
        self.assertEqual(len(frames),3)
        xml=ET.fromstring(frames[-1])
        self.assertEqual(len(xml.findall('{*}circle')),5)
        self.assertNotIn('iframe',frames[-1])
        self.assertIn('Epoch 12 / 12',frames[-1])
        self.assertIn('100.00%',frames[-1])
        m.log(12,1/12,.1,1.0)
        self.assertEqual(len(frames),3)
        loaded=Monitor(12,5,run=m.run,render=frames.append)
        loaded.show()
        self.assertEqual(frames[-1],frames[-2])

    def test_api(self):
        h=server.ThreadingHTTPServer(('127.0.0.1',0),server.Handler)
        self.addCleanup(h.server_close)
        threading.Thread(target=h.serve_forever,daemon=True).start()
        self.addCleanup(h.shutdown)
        c=http.client.HTTPConnection(*h.server_address,timeout=5)
        self.addCleanup(c.close)
        c.request('GET','/api/status')
        nonce=json.load(c.getresponse())['nonce']
        def send(epoch,loss=.2,token=nonce):
            c.request('POST','/api/epochs',json.dumps(dict(run='x',epoch=epoch,epochs=6,train_loss=loss,every=5)),{'Content-Type':'application/json','X-VisionLab':token})
            res=c.getresponse()
            res.read()
            return res.status
        self.assertEqual([send(1),send(5),send(5),send(5,.4),send(6),send(6,token='bad')],[200,201,200,400,201,403])
        c.request('GET','/api/events?run=x&after=5')
        self.assertEqual([x['step'] for x in json.load(c.getresponse())['events']],[6])
