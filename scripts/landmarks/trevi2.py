import bpy,json,gzip,sys,numpy as np
from mathutils.kdtree import KDTree
import math
d=np.load('trevi_raw.npz'); V,F,C=d['V'].astype(float),d['F'],d['C'].astype(float)
poly=[(6.3,15.8),(9,15.8),(9,-15.9),(6.1,-15.9),(6.1,-11.5),(-2,-10.4),(-5,-9.8),(-7.6,-6),(-7.8,5.5),(-5.6,9.9),(-2,11.3),(6.3,11.3)]
def inside(p):
    r=np.zeros(len(p),bool); j=len(poly)-1
    for i in range(len(poly)):
        (x1,y1),(x2,y2)=poly[i],poly[j]; r^=((y1>p[:,1])!=(y2>p[:,1]))&(p[:,0]<(x2-x1)*(p[:,1]-y1)/(y2-y1+1e-12)+x1); j=i
    return r
ok=inside(V)&(V[:,2]>-4.7); e=V[F]; L=np.max([np.linalg.norm(e[:,0]-e[:,1],axis=1),np.linalg.norm(e[:,1]-e[:,2],axis=1),np.linalg.norm(e[:,2]-e[:,0],axis=1)],axis=0)
k=ok[F].all(1)&(L<1.2); F=F[k]; u,i=np.unique(F,return_inverse=True); V,C,F=V[u],C[u],i.reshape(-1,3); print('KEPT',len(F))
me=bpy.data.meshes.new('t'); me.from_pydata(V.tolist(),[],F.tolist()); bpy.ops.wm.read_factory_settings(use_empty=True)
me=bpy.data.meshes.new('t'); me.from_pydata(V.tolist(),[],F.tolist()); o=bpy.data.objects.new('t',me); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.objects.active=o; o.select_set(True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=.004); bpy.ops.object.mode_set(mode='OBJECT')
m=o.modifiers.new('d','DECIMATE'); m.ratio=120000/len(o.data.polygons); m.use_collapse_triangulate=True; bpy.ops.object.modifier_apply(modifier='d'); me=o.data; me.calc_loop_triangles()
kd=KDTree(len(V)); [kd.insert(v,i) for i,v in enumerate(V)]; kd.balance()
P=np.array([[me.vertices[i].co for i in t.vertices] for t in me.loop_triangles]).reshape(-1,3,3); M=P.mean(1)
c=np.array([C[[q[1] for q in kd.find_n(m,45)]].mean(0) for m in M])
# less of the photo's own shade: the engine lights it again
l=c.mean(1,keepdims=True); c=c/np.maximum(l,.05)*(.2+.58*np.clip(l/np.percentile(l,92),0,1)**1.15); g=c.mean(1,keepdims=True); c=np.clip(g+(c-g)*1.1+np.array([[.03,.012,-.03]]),0,.97)
rng=np.random.default_rng(1); mid=c[rng.choice(len(c),16,replace=False)]
for _ in range(25): near=np.argmin(((c[:,None]-mid[None])**2).sum(2),1); mid=np.array([c[near==i].mean(0) if (near==i).any() else mid[i] for i in range(16)])
hx=['#%02x%02x%02x'%tuple(int(x*255) for x in m) for m in mid]; gzip.open('soft/trevi.gz','wt').write(json.dumps([[*(round(float(x),4) for x in p.ravel()),hx[n]] for p,n in zip(P,near)])); print('SOFT',len(P),P.reshape(-1,3).min(0),P.reshape(-1,3).max(0),hx)
