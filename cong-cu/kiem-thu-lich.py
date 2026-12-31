# Kiem thu man Lich: giao dien that + kho that. Chay: python cong-cu/kiem-thu-lich.py [thu muc anh]
import sys,os,datetime as D,calendar; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from thu_chung import *; import sqlite3; from playwright.sync_api import sync_playwright
RA=sys.argv[1] if len(sys.argv)>1 else '/tmp/ra'; os.makedirs(RA,exist_ok=True)
ui=giao_dien(); p,c,f=kho(); dat=hong=0
def kt(ten,dung,them=''):
    global dat,hong
    if dung: dat+=1
    else: hong+=1; print('HONG:',ten,them)
def q(sql,*a):
    d=sqlite3.connect(f,timeout=5); r=d.execute(sql,a).fetchall(); d.commit(); d.close(); return r
nay=D.date(2027,1,11); I=lambda d:d.isoformat()   # dong ho trang dat o 11/1/2027 10:00
with sync_playwright() as pw:
    b=pw.chromium.launch(); x=b.new_context(viewport={'width':1366,'height':800},color_scheme='dark',locale='en-US',timezone_id='Asia/Ho_Chi_Minh'); g=x.new_page(); loi=[]
    g.clock.install(time=D.datetime(2027,1,11,3,0,tzinfo=D.timezone.utc)); g.on('pageerror',lambda e:loi.append(str(e))); g.on('console',lambda m:loi.append(m.text) if m.type=='error' else None)
    def N(ms=120): g.clock.run_for(ms); g.wait_for_timeout(40)
    def mo(): g.goto(f'http://127.0.0.1:{ui}/?thu={c}'); cho(g,'document.body.classList.contains("san")'); g.locator('.muc',has_text='Calendar').or_(g.locator('.muc',has_text='Lịch').first).first.click(); N()
    bam=lambda d:g.locator(f'.oNgay[data-ngay="{I(d)}"] .so').click(position={'x':45,'y':8}); o=lambda d:g.locator(f'.oNgay[data-ngay="{I(d)}"]'); V=lambda d:g.eval_on_selector_all(f'.oNgay[data-ngay="{I(d)}"] .vn','e=>e.map(x=>x.textContent)'); bao=lambda:g.inner_text('#bao span'); han=lambda t:q('select han,nhac from viec where ten=?',t)[0]
    def keo(tu,toi,tha=True):
        a=tu.bounding_box(); z=toi.bounding_box(); g.mouse.move(a['x']+(30 if a['height']<30 else 60),a['y']+12); g.mouse.down(); g.mouse.move(a['x']+80,a['y']+18); g.mouse.move(z['x']+z['width']/2,z['y']+z['height']-12,steps=5)
        if tha: g.mouse.up(); N(200)
    mo(); kt('mo thang nay, hom nay to dam',g.inner_text('.thanhLich h2')=='January 2027' and o(nay).evaluate('e=>e.classList.contains("nay")&&e.classList.contains("chon")'))
    kt('5 tuan, bat dau thu Hai 28/12',g.locator('.oNgay').count()==35 and g.locator('.oNgay').first.get_attribute('data-ngay')=='2026-12-28',g.locator('.oNgay').count())
    kt('am lich trong o',o(D.date(2027,1,8)).locator('.am').inner_text()=='1/12' and o(D.date(2027,1,22)).locator('.am').inner_text()=='15',(o(D.date(2027,1,8)).locator('.am').inner_text(),o(D.date(2027,1,22)).locator('.am').inner_text())); kt('mung 1, ram noi mau',g.locator('.am.dacBiet').count()==2+0*1,g.locator('.am.dacBiet').count())
    kt('am lich ngay chon',g.inner_text('.dauNgay p')=='Lunar 4/12, Bính Ngọ',g.inner_text('.dauNgay p'))
    # them viec
    bam(D.date(2027,1,13)); N(); i=g.locator('.themNgay'); i.fill('Gọi khách'); i.press('Enter'); N(); i.fill('Mua quà'); i.press('Enter'); N(); kt('them viec vao ngay chon',han('Gọi khách')==('2027-01-13',None) and sorted(V(D.date(2027,1,13)))==['Gọi khách','Mua quà'] and 'Jan 13' in bao(),(V(D.date(2027,1,13)),bao())); kt('o nhap van giu con tro',i.evaluate('e=>e===document.activeElement'))
    i.fill('gõ dở'); bam(D.date(2027,1,20)); N(); kt('go do roi bam ngay khac: luu vao ngay cu',han('gõ dở')[0]=='2027-01-13'); kt('chon ngay khac','January 20' in g.inner_text('.dauNgay h2'))
    # keo doi han
    keo(o(D.date(2027,1,13)).locator('.vn',has_text='Mua quà'),o(D.date(2027,1,15))); kt('keo sang ngay khac',han('Mua quà')[0]=='2027-01-15' and V(D.date(2027,1,15))==['Mua quà'] and 'Fri, Jan 15' in bao(),bao()); kt('khong mo hop khi tha',g.locator('dialog').count()==0)
    g.locator('#bao button').click(); N(); kt('Undo',han('Mua quà')[0]=='2027-01-13')
    keo(o(D.date(2027,1,13)).locator('.vn',has_text='Mua quà'),o(D.date(2027,1,19)),tha=False); g.screenshot(path=RA+'/lich-keo.png'); g.keyboard.press('Escape'); g.mouse.up(); N(); kt('Esc huy keo',han('Mua quà')[0]=='2027-01-13' and g.locator('.bongNgay').count()==0)
    # nhac di theo han
    q("update viec set nhac='2027-01-13T14:30' where ten='Gọi khách'"); q("insert into viec(id,ten,trang_thai,thu_tu,tao_luc,nhac) values('n1','Chỉ nhắc','todo',9,1,'2027-01-14T08:00'),('n2','Không ngày','prog',9,1,null),('n3','Để sau','backlog',9,1,null)"); q("insert into viec(id,ten,trang_thai,thu_tu,tao_luc,han) values('n4','Quá hạn','todo',9,1,'2027-01-08'),('n5','Xong rồi','done',9,1,'2027-01-08')"); mo()
    kt('gio nhac dung dau o',V(D.date(2027,1,13))[0]=='14:30Gọi khách',V(D.date(2027,1,13))); kt('chi co nhac: nam o ngay nhac',V(D.date(2027,1,14))==['08:00Chỉ nhắc'])
    keo(o(D.date(2027,1,13)).locator('.vn',has_text='Gọi khách'),o(D.date(2027,1,18))); kt('gio nhac di theo han',han('Gọi khách')==('2027-01-18','2027-01-18T14:30'),han('Gọi khách'))
    keo(o(D.date(2027,1,14)).locator('.vn'),o(D.date(2027,1,21))); kt('viec chi co nhac: doi ngay nhac',han('Chỉ nhắc')==(None,'2027-01-21T08:00'),han('Chỉ nhắc')); keo(o(D.date(2027,1,21)).locator('.vn'),o(D.date(2027,1,5))); kt('keo ve qua khu: giu ngay, bo nhac',han('Chỉ nhắc')==('2027-01-05',None),han('Chỉ nhắc'))
    kt('qua han do, xong gach',o(D.date(2027,1,8)).locator('.vn.tre').inner_text()=='Quá hạn' and o(D.date(2027,1,8)).locator('.vn.xong').inner_text()=='Xong rồi')
    # chua xep ngay
    kt('chua xep ngay: khong gom Backlog',g.locator('.chuaXep .ten').all_inner_texts()==['Không ngày'],g.locator('.chuaXep .ten').all_inner_texts()); keo(g.locator('.chuaXep .dongNgay'),o(D.date(2027,1,28))); kt('keo vao lich dat han',han('Không ngày')[0]=='2027-01-28' and g.locator('.chuaXep .dongNgay').count()==0)
    keo(o(D.date(2027,1,28)).locator('.vn'),g.locator('.chuaXep')); kt('keo ra: bo ngay',han('Không ngày')==(None,None) and bao()=='Date removed',bao())
    # tick, mo chi tiet
    bam(D.date(2027,1,13)); N(); g.locator('.dsNgay .dongNgay',has_text='Mua quà').locator('.tick').click(); N(); kt('tick o danh sach ngay',q("select trang_thai from viec where ten='Mua quà'")==[('done',)] and o(D.date(2027,1,13)).locator('.vn.xong').count()==1)
    o(D.date(2027,1,18)).locator('.vn').click(); N(); kt('bam viec mo chi tiet',g.locator('dialog.viec textarea.ten').input_value()=='Gọi khách'); g.locator('dialog .han button',has_text='Tomorrow').first.click(); N(); g.keyboard.press('Escape'); N(); kt('doi han trong hop, lich doi theo','Gọi khách' in ''.join(V(D.date(2027,1,12)))or 'Gọi khách' in ''.join(V(D.date(2027,1,18))),(V(D.date(2027,1,12)),han('Gọi khách')))
    # nhieu viec 1 ngay
    for n in range(12): q("insert into viec(id,ten,trang_thai,thu_tu,tao_luc,han) values(?,?,'todo',?,1,'2027-01-26')",f'm{n}',f'Nhiều {n:02d}',n+20)
    mo(); e=o(D.date(2027,1,26)); s=e.locator('.vn').count(); kt('o day thi gop',s+int(e.locator('.conNua').inner_text().split()[1])==12 and e.evaluate('e=>e.scrollHeight<=e.clientHeight+1'),(s,e.locator('.conNua').inner_text()))
    e.locator('.conNua').click(); N(); kt('bam thay du 12 viec',g.locator('.dsNgay .dongNgay').count()==12); g.screenshot(path=RA+'/lich-thang.png')
    # tuan
    g.locator('.thanhLich .doan button',has_text='Week').click(); N(); kt('tuan: 7 ngay, hien het viec',g.locator('.oNgay').count()==7 and g.locator('.oNgay').first.get_attribute('data-ngay')=='2027-01-25' and o(D.date(2027,1,26)).locator('.vn').count()==12); g.screenshot(path=RA+'/lich-tuan.png'); g.locator('.thanhLich button',has_text='›').click(); N(); kt('tuan sau',g.locator('.oNgay').first.get_attribute('data-ngay')=='2027-02-01',g.inner_text('.thanhLich h2')); g.locator('.homNay').click(); N(); kt('ve hom nay',g.locator('.oNgay.nay.chon').count()==1); g.locator('.thanhLich .doan button',has_text='Month').click(); N()
    # ban phim
    o(nay).focus(); g.keyboard.press('ArrowRight'); g.keyboard.press('ArrowDown'); N(); kt('phim mui ten',g.evaluate('document.activeElement.dataset.ngay')=='2027-01-19'); g.keyboard.press('PageDown'); N(); kt('PageDown sang thang sau',g.evaluate('document.activeElement.dataset.ngay')=='2027-02-19' and g.inner_text('.thanhLich h2')=='February 2027'); kt('Tet 2027: mung 1 thang 1',o(D.date(2027,2,6)).locator('.am').inner_text()=='1/1'); kt('chi 1 o nhan Tab',g.locator('.oNgay[tabindex="0"]').count()==1); g.keyboard.press('Enter'); N(); kt('Enter vao o them',g.evaluate('document.activeElement.className')=='themNgay'); g.keyboard.press('Escape'); N(); g.locator('h1').click(); g.keyboard.press('n'); N(); kt('phim N vao o them',g.evaluate('document.activeElement.className')=='themNgay'); g.keyboard.press('Escape')
    # so o moi thang 2026-2028
    sai=[]
    g.locator('.homNay').click(); N()
    for k in range(24):
        y,m=2027+(k//12),k%12+1; w=calendar.monthcalendar(y,m); n=g.locator('.oNgay').count(); ng=g.locator('.oNgay:not(.ngoai)').count()
        if n!=len(w)*7 or ng!=calendar.monthrange(y,m)[1] or g.inner_text('.thanhLich h2')!=f'{calendar.month_name[m]} {y}': sai.append((y,m,n,ng,g.inner_text('.thanhLich h2')))
        g.locator('.thanhLich button',has_text='›').click(); N(20)
    kt('24 thang dung so o',not sai,sai[:3])
    # loc nhom, tim, cai dat, tieng Viet
    g.locator('.homNay').click(); N(); q("update viec set nhom_id=(select id from nhom where ten='Work') where ten='Gọi khách'"); mo(); g.locator('.nhomMuc button',has_text='Work').first.click(); N(); kt('loc theo nhom, van o man Lich',g.locator('.vn').count()==1 and g.locator('.luoi').count()==1,g.locator('.vn').count()); g.locator('.nhomMuc button',has_text='Work').first.click(); N(); g.locator('#tim').fill('nhieu 0'); N(); kt('tim khong dau',g.locator('.dsNgay .dongNgay').count()==0 and all('Nhiều' in t for t in g.locator('.vn').all_inner_texts())); g.locator('#tim').fill(''); N()
    g.locator('.muc.cd').click(); N(); t=g.locator('dialog .o',has_text='lunar').locator('input'); kt('gio Viet Nam: am lich bat san',t.is_checked()); t.click(); N(); g.keyboard.press('Escape'); N(); kt('tat am lich',g.locator('.am').count()==0 and g.locator('.dauNgay p').count()==0)
    q("insert or replace into cai_dat values('ngonNgu','vi'),('amLich','1'),('nen','sang')"); mo(); bam(D.date(2027,1,22)); N(); kt('tieng Viet',g.inner_text('.dauNgay h2')=='Thứ Sáu, 22 tháng 1' and g.inner_text('.dauNgay p')=='Rằm tháng Chạp, năm Bính Ngọ' and g.locator('.thu span').all_inner_texts()[6]=='CN',(g.inner_text('.dauNgay h2'),g.inner_text('.dauNgay p'),g.inner_text('.thanhLich h2'))); g.screenshot(path=RA+'/lich-viet.png')
    g.set_viewport_size({'width':900,'height':600}); N(300); kt('cua so nho nhat khong tran',g.evaluate('document.documentElement.scrollWidth<=innerWidth && [...document.querySelectorAll(".oNgay")].every(e=>e.scrollHeight<=e.clientHeight+1)')); g.screenshot(path=RA+'/lich-nho.png')
    g.set_viewport_size({'width':1366,'height':800}); g.locator('.muc').first.click(); N(); kt('ve Bang van dung',g.locator('.cot').count()==4)
    d=q("select id from viec limit 1"); q("insert into viec(id,ten,trang_thai,thu_tu,tao_luc,han) select 'z'||value,'Việc '||value,'todo',value,1,date('2027-01-01','+'||(value%31)||' days') from (with recursive t(value) as (select 1 union all select value+1 from t where value<2000) select value from t)"); mo(); ms=g.evaluate('()=>{const a=performance.now();document.querySelectorAll(".thanhLich button")[2].click();document.querySelectorAll(".thanhLich button")[0].click();return performance.now()-a}'); print('doi 2 thang voi 2000 viec:',round(ms),'ms')
    kt('khong loi script',not loi,loi[:3]); b.close()
p.kill(); print(f'DAT {dat}, HONG {hong}'); sys.exit(hong>0)
