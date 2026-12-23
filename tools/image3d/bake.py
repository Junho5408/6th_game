import numpy as np, cv2, time, trimesh; from scipy.spatial import cKDTree; from scipy import ndimage as nd; from PIL import Image
t=time.time(); L=np.load('low.npz'); v,f,uv=L['v'],L['f'].astype(int),L['uv']; H=np.load('col.npz'); hv=np.load('mesh_apose_1.npz')['v']; S=4096
p=uv*S-.5; I=np.full((S,S),-1,'i4')
for i,q in enumerate(np.round(p[f]*16).astype('i4')): cv2.fillConvexPoly(I,q,int(i),cv2.LINE_8,4)
Y,X=np.where(I>=0); T=I[Y,X]; a,b,c=(p[f[T,k]] for k in range(3)); P=np.stack([X,Y],1).astype(float)
den=(b[:,1]-c[:,1])*(a[:,0]-c[:,0])+(c[:,0]-b[:,0])*(a[:,1]-c[:,1]); den[abs(den)<1e-9]=1e-9
w0=((b[:,1]-c[:,1])*(P[:,0]-c[:,0])+(c[:,0]-b[:,0])*(P[:,1]-c[:,1]))/den; w1=((c[:,1]-a[:,1])*(P[:,0]-c[:,0])+(a[:,0]-c[:,0])*(P[:,1]-c[:,1]))/den; w=np.clip(np.stack([w0,w1,1-w0-w1],1),0,1); w/=w.sum(1,keepdims=True)
Q=np.einsum('nk,nkd->nd',w,v[f[T]]).astype('f4'); print('texel',len(Q),time.time()-t,flush=True)
d,i=cKDTree(hv,balanced_tree=False,compact_nodes=False).query(Q,k=3,workers=4,eps=.3); ww=1/(d+3e-4); ww/=ww.sum(1,keepdims=True); print('kd',time.time()-t,flush=True)
g=lambda A:np.einsum('nk,nk...->n...',ww,A[i].astype('f4'))
C=g(H['c']); pure=g(H['pure'].astype('f4')); k0,k1=g(H['k0']),g(H['k1'])
def art(n): return cv2.imread(n)[:,:,::-1]
def samp(A,x,y): return cv2.remap(A,x.astype('f4').reshape(1,-1)[:, :],y.astype('f4').reshape(1,-1),cv2.INTER_CUBIC)[0]
def rs(A,x,y):
    o=np.empty((len(x),3),'f4')
    for s in range(0,len(x),30000): o[s:s+30000]=samp(A,x[s:s+30000],y[s:s+30000])
    return o
A0,B0,Fc=(art(n).astype('f4') for n in('apose.jpg','back.jpg','face.jpg')); M=np.load('face_M.npy'); p0,p1=H['p0'],H['p1']
u=p0[2]+Q[:,0]*p0[0]*1e3; y=p0[3]-Q[:,1]*p0[1]*1e3; c0=rs(A0,u,y); fx=M[0,0]*u+M[0,2]; fy=M[1,1]*y+M[1,2]
hf=np.clip((395-np.where(abs(u-978)<75,50,0)-y)/45,0,1)*np.clip((235-abs(u-978))/25,0,1); cf=rs(cv2.GaussianBlur(Fc,(0,0),1),np.clip(fx,0,2046),np.clip(fy,0,2046)); hf*=cf.min(1)<236; c0=c0*(1-hf[:,None])+cf*hf[:,None]
c1=rs(B0,p1[2]-Q[:,0]*p1[0]*1e3,p1[3]-Q[:,1]*p1[1]*1e3)
D=(c0*k0[:,None]+c1*k1[:,None])/np.maximum(k0+k1,1e-3)[:,None]; m=np.clip((pure-.6)/.35,0,1)*np.clip((k0+k1)/.12,0,1); m*=((k0>.02)&(c0.min(1)<240)|(k0<=.02)&(c1.min(1)<240)|(abs(Q[:,0])<.14)); C=C*(1-m[:,None])+D*m[:,None]
O=np.zeros((S,S,3),'f4'); O[Y,X]=C; mk=np.zeros((S,S),bool); mk[Y,X]=1; j=nd.distance_transform_edt(~mk[::2,::2],return_distances=False,return_indices=True); fillc=O[::2,::2][j[0],j[1]]; O[~mk]=np.repeat(np.repeat(fillc,2,0),2,1)[~mk]
im=Image.fromarray(np.clip(O,0,255).astype('uint8')); im.save('tex.png'); im.save('tex.webp',quality=88); print('bake',time.time()-t)
N=g and None; n=H['N'][cKDTree(hv).query(v)[1]]; n=-n if False else n
np.savez('low2.npz',v=v,f=f,uv=uv,n=n)
with open('web/low.bin','wb') as q: q.write(np.array([len(v),len(f),0],'u4').tobytes()+v.astype('f4').tobytes()+f.astype('u4').tobytes()+n.astype('f4').tobytes()+uv.astype('f4').tobytes())
im.save('web/tex.webp',quality=88)
