"""Notebook API. Render a single native SVG output, without a page or port."""
from html import escape
import time
import tracker

def chart(events, title='VisionLab'):
    if not events:
        raise ValueError('No observations yet')
    e=events[-1]
    if e['unit']!='epoch':
        raise ValueError('Expected epoch series')
    total=e['total']
    val=[x for x in events if x['val_loss'] is not None]
    best=min(val,key=lambda x:x['val_loss']) if val else None
    values=[x['loss'] for x in events]+[x['val_loss'] for x in val]
    lo,hi=min(values),max(values)
    scale=max(hi-lo,abs(hi)*.001,1e-10)
    lo=max(0,lo-.08*scale)
    hi+=.09*scale
    def X(i):return 96+732*i/total
    def Y(v):return 293-164*(v-lo)/(hi-lo)
    def label(x,y,text,color='#526884',size=13,anchor='start',weight=400):
        return f'<text x="{x}" y="{y}" fill="{color}" font-size="{size}" text-anchor="{anchor}" font-weight="{weight}">{escape(str(text))}</text>'
    def fmt(v):return '—' if v is None else f'{v:.6g}'
    svg=['<svg xmlns="http://www.w3.org/2000/svg" width="880" height="352" viewBox="0 0 880 352" style="max-width:100%;height:auto" font-family="Arial,sans-serif"><rect width="880" height="352" rx="16" fill="#f4f8ff"/>',
         label(25,31,'VisionLab  /  '+title[:46],'#193665',16,weight=700),
         label(840,31,f"Epoch {e['step']} / {total}    ·    {e['step']/total:.1%}",anchor='end'),
         '<rect x="25" y="43" width="815" height="5" rx="2" fill="#dce6f6"/>',
         f'<rect x="25" y="43" width="{815*e["step"]/total}" height="5" rx="2" fill="#2463de"/>']
    for x,k,v,c in [(25,'Train loss',fmt(e['loss']),'#2161d9'),(227,'Val loss',fmt(e['val_loss']),'#8546c3'),
                    (421,'Best val loss',f"{fmt(best['val_loss'])}  @ {best['step']}" if best else '—','#087768'),
                    (677,'Val mIoU','—' if e['val_miou'] is None else f"{e['val_miou']:.2%}",'#26436f')]:
        svg.extend([label(x,72,k,c),label(x,97,v,c,19,weight=700)])
    for j in range(5):
        v=lo+(hi-lo)*j/4
        svg.extend([f'<path d="M96 {Y(v)}H828" stroke="#d6e2f4"/>',label(85,Y(v)+4,f'{v:.5g}',anchor='end')])
    stride=max(1,(len(events)+8)//9)
    last=-100
    for i,r in enumerate(events):
        x=X(r['step'])
        if i==len(events)-1 or (i%stride==0 and x-last>60 and X(e['step'])-x>60):
            svg.append(label(x,314,r['step'],anchor='middle'));last=x
    for key,color in [('loss','#2161d9'),('val_loss','#8546c3')]:
        prior=None
        for r in events:
            if r[key] is None:
                prior=None
                continue
            x,y=X(r['step']),Y(r[key])
            if prior:
                svg.append(f'<path d="M{prior[0]} {prior[1]}L{x} {y}" stroke="{color}" stroke-width="2.5" fill="none"/>')
            svg.append(f'<circle cx="{x}" cy="{y}" r="3.4" fill="{color}"/>')
            prior=(x,y)
    svg.extend([label(462,338,'Epoch',anchor='middle'),'</svg>'])
    return ''.join(svg)

def display_chart(svg):
    from IPython.display import SVG, clear_output, display
    clear_output(wait=True)
    display(SVG(data=svg))

class Monitor:
    """One instance per run. Call log after each epoch in the output cell."""
    def __init__(self, epochs, every=1, run=None, render=display_chart):
        if type(epochs)!=int or epochs<1 or type(every)!=int or every<1:
            raise ValueError('epochs and every must be positive integers')
        self.epochs,self.every,self.run,self.render=epochs,every,run or 'run-'+str(time.time_ns()),render
        self.events=[]
        while True:
            part=tracker.query(self.run,self.events[-1]['step'] if self.events else 0)
            if part['run']!=self.run or not part['events']:break
            if any(r['unit']!='epoch' or r['total']!=epochs for r in part['events']):
                raise ValueError('Run already has incompatible records')
            self.events.extend(part['events'])
    def log(self,epoch,train_loss,val_loss=None,val_miou=None):
        if tracker.log_epoch(self.run,epoch,self.epochs,train_loss,val_loss,every=self.every,val_miou=val_miou):
            self.events.extend(tracker.query(self.run,self.events[-1]['step'] if self.events else 0)['events'])
            self.show()
    def show(self):
        self.render(chart(self.events,self.run))
    def keras_callback(self):
        from tensorflow.keras.callbacks import Callback
        monitor=self
        class EpochChart(Callback):
            def on_epoch_end(self,epoch,logs=None):
                monitor.log(epoch+1,logs['loss'],logs.get('val_loss'),logs.get('val_miou'))
        return EpochChart()
