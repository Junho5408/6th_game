# 잠재값 → 메시. 성긴 격자에서 표면 근처만 두 배씩 촘촘하게.  dec.py 이름_시드 깊이(8/9/10)
import sys,types,time,torch,numpy as np
m=types.ModuleType('diso'); m.DiffDMC=object; sys.modules['diso']=m
import diffusers.models.normalization as _n
if not hasattr(_n,'LayerNorm'): _n.LayerNorm=torch.nn.LayerNorm
sys.path.insert(0,'./triposg')
from triposg.models.autoencoders.autoencoder_kl_triposg import TripoSGVAEModel
from scipy import ndimage as nd; from skimage import measure; import trimesh
name,D=sys.argv[1],int(sys.argv[2]); t=time.time(); B=1.005
vae=TripoSGVAEModel.from_pretrained('tsg/vae',torch_dtype=torch.float32).eval()
z=torch.load(f'lat_{name}.pt').float()
dec=vae.decoder
torch.set_grad_enabled(False)
h=vae.post_quant(z)
for bl in dec.blocks[:-1]: h=bl(h)
import copy; blk=dec.blocks[-1].bfloat16(); pq=dec.proj_query.bfloat16(); hb=h.bfloat16()
def q(p):
    o=[]
    for i in range(0,len(p),20000):
        x=vae.embedder(torch.from_numpy(p[i:i+20000].astype('f4'))[None]); y=blk(pq(x.bfloat16()),encoder_hidden_states=hb)
        o.append(-dec.proj_out(dec.norm_out(y.float()))[0,:,0].numpy())
    return np.concatenate(o)
n=2**6+1; g=np.linspace(-B,B,n); G=q(np.stack(np.meshgrid(g,g,g,indexing='ij'),-1).reshape(-1,3)).reshape(n,n,n); print('64',round(time.time()-t),G.min(),G.max(),flush=True)
for d in range(7,D+1):
    s=G>0; near=nd.binary_dilation(s,iterations=1)&~nd.binary_erosion(s,iterations=1)
    m=2**d+1; H=nd.zoom(G,m/n,order=1,grid_mode=False) if False else None
    i=np.arange(m)/2; a=np.floor(i).astype(int); b=np.ceil(i).astype(int)
    H=(G[a]+G[b])/2; H=(H[:,a]+H[:,b])/2; H=(H[:,:,a]+H[:,:,b])/2
    c=np.argwhere(near); M=np.zeros((m,)*3,bool)
    for o in np.ndindex(3,3,3):
        k=np.clip(c*2+np.array(o)-1,0,m-1); M[k[:,0],k[:,1],k[:,2]]=True
    k=np.argwhere(M); H[M]=q(k/(m-1)*2*B-B); G,n=H.astype('f4'),m; print(2**d,len(k),round(time.time()-t),flush=True)
v,f,_,_=measure.marching_cubes(G,0); v=v/(n-1)*2*B-B
me=trimesh.Trimesh(v,f[:,::-1],process=False); 0
np.savez(f'mesh_{name}.npz',v=v.astype('f4'),f=f[:,::-1].astype('i4')); print('mesh',len(v),len(f),v.min(0),v.max(0),round(time.time()-t))
