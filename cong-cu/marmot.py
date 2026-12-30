# Linh vat pixel: soc dat marmot, tu ve. 1 nhan vat + 6 trang phuc, khung 40x44.
from PIL import Image
W,H,CX=40,44,18   # truc doi xung giua cot 18 va 19
K='#33231f'; F='#e8c288'; L='#f6dfb0'; D='#c6965a'; C='#fdf0d2'; G='#75604f'; GD='#54443a'; P='#5d463a'; E='#231819'; B='#f2a07e'; W_='#ffffff'
rgb=lambda h: tuple(int(h[i:i+2],16) for i in(1,3,5))+(255,)
class Lop:
    def __init__(s): s.p={}
    def h(s,y,a,b,c):
        for x in range(a,b+1): s.p[(x,y)]=c
    def r(s,x,y,w,h,c):
        for j in range(h): s.h(y+j,x,x+w-1,c)
    def m(s,y,a,b,c): s.h(y,CX-b,CX-a,c); s.h(y,CX+1+a,CX+1+b,c)
    def d(s,x,y,c): s.p[(x,y)]=c
    def map(s,x,y,rows,pal):
        for j,r in enumerate(rows):
            for i,ch in enumerate(r):
                if ch in pal: s.p[(x+i,y+j)]=pal[ch]
    def vien(s,c=K):
        o={}
        for (x,y) in s.p:
            for dx,dy in((1,0),(-1,0),(0,1),(0,-1)):
                if (x+dx,y+dy) not in s.p: o[(x+dx,y+dy)]=c
        s.p={**o,**s.p}; return s
def ghep(*lop):
    im=Image.new('RGBA',(W,H))
    for l in lop:
        for (x,y),c in l.p.items():
            if 0<=x<W and 0<=y<H: im.putpixel((x,y),rgb(c))
    return im
Y0=9
RONG=[5,7,8,8,9,9,9,10,10,10,10,9, 10,11,11,12,12,12,13,13,13,13,13,13,12,12,11,9]  # dau lien than, bung phinh
def than(dy,mat):
    l=Lop(); y=Y0+dy
    for j in range(4): l.m(y+1+j,(8,8,8,9)[j],(9,10,10,10)[j],G)          # tai nho sat dau
    l.m(y+2,9,9,GD); l.m(y+3,9,9,GD)
    for j,b in enumerate(RONG):
        l.m(y+j,0,b,F); 
        if j>6: l.h(y+j,CX+b,CX+1+b,D); l.h(y+j,CX-b,CX-b+1,L)
    # chom dau + song mui nau xam
    for j,b in enumerate([5,7,8,8,3,2]): l.m(y+j,0,b,G)
    l.m(y,0,3,'#8c7461'); l.m(y+1,1,4,'#8c7461')
    # vung mat + ma + mom kem
    l.m(y+4,4,9,L); l.m(y+5,3,9,C); l.m(y+6,3,9,C)
    for j,(a,b) in enumerate([(3,9),(3,10),(3,10),(3,10),(3,9)]): l.m(y+7+j,a,b,C if j<4 else L)
    for j,b in enumerate([3,5,5,5,4]): l.m(y+7+j,0,b,C)
    # mui to
    l.m(y+5,0,1,E); l.m(y+6,0,2,E); l.m(y+7,0,1,E); l.h(y+5,CX-1,CX,'#8a7074')
    # mat
    if mat=='mo':
        l.m(y+4,5,6,E); l.m(y+8,5,6,E)
        for j in(5,6,7): l.m(y+j,4,7,E)
        for x in(CX-6,CX+6): l.d(x,y+5,W_); l.d(x,y+6,W_); l.d(x+1,y+5,W_)
        for x in(CX-5,CX+7): l.d(x,y+7,'#8a5a55')
    elif mat=='nhay': l.m(y+7,4,7,E)
    elif mat=='vui': l.m(y+5,5,7,E); l.m(y+6,4,5,E); l.m(y+6,7,8,E)
    else: l.m(y+7,5,7,E); l.m(y+6,4,4,E); l.m(y+6,8,8,E)
    l.m(y+9,7,9,B); l.m(y+8,8,9,B)
    # mieng + 2 rang cua
    l.m(y+8,0,0,E)
    if mat=='ngu': l.m(y+9,0,1,E)
    elif mat=='vui': l.m(y+9,0,2,E); l.m(y+10,0,1,'#d8606a'); l.m(y+9,0,0,W_); l.m(y+11,0,1,E); l.m(y+10,2,2,E)
    else: l.m(y+9,1,2,E); l.m(y+9,0,0,W_); l.m(y+10,0,0,W_); l.m(y+10,1,1,E); l.m(y+11,0,0,D)
    # bung sang + vai soi long
    for j,b in enumerate([5,7,8,8,8,8,8,8,7,6]): l.m(y+17+j,0,b,L)
    for x,k in((CX-4,24),(CX-3,25),(CX+5,24),(CX+4,25),(CX-1,25),(CX+2,24)): l.d(x,y+k,D)
    return l
def duoi(f=0):
    l=Lop()
    for j,(a,b) in enumerate([(33,36),(32,38),(32,38),(31,38),(30,37),(30,35)]): l.h(31+j-f,a,b,D if j<2 else G if j<4 else GD)
    l.h(32-f,34,36,F); return l.vien()
def chan():
    l=Lop()
    l.m(36,3,8,P); l.m(37,2,9,P); l.m(38,2,9,P)
    for a in(3,5,7): l.m(38,a,a,'#8b6d5b')
    return l.vien()
def tay(kieu,ao,ao2,dy=0):
    l=Lop(); y=dy
    if kieu=='bung':     # tay ngan buong truoc bung nhu anh mau
        for j,(a,b) in enumerate([(10,12),(9,12),(8,12),(7,11),(6,10)]): l.m(23+j+y,a,b,ao)
        l.m(27+y,6,7,ao2); l.m(28+y,5,8,P); l.m(29+y,5,7,P); l.m(30+y,5,5,P); l.m(30+y,7,7,P)
    elif kieu=='gio':
        for sg in(-1,1):
            f=lambda a,b,yy,c: l.h(yy+y,*( (CX-b,CX-a) if sg<0 else (CX+1+a,CX+1+b) ),c)
            for yy in(13,14,15): f(13,15,yy,P)
            for yy in(16,17,18,19): f(13,15,yy,ao)
            f(12,15,20,ao); f(11,14,21,ao); f(11,14,22,ao); f(11,13,23,ao); f(15,15,18,ao2); f(15,15,19,ao2)
    elif kieu=='go':
        for j,(a,b) in enumerate([(10,12),(9,12),(8,11),(6,10)]): l.m(23+j+y,a,b,ao)
        l.m(27+y,5,8,P); l.m(28+y,5,7,P)
    return l.vien()
TEN=['Work','Family','Study','Health','Shopping','Side project']
def bo(ten,dy=0):
    ao=Lop(); mu=Lop(); do=Lop(); ki=Lop(); y=Y0+dy; t,t2=F,D
    def ao_day(c,c2,tu,den):    # ao om theo bung, phan duoi ho bung
        for j in range(tu,den+1):
            b=RONG[j]; ao.m(y+j,0,b,c); ao.h(y+j,CX+b,CX+1+b,c2)
        ao.m(y+den,0,RONG[den],c2)
    if ten=='Work':
        t,t2='#3f7fd6','#2a5aa3'; ao_day(t,t2,13,23)
        for j in range(5): ao.m(y+13+j,0,max(0,5-j),W_)
        ao.m(y+13,0,0,'#e0483e'); ao.m(y+14,0,1,'#e0483e')
        for j in range(15,20): ao.m(y+j,0,0,'#e0483e' if j<18 else '#b8342c')
        ao.m(y+21,0,0,t2); ao.d(CX+1,y+21,'#f2c14e')
        for x0 in(CX-8,CX+4):
            ki.h(y+3,x0,x0+4,'#2456a0'); ki.h(y+9,x0,x0+4,'#2456a0')
            for j in range(4,9): ki.d(x0-1,y+j,'#2456a0'); ki.d(x0+5,y+j,'#2456a0')
        ki.h(y+5,CX-2,CX+2+1,'#2456a0')
        do.r(1,32,9,7,'#8a5a33'); do.r(1,32,9,1,'#a9713f'); do.r(4,34,3,2,'#f2c14e'); do.h(30,3,7,'#5f3c20'); do.d(3,31,'#5f3c20'); do.d(7,31,'#5f3c20')
    if ten=='Family':
        t,t2=F,D
        for j in range(13,26): ao.m(y+j,0,5 if j<17 else 9,'#ee6352')
        ao.m(y+13,5,6,'#ee6352'); ao.m(y+25,0,9,'#c94a3c')
        for j in(20,21,22): ao.m(y+j,0,4,'#c94a3c')
        ao.m(y+20,0,4,'#ffd9a0'); ao.m(y+17,10,12,'#c94a3c')
        for j,b in enumerate([5,7,8,8,7]): mu.m(y-7+j,0,b,W_)
        for j in range(-6,-3): mu.m(y+j,7,7,'#dfe3ee')
        mu.m(y-4,2,2,'#dfe3ee'); mu.m(y-3,2,2,'#dfe3ee'); mu.m(y-2,0,7,'#ee6352'); mu.m(y-1,0,7,'#ee6352')
        do.r(4,27,2,11,'#b9793f'); do.r(3,21,4,6,'#d59a5a'); do.r(4,22,2,3,'#b9793f')
    if ten=='Study':
        t,t2='#7a5bd0','#5b40a6'; ao_day(t,t2,13,25)
        for j in range(5): ao.m(y+13+j,0,4-j,W_)
        for j in range(6): ao.m(y+13+j,max(0,5-j),max(0,5-j),'#f2c14e')
        for j in range(18,26): ao.m(y+j,0,0,'#f2c14e')
        for j,b in enumerate([2,7,11,7,2]): mu.m(y-5+j,0,b,'#6a4fc0' if j<3 else '#4b3591')
        for j in(-2,-1,0): mu.m(y+j,0,7,'#3a2875')
        mu.h(y-3,CX+1,CX+11,'#f2c14e')
        for j in range(4): mu.d(CX+11,y-3+j,'#f2c14e')
        mu.r(CX+10,y+1,3,3,'#f2c14e')
        do.r(0,31,10,8,'#e25d5d'); do.r(1,37,9,1,'#f6efe0'); do.r(2,33,6,1,'#ffd98a'); do.r(2,35,4,1,'#ffd98a')
    if ten=='Health':
        t,t2='#3fae6a','#2c8450'; ao_day(t,t2,14,23)
        for j in range(12,16): ao.m(y+j,0,4,L); ao.m(y+j,5,7,t)
        ao.m(y+16,0,4,L); ao.m(y+17,0,3,L)
        for j in range(18,23): ao.m(y+j,9,9,'#d6f5df')
        mu.m(y+1,0,7,'#6fd394'); mu.m(y+2,0,8,'#3fae6a'); mu.r(CX+10,y+2,3,2,'#3fae6a'); mu.r(CX+12,y+4,2,3,'#2c8450')
        do.r(0,31,3,8,'#4b5563'); do.r(8,31,3,8,'#4b5563'); do.r(3,34,5,2,'#aab4c2'); do.r(0,31,1,8,'#758094'); do.r(8,31,1,8,'#758094')
        t,t2=F,D
    if ten=='Shopping':
        t,t2=F,D
        ao.m(y+12,0,10,'#e8619a'); ao.m(y+13,0,10,'#e8619a'); ao.m(y+14,0,8,'#c9477f')
        for a in(2,3,7,8): ao.m(y+12,a,a,'#ffb3d1'); ao.m(y+13,a,a,'#ffb3d1')
        ao.r(CX+4,y+14,4,8,'#e8619a'); ao.r(CX+4,y+17,4,1,'#ffb3d1'); ao.r(CX+4,y+20,4,1,'#ffb3d1'); ao.d(CX+4,y+22,'#e8619a'); ao.d(CX+6,y+22,'#e8619a')
        for j,(a,b) in enumerate([(4,3),(8,6),(10,7),(10,8)]): mu.h(y-3+j,CX-a,CX+1+b,'#e8619a')
        mu.h(y-3,CX-3,CX,'#ff8fbd'); mu.h(y-2,CX-7,CX-2,'#ff8fbd'); mu.d(CX,y-4,'#b83f74'); mu.d(CX+1,y-4,'#b83f74'); mu.h(y+1,CX-9,CX+8,'#b83f74')
        do.r(0,30,10,9,'#ffd166'); do.r(0,30,10,1,'#ffe5a3'); do.r(8,31,2,8,'#e3ae3c'); do.map(2,32,['.a.a.','aaaaa','aaaaa','.aaa.','..a..'],{'a':'#e8619a'}); do.h(27,3,6,'#8a5a33')
        for q in(28,29): do.d(2,q,'#8a5a33'); do.d(7,q,'#8a5a33')
    if ten=='Side project':
        t,t2=F,D
        for j in range(17,26): ao.m(y+j,0,RONG[j] if j>19 else 7,'#4a78b0')
        for j in range(20,26): ao.h(y+j,CX+RONG[j],CX+1+RONG[j],'#365d8c')
        for j in range(12,17): ao.m(y+j,6,7,'#4a78b0')
        ao.m(y+17,6,7,'#ffd45c'); 
        for j in(20,21,22): ao.m(y+j,0,3,'#39608f')
        ao.m(y+20,0,3,'#6f9bd0')
        for j,b in enumerate([3,6,8,9]): mu.m(y-4+j,0,b,'#f5b52e')
        for j in range(4): mu.m(y-4+j,0,1,'#ffd97a')
        mu.h(y-3,CX-5,CX-3,'#ffd97a'); mu.h(y-2,CX-7,CX-5,'#ffd97a'); mu.m(y,0,11,'#d98f14')
        do.map(1,22,['aa..aa','aa..aa','aaaaaa','.aaaa.']+['..bb..']*10+['.aaaa.'],{'a':'#c3ccd8','b':'#8e9aab'})
    return t,t2,ao,(mu if ten=='Health' else mu.vien()),do.vien(),ki
MAT={'dung':'mo','lam':'mo','ngu':'ngu','xong':'vui','be':'vui','om':'vui'}
def ve(ten,tu='dung',f=0,nhay=0):
    dy=f+(4 if tu=='om' else 1 if tu=='ngu' else 0)
    t,t2,ao,mu,do,ki=bo(ten,dy); mat=MAT[tu]
    if nhay and mat=='mo': mat='nhay'
    th=than(dy,mat).vien(); dau=[th,ao,mu,ki]
    if tu=='om':
        p=Lop(); p.m(26+f,8,12,P); p.m(27+f,8,12,P)
        for a in(8,10,12): p.m(28+f,a,a,P)
        im=ghep(*dau); im.paste((0,0,0,0),(0,29,W,H)); im.alpha_composite(ghep(p.vien())); return im
    if tu in('xong','be'): return ghep(duoi(f),chan(),*dau,tay('gio',t,t2,dy))
    if tu=='lam':
        lap=Lop(); lap.r(8,29,22,8,'#c3ccd8'); lap.r(8,29,22,1,'#e6ebf2'); lap.r(17,32,4,2,'#8e9aab'); lap.r(6,37,26,2,'#8e9aab')
        return ghep(duoi(f),*dau,tay('go',t,t2,dy),lap.vien())
    if tu=='ngu':
        z=Lop(); z.map(33,3,['aaaa','..a.','.a..','aaaa'],{'a':'#8fa3c7'}); z.map(31,9,['aaa','.a.','aaa'],{'a':'#8fa3c7'})
        return ghep(duoi(f),chan(),*dau,tay('bung',t,t2,dy),z)
    return ghep(duoi(f),chan(),*dau,tay('bung',t,t2,dy),do)
def lop(phan,ten,tu,f=0,nhay=0):
    """1 lop cua linh vat: nen (than, duoi, chan), ao, mu, kinh, tay, do, tren. Chong dung thu tu nay = ve()."""
    dy=f+(4 if tu=='om' else 1 if tu=='ngu' else 0); t,t2,ao,mu,do,ki=bo(ten,dy); mat=MAT[tu]
    if nhay and mat=='mo': mat='nhay'
    r=Lop()
    if phan=='nen': im=ghep(duoi(f) if tu!='om' else r,chan() if tu not in('lam','om') else r,than(dy,mat).vien())
    elif phan in('ao','mu','kinh'): im=ghep({'ao':ao,'mu':mu,'kinh':ki}[phan])
    elif phan=='tay': im=ghep(r if tu=='om' else tay({'xong':'gio','lam':'go'}.get(tu,'bung'),t,t2,dy))
    elif phan=='do': im=ghep(do if tu=='dung' else r)
    else:
        l=Lop()
        if tu=='om':
            l.m(26+f,8,12,P); l.m(27+f,8,12,P)
            for a in(8,10,12): l.m(28+f,a,a,P)
            l.vien()
        if tu=='lam': l.r(8,29,22,8,'#c3ccd8'); l.r(8,29,22,1,'#e6ebf2'); l.r(17,32,4,2,'#8e9aab'); l.r(6,37,26,2,'#8e9aab'); l.vien()
        if tu=='ngu': l.map(33,3,['aaaa','..a.','.a..','aaaa'],{'a':'#8fa3c7'}); l.map(31,9,['aaa','.a.','aaa'],{'a':'#8fa3c7'})
        im=ghep(l)
    if tu=='om' and phan!='tren': im.paste((0,0,0,0),(0,29,W,H))
    return im
if __name__=='__main__':
    s=6; sh=Image.new('RGBA',(W*s*6,H*s*4),(38,40,48,255))
    for i,n in enumerate(TEN):
        for j,tu in enumerate(['dung','lam','xong','ngu']): sh.alpha_composite(ve(n,tu).resize((W*s,H*s),0),(i*W*s,j*H*s))
    sh.save('mm.png')
