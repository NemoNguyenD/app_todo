# Kiem thu History video voi lich su that trong kho. Chay: python cong-cu/kiem-thu.py [thu muc ra]
import sys,os,base64,random,datetime,urllib.request,uuid; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from thu_chung import *; import sqlite3; from playwright.sync_api import sync_playwright
RA=sys.argv[1] if len(sys.argv)>1 else '/tmp/ra'; os.makedirs(RA,exist_ok=True); ui=giao_dien(); dat=hong=0
def kt(ten,dung,them=''):
    global dat,hong
    if dung: dat+=1
    else: hong+=1; print('HONG:',ten,them)
def goi(c,l,**d):
    r=json.loads(urllib.request.urlopen(urllib.request.Request(f'http://127.0.0.1:{c}/{l}',json.dumps(d).encode())).read())
    if 'loi' in r: raise Exception(r['loi'])
    return r['ok']
class Gia:   # nguoi dung gia: thao tac nhu viec.js, ngay tuy y
    def __init__(s,c,hat=1): s.c=c; s.r=random.Random(hat); s.n=0; s.v={}; s.k=goi(c,'kho_tai')['nhom']
    def ghi(s,ng,loai,v,td): i=str(uuid.uuid4()); s.n+=1; goi(s.c,'kho_ghi',thaoTac=dict(id=i,loai=loai,viecId=v,luc=s.n,ngay=ng,thayDoi=td)); return i
    def tao(s,ng,ten,tt='todo',nhom=None,uu=0): v=str(uuid.uuid4()); s.n+=1; s.v[v]=[tt,None]; g=dict(ten=ten,trang_thai=tt,thu_tu=-s.n,tao_luc=s.n,nhom_id=nhom,uu_tien=uu); s.ghi(ng,'tao',v,[dict(bang='viec',id=v,gia=g)]); return v
    def di(s,ng,v,den):
        cu,tu=s.v[v]; s.n+=1; g=dict(trang_thai=den,thu_tu=-s.n,tu_cot=(tu if cu=='huy' else cu) if den in('done','huy') else None)
        if den=='done': g.update(xong_luc=s.n,ket=0,ly_do='')
        s.v[v]=[den,g['tu_cot']]; return s.ghi(ng,'chuyen',v,[dict(bang='viec',id=v,gia=g)])
    def buoc(s,ng,v,ten,xong=0): b=str(uuid.uuid4()); s.ghi(ng,'buoc',v,[dict(bang='buoc',id=b,gia=dict(viec_id=v,ten=ten,xong=xong,thu_tu=s.n))]); return b
def dung_thu(f,tu,den,loc=None):   # cach tinh doc lap: phat xuoi tu dau, bo cap hoan tac
    d=sqlite3.connect(f); ev=d.execute('select id,ngay,hoan_tac,du_lieu from su_kien order by stt').fetchall(); ht=dict(d.execute('select id,nhom_id from viec').fetchall()); d.close()
    bo={x for i,_,h,_ in ev if h for x in(i,h)}; tt={}; ngx={}
    for i,ng,h,dl in ev:
        if i in bo or ng>den: continue
        for x in json.loads(dl):
            if x['bang']!='viec': continue
            m=x['sau']['trang_thai'] if x['sau'] else None
            if m!=tt.get(x['id']): ngx[x['id']]=ng if m=='done' else None
            tt[x['id']]=m
    return sum(1 for v,m in tt.items() if m=='done' and ngx.get(v) and ngx[v]>=tu and (not loc or ht.get(v)==loc))
with sync_playwright() as pw:
    b=pw.chromium.launch(); loi=[]
    def trang(c,**k):
        g=b.new_page(viewport={'width':1366,'height':768},color_scheme='dark',locale='en-US',**k); g.on('pageerror',lambda e:loi.append(str(e))); g.on('console',lambda m:loi.append(m.text) if m.type=='error' else None)
        g.goto(f'http://127.0.0.1:{ui}/?thu={c}'); cho(g,'document.body.classList.contains("san")'); return g
    hn=datetime.date.today(); N=lambda k:(hn-datetime.timedelta(days=k)).isoformat()
    # 1. Ngau nhien: 400 thao tac / 90 ngay, so voi cach tinh doc lap tren nhieu khoang ngay
    for hat in(1,2,3):
        p,c,f=kho(); u=Gia(c,hat); r=u.r; cuoi=None
        for k in range(400):
            ng=N(90-k*90//400); x=r.random(); ds=[v for v,t in u.v.items()]
            if x<.3 or len(ds)<4: u.tao(ng,f'Việc {k}',r.choice(['todo','todo','backlog','prog','done']),r.choice(u.k)['id'] if r.random()<.8 else None)
            elif x<.8:
                v=r.choice(ds); den=r.choice(['todo','prog','rev','done','done','done','huy','backlog'])
                if den==u.v[v][0]: continue
                cu=list(u.v[v]); i=u.di(ng,v,den)
                if r.random()<.15: goi(c,'kho_hoan_tac',id=i,luc=u.n,ngay=ng); u.v[v]=cu
            elif x<.9: u.buoc(ng,r.choice(ds),'bước',r.randint(0,1))
            else:
                v=r.choice(ds); kt_=u.v[v][0] not in('done','huy'); 
                if kt_: u.ghi(ng,'ket',v,[dict(bang='viec',id=v,gia=dict(ket=r.randint(0,1),ly_do='chờ'))])
        if hat==2:   # xoa 1 nhom, xoa han vai viec
            n=u.k[0]['id']; d=sqlite3.connect(f); vs=[x[0] for x in d.execute('select id from viec where nhom_id=?',(n,))]; d.close(); u.ghi(N(0),'nhom',None,[dict(bang='viec',id=v,gia=dict(nhom_id=None)) for v in vs]+[dict(bang='nhom',id=n,gia=None)])
            for v in[v for v,t in u.v.items() if t[0]=='huy'][:5]: goi(c,'kho_xoa_han',id=v)
        g=trang(c); kh=[(N(r.randint(20,95)),N(r.randint(0,19)),r.choice([None]+[n['id'] for n in u.k[1:]])) for _ in range(12)]+[(N(5),N(5),None),(N(120),N(0),None)]
        kq=g.evaluate('''async(kh)=>{const K=await import('./js/kho.js'),L=await import('./js/lich-su.js'),{Canh}=await import('./js/canh.js'),ra=[];
          const chu={cot:{todo:'a',prog:'b',rev:'c',done:'d'},xong:'x',tong:t=>t,nhom:(a,b)=>a+b,ngay:(a,b)=>a+b,lamBang:'',buoc:(a,b)=>a+'/'+b,rev:'',lam:'',ngayDai:s=>s,ngayNgan:s=>s};
          for(const [tu,den,loc] of kh)for(const giay of[15,60]){const kb=L.dungKichBan(await K.layLichSu(tu),{tu,den,loc});const k=new Canh({kichBan:kb,tuNgay:tu,denNgay:den,tieuDe:'t',doan:[],chu,rong:1920,cao:1080,giay});let bay=0;
            for(let i=0;i<giay*30;i++){k.buoc(1/30);bay=Math.max(bay,[...k.the.values()].filter(v=>v.bay).length)}
            const conBay=[...k.the.values()].filter(v=>v.bay).length;ra.push([k.soXong,[...k.demNgay.values()].reduce((a,b)=>a+b,0),bay,conBay,k.ke===k.lich.length,k.daGop,kb.soThayDoi])}return ra}''',kh)
        for j,(tu,den,loc) in enumerate(kh):
            dung=dung_thu(f,tu,den,loc)
            for q,giay in((kq[j*2],15),(kq[j*2+1],60)): kt(f'so viec xong hat{hat} {tu}..{den} {giay}s',q[0]==dung and q[1]==dung and q[3]==0 and q[4],(dung,q)); kt('toi da ~3 the bay',q[2]<=4,q)
        g.close(); p.kill()
    # 2. Man hinh: lich su dep nhu nguoi dung that
    p,c,f=kho(); u=Gia(c); kn={x['ten']:x['id'] for x in u.k}; W,F,S,H,M,P=[kn[x] for x in('Work','Family','Study','Health','Shopping','Side project')]; T0=hn.replace(day=1); D=lambda k:min(hn,T0+datetime.timedelta(days=k)).isoformat()
    a=u.tao(D(0),'Chuẩn bị slide họp dự án','todo',W,3); a2=u.tao(D(0),'Ôn đề DOP-C02, bộ số 4','todo',S,2); a3=u.tao(D(1),'Mua quà sinh nhật mẹ','todo',M,2); a4=u.tao(D(1),'Chạy bộ 5 km','todo',H,1); a5=u.tao(D(2),'Sửa trang chủ web bánh','todo',P,2); a6=u.tao(D(2),'Đóng học phí cho con','todo',F,3)
    for t in('Gom số liệu','Vẽ biểu đồ','Viết kết luận'): u.buoc(D(2),a,t)
    u.di(D(3),a,'prog'); u.di(D(3),a5,'prog'); u.buoc(D(4),a,'Tập nói',1); u.di(D(5),a4,'done'); u.ghi(D(6),'ket',a5,[dict(bang='viec',id=a5,gia=dict(ket=1,ly_do='chờ ảnh mới'))]); u.di(D(8),a,'rev'); u.di(D(9),a3,'done'); u.di(D(11),a2,'prog'); u.di(D(12),a,'done'); u.di(D(15),a6,'done'); u.ghi(D(17),'ket',a5,[dict(bang='viec',id=a5,gia=dict(ket=0,ly_do=''))]); u.di(D(18),a5,'rev'); x=u.tao(D(19),'Việc bỏ','todo'); u.di(D(20),x,'huy'); u.di(D(22),a5,'done'); u.di(D(25),a2,'done')
    g=trang(c); g.locator('.muc',has_text='History video').click(); cho(g,'!!window.__video'); v=g.evaluate('window.__video'); kt('man thang nay',v['soXong']==6 and '6 done' in g.inner_text('#tinVideo'),v); print(v,'|',g.inner_text('#tinVideo')); g.wait_for_timeout(200); g.screenshot(path=RA+'/v1.png')
    def lam(sel): g.evaluate('window.__video=null'); g.click(sel); cho(g,'!!window.__video')
    lam('[data-gt=year]'); g.evaluate('window.__video=null'); g.select_option('.bangChon select',label='Family'); cho(g,'!!window.__video'); kt('loc nhom',g.evaluate('window.__video.soXong')==1); g.evaluate('window.__video=null'); g.select_option('.bangChon select',value=''); cho(g,'!!window.__video'); lam('[data-gt=month]')
    lam('#an'); g.click('[data-gt=doc]'); g.wait_for_timeout(400); g.screenshot(path=RA+'/v2.png')
    kt('an ten: kich ban khong con chu',g.evaluate('''async()=>{const K=await import('./js/kho.js'),L=await import('./js/lich-su.js');const s=JSON.stringify(L.dungKichBan(await K.layLichSu('2000-01-01'),{tu:'2000-01-01',den:'2099-01-01',an:true}));return !/slide|chờ ảnh|học phí/.test(s)}'''))
    g.click('#chieu'); g.wait_for_timeout(1500); kt('xem thu dang chay',g.inner_text('#chieu')=='Stop'); g.click('#chieu'); kt('dung xem thu',g.inner_text('#chieu')=='Play preview'); lam('#an')
    for hh in('ngang','doc'):
        g.click(f'[data-gt={hh}]'); g.wait_for_timeout(200); g.evaluate('window.__kq=null'); g.click('#xuat'); cho(g,'!!window.__kq',120); kq=g.evaluate('window.__kq'); print(hh,kq); kt('xuat '+hh,kq['dat'] and kq['soXong']==6)
        open(f'{RA}/{hh}.{kq["cach"]["duoi"]}','wb').write(base64.b64decode(g.evaluate('''()=>new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result.split(",")[1]);f.readAsDataURL(new Blob([window.__byte]))})''')))
    g.screenshot(path=RA+'/v3.png'); g.click('[data-gt=custom]'); g.wait_for_timeout(200); i=g.locator('#tuChon input'); i.nth(0).fill('2020-01-01'); i.nth(1).fill('2020-02-01'); g.wait_for_timeout(300); kt('khong co gi thi khoa nut',g.locator('#xuat').is_disabled() and 'Nothing happened' in g.inner_text('#tinVideo')); g.screenshot(path=RA+'/v4.png'); i.nth(0).fill('2020-03-01'); g.wait_for_timeout(200); kt('ngay nguoc','before' in g.inner_text('#tinVideo'))
    g.click('[data-gt=month]'); g.wait_for_timeout(300); g.click('#xuat'); g.wait_for_timeout(500); g.click('#dung'); g.wait_for_timeout(500); kt('dung xuat',not g.locator('#xuat').is_disabled()); g.click('#xuat'); g.wait_for_timeout(400); g.locator('.muc',has_text='Board').click(); g.wait_for_timeout(500); kt('roi man khi dang xuat',g.locator('.cot').count()==4)
    p.kill(); p,c,f=kho(); g=trang(c); g.locator('.muc',has_text='History video').click(); g.wait_for_timeout(400); kt('chua co viec nao',g.locator('#xuat').is_disabled() and not g.locator('#tinVideo.tre').count(),g.inner_text('#tinVideo'))
    kt('khong loi JS',not loi,loi[:3]); b.close(); p.kill()
print(f'DAT {dat}, HONG {hong}'); sys.exit(hong>0)
