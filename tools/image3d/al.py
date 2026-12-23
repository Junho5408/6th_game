# 얼굴 원화를 전신 원화에 맞춘다 (ECC)
import cv2,numpy as np
a=cv2.imread('apose.jpg');b=cv2.imread('face.jpg'); x0,y0,x1,y1=760,100,1180,640; A=cv2.cvtColor(a[y0:y1,x0:x1],6).astype('f4')
B=cv2.cvtColor(b,6); best=None
for s in np.arange(.24,.42,.01):
    T=cv2.resize(B[560:1180,640:1420],None,fx=s,fy=s,interpolation=cv2.INTER_AREA).astype('f4'); r=cv2.matchTemplate(A,T,cv2.TM_CCOEFF_NORMED); _,m,_,l=cv2.minMaxLoc(r)
    if best is None or m>best[0]: best=(m,s,l)
print(best); m,s,l=best; M=np.float32([[1/s,0,640-(x0+l[0])/s],[0,1/s,560-(y0+l[1])/s]])  # 전신px→얼굴px
np.save('face_M.npy',M); w=cv2.warpAffine(b,M,(a.shape[1],a.shape[0]),flags=cv2.INTER_AREA|cv2.WARP_INVERSE_MAP); cv2.imwrite('al.jpg',np.hstack([a[60:640,700:1240],w[60:640,700:1240],(a[60:640,700:1240]//2+w[60:640,700:1240]//2)]))
