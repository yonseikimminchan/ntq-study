#!/usr/bin/env python3
"""앱 아이콘 만들기(엠블럼을 바꿀 때만 실행). pip install playwright, 크롬 필요"""
import os
from playwright.sync_api import sync_playwright
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
T='''<body style="margin:0;width:512px;height:512px;background:%s"><svg width="512" height="512" viewBox="0 0 120 120"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%%" stop-color="#0f2942"/><stop offset="100%%" stop-color="#1a3f63"/></linearGradient><linearGradient id="gd" x1="0" y1="0" x2="1" y2="1"><stop offset="0%%" stop-color="#e3c57c"/><stop offset="100%%" stop-color="#b08a3c"/></linearGradient></defs>
%s<g transform="translate(60 60) scale(%s) translate(-60 -60)"><g stroke="#e3c57c" stroke-width="4" stroke-linecap="round" opacity=".55"><path d="M60 15v6M60 99v6M15 60h6M99 60h6"/></g><polygon points="60,24 91,42 91,78 60,96 29,78 29,42" fill="none" stroke="url(#gd)" stroke-width="4.5" stroke-linejoin="round"/><polygon points="60,34 82,47 82,73 60,86 38,73 38,47" fill="rgba(255,255,255,0.06)" stroke="#7eb0ff" stroke-width="1.8" stroke-linejoin="round"/><circle cx="50" cy="40" r="2.6" fill="#6fd6c2"/><circle cx="60" cy="34" r="2.6" fill="#e3c57c"/><circle cx="70" cy="40" r="2.6" fill="#7eb0ff"/><path d="M44 61 L55 72 L78 48" fill="none" stroke="url(#gd)" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="44" cy="61" r="3" fill="#fff"/><circle cx="78" cy="48" r="3" fill="#fff"/></g></svg></body>'''
CARD='<rect x="6" y="6" width="108" height="108" rx="26" fill="url(#bg)" stroke="url(#gd)" stroke-width="3"/>'; FULL='<rect width="120" height="120" fill="url(#bg)"/>'
os.makedirs(os.path.join(ROOT,'icons'),exist_ok=True)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'),args=['--no-sandbox'])
    for name,size,bg,rect,sc in (('180',180,'#0f2942',FULL,1),('192',192,'transparent',CARD,1),('512',512,'transparent',CARD,1),('mask',512,'#0f2942',FULL,.86)):
        pg=b.new_page(viewport={'width':512,'height':512},device_scale_factor=size/512); pg.set_content(T%(bg,rect,sc)); pg.screenshot(path=os.path.join(ROOT,'icons',name+'.png'),omit_background=True); pg.close()
    b.close()
