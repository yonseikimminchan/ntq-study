#!/usr/bin/env python3
"""앱 아이콘 만들기(아이콘을 바꿀 때만 실행). pip install playwright, 크롬 필요.
색인 노트: 파랑 #2467bc, 노랑 #ffc72c. 앱 안 로고(App.jsx의 Emblem)와 여는 화면(page.html)도 같은 모양이다."""
import os
from playwright.sync_api import sync_playwright
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); B='#2467bc'
G=f'''<path d="M80 28H91Q97 28 97 34V39Q97 45 91 45H80Z" fill="#ffc72c"/><path d="M80 51.5H91Q97 51.5 97 57.5V62.5Q97 68.5 91 68.5H80Z" fill="#fff" fill-opacity=".7"/><path d="M80 75H91Q97 75 97 81V86Q97 92 91 92H80Z" fill="#fff" fill-opacity=".42"/><rect x="24" y="21" width="60" height="78" rx="11" fill="#fff"/><path d="M39.5 61L50.5 72L69 49" fill="none" stroke="{B}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>'''
T='<body style="margin:0;background:transparent"><svg width="512" height="512" viewBox="0 0 120 120" style="display:block"><rect width="120" height="120" rx="%s" fill="'+B+'"/><g transform="translate(60 60) scale(%s) translate(-60 -60)">'+G+'</g></svg>'
os.makedirs(os.path.join(ROOT,'icons'),exist_ok=True)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'),args=['--no-sandbox'])
    # 180과 mask는 기기가 모서리를 깎으므로 꽉 채운다. mask는 안전 영역(지름 80%) 안에 그림이 들어가게 줄인다
    for name,size,rx,sc in (('180',180,0,1),('192',192,27,1),('512',512,27,1),('mask',512,0,.86)):
        pg=b.new_page(viewport={'width':512,'height':512},device_scale_factor=size/512); pg.set_content(T%(rx,sc)); pg.screenshot(path=os.path.join(ROOT,'icons','note-'+name+'.png'),omit_background=True); pg.close()
    b.close()
