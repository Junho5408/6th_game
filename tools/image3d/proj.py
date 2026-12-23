# 앞·뒤 원화를 메시 꼭짓점에 투영
import sys,time,numpy as np, cv2
from scipy import ndimage as nd; from scipy.spatial import cKDTree; from scipy.optimize import minimize
from bin import save
t=time.time(); d=np.load('mesh_apose_1.npz'); v,f=d['v'],d['f']
T=v[f].astype('f8'); vol=np.einsum('ij,ij->',T[:,0],np.cross(T[:,1],T[:,2])); print('vol',vol)
if vol<0: f=f[:,::-1].copy()
R=1000 # 월드 1 = R px
def raster(vis,flip):   # 깊이 버퍼 (꼭짓점이 촘촘해 점 찍기로 충분)
    x=v[:,0]*(-1 if flip else 1); z=v[:,2]*(-1 if flip else 1)
    W=1400;H=2000; px=np.clip((x*R+W/2).round().astype(int),0,W-1); py=np.clip((H/2-v[:,1]*R).round().astype(int),0,H-1)
    Z=np.full((H,W),-9.,'f4'); np.maximum.at(Z,(py,px),z.astype('f4')); Zc=nd.grey_closing(Z,(9,9)); return Zc,px,py,z
def art(n):
    a=cv2.imread(n)[:,:,::-1]; bg=a.min(2)>243; l,_=nd.label(bg); e=set(np.unique(np.r_[l[0],l[-1],l[:,0],l[:,-1]]))-{0}; m=~np.isin(l,list(e))
    sz=nd.sum(bg,l,np.arange(l.max()+1)); cx=nd.center_of_mass(bg,l,np.arange(l.max()+1)); m&=~np.isin(l,[j for j in range(1,l.max()+1) if sz[j]>1200 and abs(cx[j][1]-972)>170])
    m=nd.binary_opening(m,iterations=2); inn=nd.binary_erosion(m,iterations=5); i=nd.distance_transform_edt(~inn,return_distances=False,return_indices=True); return a[i[0],i[1]],m
def fit(m,Zc):
    M=Zc>-5; g=cv2.GaussianBlur(M.astype('f4'),(0,0),4); am=cv2.GaussianBlur(m.astype('f4'),(0,0),6); ys,xs=np.mgrid[0:2000:8,0:1400:8]; wx=(xs-700)/R; wy=(1000-ys)/R; G=g[ys,xs]
    def s(p): return nd.map_coordinates(am,[p[3]-wy*p[1]*1e3,p[2]+wx*p[0]*1e3],order=1)
    l,_=nd.label(m); m=l==np.argmax(np.r_[0,np.bincount(l.ravel())[1:]]); Y,X=np.where(m); p0=[(X.max()-X.min())/1277,(Y.max()-Y.min())/1886,(X.max()+X.min())/2,(Y.max()+Y.min())/2-10]; print('p0',p0,m.mean(),M.mean())
    r=minimize(lambda p:((s([p[0],p[1],p[2]*1e3,p[3]*1e3])-G)**2).mean(),[p0[0],p0[1],p0[2]/1e3,p0[3]/1e3],method='Nelder-Mead',options=dict(maxiter=400)); p=r.x; print('fit',p,r.fun,flush=True); return [p[0],p[1],p[2]*1e3,p[3]*1e3]
zl=np.interp(v[:,1],[-.13,-.12,0,.1,.2,.3,.62,.68],[-9,-.055,-.012,.02,.045,.08,.078,.1]); zl=np.where((abs(v[:,0])>.18)&(v[:,1]>.565),np.maximum(zl,.108),zl); hair=(v[:,2]<zl)|(v[:,1]>.8)
fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]); N=np.zeros_like(v)
for k in range(3): np.add.at(N,f[:,k],fn)
N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9
x_,y_,z_=v.T; kind=np.zeros(len(v),int); kind[hair&(v[:,1]<.8)]=1; kind[((abs(x_)-.513)*.57+(.25-y_)*.82>.004)&(abs(x_)>.505)&(y_>.02)]=2; kind[(y_>.8)|((y_>.6)&~hair&((abs(x_)<.13)|(y_>.66)))]=3; kind[(abs(x_)<.1)&(z_>.2)&(y_>.44)]=3; kind[np.hypot(abs(x_)-.092,y_-.881)<.05]=5; kind[(y_<-.73)&(abs(abs(x_)-.115)<.075)&(z_>-.05)&(z_<.4)]=4
def strict(c,kd):
    mx=c.max(1);mn=c.min(1);sat=(mx-mn)/(mx+1);rb=c[:,0]-c[:,2]; hr=(mx>125)&(sat>.07)&(sat<.36)&(rb>12)&(c[:,1]>c[:,2]-2)&(c[:,0]-c[:,1]<34)&(mn<225)
    sk=(c[:,0]>195)&(mn>120); gold=(rb>50)&(mx>110)&(c[:,1]>c[:,2]+12); red=(c[:,0]-c[:,1]>38)&(mx>60)&(sat>.5); dark=mx<72; leafg=(mx<120)&(sat<.35)&(c[:,1]>=c[:,0]-14)
    r=np.zeros(len(c),bool)
    for q,e in ((0,gold|red|dark|(leafg&(abs(v[:,0])>.13)&(v[:,1]<.4))),(1,hr),(2,sk&(sat<.33)),(5,(hr&(mx>140))|red),(3,np.ones(len(c),bool)),(4,dark|gold)): r|=(kd==q)&e
    return r
C=np.zeros((len(v),3)); W=np.zeros(len(v))
for n,fl in [('apose.jpg',False),('back.jpg',True)]:
    a,m=art(n); Zc,px,py,z=raster(None,fl); p=fit(m,Zc); sx=-1 if fl else 1
    u=p[2]+v[:,0]*sx*p[0]*1e3; w=p[3]-v[:,1]*p[1]*1e3
    c=np.stack([nd.map_coordinates(a[...,k].astype('f4'),[w,u],order=1,mode='nearest') for k in range(3)],1)
    see=(z>Zc[py,px]-.012); nz=np.clip(N[:,2]*sx,0,1); inm=nd.map_coordinates(nd.binary_erosion(m,iterations=3).astype('f4'),[w,u],order=1)>.5
    mx=c.max(1);mn=c.min(1);sat=(mx-mn)/(mx+1); bei=(sat<.36)&(mx>105)&(c[:,0]>=c[:,2]-4)
    x,y,zz=v.T; hand=(abs(x)>.47)&(y>.0)&(y<.34); chest=(abs(x)<.13)&(zz>.2)&(y>.44); head=y>.6
    fr=(~hair)&(y>.47)&(y<.56)&(zz>.24); gold=(c[:,0]-c[:,2]>45)&(mx>105)
    bad=~strict(c,kind)|(hair&~bei&(y<.8))|(~hair&bei&~gold&~hand&~chest&~head&(y<.62))|(~hair&(y<.3)&(mn>200)&~hand)
    fh=(y>.58)&(y<.95)&((kind==1)|(kind==5)|(y>.66))&(not fl)&(mn<236); k=see*np.where(fh,1,inm)*(~bad|fr|fh)*np.clip((nz-.12)/.5,0,1)**1.5; PP=globals().setdefault('PP',{}); PP[int(fl)]=(p,k.astype('f4')); C+=c*k[:,None]; W+=k
    # 확인용: 메시 외곽선을 원화에 겹친다
    q=a.copy(); M=(Zc>-5).astype('uint8'); cs,_=cv2.findContours(M,0,2)
    for s in cs: s=s[:,0].astype(float); P=np.stack([p[2]+(s[:,0]-700)*p[0],p[3]-(1000-s[:,1])*p[1]],1); cv2.polylines(q,[P.astype(int)],True,(0,200,0),4)
    cv2.imwrite('ov_%d.jpg'%fl,cv2.resize(q,(794,992))[:,:,::-1])
ok=W>.05; C[ok]/=W[ok,None]
ab,mb=art('back.jpg'); pb=PP[1][0]
def hairmap(X,Y):   # 원화 머리 폭보다 바깥은 안쪽 결을 거울처럼 접어 되풀이한다
    A=np.minimum(.8*Ha(Y),.125); r=np.abs(X); w=np.mod(r,2*A*.85)+0; lo=.15*A; t=np.where(r<A,r,lo+np.abs(np.mod(r-A,2*(A-lo))-(A-lo))); return np.sign(X)*t, np.where(Y>.32,Y,.32+(Y-.32)*.42)
ys=np.linspace(-.12,.80,47); ya=np.where(ys>.32,ys,.32+(ys-.32)*.42); ha=[];hm=[]
for yy,y1 in zip(ys,ya):
    xs=np.linspace(0,.35,120); w=np.full(120,pb[3]-y1*pb[1]*1e3); z2=[]
    for sg in (1,-1):
        cc=np.stack([nd.map_coordinates(ab[...,k].astype('f4'),[w,pb[2]+sg*xs*pb[0]*1e3],order=1) for k in range(3)],1); g_=(cc.max(1)>135)&(cc[:,0]-cc[:,1]<36); b=np.where(~g_)[0]; z2.append(xs[b[b>8][0]] if (b>8).any() else .2)
    ha.append(min(z2)); mm=(kind==1)&(abs(v[:,1]-yy)<.01); hm.append(np.percentile(abs(v[mm,0]),99) if mm.any() else .2)
ha=nd.gaussian_filter1d(nd.minimum_filter1d(np.array(ha),3),1.5); hm=nd.gaussian_filter1d(np.array(hm),1.5); print('ha',ha.round(2)[::4],hm.round(2)[::4])
Ha=lambda y:np.interp(y,ys,ha); Hm=lambda y:np.interp(y,ys,hm)
q=(kind==1)&(v[:,1]<.8); X,Y=hairmap(v[q,0],v[q,1]); n_=np.stack([nd.map_coordinates(ab[...,k].astype('f4'),[pb[3]-Y*pb[1]*1e3,pb[2]-X*pb[0]*1e3],order=1) for k in range(3)],1); o_=ok[q]; al=np.where(o_,np.clip((.72-v[q,1])/.1,0,1)*np.clip((abs(v[q,0])-.6*Ha(v[q,1]))/.03,0,1),1)[:,None]; fl=np.clip((.42-v[q,1])/.2,0,.6)[:,None]*np.clip((abs(v[q,0])-.05)/.06,0,1)[:,None]; n_=n_*(1-fl)+np.array([214,199,182.])*(.93+.07*np.sin(np.arctan2(v[q,0],.35-v[q,2])*95))[:,None]*fl; C[q]=C[q]*(1-al)+n_*al
ok[q]=True
hx,hy,hz=v.T; hd=(kind!=0)&(kind!=2)&(kind!=4)&(hy>.7); neck=(np.hypot(hx,hz-.15)<.062)&(hy<.765)
gr=(C.max(1)-C.min(1)<34)&(C.max(1)<205); fr_=(hz>.19)&(abs(hx)<.09)
F0=PP[0][1]; hd|=(kind==1)&(hy>.58); sd=hd&~neck&~fr_&(F0<.1); st=.94+.06*np.sin(np.arctan2(hx,hz-.14)*70+hy*9)+.03*np.sin(np.arctan2(hx,hz-.14)*173); C[sd]=np.array([216,200,176.])*st[sd,None]; ok[sd]=True; W[sd]=0
nk=(kind==3)&(np.hypot(hx,hz-.15)<.07)&(hy<.765)&(hy>.62)&~ok; C[nk]=(236,208,198); ok[nk]=True
side=(kind==0)&~ok&(abs(v[:,0])<.2)&(v[:,1]>.26)&(v[:,1]<.6)&(v[:,2]<.27); C[side]=(112,27,33); ok[side]=True
# 원화에 안 보이는 곳: 표면을 따라 가장 가까운 칠해진 곳의 색 (덩어리가 달라 못 닿으면 직선거리, 같은 종류끼리만)
from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import dijkstra
E=np.r_[f[:,:2],f[:,1:],f[:,[2,0]]]; E=E[E[:,0]<E[:,1]]; E=E[kind[E[:,0]]==kind[E[:,1]]]; L=np.linalg.norm(v[E[:,0]]-v[E[:,1]],axis=1)+1e-6; n=len(v)
g=coo_matrix((L,(E[:,0],E[:,1])),shape=(n,n)).tocsr()
bd=np.zeros(n,bool); a0,b0=E.T; bd[a0[ok[a0]&~ok[b0]]]=1; bd[b0[ok[b0]&~ok[a0]]]=1
D,_,src=dijkstra(g,directed=False,indices=np.where(bd)[0],return_predecessors=True,min_only=True,limit=.8); print('dij',time.time()-t,flush=True)
far=~ok&(src<0); near=~ok&(src>=0); C[near]=C[src[near]]
for h in range(6):
    q=far&(kind==h); s0=ok&(kind==h)
    if q.any(): _,i=cKDTree(v[s0]).query(v[q],workers=4); C[q]=C[np.where(s0)[0][i]]
# 머리 장식: 잎은 붉게, 술은 금빛
x,y,z=v.T; r=np.hypot(x+.087,y-.881); leaf=(x<-.08)&(y>.79)&(r>.05)&(z<.13)&(x<-.115)|((x<-.075)&(y>.8)&(z<.085)&(r<.09)&(z<.05)); ta=(x<-.13)&(y>.737)&(y<=.815)
C[leaf]=(158,28,34)+(np.clip((r[leaf]-.09)/.06,0,1)*40)[:,None]*np.array([1,.5,.3]); C[ta]=(196,150,82)
S=~ok&~leaf&~ta; dg=np.bincount(E.ravel(),minlength=n)[:,None]
for _ in range(30):
    A=np.stack([np.bincount(a0,C[b0,k],n)+np.bincount(b0,C[a0,k],n) for k in range(3)],1)/np.maximum(dg,1); C[S]=A[S]
gr_=np.zeros(n,bool); print('ok',ok.mean(),far.mean(),time.time()-t)
np.savez('col.npz',kind=kind,N=N.astype('f4'),pure=(W>.05)&~gr_&~leaf&~ta&((kind!=1)|((v[:,1]>.58)&(PP[0][1]>.1))),c=C.astype('f4'),ok=ok,leaf=leaf|ta,hair=hair,k0=PP[0][1],k1=PP[1][1],p0=PP[0][0],p1=PP[1][0],f=f); save('web/tex.bin',v,f,(np.clip(C,0,255)/255)**2.2)
