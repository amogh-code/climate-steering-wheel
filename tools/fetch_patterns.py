"""Averages each CMIP6 model's warming pattern from the public Pangeo cloud copy (2081-2100 in SSP5-8.5 against 1995-2014).
usage: python fetch_patterns.py MODELS.csv OUT_DIR   (MODELS.csv: rows of the Pangeo catalogue for the runs to use)"""
import json,sys,numpy as np,pandas as pd,requests,numcodecs,os
from concurrent.futures import ThreadPoolExecutor
O=sys.argv[2].rstrip('/')+'/'; LA=np.arange(-89,90,2.0); LO=np.arange(1,360,2.0)
def get(u):
    for k in range(4):
        try:
            r=requests.get(u,timeout=90)
            if r.status_code==200: return r.content
            if r.status_code==404: return None
        except Exception as e: pass
    raise IOError(u)
def arr(root,meta,name,i0=None,i1=None):
    z=meta[f'{name}/.zarray']; ch,sh=z['chunks'],z['shape']; cd=numcodecs.get_codec(z['compressor']) if z['compressor'] else None
    i0=0 if i0 is None else i0; i1=sh[0] if i1 is None else i1; import itertools
    out=np.empty([i1-i0]+sh[1:],z['dtype'])
    for idx in itertools.product(range(i0//ch[0],(i1-1)//ch[0]+1),*[range(-(-s//c)) for s,c in zip(sh[1:],ch[1:])]):
        b=get(f"{root}/{name}/{'.'.join(map(str,idx))}"); a=np.frombuffer(cd.decode(b) if cd else b,z['dtype']).reshape(ch,order=z['order'])
        a0=idx[0]*ch[0]; s,e=max(i0,a0),min(i1,a0+ch[0]); sl=[slice(s-i0,e-i0)]; ss=[slice(s-a0,e-a0)]
        for d in range(1,len(sh)):
            p=idx[d]*ch[d]; q=min(sh[d],p+ch[d]); sl.append(slice(p,q)); ss.append(slice(0,q-p))
        out[tuple(sl)]=a[tuple(ss)]
    return out
def clim(gs,i0,i1,nmin):
    root=gs.replace('gs://','https://storage.googleapis.com/').rstrip('/'); m=json.loads(get(root+'/.zmetadata'))['metadata']
    la='lat' if 'lat/.zarray' in m else 'latitude'; lo='lon' if 'lon/.zarray' in m else 'longitude'
    nt=m['tas/.zarray']['shape'][0]; assert nt>=nmin,(gs,nt)
    a=arr(root,m,'tas',i0,i1).astype('f8'); return a.reshape(-1,12,*a.shape[1:]).mean(0),arr(root,m,la).astype(float),arr(root,m,lo).astype(float)
def regrid(f,la,lo):
    if la[0]>la[-1]: la=la[::-1]; f=f[:,::-1]
    lo=lo%360; k=np.argsort(lo); lo=lo[k]; f=f[:,:,k]
    L=np.r_[lo[-1]-360,lo,lo[0]+360]; f=np.concatenate([f[:,:,-1:],f,f[:,:,:1]],2)
    i=np.clip(np.searchsorted(la,LA)-1,0,len(la)-2); w=np.clip((LA-la[i])/(la[i+1]-la[i]),0,1)[None,:,None]; g=f[:,i]*(1-w)+f[:,i+1]*w
    j=np.clip(np.searchsorted(L,LO)-1,0,len(L)-2); v=((LO-L[j])/(L[j+1]-L[j]))[None,None,:]; return g[:,:,j]*(1-v)+g[:,:,j+1]*v
def one(r):
    f=O+r.source_id+'.npz'
    if os.path.exists(f): return r.source_id,'cached'
    try:
        h,la,lo=clim(r.historical,1740,1980,1980); s,_,_=clim(r.ssp585,792,1032,1032)
        H,S=regrid(h,la,lo),regrid(s,la,lo); w=np.cos(np.radians(LA))[:,None]; d=S-H; g=(d.mean(0)*w).sum()/(w.sum()*180)
        np.savez_compressed(f,ann=(d.mean(0)/g).astype('f4'),hot=((S.max(0)-H.max(0))/g).astype('f4'),base=H.astype('f4'),g=g); return r.source_id,round(g,2)
    except Exception as e: return r.source_id,'FAIL '+repr(e)[:120]
d=pd.read_csv(sys.argv[1])
with ThreadPoolExecutor(6) as ex:
    for x in ex.map(one,d.itertuples()): print(*x,flush=True)
