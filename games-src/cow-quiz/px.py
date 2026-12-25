import numpy as np,sys
from PIL import Image,ImageEnhance
H=lambda h:[int(h[i:i+2],16) for i in(1,3,5)]
PAL0=np.array([H(h) for h in '#150e10 #21171a #2f2225 #463437 #5c474b #736466 #8f8180 #ada09d #cbbfb9 #e4dbd3 #faf9f5 #3d1c10 #5e2d18 #83401f #b35e37 #cb7a4e #dd9b72 #ecc3a3 #a8805c #c9a682 #d9c2b0 #4c6f94 #8db9e3 #cfe3f6 #7a443c #a9685c #cf9385'.split()],float)
def lab(c):
    c=c/255;c=np.where(c>.04045,((c+.055)/1.055)**2.4,c/12.92);x=c@np.array([[.4124,.2126,.0193],[.3576,.7152,.1192],[.1805,.0722,.9505]])/np.array([.9505,1,1.089]);f=np.cbrt(x);return np.stack([116*f[...,1]-16,500*(f[...,0]-f[...,1]),200*(f[...,1]-f[...,2])],-1)
B=(np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])+.5)/16-.5
TINT={'highland':(1.06,.84,.60)}
NEU='#150e10 #21171a #2f2225 #463437 #5c474b #736466 #8f8180 #ada09d #cbbfb9 #e4dbd3 #faf9f5'
ORA='#3d1c10 #5e2d18 #83401f #b35e37 #cb7a4e #dd9b72 #ecc3a3';BLU='#4c6f94 #8db9e3 #cfe3f6';HRN='#a8805c #c9a682 #e3cba8'
SETS=dict(hereford=NEU+' '+ORA+' #b9705f #d99a8a '+BLU,longhorn=NEU+' '+ORA+' #b9705f #d99a8a '+BLU,jersey='#150e10 #21171a #33221c #4d3326 #6b4933 #8c6243 #aa7d55 #c39a70 #d6b78f #e8d3b5 #f5eadb #faf9f5 '+BLU)
CH=dict(hereford=1.55,longhorn=1.5,jersey=1.35)
def px(src,out,w,gain=1.0,dith=6):
    im=Image.open(src).convert('RGBA');h=round(im.height*w/im.width)
    a=np.asarray(im,float);a[...,:3]*=a[...,3:]/255;im=Image.fromarray(a.astype('uint8'),'RGBA').resize((w,h),Image.BOX);a=np.asarray(im,float);al=a[...,3];rgb=a[...,:3]/np.maximum(al[...,None],1)*255
    rgb=np.clip(rgb*np.array(TINT.get(src.split('/')[-1][:-4],(1,1,1))),0,255);name=src.split('/')[-1][:-4];PAL=np.array([H(h) for h in SETS[name].split()],float) if name in SETS else PAL0;L=lab(rgb);c=CH.get(name,1);col=(L[...,1]>5)|(L[...,2]>14);L[...,1:]*=np.where(col,c,1)[...,None];y,x=np.mgrid[:h,:w];L[...,0]+=B[y%4,x%4]*dith;P=lab(PAL)
    d=((L[:,:,None]-P)**2*np.array([1,1.0,1.0])).sum(-1);blue=(PAL[:,2]-PAL[:,0]>20)[None,None];isb=((rgb[...,2]-rgb[...,0])>38)[...,None];d=d+np.where(blue!=isb,1e6,0);i=d.argmin(-1);o=np.zeros((h,w),'uint8');o=i+1;o[al<128]=0
    q=Image.fromarray(o.astype('uint8'),'P');q.putpalette([0,0,0]+PAL.astype(int).ravel().tolist());q.save(out,transparency=0,optimize=False);return q
if __name__=='__main__':
    for n in sys.argv[2:]:px(f'/tmp/r/f/{n}.png',f'/tmp/r/p-{n}.png',int(sys.argv[1]))
