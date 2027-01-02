
import numpy as np,json,gzip
d=np.load('msm_soft.npz'); P,c=d['P'],d['c']; sp=np.array([.72359,-1.19912,-.066]); P=P-sp
l=c.mean(1,keepdims=True); c=c/np.maximum(l,.04)*(.24+.54*np.clip(l/np.percentile(l,94),0,1)**.95); g=c.mean(1,keepdims=True); c=np.clip(g+(c-g)*1.15+np.array([[.02,.008,-.02]]),0,.97)
rng=np.random.default_rng(1); n=24; mid=c[rng.choice(len(c),n,replace=False)]
for _ in range(30): near=np.argmin(((c[:,None]-mid[None])**2).sum(2),1); mid=np.array([c[near==i].mean(0) if (near==i).any() else mid[i] for i in range(n)])
hx=['#%02x%02x%02x'%tuple(int(x*255) for x in m) for m in mid]
gzip.open('soft/87.gz','wt').write(json.dumps([[*(round(float(x),5) for x in p.ravel()),hx[i]] for p,i in zip(P,near)])); print(len(P),hx)
