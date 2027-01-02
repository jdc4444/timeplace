
import bpy,sys,json,gzip,numpy as np
src,out=sys.argv[sys.argv.index('--')+1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
V=[];F=[];n=0
for o in [o for o in bpy.context.scene.objects if o.type=='MESH']:
    m=np.array(o.matrix_world); me=o.data; me.calc_loop_triangles(); v=np.array([p.co for p in me.vertices])@m[:3,:3].T+m[:3,3]; V.append(v); F.append(np.array([t.vertices for t in me.loop_triangles])+n); n+=len(v)
V=np.concatenate(V);F=np.concatenate(F)
_,i,j=np.unique(np.round(V,3),axis=0,return_index=True,return_inverse=True); V=V[i];F=j.ravel()[F]
F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,2]!=F[:,0])]
T=V[F]; N=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]); N/=np.linalg.norm(N,axis=1)[:,None]+1e-12; c=T.mean(1)
print('IN',len(F)); F=F[~((abs(N[:,2])<.03)&(N[:,1]>.5)|(N[:,2]<-.95))]; print('FRONT',len(F))
me=bpy.data.meshes.new('a'); me.from_pydata(V.tolist(),[],F.tolist()); me.validate(); o=bpy.data.objects.new('a',me); bpy.context.collection.objects.link(o)
g=o.vertex_groups.new(name='g'); w=1-np.clip((V[:,2]-38)/16,0,1)*.93
for k in range(21):
    q=np.where(np.round(w*20)==k)[0]
    if len(q): g.add(q.tolist(),k/20,'REPLACE')
m=o.modifiers.new('d','DECIMATE'); m.ratio=95000/len(F); m.vertex_group='g'; m.vertex_group_factor=2.5; m.use_collapse_triangulate=True
e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); v=np.array([p.co for p in e.vertices]); t=np.array([t.vertices for t in e.loop_triangles])
ed=np.sort(np.concatenate([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]]),axis=1); print('OUT',len(t),'high',int((v[t].mean(1)[:,2]>45).sum()),np.unique(np.unique(ed,axis=0,return_counts=True)[1],return_counts=True),v.min(0),v.max(0))
gzip.open(out,'wt').write(json.dumps([[*(round(float(x),3) for x in v[q].ravel()),'#e6e6e6'] for q in t]))
