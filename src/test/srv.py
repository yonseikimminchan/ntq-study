import http.server,sys,functools
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(s): s.send_header('Cache-Control','max-age=600'); super().end_headers()
    def log_message(s,*a): pass
H.extensions_map={**H.extensions_map,'.webmanifest':'application/manifest+json','.woff2':'font/woff2','.js':'text/javascript'}
http.server.ThreadingHTTPServer(('127.0.0.1',int(sys.argv[2])),functools.partial(H,directory=sys.argv[1])).serve_forever()
