# DBMS 통합v2 한국어 검수 안내

한국어 통합본을 사용하는 독자가 현장에서 데이터를 수집하고, 이상을 조사하고, 운영을 이어 가는 순서로 읽을 수 있도록 구성했습니다.
기존 **DBMS(통합)**과 **DBMS(통합v2)**는 같은 브랜치에서 선택합니다. 영어와 일본어는 한국어 리뷰 후의 작업으로 남겼습니다.

## 두 매뉴얼 열기

로컬 Hugo 환경에서는 [기존 통합본](http://localhost:12345/kr/dbms/)과
[한국어 통합v2](http://localhost:12345/kr/dbms-v2/)를 각각 엽니다.
다른 포트를 사용하면 주소의 포트만 바꿉니다. 리뷰 URL은 공개 배포 주소로 안내하지 않습니다.

```bash
hugo server -D --bind 127.0.0.1 --port 12345
```

| 검토 자료 | 사용 방법 |
|---|---|
| [원문 대응표](migration.csv) | 기존 354개 문서의 원래 제목·주소, v2 대표 문서와 함께 옮긴 경로, 버전 표시 건수 대조 |
| [예제 결과표](examples.csv) | 시작 실습, 시계열 SQL과 준비문, 파일 조회, 함수 첫 예제, 산업 사례에서 확인한 496개 항목을 위치별로 확인 |
| [검증 내역과 한계](verification.md) | DBMS 설치본, 화면, SQL, 드라이버, 미검증 범위 및 독자 검수 조치 확인 |
| [다시 검사하는 방법](../../tools/dbms-v2/README.md) | 빌드 검사, 본문과 다운로드 대조, DB 실습, 구문도와 오류 사전 갱신 |

CSV에 있는 `/kr/` 경로 앞에 로컬 서버의 주소와 포트를 붙입니다. 각 원문에서 가져온 페이지는
상단의 **원문 비교**로도 돌아갈 수 있습니다. 새 실습에는 대응하는 원문이 없을 수 있습니다.

## 먼저 확인할 여섯 장면

| 독자의 질문 | 확인할 경로 | 기대하는 결과 |
|---|---|---|
| 설비 데이터로 어떤 일을 할 수 있나? | [에지 산업용 데이터 플랫폼](http://localhost:12345/kr/dbms-v2/getting-started/edge-platform/) → [PRESS-07 정지 조사](http://localhost:12345/kr/dbms-v2/getting-started/press-incident/) | 측정과 수신의 차이로 72°C와 79°C를 설명하고 작업 21과 모델 MX7의 문서 연결 |
| 처음 접속해 값을 확인하려면? | [처음 시작하기](http://localhost:12345/kr/dbms-v2/getting-started/) → 첫 센서 → 두 모터 → Python | 한 번 입력한 다섯 행을 같은 계정으로 조회하고 두 모터의 건수·최저·최고 비교 |
| 적재 전에 거부 행을 알 수 있나? | [오류 행 찾기](http://localhost:12345/kr/dbms-v2/cookbook/validate-csv/) → [정상 행부터 반영](http://localhost:12345/kr/dbms-v2/ingestion/validate-load/#load) | 같은 세션에서 읽기 오류 1건과 대상 오류 2건을 구분. 중복을 빼고 ID 1~4 확인 |
| 21초의 경보에서 어떤 값을 표시하나? | [보간과 시각 조인](http://localhost:12345/kr/dbms-v2/query/joins/interpolate/) | ASOF 324, NEAREST 484, 보간 444. 허용 간격을 3초로 낮추면 NULL |
| 파일에서 처음 몇 행만 요청하면 어떻게 되나? | [범위 요청 시각화](http://localhost:12345/kr/dbms-v2/files/read/remote-read/ranges/) | 같은 세 행을 받는 두 조회에서 HTTP 206과 200, 첫 응답과 총 전송량을 구분 |
| 장애가 나면 무엇부터 확인하나? | [Express 조회 제한](http://localhost:12345/kr/dbms-v2/troubleshooting/express-3038/) → [백업과 복원 결과](http://localhost:12345/kr/dbms-v2/cookbook/check-restore/) | 조회가 막힌 동안 사용할 로그와 복원 뒤 원본을 대조할 기준 확인 |

### 탐색과 표시

- [문서 지도](http://localhost:12345/kr/dbms-v2/reference/manual-map/)는 기존 20개 장을 17개 분야로 연결합니다.
- `Ctrl+K` 또는 `⌘+K`로 `보간`, `V$INSERT_ERRORS`, `READ_REMOTE_MAX_SPOOL_BYTES`, `ERR-02393`,
  `42P01`을 찾습니다. 설정·카탈로그·오류 표에서 해당 항목을 고르면 본문으로 이동합니다.
- [SQL 문법도](http://localhost:12345/kr/dbms-v2/sql/grammar/)의 파란 항목을 선택해 관련 문서로 이동합니다.
  좁은 화면에서 확대와 텍스트 문법도 확인합니다.
- [함수 찾기](http://localhost:12345/kr/dbms-v2/sql/functions/)에서 `AVG`를 선택하고 첫 SQL, 문법 형식과 실행 기록을 구분합니다.
  **SQL만 복사**가 있는 기록에서 프롬프트와 출력 행이 제외되는지 확인합니다.
- [버전 안내](http://localhost:12345/kr/dbms-v2/release-notes/)에서 최초 지원, 동작 변경, 지원 종료를 구분합니다.
  예제에 표시한 실행 환경과 기능의 최소 지원 시점도 따로 확인합니다.

## 화면 기록

[첫 화면](../../static/images/dbms-v2/review/home.png) ·
[데스크톱 구문도](../../static/images/dbms-v2/review/syntax.png) ·
[모바일 구문도](../../static/images/dbms-v2/review/syntax-mobile.png) ·
[모바일 정지 경보](../../static/images/dbms-v2/review/press-mobile.png) ·
[어두운 모드의 시간 조인](../../static/images/dbms-v2/review/join-dark.png)

![에지에서 시작하는 산업용 데이터 플랫폼 첫 화면](../../static/images/dbms-v2/review/home.png)

화면에 사용한 로봇 사진은 [Mixabest의 KUKA Industrial Robots IR](https://commons.wikimedia.org/wiki/File:KUKA_Industrial_Robots_IR.jpg)입니다.
[CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) 조건과
[전체 사진의 저자·출처](../../data/dbms-v2/photos.yaml)를 함께 확인할 수 있습니다.
