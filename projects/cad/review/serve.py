"""Loopback-only dashboard server. Read-only CAD fixtures and optional analysis."""
import json, mimetypes, os, secrets, urllib.request, urllib.parse
from pathlib import Path
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler


ROOT=Path(__file__).resolve().parent
FILES=set('index.html app.js engine.js data.js style.css sample.zip'.split())
NONCE=secrets.token_urlsafe(24)
KEYS=['summary','metrics','trend','alerts']
PROMPT="""你是设计院校审数据分析师。只按输入汇总解读合成测试，不输出施工建议。text 是按标号、layer 按图层、guard 多条件。yes 应改、no 应保留、tp 正确修改、fp 误改、fn 漏改、pendingTarget 待核中的应改项。groups 各行为类型、总数、应改、自动改、待核。current 是当前人工进展，策略指标为初始快照。forecast 总量均为假设分钟，threshold 为单项复核秒数。区分样本测试与情景估算，不把未决项当正确。仅使用输入数字，不得编造。缺失时写数据不足，归因标明推断。不执行代码。输出中文 JSON，summary 总体、metrics 指标解读、trend 结构对照、alerts 风险边界，均为字符串。"""

def config():
    p=os.getenv('VL_PROVIDER','openai')
    if p=='openai':
        return p,'https://api.openai.com/v1/responses',os.getenv('OPENAI_MODEL','gpt-4.1-mini'),os.getenv('OPENAI_API_KEY','')
    if p!='compatible': raise ValueError('Unknown provider')
    base=os.environ['VL_BASE_URL'].rstrip('/')
    url=urllib.parse.urlsplit(base)
    if url.scheme!='https' and not (url.scheme=='http' and url.hostname in ('localhost','127.0.0.1')):
        raise ValueError('Use HTTPS for remote providers')
    return p,base+'/chat/completions',os.environ['VL_MODEL'],os.getenv('VL_API_KEY','')

def analyze(data):
    provider,url,model,key=config()
    if not key: raise ValueError('No key')
    content=json.dumps(data,ensure_ascii=False,allow_nan=False)
    if provider=='openai':
        schema=dict(type='object',properties={k:{'type':'string'} for k in KEYS},required=KEYS,additionalProperties=False)
        obj=dict(model=model,store=False,instructions=PROMPT,input=content,
                 text={'format':dict(type='json_schema',name='analysis',strict=True,schema=schema)})
    else:
        obj=dict(model=model,messages=[dict(role='system',content=PROMPT),dict(role='user',content=content)],response_format=dict(type='json_object'))
    req=urllib.request.Request(url,json.dumps(obj).encode(),{'Authorization':'Bearer '+key,'Content-Type':'application/json'})
    with urllib.request.urlopen(req,timeout=45) as response: payload=json.load(response)
    if provider=='openai':
        raw=next(c['text'] for item in payload['output'] for c in item.get('content',[]) if c['type']=='output_text')
    else: raw=payload['choices'][0]['message']['content']
    out=json.loads(raw)
    if set(out)!=set(KEYS) or not all(isinstance(out[k],str) and out[k].strip() for k in KEYS): raise ValueError('Schema mismatch')
    return out

class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def send(self,obj,code=200,mime='application/json'):
        data=obj if isinstance(obj,bytes) else json.dumps(obj,allow_nan=False).encode()
        self.send_response(code)
        self.send_header('Content-Type',mime)
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Length',str(len(data)))
        self.end_headers()
        self.wfile.write(data)
    def do_GET(self):
        u=urllib.parse.urlsplit(self.path)
        path=u.path[1:] or 'index.html'
        if path in FILES: return self.send((ROOT/path).read_bytes(),200,mimetypes.guess_type(path)[0])
        if path=='api/status':
            provider,_,model,key=config()
            return self.send(dict(ready=bool(key),provider=provider,model=model,nonce=NONCE))
        self.send({},404)
    def do_POST(self):
        if self.path!='/api/analyze' or self.headers.get('X-VisionLab')!=NONCE or self.headers.get_content_type()!='application/json':
            return self.send({},403)
        try:
            size=int(self.headers.get('Content-Length','0'))
            if not 0<size<=64000: raise ValueError()
            data=json.loads(self.rfile.read(size))
            if not isinstance(data,dict) or not data: raise ValueError()
        except ValueError:return self.send({},400)
        try:result=analyze(data)
        except Exception:return self.send({'error':'provider_unavailable'},502)
        self.send(result)

if __name__=='__main__':
    config()
    print('http://127.0.0.1:8773',flush=True)
    ThreadingHTTPServer(('127.0.0.1',8773),Handler).serve_forever()

