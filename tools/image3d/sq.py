from PIL import Image
import numpy as np
for n in ['apose','face']:
    i=Image.open(n+'.png'); a=np.asarray(i)[...,3]>40; ys,xs=np.where(a); c=i.crop((xs.min(),ys.min(),xs.max()+1,ys.max()+1))
    s=int(max(c.size)/.9); o=Image.new('RGBA',(s,s),(255,)*4); o.alpha_composite(c,((s-c.width)//2,(s-c.height)//2)); o.convert('RGB').resize((1024,1024),3).save(n+'_sq.png'); print(n,(xs.min(),ys.min(),xs.max(),ys.max()),s)
