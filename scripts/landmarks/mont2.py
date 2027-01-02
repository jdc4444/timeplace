import bpy,json,gzip,numpy as np
from mathutils.kdtree import KDTree
d=np.load('msm_raw.npz'); V,F,C=d['V'].astype(float),d['F'],d['C'].astype(float)
e=V[F]; L=np.maximum.reduce([np.linalg.norm(e[:,a]-e[:,b],axis=1) for a,b in((0,1),(1,2),(2,0))]); z=e[:,:,2].max(1); k=(z>-.035)&(L<.12); F=F[k]; u,i=np.unique(F,return_inverse=True); V,C,F=V[u],C[u],i.reshape(-1,3)
_,a,b=np.unique(np.round(V,5),axis=0,return_index=True,return_inverse=True); V,C=V[a],C[a]; F=b.ravel()[F]; F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,2]!=F[:,0])]; print('KEPT',len(F))
bpy.ops.wm.read_factory_settings(use_empty=True); me=bpy.data.meshes.new('t'); me.from_pydata(V.tolist(),[],F.tolist()); o=bpy.data.objects.new('t',me); bpy.context.scene.collection.objects.link(o)
green=np.clip((C[:,1]-np.maximum(C[:,0],C[:,2]*1.02))*14,0,1); low=V[:,2]<.02; w=np.clip(.25+.75*np.maximum(green,low),0,1)
kd=None; g=o.vertex_groups.new(name='g'); q=np.round(w*8)
for n in range(9):
    s=np.where(q==n)[0]
    if len(s): g.add(s.tolist(),n/8,'REPLACE')
m=o.modifiers.new('d','DECIMATE'); m.ratio=170000/len(F); m.use_collapse_triangulate=True; m.vertex_group='g'; m.vertex_group_factor=1.5
e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); v=np.array([p.co for p in e.vertices]); T=np.array([t.vertices for t in e.loop_triangles]); P=v[T]; M=P.mean(1); print('OUT',len(T))
kd=KDTree(len(V)); [kd.insert(x,i) for i,x in enumerate(V)]; kd.balance(); c=np.array([C[[q[1] for q in kd.find_n(x,24)]].mean(0) for x in M])
np.savez('msm_soft.npz',P=P,c=c); print(v.min(0),v.max(0))
