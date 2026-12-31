# Dung chung cho kiem thu: may chu giao dien (cung CSP voi app), may thu kho that (examples/may_thu)
import atexit, http.server, threading, os, json, functools, subprocess, socket, tempfile, time
G=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
CSP=json.load(open(G+'/src-tauri/tauri.conf.json'))['app']['security']['csp'].replace("connect-src 'self'","connect-src 'self' http://127.0.0.1:*")
MAY=os.environ.get('MAY_THU','/tmp/tlinux/debug/examples/may_thu')
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,'.mjs':'text/javascript','.js':'text/javascript'}
    def log_message(s,*a): pass
    def end_headers(s): s.send_header('Content-Security-Policy',CSP); s.send_header('Cache-Control','no-store'); super().end_headers()
def giao_dien():
    sv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=G+'/ui')); threading.Thread(target=sv.serve_forever,daemon=True).start(); return sv.server_port
def cong():
    s=socket.socket(); s.bind(('127.0.0.1',0)); c=s.getsockname()[1]; s.close(); return c
def kho(f=None):
    f=f or os.path.join(tempfile.mkdtemp(),'todo.db'); c=cong(); p=subprocess.Popen([MAY,f,str(c)],stdout=subprocess.PIPE,text=True); atexit.register(p.kill); assert 'san sang' in p.stdout.readline(); return p,c,f
def cho(g,bt,han=30):   # wait_for_function dung eval nen bi CSP chan
    t=time.time()
    while not g.evaluate(bt):
        if time.time()-t>han: raise SystemExit('qua lau: '+bt)
        g.wait_for_timeout(100)
