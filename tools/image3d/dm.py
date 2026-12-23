import numpy as np, fast_simplification as fs, xatlas, time, trimesh
t=time.time(); d=np.load('mesh_apose_1.npz'); v,f=d['v'],d['f'][:,::-1]
m=trimesh.Trimesh(v,f,process=False); from scipy.sparse.csgraph import connected_components; from scipy.sparse import coo_matrix
n,l=connected_components(coo_matrix((np.ones(len(f)*2),(np.r_[f[:,0],f[:,1]],np.r_[f[:,1],f[:,2]])),shape=(len(v),)*2)); c=np.bincount(l); print('parts',n,np.sort(c)[-12:]); f=f[c[l[f[:,0]]]>600]
V,F=fs.simplify(v.astype('f4'),f.astype('i4'),target_count=64000,agg=5); print(len(V),len(F),time.time()-t,flush=True)
vm,F2,uv=xatlas.parametrize(V.astype('f4'),F.astype('u4')); print('uv',len(vm),time.time()-t); np.savez('low.npz',v=V[vm],f=F2,uv=uv,vm=vm)
