# Tao ui/anh/linh-vat.png (tung lop trang phuc x tu the, o 40x44), chan chay, icon. Chay: python cong-cu/tao-anh.py
import os, sys, json
sys.path.insert(0, os.path.dirname(__file__))
import marmot as m
from PIL import Image
G=os.path.join(os.path.dirname(__file__),'..'); A=os.path.join(G,'ui','anh')
TT=[('dung',0,0),('dung',1,0),('dung',0,1),('lam',0,0),('lam',1,0),('ngu',0,0),('ngu',1,0),('xong',0,0),('xong',1,0),('om',0,0),('om',1,0)]
# Moi hang 1 lop, moi cot 1 tu the. Thu tu hang phai khop HANG trong ui/js/linh-vat.js
HANG=[('nen','Khong'),('tren','Khong'),('chan','')]+[(ph,n) for ph in('ao','mu') for n in m.TEN]+[('kinh','Work')]+[('tay',n) for n in m.TEN+['Khong']]+[('do',n) for n in m.TEN]
im=Image.new('RGBA',(40*len(TT),44*len(HANG)))
for i,(ph,n) in enumerate(HANG):
    if ph=='chan': continue
    for j,(t,f,nh) in enumerate(TT): im.alpha_composite(m.lop(ph,n,t,f,nh),(j*40,i*44))
# Kiem: chong cac lop phai ra dung hinh ve lien 1 lan
for n in m.TEN+['Khong']:
    for j,(t,f,nh) in enumerate(TT):
        g=Image.new('RGBA',(40,44))
        for ph in('nen','ao','mu','kinh','tay','do','tren'):
            k=(ph,'Khong' if ph in('nen','tren') else n)
            if k in HANG: i=HANG.index(k); g.alpha_composite(im.crop((j*40,i*44,j*40+40,i*44+44)))
        assert g.tobytes()==m.ve(n,t,f,nh).tobytes(),(n,t,f,nh)
for f in range(2):   # 2 khung chan chay, hang cuoi
    l=m.Lop()
    for sg in(-1,1):
        up=2 if (sg<0)==(f==0) else 0
        X=lambda a,b:(m.CX-b,m.CX-a) if sg<0 else (m.CX+1+a,m.CX+1+b)
        for y,a,b in((3,3,8),(4,2,9),(5,2,9)): l.h(y-up+1,*X(a,b),m.P)
        for a in(3,5,7): l.h(6-up,*X(a,a),'#8b6d5b')
    im.alpha_composite(m.ghep(l.vien()),(f*40,44*2))
im.save(os.path.join(A,'linh-vat.png'))
# icon: dau marmot doi mu dau cap tren nen bo goc
s=m.ve('Work','xong').crop((3,6,37,40)); ic=Image.new('RGBA',(40,40)); 
from PIL import ImageDraw
bg=Image.new('RGBA',(1024,1024)); ImageDraw.Draw(bg).rounded_rectangle((40,40,984,984),210,fill=(47,158,110,255))
k=Image.new('RGBA',(1024,1024)); k.alpha_composite(s.resize((34*26,34*26),0),(70,110)); mask=Image.new('L',(1024,1024)); ImageDraw.Draw(mask).rounded_rectangle((40,40,984,984),210,fill=255)
z=Image.new('RGBA',(1024,1024)); z.paste(k,(0,0),mask); bg.alpha_composite(z)
I=os.path.join(G,'src-tauri','icons'); os.makedirs(I,exist_ok=True)
bg.save(I+'/icon.png'); 
for n,w in(('32x32',32),('128x128',128),('128x128@2x',256)): bg.resize((w,w),Image.LANCZOS).save(f'{I}/{n}.png')
bg.save(I+'/icon.ico',sizes=[(16,16),(24,24),(32,32),(48,48),(64,64),(128,128),(256,256)])
