# Kiem thu bang todo: giao dien that + kho SQLite that. Chay: python cong-cu/kiem-thu-bang.py [thu muc anh]
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from thu_chung import *; import sqlite3; from playwright.sync_api import sync_playwright
RA=sys.argv[1] if len(sys.argv)>1 else '/tmp/ra'; os.makedirs(RA,exist_ok=True)
ui=giao_dien(); p,c,f=kho(); dat=hong=0
def kt(ten,dung,them=''):
    global dat,hong
    if dung: dat+=1
    else: hong+=1; print('HONG:',ten,them)
def q(sql,*a):
    d=sqlite3.connect(f); r=d.execute(sql,a).fetchall(); d.close(); return r
with sync_playwright() as pw:
    b=pw.chromium.launch(); g=b.new_page(viewport={'width':1366,'height':768},color_scheme='dark',locale='en-US'); loi=[]
    g.on('pageerror',lambda e:loi.append(str(e))); g.on('console',lambda m:loi.append(m.text) if m.type=='error' else None)
    def mo(ct=c): g.goto(f'http://127.0.0.1:{ui}/?thu={ct}'); cho(g,'document.body.classList.contains("san")')
    N=lambda ms=120:g.wait_for_timeout(ms)
    def cot(x): return g.eval_on_selector_all(f'.cot.{x} .the:not(.dangKeo) .ten','e=>e.map(x=>x.textContent)')
    T=lambda t:g.locator('.the',has_text=t).first
    def keo(t,dich,y=None,tha=True):
        a=T(t).bounding_box(); d=g.locator(dich).first.bounding_box()
        g.mouse.move(a['x']+100,a['y']+14); g.mouse.down(); g.mouse.move(a['x']+112,a['y']+20); g.mouse.move(d['x']+d['width']/2,(d['y']+d['height']/2) if y is None else y,steps=5); N(30)
        if tha: g.mouse.up(); N()
    def them(*ts):
        for t in ts: g.keyboard.type(t); g.keyboard.press('Enter'); N(60)
    bao=lambda:g.inner_text('#bao span')
    mo(); g.keyboard.press('n'); them('A một','B hai','C ba','D bốn')
    kt('them nhanh, moi o tren',cot('todo')==['D bốn','C ba','B hai','A một'],cot('todo'))
    g.keyboard.type('E gõ dở'); g.mouse.click(900,600); N(); kt('go do bam ra ngoai van luu',cot('todo')[0]=='E gõ dở' and g.locator('.oThem input').count()==0)
    g.keyboard.press('n'); g.keyboard.type('   '); g.keyboard.press('Enter'); g.keyboard.press('Escape'); N(); kt('khong them viec rong',len(cot('todo'))==5)
    # keo tha
    keo('A một','.cot.prog'); kt('keo sang cot',cot('prog')==['A một'] and cot('todo')==['E gõ dở','D bốn','C ba','B hai'])
    n=q('select count(*) from su_kien')[0][0]; a=T('D bốn').bounding_box(); keo('D bốn','.cot.todo',a['y']+16); kt('tha lai cho cu khong ghi gi',q('select count(*) from su_kien')[0][0]==n)
    keo('B hai','.cot.todo',T('E gõ dở').bounding_box()['y']-2); kt('xep len dau',cot('todo')==['B hai','E gõ dở','D bốn','C ba'],cot('todo'))
    keo('B hai','.cot.todo',T('C ba').bounding_box()['y']+70); kt('xep xuong cuoi',cot('todo')==['E gõ dở','D bốn','C ba','B hai'],cot('todo'))
    keo('D bốn','.cot.done',tha=False); g.keyboard.press('Escape'); g.mouse.up(); N(); kt('Esc huy keo',cot('todo')[1]=='D bốn' and not cot('done') and g.locator('.bong').count()==0 and g.locator('dialog').count()==0)
    # tick
    T('A một').locator('.tick').click(); N(); kt('tick xong',cot('done')==['A một'] and q("select xong_luc is not null,tu_cot from viec where ten='A một'")==[(1,'prog')])
    T('A một').locator('.tick').click(); N(); kt('bo tick ve cot cu',cot('prog')==['A một'] and q("select xong_luc from viec where ten='A một'")==[(None,)])
    # undo
    T('A một').locator('.tick').click(); N(); g.locator('#bao button').click(); N(); kt('nut Undo',cot('prog')==['A một'] and bao()=='Undone')
    truoc=cot('todo'); keo('E gõ dở','.cot.rev'); keo('D bốn','.cot.rev'); g.keyboard.press('Control+z'); N(); g.keyboard.press('Control+z'); N(); kt('Ctrl+Z 2 lan',cot('todo')==truoc and not cot('rev'),(cot('todo'),truoc))
    # chi tiet
    T('C ba').locator('.ten').click(); N(); d=g.locator('dialog'); d.locator('textarea.ten').fill('C ba <b>đậm</b> & "nháy"'); g.keyboard.press('Enter'); N()
    d.locator('select').nth(1).select_option(label='Study'); N(); d.locator('.doan button',has_text='Medium').click(); N(); d.locator('.han button',has_text='Tomorrow').first.click(); N()
    i=d.locator('input[placeholder="Add a step"]'); i.fill('bước 1'); g.keyboard.press('Enter'); N(); i.fill('bước 2'); g.keyboard.press('Enter'); N(); d.locator('.dong input[type=checkbox]').nth(1).click(); N()
    d.locator('.ghiChu').fill('ghi chú\ndòng 2'); g.keyboard.press('Escape'); N(200)
    r=q("select v.ten,n.ten,uu_tien,han is not null,ghi_chu from viec v join nhom n on n.id=nhom_id where v.ten like 'C ba%'"); kt('chi tiet luu du, Esc van luu ghi chu',r==[('C ba <b>đậm</b> & "nháy"','Study',2,1,'ghi chú\ndòng 2')],r)
    kt('chu HTML hien nguyen, khong chay',g.locator('.the b').count()==0 and 'C ba <b>đậm</b> & "nháy"' in cot('todo')); kt('the hien buoc + han',all(x in T('C ba').inner_text() for x in['1 of 2 steps','Tomorrow','Study']),T('C ba').inner_text())
    T('C ba').locator('.ten').click(); N(); d.locator('.dong .vuong').first.click(); N(); d.locator('select').nth(0).select_option('prog'); N(); kt('doi trang thai trong hop, hop con mo',d.count()==1 and cot('prog')[0].startswith('C ba') and q('select count(*) from buoc')[0][0]==1)
    d.locator('textarea.ten').fill('  '); g.keyboard.press('Enter'); N(); kt('ten rong thi giu ten cu',d.locator('textarea.ten').input_value().startswith('C ba')); g.keyboard.press('Escape'); N()
    # pending
    keo('E gõ dở','.muc[data-dich=pending]'); kt('tha vao Pending hoi ly do',g.locator('dialog.nho input').count()==1); g.keyboard.type('chờ khách'); g.keyboard.press('Enter'); N(); kt('nhan pending, van o cot cu','Pending: chờ khách' in T('E gõ dở').inner_text() and 'E gõ dở' in cot('todo')); g.screenshot(path=RA+'/bang.png')
    g.locator('.muc',has_text='Pending').click(); N(); kt('man Pending',g.locator('.hang').count()==1 and 'To-Do' in g.inner_text('.hang')); g.screenshot(path=RA+'/pending.png'); g.locator('.hang button',has_text='Resume').click(); N(); kt('Resume',g.locator('.hang').count()==0)
    # huy, khoi phuc, xoa han
    g.locator('.muc',has_text='Board').click(); N(); keo('B hai','.muc[data-dich=huy]'); keo('D bốn','.muc[data-dich=huy]'); g.locator('.muc',has_text='Cancelled').click(); N(); kt('man Cancelled',g.locator('.hang').count()==2)
    T('B hai').locator('button',has_text='Restore').click(); N(); kt('khoi phuc ve To-Do',q("select trang_thai,tu_cot from viec where ten='B hai'")==[('todo',None)])
    T('D bốn').locator('button',has_text='Delete forever').click(); N(); g.locator('dialog button',has_text='Keep it').click(); N(); kt('Keep it thi khong xoa',q("select count(*) from viec where ten='D bốn'")[0][0]==1)
    T('D bốn').locator('button',has_text='Delete forever').click(); N(); g.screenshot(path=RA+'/xoa.png'); g.locator('dialog .nguy').click(); N(); kt('xoa han sach lich su',q("select count(*) from su_kien where instr(du_lieu,'D bốn')")[0][0]==0 and q("select count(*) from viec where ten='D bốn'")[0][0]==0)
    # backlog
    g.locator('.muc',has_text='Backlog').click(); N(); g.locator('.oThem input').click(); them('Ý tưởng 1','Ý tưởng 2'); kt('them vao Backlog',q("select count(*) from viec where trang_thai='backlog'")[0][0]==2); T('Ý tưởng 1').locator('button',has_text='Move to To-Do').click(); N(); kt('chuyen sang To-Do',q("select trang_thai from viec where ten='Ý tưởng 1'")==[('todo',)])
    g.locator('.muc',has_text='Board').click(); N(); kt('ve bang',cot('todo')[0]=='Ý tưởng 1')
    # nhom
    g.click('[aria-label="New group"]'); N(); g.locator('dialog input').fill('Du lịch'); g.locator('.boDo button').nth(5).click(); g.screenshot(path=RA+'/nhom.png'); g.locator('dialog .chinh').click(); N(); kt('tao nhom',g.locator('.nhomMuc').count()==7)
    g.locator('.nhomMuc button',has_text='Du lịch').click(); N(); kt('loc nhom rong',len(cot('todo'))==0); g.keyboard.press('n'); them('Đặt khách sạn'); g.keyboard.press('Escape'); N(); kt('them khi dang loc thi vao nhom do',cot('todo')==['Đặt khách sạn'])
    g.locator('.nhomMuc',has_text='Du lịch').hover(); g.locator('.nhomMuc',has_text='Du lịch').locator('.sua').click(); N(); g.locator('dialog button',has_text='Delete group').click(); N(); g.locator('dialog .nguy').click(); N(200); kt('xoa nhom giu viec',g.locator('.nhomMuc').count()==6 and q("select nhom_id from viec where ten='Đặt khách sạn'")==[(None,)]); g.locator('#bao button').click(); N(); kt('Undo xoa nhom',g.locator('.nhomMuc').count()==7 and q("select nhom_id is not null from viec where ten='Đặt khách sạn'")==[(1,)])
    if g.locator('.locNhom').count(): g.locator('.locNhom').click()
    # tim khong dau, keo khi dang loc
    g.keyboard.press('/'); g.keyboard.type('y tuong'); N(); kt('tim khong dau',cot('todo')==['Ý tưởng 1']); g.keyboard.press('Escape'); N(); g.fill('#tim','khong co gi'); N(); kt('bao khong khop','matches' in g.inner_text('.cot.todo')); g.fill('#tim',''); N(); g.locator('h1').click()
    # phim
    T('Ý tưởng 1').locator('.ten').focus(); g.keyboard.press('ArrowRight'); N(200); kt('mui ten sang cot',cot('prog')[0]=='Ý tưởng 1'); g.keyboard.press('ArrowRight'); N(200); kt('giu tieu diem khi chuyen',cot('rev')==['Ý tưởng 1']); g.keyboard.press('Space'); N(200); kt('Space = xong',cot('done')==['Ý tưởng 1'] and g.locator('dialog').count()==0)
    # cai dat
    g.locator('.muc.cd').click(); N(); g.locator('dialog .tenCot input').first.fill('Việc cần làm'); g.keyboard.press('Tab'); N(); g.locator('dialog button',has_text='Tiếng Việt').click(); N(250); kt('doi tieng Viet',g.inner_text('dialog h2')=='Cài đặt' and g.inner_text('h1')=='Bảng việc'); g.screenshot(path=RA+'/cai-dat.png')
    g.locator('dialog .bat input').first.click(); N(); kt('tat Review',g.locator('.cot').count()==3); g.locator('dialog button',has_text='Sáng').click(); N(); g.keyboard.press('Escape'); N(); g.screenshot(path=RA+'/bang-sang-vi.png'); kt('ten cot moi',g.inner_text('.cot.todo h2')=='Việc cần làm')
    luu={x:cot(x) for x in['todo','prog','done']}; mo(); kt('mo lai giu nguyen',{x:cot(x) for x in['todo','prog','done']}==luu and g.locator('.cot').count()==3 and g.evaluate('document.documentElement.dataset.nen')=='sang')
    g.locator('.muc.cd').click(); N(); g.locator('dialog .bat input').first.click(); N(); g.locator('dialog button',has_text='English').click(); N(200); g.keyboard.press('Escape')
    # man hep, khong tran
    for w,h in((900,600),(1366,768),(1920,1080)):
        g.set_viewport_size({'width':w,'height':h}); N(); kt(f'khong tran {w}',g.evaluate('document.documentElement.scrollWidth<=innerWidth && [...document.querySelectorAll(".the,.cot,.muc")].every(e=>e.scrollWidth<=e.clientWidth+1)')); g.screenshot(path=f'{RA}/w{w}.png')
    g.set_viewport_size({'width':1366,'height':768})
    # video: roi man luc dang xuat
    g.locator('.muc',has_text='History video').click(); N(400); g.screenshot(path=RA+'/video.png'); g.click('#xuat'); N(700); g.locator('.muc',has_text='Board').click(); N(500); kt('roi man video khi dang xuat',g.locator('.cot').count()==4 and not loi,loi)
    # kho chet: bao loi, giu du lieu
    p.kill(); p.wait(); luu=cot('todo'); g.on('console',lambda m:None); T(luu[0]).locator('.tick').click(); N(300); kt('mat kho thi bao loi va giu nguyen',cot('todo')==luu and 'Not saved' in bao(),bao()); loi=[x for x in loi if 'ERR_CONNECTION' not in x]
    kt('khong loi JS',not loi,loi)
    # 1000 viec
    p2,c2,f2=kho(); d=sqlite3.connect(f2)
    for i in range(1000): d.execute("insert into viec(id,ten,trang_thai,thu_tu,tao_luc) values(?,?,?,?,?)",(f'i{i}',f'Việc số {i} có tên khá dài để xuống dòng',['todo','prog','rev','done','backlog'][i%5],i,i))
    d.commit(); d.close(); t=time.time(); mo(c2); print('mo 1000 viec: %.0f ms'%((time.time()-t)*1000)); t=g.evaluate('''async()=>{const t=performance.now();document.querySelector('.cot.todo .tick').click();while(document.querySelector('.cot.done h2+span').textContent!=='201')await new Promise(r=>setTimeout(r,2));return performance.now()-t}'''); print('tick khi 1000 viec: %.0f ms'%t); kt('nhanh',t<250); g.locator('.cot.todo .trong button').click(); N(200); kt('xem them',len(cot('todo'))==100)
    # cot day the: khong the nao bi de mat chu
    p3,c3,f3=kho(); d=sqlite3.connect(f3); nh=[r[0] for r in d.execute('select id from nhom')]
    for i in range(24): d.execute("insert into viec(id,ten,trang_thai,thu_tu,tao_luc,nhom_id,ket,ly_do,uu_tien,han) values(?,?,?,?,?,?,?,?,?,?)",(f'k{i}',f'Sửa trang chủ web bánh số {i}',['prog','rev','todo'][i%3],i,i,nh[i%6],i%2,'chờ ảnh mới từ khách' if i%2 else '',i%4,'2027-01-05'))
    d.commit(); d.close(); g.set_viewport_size({'width':1200,'height':675}); mo(c3)
    for w,h in((900,600),(1200,675),(1280,780),(1366,768),(1920,1080)):
        g.set_viewport_size({'width':w,'height':h}); N(200); x=g.evaluate('''[...document.querySelectorAll(".the")].filter(e=>{const r=e.getBoundingClientRect(),n=e.nextElementSibling?.getBoundingClientRect(),s=e.querySelector(".soc")?.getBoundingClientRect(),t=[...e.querySelectorAll(".phu,.duoi>*,.ket")].map(x=>x.getBoundingClientRect());return e.scrollHeight>e.clientHeight+1||(n&&n.top<r.bottom)||(s&&t.some(q=>q.right>s.left+7&&q.bottom>s.top+10&&q.top<s.bottom))}).length'''); kt(f'cot day the {w}',x==0,x)
    g.screenshot(path=RA+'/day.png'); g.set_viewport_size({'width':1200,'height':675}); N(200); g.screenshot(path=RA+'/day2.png'); p3.kill()
    p2.kill(); b.close()
print(f'DAT {dat}, HONG {hong}'); sys.exit(hong>0)
