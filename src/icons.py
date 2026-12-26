#!/usr/bin/env python3
"""앱 아이콘 만들기(엠블럼을 바꿀 때만 실행). pip install playwright, 크롬 필요"""
import os
from playwright.sync_api import sync_playwright
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
T='''<body style="margin:0;width:512px;height:512px;background:#102a43"><svg width="512" height="512" viewBox="0 0 120 120"><g transform="translate(60 60) scale(%s) translate(-60 -60)" fill="none" stroke="#c9a456"><circle cx="60" cy="60" r="53" stroke-width="2.4"/><circle cx="60" cy="60" r="47.5" stroke-width=".9"/><text x="60" y="81" text-anchor="middle" font-size="58" font-weight="900" fill="#f2d892" stroke="none" font-family="Noto Serif CJK KR,Noto Serif KR,serif">技</text><path d="M36 91h48" stroke-width="1.6"/></g></svg></body>'''
os.makedirs(os.path.join(ROOT,'icons'),exist_ok=True)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'),args=['--no-sandbox'])
    for name,size,sc in (('180',180,1),('192',192,1),('512',512,1),('mask',512,.78)):
        pg=b.new_page(viewport={'width':512,'height':512},device_scale_factor=size/512); pg.set_content(T%sc); pg.screenshot(path=os.path.join(ROOT,'icons',name+'.png')); pg.close()
    b.close()
