# Kiem thu hoat hinh tren bang. Chay: python cong-cu/kiem-thu-hoat-hinh.py [thu muc anh]
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from thu_chung import *; from playwright.sync_api import sync_playwright
RA=sys.argv[1] if len(sys.argv)>1 else '/tmp/ra'; os.makedirs(RA,exist_ok=True); ui=giao_dien(); p,c,f=kho(); dat=hong=0
def kt(ten,dung,them=''):
    global dat,hong
    if dung: dat+=1
    else: hong+=1; print('HONG:',ten,them)
with sync_playwright() as pw:
    b=pw.chromium.launch(); loi=[]
    def tr(**k):
        g=b.new_page(viewport={'width':1366,'height':768},color_scheme='dark',locale='en-US',**k); g.on('pageerror',lambda e:loi.append(str(e))); g.on('console',lambda m:loi.append(m.text) if m.type=='error' else None); g.goto(f'http://127.0.0.1:{ui}/?thu={c}'); cho(g,'document.body.classList.contains("san")'); return g
    g=tr(); N=lambda ms=100:g.wait_for_timeout(ms); T=lambda t:g.locator('#giua .the',has_text=t).first
    def cd(gt): g.evaluate("async(x)=>{const k=await import('./js/kho.js'),h=await import('./js/hoat-hinh.js');await k.luuCaiDat('hieuUng',x);h.apDungMuc()}",gt)
    S=lambda:g.evaluate('({bong:document.querySelectorAll(".bong").length,phao:!!document.querySelector("#phao"),mung:document.querySelectorAll(".mung").length,an:[...document.querySelectorAll("#giua .the")].filter(e=>getComputedStyle(e).opacity<1).length,song:document.getAnimations().filter(a=>a.animationName).length})')
    cot=lambda x:g.eval_on_selector_all(f'.cot.{x} .ten','e=>e.map(x=>x.textContent)')
    kt('mac dinh = day',g.evaluate('document.documentElement.dataset.hieu')=='day'); cd('day'); g.keyboard.press('n')
    for t in['A','B','C','D','E','F']: g.keyboard.type('Việc '+t); g.keyboard.press('Enter'); N(60)
    g.keyboard.press('Escape'); N(400)
    T('Việc C').locator('.ten').focus(); g.keyboard.press('ArrowRight'); N(260); s=S(); kt('dang be',s['bong']==1 and s['an']==1,s); g.screenshot(path=RA+'/h1.png'); N(900); s=S(); kt('be xong thi don sach',s['bong']==0 and s['an']==0 and cot('prog')==['Việc C'],s); kt('soc dong day',s['song']>=7,s)
    k=[g.evaluate('getComputedStyle(document.querySelector(".cot.prog .soc")).backgroundPositionX') for _ in range(14) if not N(70)]; kt('go laptop doi khung',len(set(k))==2,set(k))
    T('Việc A').locator('.tick').click(); N(900); s=S(); kt('phao giay + an mung',s['phao'] and s['mung']==1,s); g.screenshot(path=RA+'/h2.png'); N(2400); s=S(); kt('phao tu don',not s['phao'] and s['mung']==0,s)
    # tick lien tiep 3 viec
    for t in('Việc B','Việc D','Việc E'): T(t).locator('.tick').click(); N(90)
    s=S(); kt('3 the bay cung luc',s['bong']==3,s); g.screenshot(path=RA+'/h3.png'); N(1500); s=S(); kt('tick don dap: du, dung thu tu',cot('done')==['Việc E','Việc D','Việc B','Việc A'] and s['bong']==0 and s['an']==0,(cot('done'),s))
    # tick roi bo tick khi dang bay
    T('Việc F').locator('.tick').click(); N(150); g.locator('.cot.done .the',has_text='Việc F').locator('.tick').click(force=True); N(1300); s=S(); kt('doi y khi dang bay',cot('todo')==['Việc F'] and s['bong']==0 and s['an']==0,(cot('todo'),s))
    g.keyboard.press('Control+z'); N(1200); s=S(); kt('hoan tac: khong phao giay',cot('done')[0]=='Việc F' and not s['phao'] and s['bong']==0,s)
    # keo tha
    a=T('Việc C').bounding_box(); d=g.locator('.cot.rev').bounding_box(); g.mouse.move(a['x']+90,a['y']+15); g.mouse.down(); g.mouse.move(a['x']+110,a['y']+25); g.mouse.move(d['x']+120,d['y']+160,steps=8); N(60); g.screenshot(path=RA+'/h4.png'); g.mouse.up(); mx=0
    for _ in range(12): N(15); mx=max(mx,g.locator('#giua .the',has_text='Việc C').count()+g.locator('.bong').count())
    kt('tha: khong nhay doi, khong con the noi',mx==1 and cot('rev')==['Việc C'] and S()['bong']==0,(mx,S())); N(300)
    # be vao Backlog/Cancelled qua hop chi tiet
    T('Việc C').locator('.ten').click(); N(150); g.locator('dialog button',has_text='Cancel todo').click(); N(200); s=S(); kt('huy: be ve thanh trai',s['bong']==1,s); g.screenshot(path=RA+'/h5.png'); N(1200); kt('huy xong don sach',S()['bong']==0)
    # doi man khi dang bay
    T('Việc F').locator('.tick').click(); N(120); g.locator('.muc',has_text='Backlog').click(); N(100); kt('doi man thi dung',S()['bong']==0); g.locator('.muc',has_text='Board').click(); N(900); kt('ve bang khong an the nao',S()['an']==0 and 'Việc F' in cot('todo'))
    # muc nhe, tat
    cd('nhe'); N(); kt('nhe: soc ngoi yen',S()['song']==0,S()); T('Việc F').locator('.tick').click(); N(110); s=S(); kt('nhe: the truot, khong soc, khong phao',s['bong']==1 and g.locator('.bong .soc').count()==0 and not s['phao'],s); N(700); s=S(); kt('nhe xong',s['bong']==0 and s['an']==0 and not s['phao'],s)
    cd('tat'); T('Việc F').locator('.tick').click(); N(60); s=S(); kt('tat: khong gi ca',s=={'bong':0,'phao':False,'mung':0,'an':0,'song':0},s)
    # tu giam
    cd(''); kt('tu dong: day',g.evaluate('document.documentElement.dataset.hieu')=='day'); g.evaluate("async()=>{const h=await import('./js/hoat-hinh.js');h.danhGiaMuot(15);h.danhGiaMuot(60);h.danhGiaMuot(15)}"); kt('1 lan cham chua giam',g.evaluate('document.documentElement.dataset.hieu')=='day'); g.evaluate("async()=>{const h=await import('./js/hoat-hinh.js');h.danhGiaMuot(12)}"); kt('2 lan cham lien thi giam + bao',g.evaluate('document.documentElement.dataset.hieu')=='nhe' and 'Animation reduced' in g.inner_text('#bao'))
    g.locator('.muc.cd').click(); N(150); g.screenshot(path=RA+'/h6.png'); g.locator('dialog button',has_text='Full').click(); N(150); kt('chon Full trong Settings',g.evaluate('document.documentElement.dataset.hieu')=='day'); g.keyboard.press('Escape')
    g2=tr(reduced_motion='reduce'); cd2=g2.evaluate("async()=>{const k=await import('./js/kho.js'),h=await import('./js/hoat-hinh.js');await k.luuCaiDat('hieuUng','');return h.apDungMuc()}"); kt('Windows tat hieu ung thi tat',cd2=='tat')
    kt('khong loi JS',not loi,loi[:3]); b.close(); p.kill()
print(f'DAT {dat}, HONG {hong}'); sys.exit(hong>0)
