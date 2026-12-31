# Kiem thu nhac gio: giao dien that + kho that. Luong nhac cua app duoc thay bang lenh thu_nhac + su kien "nhac". Chay: python cong-cu/kiem-thu-nhac.py [thu muc anh]
import sys,os,json,datetime as D; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from thu_chung import *; import sqlite3,urllib.request; from playwright.sync_api import sync_playwright
RA=sys.argv[1] if len(sys.argv)>1 else '/tmp/ra'; os.makedirs(RA,exist_ok=True)
ui=giao_dien(); p,c,f=kho(); dat=hong=0
def kt(ten,dung,them=''):
    global dat,hong
    if dung: dat+=1
    else: hong+=1; print('HONG:',ten,them)
def q(sql,*a):
    d=sqlite3.connect(f); r=d.execute(sql,a).fetchall(); d.close(); return r
def lenh(l,**k): return json.load(urllib.request.urlopen(urllib.request.Request(f'http://127.0.0.1:{c}/{l}',json.dumps(k).encode())))
G=lambda t:t.strftime('%Y-%m-%dT%H:%M'); nay=D.datetime.now().replace(second=0,microsecond=0)
lenh('thu_nhac',gio=G(nay-D.timedelta(days=2)))  # dat moc 2 ngay truoc
with sync_playwright() as pw:
    b=pw.chromium.launch(); g=b.new_page(viewport={'width':1366,'height':768},color_scheme='dark',locale='en-US'); loi=[]
    g.on('pageerror',lambda e:loi.append(str(e))); g.on('console',lambda m:loi.append(m.text) if m.type=='error' else None)
    def mo(): g.goto(f'http://127.0.0.1:{ui}/?thu={c}'); cho(g,'document.body.classList.contains("san")'); g.wait_for_timeout(250)
    N=lambda ms=150:g.wait_for_timeout(ms); T=lambda t:g.locator('.the',has_text=t).first; bao=lambda:g.inner_text('#bao span')
    def nhac(gio): r=lenh('thu_nhac',gio=G(gio))['ok']; g.evaluate('d=>dispatchEvent(new CustomEvent("nhac",{detail:d}))',r); N(); return r
    def dat_db(ten,gio): d=sqlite3.connect(f); d.execute('update viec set nhac=? where ten=?',(G(gio),ten)); d.commit(); d.close()
    mo(); g.keyboard.press('n')
    for t in ('Gọi khách','Nộp báo cáo','Mua sữa','Họp nhóm','Tập thể dục'): g.keyboard.type(t); g.keyboard.press('Enter'); N(60)
    g.keyboard.press('Escape'); N()
    # dat gio trong hop chi tiet
    T('Gọi khách').locator('.ten').click(); N(); d=g.locator('dialog.viec'); d.locator('.han button',has_text='In 1 hour').click(); N()
    r=q("select nhac from viec where ten='Gọi khách'")[0][0]; kt('nut 1 gio nua',abs((D.datetime.fromisoformat(r)-nay).total_seconds()-3600)<=120,r); kt('bao se nhac','Reminder set' in bao(),bao())
    i=d.locator('input[type=datetime-local]'); kt('o gio hien dung',i.input_value()==r,i.input_value()); g.screenshot(path=RA+'/nhac-dat.png')
    i.fill('2020-01-01T08:00'); g.keyboard.press('Enter'); N(); kt('gio da qua: bao, khong luu','passed' in bao() and q("select nhac from viec where ten='Gọi khách'")[0][0]==r); kt('o quay ve gio cu',i.input_value()==r,i.input_value())
    d.locator('.han button',has_text='Tomorrow 9:00').click(); N(); kt('9h sang mai',q("select nhac from viec where ten='Gọi khách'")[0][0]==G((nay+D.timedelta(days=1)).replace(hour=9,minute=0)))
    d.locator('.o',has_text='Reminder').locator('button',has_text='Clear').click(); N(); kt('bo nhac',q("select nhac from viec where ten='Gọi khách'")==[(None,)] and i.input_value()=='')
    i.fill(G(nay+D.timedelta(days=3))); g.keyboard.press('Enter'); N(); kt('tu go ngay gio',q("select nhac from viec where ten='Gọi khách'")[0][0]==G(nay+D.timedelta(days=3))); g.keyboard.press('Escape'); N()
    kt('the hien chuong',T('Gọi khách').locator('.nhac').count()==1 and (nay+D.timedelta(days=3)).strftime('%H:%M') in T('Gọi khách').locator('.nhac').inner_text(),T('Gọi khách').inner_text())
    g.keyboard.press('Control+z'); N(); kt('hoan tac dat gio',T('Gọi khách').locator('.nhac').count()==0)
    # toi gio
    dat_db('Gọi khách',nay); dat_db('Mua sữa',nay-D.timedelta(hours=20)); mo(); r=nhac(nay); h=g.locator('dialog.nhacGio')
    kt('hop nhac 2 viec, viec lo ghi ro',h.locator('article').count()==2 and h.locator('p.lo').count()==1 and 'Missed' in h.locator('article',has_text='Mua sữa').inner_text(),r); g.screenshot(path=RA+'/nhac-hop.png')
    g.keyboard.press('Enter'); N(); kt('Enter khong bam nham Done',h.count()==1 and q("select count(*) from viec where trang_thai='done'")[0][0]==0)
    h.locator('article',has_text='Gọi khách').locator('button',has_text='Done').click(); N(); kt('Done trong hop nhac',q("select trang_thai,tu_cot from viec where ten='Gọi khách'")==[('done','todo')] and h.locator('article').count()==1)
    h.locator('button',has_text='In 10 minutes').click(); N(); s=q("select nhac from viec where ten='Mua sữa'")[0][0]; kt('10 phut nua, het thi hop tu dong',8<=(D.datetime.fromisoformat(s)-nay).total_seconds()/60<=12 and h.count()==0,s); kt('da xem het',q("select gia_tri from cai_dat where khoa='nhacCho'")==[('[]',)])
    # chua xem thi mo lai app van con; Esc = da xem
    dat_db('Họp nhóm',nay+D.timedelta(minutes=1)); lenh('thu_nhac',gio=G(nay+D.timedelta(minutes=1))); mo(); kt('mo lai app thay viec da nhac',h.locator('article').count()==1); g.keyboard.press('Escape'); N(); mo(); kt('Esc la da xem',h.count()==0)
    # viec da xong/doi gio thi khong hien nua
    dat_db('Tập thể dục',nay+D.timedelta(minutes=2)); lenh('thu_nhac',gio=G(nay+D.timedelta(minutes=2))); d2=sqlite3.connect(f); d2.execute("update viec set trang_thai='done' where ten='Tập thể dục'"); d2.commit(); d2.close(); mo(); kt('viec da xong thi bo nhac',h.count()==0 and q("select gia_tri from cai_dat where khoa='nhacCho'")==[('[]',)])
    # dang go thi doi
    dat_db('Nộp báo cáo',nay+D.timedelta(minutes=3)); mo(); g.keyboard.press('n'); g.keyboard.type('đang gõ dở'); nhac(nay+D.timedelta(minutes=3)); kt('dang go: khong chen ngang',h.count()==0 and g.locator('.oThem input').input_value()=='đang gõ dở')
    g.keyboard.press('Enter'); g.keyboard.press('Escape'); g.wait_for_timeout(1300); kt('go xong thi hien',h.locator('article').count()==1); h.locator('.dsNhac .ten').click(); N(); kt('bam ten mo chi tiet',g.locator('dialog.viec').count()==1 and h.count()==0); g.keyboard.press('Escape'); N()
    # loi goi tu phan loi
    d3=sqlite3.connect(f); d3.execute("update viec set ten='Đổi từ thông báo' where ten='Nộp báo cáo'"); d3.commit(); d3.close(); g.evaluate('dispatchEvent(new CustomEvent("tai_lai"))'); N(300); kt('tai lai khi du lieu doi tu thong bao',T('Đổi từ thông báo').count()==1)
    # cai dat
    g.locator('.muc.cd').click(); N(); s=g.locator('dialog.caiDat'); o=s.locator('.o',has_text='Background').locator('input'); kt('mac dinh: chay nen bat, mo cung may tat',o.nth(0).is_checked() and not o.nth(1).is_checked()); s.locator('.o',has_text='Background').scroll_into_view_if_needed(); g.screenshot(path=RA+'/nhac-caidat.png')
    o.nth(1).check(); N(); kt('bat mo cung may',lenh('nen_tt')['ok']['moCungMay']); o.nth(0).uncheck(); N(); kt('tat chay nen',q("select gia_tri from cai_dat where khoa='chayNen'")==[('0',)]); g.keyboard.press('Escape'); N()
    T('Đổi từ thông báo').locator('.ten').click(); N(); g.locator('dialog.viec .han button',has_text='In 1 hour').click(); N(); kt('tat chay nen thi canh bao',"while the app is running" in bao(),bao()); g.keyboard.press('Escape'); N()
    g.locator('.muc.cd').click(); N(); g.locator('dialog.caiDat button',has_text='Tiếng Việt').click(); N(300); g.keyboard.press('Escape'); N(); T('Đổi từ thông báo').locator('.ten').click(); N(); kt('tieng Viet','Nhắc giờ' in g.locator('dialog.viec').inner_text()); g.screenshot(path=RA+'/nhac-viet.png'); g.keyboard.press('Escape')
    kt('khong loi script',not loi,loi[:3]); b.close()
p.kill(); print(f'DAT {dat}, HONG {hong}'); sys.exit(hong>0)
