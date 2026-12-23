# TripoSG 를 CPU 로: 그림 → 잠재값(.pt). lat.py 이름 시드 스텝 [토큰]
import sys,types,time,torch
m=types.ModuleType('diso'); m.DiffDMC=object; sys.modules['diso']=m
import diffusers.models.normalization as _n
if not hasattr(_n,'LayerNorm'): _n.LayerNorm=torch.nn.LayerNorm
sys.path.insert(0,'./triposg')
from PIL import Image
from triposg.pipelines.pipeline_triposg import TripoSGPipeline
import triposg.schedulers.scheduling_rectified_flow, triposg.models.autoencoders, triposg.models.transformers
try: import triposg.models.transformers.triposg_transformer, triposg.models.autoencoders.autoencoder_kl_triposg
except ImportError as e: print(e)
torch.set_num_threads(4); t=time.time()
pipe=TripoSGPipeline.from_pretrained('tsg',torch_dtype=torch.bfloat16); print('load',round(time.time()-t),flush=True)
class Done(Exception): pass
for job in sys.argv[1:]:
    n,seed,st,tok=job.split(','); t=time.time()
    def cb(p,i,ts,k):
        print(job,i+1,round(time.time()-t),flush=True)
        if i+1==int(st): torch.save(k['latents'].float(),f'lat_{n}_{seed}.pt'); raise Done
        return k
    try: pipe(image=Image.open(n+'_sq.png'),generator=torch.Generator().manual_seed(int(seed)),num_inference_steps=int(st),num_tokens=int(tok),guidance_scale=7.0,callback_on_step_end=cb)
    except Done: print('saved',job,flush=True)
