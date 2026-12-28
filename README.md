# 국가기술자격 통합 학습실

기능사·산업기사 35종 필기를 준비하는 설치형 웹앱입니다. 실전 CBT, 장별 개념 학습지, OX, 회독·오답노트, 문제은행 가져오기를 담았습니다.

- 앱 주소: https://yonseikimminchan.github.io/ntq-study/
- 홈 화면에 추가하면 인터넷 없이도 볼 수 있습니다.
- 로그인하면 기기끼리 학습 기록이 이어집니다.

비밀번호, 서비스 계정 키, 개인정보는 이 저장소에 올리지 마세요. `src/config.json`의 Firebase 값은 공개해도 되는 식별자이고, 기록은 `firestore.rules`가 지킵니다.

## 고치는 곳

| 무엇을 | 어디서 |
| --- | --- |
| 문항, 학습지, OX, 카드 | `src/content/*.txt` |
| 종목 정보(과목·시험시간·2027년 회차·일정)와 공통 단원 연결 | `src/content/certs.json` |
| 비교표 | `src/content/compare.json` |
| 기출 묶음(잠금) | `src/exam/families.py`(종목·과목 대응, 단원 규칙), `src/exam/extract.py`, `src/exam/bank.py` |
| 화면과 기능(공통, React) | `src/app/App.jsx`, `src/app/app.css`, `src/app/page.html` |
| 계정·오프라인·업데이트(웹앱 전용) | `src/app/store-web.js`, `src/app/web.js` |
| Firebase 연결값, 문의처 | `src/config.json` |

`index.html`, `data/`, `files.json`은 자동으로 만들어지므로 직접 고치지 않습니다.
문항 앞의 `#001` 같은 번호와 `src/content/order.json`은 학습 기록과 이어져 있으니 바꾸지 않습니다. 새 항목은 번호 없이 적으면 빌드할 때 번호가 붙습니다.

## 새 판 내기

`src/content/VERSION`의 숫자를 올리고 `src/content/changes.json` 맨 앞에 바뀐 점을 적습니다. 앱 첫 화면의 버전 줄과 ‘바뀐 점’에 그대로 나옵니다.

처음 한 번은 `npm install`로 빌드 도구(esbuild, Tailwind)를 받습니다.

```
python3 src/build.py --note "무엇이 바뀌었는지 한 줄"
python3 src/test/offline_update.py
python3 src/test/account_sync.py
git add -A && git commit -m "…" && git push
```

`main`에 올리면 GitHub Pages가 게시합니다. 설치된 앱은 열려 있을 때와 다시 열 때 `files.json`을 보고 바뀐 파일만 받은 뒤 ‘새 내용이 준비됐습니다’를 띄웁니다. `--note`에 적은 문장이 그 알림에 나옵니다.
Claude 아티팩트용 단일 HTML이 필요하면 `--artifact 파일이름`을 붙입니다.

## 기출 묶음

기출 원문과 그림은 원저작자에게 권리가 있어 평문으로 올리지 않습니다. `bank/`(PDF, 추출본, 해설, 여는 코드)는 `.gitignore`로 막아 두었고, 저장소에는 AES-GCM으로 잠근 `priv/*.enc`만 올립니다. 앱에서 여는 코드를 넣은 기기만 풀어 씁니다.

```
python3 src/exam/extract.py '전기산업기사*'   # bank/pdf 의 PDF에서 문항·정답·그림을 뽑아 bank/raw 로
python3 src/exam/bank.py                      # 정리, 중복 묶기, 단원 나누기, 잠그기
python3 src/build.py --note "…"
python3 src/test/exam_bank.py                 # 잠금·풀기·오프라인 확인(bank/code.txt 필요)
python3 src/exam/keep.py pack                 # 작업 자료를 잠가 keep/ 에 보관
```

새로 받은 저장소에서는 먼저 `python3 src/exam/keep.py restore 여는코드`로 `bank/`를 되살립니다. 앱은 `keep/`을 내려받지 않습니다.

단원 학습지는 `@ 과목 | 장`(기사 심화는 `@!`) 아래에 `%% 제목 | 개념 | 별`로 적고, `= 이름 :: 식`(공식), `. `(포인트), `! `(함정), `Q `/`A `(예제), `~ `(암기) 줄을 붙입니다. 코드는 `>c `(C) `>j `(자바) `>p `(파이썬) `>s `(SQL) `>h `(HTML) `>t `(글) 뒤에 한 줄씩, 표는 `| 칸 | 칸`으로 적고 첫 줄이 제목이 됩니다. 수식은 `\f{분자}{분모}`, `\r{근호}`, `^{}`, `_{}`로 적습니다.

## 처음 연결하기

1. GitHub: 저장소의 Settings → Pages에서 Deploy from a branch, `main`, `/ (root)`를 고릅니다.
2. Firebase: 새 프로젝트를 만들고 웹 앱을 등록해 `firebaseConfig` 값을 `src/config.json`의 `firebase`에 넣습니다.
3. Authentication에서 이메일/비밀번호 로그인을 켜고, 승인된 도메인에 `yonseikimminchan.github.io`를 넣습니다.
4. Firestore 데이터베이스를 만들고 규칙 탭에 `firestore.rules` 내용을 붙여 넣어 게시합니다.
5. 다시 빌드해 올리면 앱의 ‘계정·앱’에 로그인 화면이 나타납니다.

글꼴은 SIL Open Font License를 따릅니다(`fonts/OFL.txt`). `fb.js`는 Firebase JS SDK(Apache-2.0)를 묶은 파일입니다.

## 색과 아이콘

아이콘은 색인 노트 모양이고 파랑 `#2467bc`, 노랑 `#ffc72c`를 씁니다. 화면 색은 `src/app/app.css` 맨 위의 세 줄(밝은·다크·세피아)에 모여 있습니다. 아이콘 모양은 세 곳에 있으니 함께 고칩니다: `src/icons.py`(고친 뒤 실행하면 `icons/`가 새로 생김, 모양이 바뀌면 파일 이름도 바꿔야 크롬이 새 아이콘으로 알아봄), `src/app/App.jsx`의 `Emblem`, `src/app/page.html`.
