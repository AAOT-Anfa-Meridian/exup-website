# Static server with HTTP Range support (video seeking needs it). usage: serve.py <site root> [port=8777]
import os, re, sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
class H(SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
    def send_head(self):
        rng=self.headers.get('Range'); path=self.translate_path(self.path.split('?')[0])
        if not rng or not os.path.isfile(path): return super().send_head()
        m=re.match(r'bytes=(\d*)-(\d*)',rng); size=os.path.getsize(path)
        a=int(m.group(1) or 0); b=int(m.group(2)) if m.group(2) else size-1; b=min(b,size-1)
        f=open(path,'rb'); f.seek(a)
        self.send_response(206); self.send_header('Content-Type',self.guess_type(path))
        self.send_header('Content-Range',f'bytes {a}-{b}/{size}'); self.send_header('Content-Length',str(b-a+1)); self.send_header('Accept-Ranges','bytes'); self.end_headers()
        self._left=b-a+1; return f
    def copyfile(self, src, dst):
        n=getattr(self,'_left',None)
        if n is None: return super().copyfile(src,dst)
        while n>0:
            buf=src.read(min(65536,n))
            if not buf: break
            dst.write(buf); n-=len(buf)
os.chdir(sys.argv[1]); ThreadingHTTPServer(("", int(sys.argv[2]) if len(sys.argv) > 2 else 8777), H).serve_forever()
