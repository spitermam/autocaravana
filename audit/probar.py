"""Sirve solo la interfaz de la candidata, sin Internet ni mandos reales."""
import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import mimetypes
from pathlib import Path
import socket
from urllib.parse import unquote, urlsplit
import webbrowser

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--red-local',action='store_true',help='permite abrirla en otros dispositivos de tu Wi-Fi')
parser.add_argument('--puerto',type=int,default=8799)
parser.add_argument('--sin-abrir',action='store_true')
args=parser.parse_args()
root=Path(__file__).resolve().parents[1]
# Serve the app's public assets only, not the checkout, user data or diagnostic files.
allowed={'index.html','smart-display.html','aire-gold.js','manifest.webmanifest'}
allowed.update(str(p.relative_to(root)) for p in root.glob('*') if p.is_file() and p.suffix in {'.svg','.webp','.png'})
allowed.update(p.relative_to(root).as_posix() for p in (root/'gold57').glob('*.webp'))
policy="default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'none'; font-src 'self' data:; manifest-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"

class Preview(BaseHTTPRequestHandler):
    def send_page(self, write):
        key=unquote(urlsplit(self.path).path).lstrip('/') or 'index.html'
        path=root/key
        if key not in allowed or not path.is_file():
            self.send_error(404)
            return
        body=path.read_bytes()
        content=mimetypes.guess_type(key)[0] or 'application/octet-stream'
        self.send_response(200)
        self.send_header('Content-Type',content+('; charset=utf-8' if content in ('text/html','text/javascript','application/javascript') else ''))
        self.send_header('Content-Length',str(len(body)))
        self.send_header('Content-Security-Policy',policy)
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.end_headers()
        if write:self.wfile.write(body)
    def do_GET(self):self.send_page(True)
    def do_HEAD(self):self.send_page(False)

def local_ip():
    with socket.socket(socket.AF_INET,socket.SOCK_DGRAM) as sock:
        try:
            sock.connect(('192.0.2.1',9))
            return sock.getsockname()[0]
        except OSError:
            return None

with ThreadingHTTPServer(('0.0.0.0' if args.red_local else '127.0.0.1',args.puerto),Preview) as server:
    pc=f'http://127.0.0.1:{server.server_port}/'
    print(f'PC: {pc}',flush=True)
    if args.red_local:
        ip=local_ip()
        print(f'iPhone/iPad en la misma red Wi-Fi: http://{ip or "IP-DEL-PC"}:{server.server_port}/',flush=True)
    print('Vista previa visual. No introduzcas tokens. Ctrl+C para cerrar.',flush=True)
    if not args.sin_abrir:webbrowser.open(pc)
    try:server.serve_forever()
    except KeyboardInterrupt:pass
