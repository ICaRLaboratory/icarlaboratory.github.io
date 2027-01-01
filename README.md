# ICaR 연구실 홈페이지 관리

세종대학교 ICaR 연구실 홈페이지의 수정·검수·배포 절차를 정리한 내부 운영 문서입니다.

- 홈페이지: https://icarlaboratory.github.io/
- 저장소: https://github.com/ICaRLaboratory/icarlaboratory.github.io
- 운영 브랜치: `main`
- HTML·CSS·JavaScript 정적 사이트이며, 홈페이지 실행을 위한 빌드나 패키지 설치는 없습니다.

## 수정할 파일

| 수정 내용 | 파일 |
|---|---|
| 연구실 소개, 연구 분야, 교수 소개·이력, 연락처, 모집 안내 | `data/site.js` |
| 대학원생·학부연구생·졸업생 | `data/members.js` |
| 학술지·학술대회 논문 | 비공개 `advisor-cv/data/publications.json`에서 편집 → `data/publications.js` 자동 생성 |
| 연구 과제 | `data/projects.js` |
| 강의 | `data/courses.js` |
| 사진 앨범 | `data/gallery.js` |
| 홈·전체 뉴스 | `data/news.js` |
| 각 페이지의 구조 | 루트의 `index.html`, `research.html`, `members.html`, `publications.html`, `lecture.html`, `gallery.html`, `news.html`, `contact.html` |
| 공통 디자인 / Publications 디자인 | `assets/style.css` / `assets/publications.css` |
| 메뉴·언어 전환·페이지 렌더링·검색·갤러리 | `assets/site.js` |
| 홈 화면 애니메이션 / Research 시뮬레이터 | `assets/hero.js` / `assets/sim*.js` |
| Research 장치의 Three.js 시각화 | `assets/research-three.js`, `assets/three/`, `assets/vendor/` |
| 사진·그림 | `assets/img/` |

일반적인 내용 갱신은 `data/`에서 합니다. 연구 소개를 수정할 때는 제어 알고리즘·로보틱스·임베디드 시스템을 각각 독립된 연구 분야로 다룹니다.

## 자주 하는 갱신

### 논문·교수 CV 동시 갱신

논문은 비공개 `advisor-cv` 저장소의 `data/publications.json`에서 한 번만 편집합니다. 이 사이트의 `data/publications.js`는 생성 결과이며 직접 수정하지 않습니다. 같은 데이터에서 CV 논문 부분과 PDF를 생성해 기존 `assets/cv/CV_Seok_Young_Lee.pdf`도 함께 갱신합니다.

```bash
# ORCID 변경 및 기존 In Press 논문의 권·쪽 등록 후보 조회 (읽기 전용)
python3 /home/lsy/advisor-cv/tools/publications.py audit

# 공통 데이터를 검증·편집한 뒤 웹·CV 동시 생성
python3 /home/lsy/advisor-cv/tools/publications.py sync --site "$PWD"

# 파일 수정 없이 생성 결과와 PDF 최신 여부 확인
python3 /home/lsy/advisor-cv/tools/publications.py check --site "$PWD"
```

위 명령은 이 홈페이지 저장소 루트에서 실행합니다. 비공개 저장소의 README에 데이터 필드, 저자 전체·약식 표기, CV 수록·SCIE/ESCI·JCR 기준, PDF 빌드·검수 방법을 정리해 두었습니다.

- 제목·저자 순서·교신저자·게재 정보·DOI는 출판사/Crossref 기준으로 확인합니다. In Press 상태와 온라인 공개일을 정식 권·호 정보로 오인하지 않습니다.
- `audit` 결과의 `in_press`에서 `review` 후보를 확인합니다. 정식 발행 정보가 확인되면 공통 원본의 연월·게재 정보·근거를 갱신하고 `sync` → `check` 순서로 실행합니다. `check`는 원본과 생성 파일의 일치 여부를 검사하며 외부 서지 변경을 조회하지 않습니다.
- 월 표기(`Oct. 2026` 등)는 최신순 정렬에 사용됩니다. 데이터가 같으면 생성 파일을 다시 쓰거나 PDF를 불필요하게 재빌드하지 않습니다.
- 홈페이지가 전체 논문 목록이고 CV는 그 부분집합입니다. CV에 있는 논문은 반드시 홈페이지에도 있어야 하며(생성기가 검사), 국내 논문·학술대회처럼 홈페이지에만 있는 항목을 CV에 임의로 추가하지 않습니다. DOI가 없는 발표는 링크 없이 표시됩니다.
- `S. Y. Lee` 강조, 논문 수·연도별 목록, Home 최근 논문은 생성된 데이터로 자동 갱신됩니다.
- Publications의 기본값과 필터 초기화 상태는 **All**입니다. 검색은 제목·저자·학술지·학술대회명·DOI를 대상으로 하며, 직접 선택한 유형·연도는 검색 중에도 유지됩니다.
- `Hinf`, `H-infinity`는 검색할 때만 `H∞`로 처리합니다. 논문 표제·입력창·공유 주소에는 원래 표기를 유지합니다.
- Research 시뮬레이터의 논문은 `data/site.js`의 `ref`에 DOI 하나 또는 표시 순서대로 DOI 배열을 지정합니다. 논문 추가만으로 인용을 바꾸지 않으며, 원 방법과 교육용 구현의 차이는 해당 모드의 설명에 적습니다.
- 커밋 전 두 저장소의 변경사항을 확인하고 웹·CV를 함께 검수합니다. 홈페이지에는 생성된 JavaScript와 PDF만 공개하며, 비공개 TeX·공통 JSON·조회 기록은 복사하지 않습니다.

### 구성원 갱신

- `data/members.js`의 `GRAD_STUDENTS`, `UNDERGRAD_STUDENTS`, `ALUMNI`에서 관리합니다.
- 뉴스·상장 등에서 확인된 다른 영문 표기는 해당 구성원의 `searchAliases` 배열에 추가합니다. 검색에만 사용하며, 구성원 이름이나 출판된 저자 표기는 바꾸지 않습니다.
- 논문 저자인 구성원에게는 인용문에 쓰인 약자를 `byline`에 별표 없이 적습니다(예: `J. W. Lee`). 한국어 이름·영문 이름·약자 검색이 한 저자와 일치하도록 쓰는 값입니다. 동명이인이나 동일 약자가 있으면 DOI별 저자를 확인하고, 약자만으로 구분되지 않으면 연결을 보류합니다.
- 학위·연구 주제는 파일 상단의 `DEG`, `TOPIC` 상수를 사용합니다.
- Contact와 Members 본문은 선택한 언어의 이름·주소·위치·소속·직함·학위만 표시합니다. `nameEn`/`nameKo`를 함께 관리하되 화면에 병기하지 않으며, 한국어 이름이 없으면 영문 이름을 사용합니다. 학위·직함·이력은 `{ en, ko }` 형식으로 관리하고 연구 키워드·학위논문 제목·이메일·링크·날짜는 보존합니다.
- 학과 공식 명칭은 **지능정보융합학과 / Department of Artificial Intelligence and Information Technology**입니다. [학과 소개](https://dept.sejong.ac.kr/aiitdpt/intro/department-introduction.do)를 기준으로 하며, 영어 명칭을 임의 번역하지 않습니다.
- 공통 메뉴·푸터의 언어 정책은 그대로 유지합니다. 공유 연락처의 `{ en, ko }` 값을 문자열처럼 출력하지 않도록 주의합니다.
- 사진은 `assets/img/`에 넣고 `photo`에 경로를 지정합니다. 사진이 없으면 이니셜이 표시됩니다.
- 졸업 시 해당 구성원을 `ALUMNI`로 옮기고 학위 완료 구분, `graduated`, 필요한 경우 `now`를 갱신합니다.

### 사진·공지·과제 갱신

- 사진 원본은 Git에서 제외되는 `_originals/gallery/`에 보관하고 별도로 백업합니다. 공개할 웹용 사본만 `assets/img/gallery/`에 넣습니다.
- 웹용 사진은 최종 리사이즈와 JPEG 인코딩을 한 번만 수행하고, EXIF·GPS 등 메타데이터를 제거합니다. 기존 갤러리는 1400px 크기를 기준으로 제작했습니다.
- 갤러리 미리보기는 기존 공개 사진에서 `python3 tools/build-gallery-thumbnails.py`로 생성합니다(Pillow 필요). 생성된 `assets/img/gallery/thumbnails/`와 `data/gallery-thumbnails.js`를 함께 반영하고, `--check`로 누락·불일치를 확인합니다. 확대보기는 기존 사진을 사용하며 사진 원본·ID·캡션·순서는 바꾸지 않습니다.
- `data/gallery.js`에는 최신 앨범부터 추가합니다. `acronym`에는 해당 회차의 약어만, `title`에는 공식 영문명을 적습니다. 국내 학회는 `titleKo`에 국문명을 추가하면 선택한 언어의 학회명만 표시됩니다.
- 공식 개최 기간(`date`, 시작일~종료일)·국가(`country`)·도시(`city`)·행사장(`venue`)·사진 설명(`alt`)은 각각 `{ en, ko }`로 작성합니다. 약어 뒤의 연도와 연도 필터는 `date.en`에서 자동으로 가져옵니다. `alt`는 확대 화면의 설명에도 쓰입니다.
- 공지는 `data/news.js`에서 한 번만 관리합니다. 홈은 기존 30일 기준과 최대 3개 노출 규칙을 유지하며, 최근 공지가 없어도 공개된 기록이 있으면 **전체 뉴스 보기** 링크를 남깁니다.
- `news.html`은 같은 데이터의 공개된 모든 뉴스를 최신순·연도별로 보여 주며 12개씩 더 읽을 수 있습니다. 지난 뉴스는 삭제하지 않고 유지합니다. 미래 날짜·잘못된 날짜는 홈과 전체 목록에서 표시하지 않습니다. 날짜는 방문자 환경의 로컬 날짜 기준이며, 예약 항목도 공개 JS 파일에는 포함되므로 비밀 정보의 공개 예약 수단으로 사용하지 않습니다.
- 사진 연결은 뉴스에 `gallery: { albumId: "ebrc-home-2024", photoId: "ebrc-home-2024-3" }`를 추가합니다. `photoId`를 생략하면 앨범 전체로 연결됩니다. 사진·캡션·순서는 `data/gallery.js`에서만 관리합니다. 뉴스 링크는 `사진` / `Photos`로 표시하고, 사진 수는 Gallery에서 자동 계산합니다. 기존 기사 원문·논문 링크와 함께 사용할 수 있고, 앨범 추가만으로 뉴스가 자동 생성되지는 않습니다.
- 앨범과 사진의 `id`는 제목·캡션·순서를 바꿔도 유지합니다. 연결 주소는 `gallery.html?album=ebrc-home-2024&photo=ebrc-home-2024-3#2024` 형식입니다. 특정 사진을 지정하면 그 사진까지 이동하며, 클릭하거나 Enter를 누르면 기존 확대보기가 열립니다. 연도를 직접 바꾸면 앨범·사진 지정은 해제되고 기존 연도 링크·언어 설정은 유지됩니다.
- 게시 전 `node --test tests/news.test.cjs`로 중복 ID·누락된 사진·잘못된 뉴스 연결을 확인합니다. 원본 사진이나 뉴스용 중복 사본은 공개 저장소에 추가하지 않습니다.
- 연구 과제의 `status`는 `ongoing` 또는 `completed`로 구분합니다.

## 로컬 확인

저장소 루트에서 실행합니다.

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

http://127.0.0.1:8000/ 에서 확인하고, 종료할 때는 `Ctrl+C`를 누릅니다. HTML 파일을 직접 여는 것보다 HTTP 서버로 확인해야 검색 URL·탐색 동작을 배포 환경과 가깝게 점검할 수 있습니다.

- 수정한 페이지를 한국어·영어로 각각 확인합니다. 기본 언어는 한국어이며, 설명문은 `{ en, ko }` 형식으로 관리합니다.
- 모바일 너비에서도 줄바꿈, 버튼, 이미지 잘림을 확인합니다.
- 화면이 비거나 기능이 멈추면 브라우저 개발자 도구의 Console에서 오류를 확인합니다.
- 모션 감소 설정에서는 애니메이션이 정지할 수 있습니다. 콘텐츠 오류와 구분해서 확인합니다.
- Contact의 기본 연락처와 홈 링크는 JavaScript 없이도 표시됩니다. 연락처 변경 시 `data/site.js`와 `contact.html`의 영문 기본값을 함께 갱신합니다. 정상 로딩에서는 기존 한영 전환을 따르며, 관련 검사가 기본값의 일치와 스크립트 실패·지연 시 표시를 확인합니다.
- Research의 장치 화면은 자체 호스팅한 Three.js를 사용합니다. 동역학·제어기·응답 그래프는 기존 코드가 담당하며, 카메라 조작은 계산 상태를 바꾸지 않습니다. WebGL2를 사용할 수 없으면 기존 2D 화면으로 돌아갑니다. 버전·라이선스·재생성 절차는 `assets/vendor/README.md`에 있습니다.

## 검수

색상·타이포그래피·버튼 예외·언어 정책은 [사이트 디자인 기준](docs/design-guide.md)에 정리되어 있습니다. 디자인 수정 시 해당 기준과 연결된 검증을 함께 확인합니다.

내용 수정 후 기본 확인:

```bash
node --check data/site.js
node --check data/publications.js
node --check assets/site.js
node --test tests/news.test.cjs
bash -n publish.sh
git diff --check
```

위 목록 외의 JavaScript 파일을 수정했으면 해당 파일도 `node --check 파일경로`로 확인합니다.

GitHub의 **Site checks**는 푸시·풀 리퀘스트마다 문법, 게시 안전장치, 폰트, 공지, 라이선스, 페이지 표시·한영 전환·모바일 메뉴를 검사합니다. 추가 검사는 `tools/check-plan.mjs`가 변경한 파일에 맞춰 선택합니다. 논문과 CV만 갱신하면 논문 검색·구성원·인용 경로를 검사하고 3D 장치의 정밀 검사는 생략합니다. 시뮬레이터를 변경하면 수치·기구·WebGL 검사를 포함합니다.

공통 스크립트·스타일 변경, 분류되지 않은 파일, 비교 기준이 없는 경우에는 전체 검사를 실행합니다. 필요하면 **Actions → Site checks → Run workflow**에서 전체 검사를 수동 실행합니다. 이 작업 자체는 배포하지 않습니다. 실행 요약에서 선택된 검사, 통과 수, 실패 항목과 원인을 확인합니다. 로컬 실행과 검사별 범위는 [tests/README.md](tests/README.md)를 참고합니다.

`publish.sh`를 수정했을 때는 다음 검사도 실행합니다. 이 검사는 임시 저장소와 로컬 원격 저장소만 사용하며 실제 홈페이지에는 푸시하지 않습니다.

```bash
python3 -m unittest discover -s tests -p test_publish.py -v
```

폰트 변경 시에는 [assets/fonts/README.md](assets/fonts/README.md)의 출처·라이선스를 유지하고, `tests/README.md`의 한글 커버리지·체크섬 검사를 실행합니다.

연구실 심벌·로봇 사진을 다른 곳에 게시하거나 기존 폰트 서브셋을 재생성할 때는 [자료별로 남은 확인 사항](docs/research-asset-evidence.md)을 참고합니다.

## 커밋·푸시·배포 확인

현재 저장소의 `origin`과 `main`을 그대로 사용합니다. 새 조직·저장소를 만들거나 원격 주소를 다시 등록할 필요가 없습니다.

```bash
git status --short --branch
git diff
./publish.sh "Update publication list"
```

- 필요한 도구는 **Bash, Git, Python 3, Node.js**입니다. 일상적인 내용 배포에 Playwright나 fontTools 설치가 필수인 것은 아닙니다.
- `publish.sh`는 원격 상태와 JavaScript·셸 문법을 검사한 뒤, 변경 파일과 아직 푸시하지 않은 커밋을 보여 줍니다. 범위를 검토하고 **`publish`**를 입력하면 커밋·푸시합니다.
- 일부 변경만 스테이징한 파일이나 원격보다 뒤처지거나 분기된 상태에서는 중단됩니다. 강제 푸시로 넘기지 말고 상태를 먼저 확인합니다.
- 이미 커밋했더라도 미푸시 커밋이 있으면 빈 커밋 없이 푸시할 수 있습니다. 검토 중에는 파일 수정이나 다른 Git 작업을 하지 않습니다.
- `--yes`는 검토를 마친 자동화에서만 사용합니다. 확인 입력만 생략하며 안전 검사는 유지됩니다.
- 푸시 후 GitHub Actions의 **Site checks** 결과와 Pages 배포 상태를 확인하고, 실제 홈페이지에서 변경한 페이지를 다시 확인합니다. 검사 통과나 원격 커밋 일치만으로 화면 배포 완료를 판단하지 않습니다.

## 공개 파일 주의사항

이 저장소와 홈페이지에 올리는 파일은 공개 자료로 취급합니다. 사진 원본, 개인정보가 담긴 내부 문서, 인증 정보, 로컬 캐시를 커밋하지 않습니다.

`.gitignore`와 `publish.sh`의 경로 검사는 보조 장치이지 파일 내용에 대한 비밀정보 검사가 아닙니다. 인증 정보를 커밋했다면 현재 파일만 삭제해서 푸시하지 말고, 인증 정보 폐기·재발급과 Git 이력 정리를 먼저 해야 합니다.
