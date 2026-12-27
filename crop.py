import os,json,numpy as np
from PIL import Image
from scipy import ndimage as nd
U='/mnt/user-data/uploads/'
def cut(f,T=2500):
    a=np.array(Image.open(U+f).convert('RGBA'));a[a[:,:,3]<24]=0
    lab,n=nd.label(a[:,:,3]>0,np.ones((3,3)))
    objs=[(i+1,s,int((lab[s]==i+1).sum())) for i,s in enumerate(nd.find_objects(lab))]
    big=[dict(ids=[i],b=[s[1].start,s[0].start,s[1].stop,s[0].stop],c=(s[0].start+s[0].stop)/2,x=s[1].start) for i,s,k in objs if k>T]
    for i,s,k in objs:
        if 12<k<=T:
            b=[s[1].start,s[0].start,s[1].stop,s[0].stop]
            d=lambda g:max(g['b'][0]-b[2],b[0]-g['b'][2],0)+max(g['b'][1]-b[3],b[1]-g['b'][3],0)
            g=min(big,key=d)
            if d(g)<70:g['ids'].append(i);g.setdefault('e',[]).append(b)
    rows=[]
    for g in sorted(big,key=lambda g:g['c']):
        if rows and g['c']-rows[-1][-1]['c']<60:rows[-1].append(g)
        else:rows.append([g])
    out=[]
    for r in rows:
        for g in sorted(r,key=lambda g:g['x']):
            bs=[g['b']]+g.get('e',[]);x0,y0=min(b[0] for b in bs),min(b[1] for b in bs);x1,y1=max(b[2] for b in bs),max(b[3] for b in bs)
            c=a[y0:y1,x0:x1].copy();c[~np.isin(lab[y0:y1,x0:x1],g['ids'])]=0
            out.append(Image.fromarray(c))
    print(f,[len(r) for r in rows]);return out
def pad(ims,paths):
    W=max(i.width for i in ims)+8;H=max(i.height for i in ims)+8
    for i,p in zip(ims,paths):
        c=Image.new('RGBA',(W,H));c.paste(i,((W-i.width)//2,H-4-i.height));os.makedirs(os.path.dirname(p),exist_ok=True);c.save(p)
names='idle happy curious thinking working excited confused sad talking success error sleeping'.split()
e=cut('795043.png',9000)[:12]
pad(e,[f'public/mascot/expressions/{n}.png' for n in names])
s=cut('795041.png')[12:];i=0
for n,k in dict(idle=4,talking=3,thinking=4,bounce=4,spin=4,walking=3).items():
    pad(s[i:i+k],[f'public/mascot/animations/{n}/{j}.png' for j in range(k)]);i+=k
print(len(s))
sheet=Image.new('RGBA',(1400,1000),'white');x=y=h=0
import glob
for p in [f'public/mascot/expressions/{n}.png' for n in names]+sorted(glob.glob('public/mascot/animations/*/*.png')):
    im=Image.open(p)
    if x+im.width>1400:x=0;y+=h;h=0
    sheet.alpha_composite(im,(x,y));x+=im.width;h=max(h,im.height)
sheet.save('/home/claude/sheet.png')
