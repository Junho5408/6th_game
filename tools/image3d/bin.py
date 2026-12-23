import sys,numpy as np
def save(o,v,f,c=None):
    with open(o,'wb') as w: w.write(np.array([len(v),len(f),0 if c is None else 1],'u4').tobytes()+v.astype('f4').tobytes()+f.astype('u4').tobytes()+(b'' if c is None else c.astype('f4').tobytes()))
if __name__=='__main__': d=np.load(f'mesh_{sys.argv[1]}.npz'); save(f'web/{sys.argv[1]}.bin',d['v'],d['f'])
