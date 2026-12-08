"""Small image-patch autoencoder used for the Colab and offline examples."""
from pathlib import Path
import time
import numpy as np
from PIL import Image
from tracker import log_epoch

def train(epochs=50,every=5,delay=.20,run=None,monitor=None):
    if monitor is not None:
        epochs,every,run=monitor.epochs,monitor.every,monitor.run
    run=run or 'patch-'+str(time.time_ns())
    rng=np.random.default_rng(42)
    with Image.open(Path(__file__).with_name('data')/'building.jpg') as im:
        a=np.asarray(im.convert('L').resize((240,160)),dtype=np.float32)/255
    patches=a.reshape(40,4,60,4).transpose(0,2,1,3).reshape(-1,16)-.5
    train_set=patches[:1920].copy()
    val_set=patches[1920:]
    w=rng.normal(0,.15,(16,5))
    v=rng.normal(0,.15,(5,16))
    def mse(x):
        return float(np.mean((np.tanh(x@w)@v-x)**2))
    for epoch in range(1,epochs+1):
        rng.shuffle(train_set)
        for x in np.split(train_set,30):
            h=np.tanh(x@w)
            d=2*(h@v-x)/x.size
            w-=.25*x.T@((d@v.T)*(1-h*h))
            v-=.25*h.T@d
        if epoch%every==0 or epoch==epochs:
            tr,va=mse(train_set),mse(val_set)
            if monitor is not None:
                monitor.log(epoch,tr,va)
            else:
                log_epoch(run,epoch,epochs,tr,va,every=every)
                print(f'Epoch {epoch}/{epochs} train_loss: {tr:.7f} val_loss: {va:.7f}',flush=True)
        time.sleep(delay)
    return run
if __name__=='__main__': train()
