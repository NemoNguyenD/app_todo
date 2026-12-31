# Doi chieu am lich tung ngay 2000-2099 voi cach tinh doc lap bang thu vien thien van ephem. Can: node, pip install ephem
import subprocess,json,os,datetime as D,math,ephem
G=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','ui','js','am-lich.js')
js=json.loads(subprocess.run(['node','--input-type=module','-e',f'''import {{amLich}} from {json.dumps('file://'+os.path.abspath(G))};const o={{}};for(let t=Date.UTC(2000,0,1);t<Date.UTC(2100,0,1);t+=864e5){{const s=new Date(t).toISOString().slice(0,10),a=amLich(s);o[s]=[a.ngay,a.thang,a.nhuan?1:0,a.nam]}}console.log(JSON.stringify(o))'''],capture_output=True,text=True,check=True).stdout)
VN=D.timedelta(hours=7); ngay=lambda e:(e.datetime()+VN).date()
def kinh(d): # kinh do Mat Troi luc 0 gio VN ngay d
    s=ephem.Sun(); t=ephem.Date(D.datetime.combine(d,D.time())-VN); s.compute(t,epoch=t); return math.degrees(ephem.Ecliptic(ephem.Equatorial(s.ra if False else s.g_ra,s.g_dec,epoch=t)).lon)%360
non=[]; t=ephem.Date('1998/10/1')
while t<ephem.Date('2101/3/1'): t=ephem.next_new_moon(t); non.append(ngay(t)); t=ephem.Date(t+1)
cung=[int(kinh(d)//30) for d in non]
co=lambda i:cung[i]!=cung[i+1]; dong=lambda i:cung[i]==8 and cung[i+1]==9   # thang co trung khi; thang chua Dong chi (270 do)
dc=[i for i in range(len(non)-1) if (cung[i]<=8 and cung[i]>=7 and cung[i+1]>=9)]
py={}
for a,b in zip(dc,dc[1:]):
    n=non[b].year; nh=next((i for i in range(a+1,b) if not co(i)),None) if b-a==13 else None; t=11; nam=n-1
    for i in range(a,b):
        if i>a and i!=nh: t=t%12+1; nam=n if t==1 else nam
        d=non[i]
        while d<non[i+1]: py[d.isoformat()]=[(d-non[i]).days+1,t,int(i==nh),nam]; d+=D.timedelta(1)
sai=[(k,js[k],py.get(k)) for k in js if js[k]!=py.get(k)]
print(f'{len(js)} ngay, sai {len(sai)}',sai[:5])
tet={2000:'02-05',2007:'02-17',2024:'02-10',2025:'01-29',2026:'02-17',2027:'02-06',2030:'02-02'}  # mung 1 Tet da biet; 2007 va 2030 lech lich Trung Quoc
print('Tet',all(js[f'{y}-{d}']==[1,1,0,y] for y,d in tet.items())); import sys; sys.exit(bool(sai))
