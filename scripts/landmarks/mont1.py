# The close-range scan: keep the fountain and its front, drop the square, the backs and the shreds
import bpy,bmesh,sys,json,gzip,numpy as np
src,out,want=sys.argv[sys.argv.index('--')+1:][:3]; want=int(want)
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
obs=[o for o in bpy.context.scene.objects if o.type=='MESH']; V=[];F=[];C=[];n=0
for o in obs:
    me=o.data; me.calc_loop_triangles(); mw=np.array(o.matrix_world); v=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',v); v=v.reshape(-1,3)@mw[:3,:3].T+mw[:3,3]
    t=np.empty(len(me.loop_triangles)*3,int); me.loop_triangles.foreach_get('vertices',t); l=np.empty(len(t),int); me.loop_triangles.foreach_get('loops',l); mi=np.empty(len(me.loop_triangles),int); me.loop_triangles.foreach_get('material_index',mi)
    uv=np.empty(len(me.loops)*2); me.uv_layers.active.data.foreach_get('uv',uv); uv=uv.reshape(-1,2)[l]; c=np.full((len(t),3),.6)
    for k,m in enumerate(me.materials):
        im=next((x.image for x in m.node_tree.nodes if x.type=='TEX_IMAGE' and x.image),None)
        if not im: continue
        w,h=im.size; a=np.empty(w*h*4,np.float32); im.pixels.foreach_get(a); a=a.reshape(h,w,4)[:,:,:3]; s=np.repeat(mi==k,3); q=uv[s]; c[s]=a[(q[:,1]%1*h).astype(int)%h,(q[:,0]%1*w).astype(int)%w]
    vc=np.zeros((len(v),3)); nn=np.zeros(len(v)); np.add.at(vc,t,c); np.add.at(nn,t,1); vc/=np.maximum(nn,1)[:,None]
    V.append(v);F.append(t.reshape(-1,3)+n);C.append(vc);n+=len(v)
V=np.vstack(V);F=np.vstack(F);C=np.vstack(C)
print('BOX',V.min(0),V.max(0)); 
for a in range(3): print('H',a,np.histogram(V[:,a],12))
np.savez(out,V=V.astype('f4'),F=F.astype('i4'),C=C.astype('f4'))
