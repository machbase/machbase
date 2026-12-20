---
type: dbms
title: 파일 분석과 테이블 적재
weight: 80
toc: true
description: 센서 기록을 집계하고 저장 이력과 시각을 맞춘 뒤 필요한 열과 이미지만 테이블에 보관합니다.
nextstep: ingestion/validate-load
aliases:
  - /dbms/dfq/analysis-load/
  - /dbms-9.0/dfq/analysis-load/
---

{{< dbms_since "v9.0.0" >}}

{{< dbms-figure "file" >}}

파일에서 읽은 측정값을 먼저 조회하고, 키·시각·건수가 맞을 때 저장합니다.
특히 **같은 장비의 모든 이력**과 **그 시각 이전의 가장 최근 한 건**은 조회 기준이 다릅니다.

| 하려는 일 | 필요한 실습 자료 |
|---|---|
| 센서 CSV와 JSON을 ID로 결합 | [기본 파일 묶음](/assets/dbms-9.0/dfq/samples.zip) |
| 파일의 기준 시각에서 DB 실측값 찾기 | [배열과 시간 조인](#read-storage-join) |
| 데이터 검증 후 적재 | [대상 검사](/kr/dbms/ingestion/validate-load/)와 [저장 실습](#store-selected) |
| 라인별 직전 측정과 차이 계산 | [토픽별 CSV](#topic-files) |
| 카메라 이미지 보관 | [실제 이미지가 든 MCAP](#camera-binary) |

## 파일에서 필요한 범위만 조회 {#read-analysis}

`sensor.csv`와 `sensor.json`을 DB 서버의 `/srv/dfq`에 준비합니다. 이 두 조회는 테이블을 만들지 않습니다.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL FROM READ('/srv/dfq/sensor.csv',
 'type.id=LONG','type.v=LONG') WHERE id>=3;
SELECT A.id,A.v,B.label FROM READ('/srv/dfq/sensor.csv') A
 JOIN READ('/srv/dfq/sensor.json') B ON A.id=B.id ORDER BY A.id;
```

첫 집계는 id 3, 4, 5의 측정값 30, 40, 50을 합하므로 `N=3`, `TOTAL=120`입니다. JOIN은 id로 연결된 5행입니다. 큰 두 파일의 JOIN이
각 파일의 모든 데이터를 메모리 없이 처리한다는 의미는 아닙니다. 범위를 먼저 줄이고
계획과 자원을 확인합니다.

## 파일 관측을 저장 테이블과 결합하기 {#read-storage-join}

장치에 이력이 여러 건 있으면 `LEFT JOIN`은 같은 키의 후보들을 모두 연결합니다.
`ASOF JOIN`은 파일의 관측 시각을 넘지 않는 가장 최근의 한 행을 고릅니다.
이 실습에서는 장치별 이력이 한 건씩이라 두 결과가 같습니다.
[전체 실습 자료](/assets/dbms-9.0/array-read/samples.zip)를 내려받습니다. 전용 실습 DB를 사용하고
[anchors.csv](/assets/dbms-9.0/array-read/anchors.csv)와 [payload.jsonl](/assets/dbms-9.0/array-read/payload.jsonl)을 서버의
`/srv/dfq/array-read/`에 저장합니다. 실행 계정은 이 경로를 읽을 수 있어야 합니다.
다른 경로에 저장했다면 SQL의 경로를 바꿉니다.

<figure class="dbms-figure">
<figcaption>파일의 관측 시점에서 같은 로봇의 직전 파형 찾기</figcaption>
<div class="flow-frame">
<svg role="img" aria-label="1초에 기록된 장치 A와 B의 파형을 2초의 파일 관측에 연결합니다. 장치 C에는 앞선 이력이 없습니다." viewBox="0 0 760 232" xmlns="http://www.w3.org/2000/svg">
<title>세 로봇의 파일 기준 시각과 DB 실측 시각 비교</title>
<text x="219" y="29" class="flow-label">DB 기록 · 00:00:01</text>
<text x="485" y="29" class="flow-label">파일 기준 · 00:00:02</text>
<text x="655" y="29" class="flow-label">조회 결과</text>
<g stroke="var(--chart)" stroke-width="2" stroke-dasharray="4 5" fill="none"><path d="M219 43 V211 M485 43 V211"/></g>
<g fill="var(--wash)"><rect x="99" y="51" width="240" height="37" rx="6"/><rect x="99" y="108" width="240" height="37" rx="6"/><rect x="99" y="165" width="240" height="37" rx="6"/></g>
<g stroke="var(--a)" fill="none" stroke-width="2"><path d="M485 70 H341 m7 -6 -7 6 7 6 M485 127 H341 m7 -6 -7 6 7 6"/></g>
<path d="M485 184 H341" stroke="var(--dim)" fill="none" stroke-width="2" stroke-dasharray="5 5"/>
<g fill="var(--b)"><circle cx="485" cy="70" r="6"/><circle cx="485" cy="127" r="6"/><circle cx="485" cy="184" r="6"/></g>
<text x="53" y="76">robot-a</text><text x="53" y="133">robot-b</text><text x="53" y="190">robot-c</text>
<text x="219" y="76">ID 1 · [10, NULL, 30]</text><text x="219" y="133">ID 2 · []</text><text x="219" y="190" class="flow-detail">기록 없음</text>
<text x="655" y="76">원소 3개</text><text x="655" y="133">빈 배열 · 길이 0</text><text x="655" y="190">미일치 · NULL</text>
</svg>
</div>
<div class="flow-compact">
<div><strong>robot-a</strong><br>이전 파형 [10, NULL, 30] · 길이 3</div>
<div><strong>robot-b</strong><br>이전 파형 [] · 길이 0</div>
<div><strong>robot-c</strong><br>이력 없음 · NULL</div>
</div>
<p>2024년 1월 1일 UTC 기준입니다. 기준 시각에서 과거로 이동해 키가 같은 실측을 선택합니다. 빈 배열과 이력 부재는 서로 다른 결과입니다.</p>
</figure>

[전체 SQL](/assets/dbms-9.0/array-read/read-join.sql)을 `machsql -f read-join.sql`로 실행합니다.

```sql
CREATE LOG TABLE M89_READ_HISTORY(ID LONG, DEVICE VARCHAR(32), TM DATETIME, A DOUBLE[65536]);
INSERT INTO M89_READ_HISTORY VALUES(1,'robot-a',FROM_TIMESTAMP(1704067201000000000),[10.0,NULL,30.0]);
INSERT INTO M89_READ_HISTORY VALUES(2,'robot-b',FROM_TIMESTAMP(1704067201000000000),[]);
EXEC TABLE_FLUSH(M89_READ_HISTORY);
SELECT L.ID, R.ID AS HISTORY_ID, ARRAY_LENGTH(R.A) AS N
FROM READ('/srv/dfq/array-read/anchors.csv','format=csv','auto_detect=false',
          'type.id=LONG','type.tm=DATETIME','timezone=UTC') L
LEFT JOIN M89_READ_HISTORY R ON L.DEVICE=R.DEVICE
ORDER BY L.ID;
SELECT L.ID, R.ID AS HISTORY_ID, ARRAY_LENGTH(R.A) AS N
FROM READ('/srv/dfq/array-read/anchors.csv','format=csv','auto_detect=false',
          'type.id=LONG','type.tm=DATETIME','timezone=UTC','source.consistency=strong') L TIMESTAMP(TM)
ASOF JOIN M89_READ_HISTORY R TIMESTAMP(TM)
ON L.DEVICE=R.DEVICE TIE LAST BY R.ID
WITH PROVENANCE AS P ORDER BY L.ID;
SELECT ID, ARRAY_LENGTH(PAYLOAD) AS N, ARRAY_VALID_MASK(PAYLOAD) AS MASK
FROM READ('/srv/dfq/array-read/payload.jsonl','format=jsonl','project.id=id','type.id=LONG',
          'project.payload=payload','type.payload=DOUBLE[65536]') ORDER BY ID;
DROP TABLE M89_READ_HISTORY;
```

| 파일 관측 ID | 저장 행 ID | 길이 N |
|---|---|---|
| 1 | 1 | 3 |
| 2 | 2 | 0 |
| 3 | NULL | NULL |

LEFT와 ASOF 예제 모두 위 세 행을 반환합니다. 두 번째 행은 일치한 저장값이 빈 배열이며
세 번째 행은 일치하는 장치가 없습니다. ASOF는 같은 장치에서 파일의 기준 시각 이하인
최신 저장 행을 선택합니다. 동일 시각의 후보는 `TIE LAST BY R.ID`로 결정합니다.
JSONL 조회는 3, 0, SQL NULL의 길이를 반환하며 첫 마스크는 16진수 `05`입니다.
[의도적 오류 SQL](/assets/dbms-9.0/array-read/array-errors.sql)과
[잘못된 원소의 JSONL](/assets/dbms-9.0/array-read/bad-payload.jsonl)로 목록 상한 및 변환
진단을 확인합니다.

상대 tick을 읽을 때는 CSV의 `type.tick=LONG`으로 정수 값을 유지합니다. VIEW에서
`FROM_TIMESTAMP(1699999999999999997 + tick * 4) AS TM`으로 원점과 4ns 단위를 적용한
뒤 JOIN 입력에 `TIMESTAMP(TM)`을 지정합니다. 서로 다른 실행의 데이터가 섞이지 않도록
장치와 세션을 함께 결합 조건에 넣습니다. READ와 READ, READ와 LOG/TAG에 같은 시간축
지정 방식을 사용합니다. [시계열 JOIN](/kr/dbms/query/joins/)에서 선택 규칙을 확인합니다.

### 상대 tick을 TAG 시간축에 맞추기

[ticks.csv](/assets/dbms-9.0/array-read/ticks.csv)를 같은 서버 경로에 저장하고,
[전체 SQL](/assets/dbms-9.0/array-read/relative-join.sql)을 실행합니다.

```sql
CREATE TAG TABLE M89_READ_TAG(DEVICE VARCHAR(32) PRIMARY KEY, TM DATETIME BASETIME,
                             ID LONG, SESSION_ID VARCHAR(32));
INSERT INTO M89_READ_TAG VALUES('robot-a',FROM_TIMESTAMP(1699999999999999997),101,'run1');
EXEC TABLE_FLUSH(M89_READ_TAG);
CREATE VIEW M89_READ_TICKS AS
SELECT ID,DEVICE,SESSION_ID,FROM_TIMESTAMP(1699999999999999997+TICK*4) AS TM
FROM READ('/srv/dfq/array-read/ticks.csv','format=csv','auto_detect=false',
          'type.id=LONG','type.tick=LONG');
SELECT L.ID, TO_TIMESTAMP(L.TM) AS TARGET_NS, R.ID AS HISTORY_ID
FROM M89_READ_TICKS L TIMESTAMP(TM)
ASOF JOIN M89_READ_TAG R ON L.DEVICE=R.DEVICE AND L.SESSION_ID=R.SESSION_ID
TOLERANCE 4ns ORDER BY L.ID;
DROP VIEW M89_READ_TICKS;
DROP TABLE M89_READ_TAG;
```

두 파일 행의 TARGET_NS는 1700000000000000001입니다. 첫 행은 정확히 4ns 차이인
저장 ID 101을 선택합니다. 두 번째 행은 세션이 다르므로 HISTORY_ID가 NULL입니다.
TAG의 BASETIME은 기본 시간축으로 사용됩니다.

<a id="store-selected"></a>

## 필요한 데이터만 저장

아래 예제는 네 컬럼 중 `id`와 `v` 두 컬럼만 골라 TRANSACTION에 넣고, 건수와 합계를 확인한 후 실습 테이블을 삭제합니다.
실습용 DB에서 같은 이름의 객체가 없을 때 실행하세요. 외부에서 받은 파일은 [적재 전 검사](/kr/dbms/sql/syntax/validate/)로 먼저 확인하세요.

```sql
CREATE TRANSACTION TABLE DFQ_SENSOR(ID LONG PRIMARY KEY,V LONG);
INSERT INTO DFQ_SENSOR SELECT id,v FROM READ('/srv/dfq/sensor.csv',
 'type.id=LONG','type.v=LONG');
SELECT COUNT(*),SUM(v) FROM DFQ_SENSOR;
DROP TABLE DFQ_SENSOR;
```

집계는 5와 150입니다. 대상 테이블의 타입, 키, DML, 트랜잭션 규칙을 따르며 파일을 읽는 것과
대상 DB에 커밋하는 것은 별개입니다. 기존 업무 테이블에는 검증 없이 반복 적재하지 않습니다. [거부된 행](/kr/dbms/files/read/troubleshooting/#load-errors)은 같은 DB 연결에서 확인하세요.

## 긴 TEXT 분석

```sql
SELECT id,LENGTH(label),SUBSTR(label,1,6),UPPER(label)
FROM READ('/srv/dfq/sensor.csv','type.label=TEXT') ORDER BY id;
```

지원하는 TEXT 문자열 연산은 LENGTH, LOWER/UPPER, SUBSTR, SUBSTRING_INDEX, INSTR,
TRIM/LTRIM/RTRIM, REPLACE, LPAD/RPAD, 연결입니다. TEXT 전체 값의 정렬, 그룹, DISTINCT를
지원하지만 모든 함수와 Cluster 지원으로 확대하지 않습니다. 기존 바이트 위치와 NULL 규칙을
유지합니다. 실제 빈 TEXT와 SQL NULL은 COUNT 및 LENGTH에서도 구분합니다.
TEXT 결과 상한은 64 MiB이며 CSV의 레코드 전체 예산은 별도로 적용합니다.

TEXT Top-N은 LIMIT+OFFSET개의 후보를 보관하지만 전체 입력의 비교 비용이 남습니다. 메모리 예산에 따라 임시 디스크를
사용하며 작은 LIMIT이 파일 읽기, 스키마 추론, 전체 정렬 비용을 모두 없애지는 않습니다.

## 파일에서 읽은 TEXT로 행 구분하기 {#topic-files}

[전체 실습 파일](/assets/dbms-9.0/time-series-sql/text-partition/samples.zip) ·
[07-dfq.sql](/assets/dbms-9.0/time-series-sql/text-partition/07-dfq.sql)

DB 서버의 빈 `/srv/dfq/text-partition` 디렉터리에 압축을 풉니다. CSV와 JSON에는 같은 측정값이 들어 있습니다. 토픽의 긴 공통 경로 뒤에 `left`
또는 `right`가 붙습니다. `type.topic=TEXT`로 읽고 전체 값을 키로 사용합니다.

```sql
SELECT id, reading,
       LAG(reading, 1) OVER (PARTITION BY topic ORDER BY id) AS prev_value
FROM READ('/srv/dfq/text-partition/topics.csv',
          'format=csv', 'header=true', 'type.topic=TEXT')
ORDER BY id;

SELECT id, reading,
       LAG(reading, 1) OVER (PARTITION BY topic ORDER BY id) AS prev_value
FROM READ('/srv/dfq/text-partition/topics.json',
          'format=json', 'type.topic=TEXT')
ORDER BY id;
```

| id | reading | prev_value |
|---:|---:|---:|
| 1 | 25 | NULL |
| 2 | 80 | NULL |
| 3 | 27 | 25 |
| 4 | 85 | 80 |

파일 경로별로 순번을 매기려면 `ROW_NUMBER`를 사용합니다. 두 경로에서 각각 1부터 시작하므로 ID 순으로 1, 1, 2, 2가 나옵니다.

```sql
SELECT id, ROW_NUMBER() OVER (PARTITION BY path ORDER BY id) AS rn
FROM READ('/srv/dfq/text-partition/paths.csv',
          'format=csv', 'header=true', 'type.path=TEXT')
ORDER BY id;
```

[MCAP의 토픽별 메시지 간격](/kr/dbms/files/read/formats/mcap/#topic-gap) ·
[TEXT 파티션의 비교 규칙](/kr/dbms/sql/syntax/window-function-over-syntax/#text-partition)

### 파일에서 토픽별 변화량 계산하기 {#file-lag-delta}

[11-files.sql](/assets/dbms-9.0/time-series-sql/window-expression/11-files.sql)

위의 `topics.csv`에서 같은 토픽의 직전 값을 직접 뺍니다. `diff`는 ID 순서로 NULL, NULL, 2, 5입니다.

```sql
SELECT id, reading,
       reading - LAG(reading, 1) OVER (PARTITION BY topic ORDER BY id) AS diff
FROM READ('/srv/dfq/text-partition/topics.csv',
          'format=csv', 'header=true', 'type.topic=TEXT')
ORDER BY id;
```

[윈도 표현식과 구버전 호환 예제](/kr/dbms/sql/syntax/window-function-over-syntax/#window-expressions)

## MCAP에서 토픽별 메시지 수 구하기 {#mcap-topic-counts}

[집계 실습](/kr/dbms/files/read/formats/mcap/#count-messages)의 `topics.mcap`에는 두 모터의 메시지가 섞여 있습니다. `target=messages`로 메시지
행을 선택하고 `topic`으로 묶습니다.

```sql
SELECT topic, COUNT(*) AS n
FROM READ(
    '/srv/dfq/mcap-count/topics.mcap', 'format=mcap', 'target=messages'
)
GROUP BY topic
ORDER BY topic;
```

| topic | n |
|---|---:|
| /motor/left | 2 |
| /motor/right | 2 |

`target=topics`는 채널 목록을 반환합니다. 메시지 건수는 위처럼 메시지 행에서 집계합니다. 같은 파일로
[토픽별 기록 간격](/kr/dbms/files/read/formats/mcap/#topic-gap)도 계산할 수 있습니다.

[05-topic.sql](/assets/dbms-9.0/dfq/mcap-count/05-topic.sql)

## 카메라 이미지를 BINARY 컬럼에 저장하기 {#camera-binary}

[실습 MCAP](/kr/dbms/files/read/formats/mcap/#mcap-images)의 카메라 토픽에서 이미지 두 장을 LOG 테이블에 한 행씩 저장합니다. 실습용 DB에서 사용하지 않는 테이블
이름을 선택합니다.

```sql
CREATE LOG TABLE DOC_CAMERA (image BINARY);

INSERT INTO DOC_CAMERA
SELECT image
FROM READ(
    '/srv/dfq/binary/robot.mcap', 'format=mcap',
    'topic=/camera/image/compressed', 'project.image=data',
    'type.image=BINARY'
);

SELECT COUNT(*) AS cnt, MIN(LENGTH(image)) AS smallest,
       MAX(LENGTH(image)) AS largest
FROM DOC_CAMERA;
```

| cnt | smallest | largest |
|---:|---:|---:|
| 2 | 2672 | 10016 |

[SDK](/kr/dbms/files/read/clients/#save-images)에서 `SELECT image FROM DOC_CAMERA`로 각 행을 받아 원본의 SHA-256과 비교합니다. 확인이 끝나면
실습에서 만든 테이블만 삭제하세요.

```sql
DROP TABLE DOC_CAMERA;
```

## DFE · COPY

SELECT 결과를 로컬 파일, S3 객체 또는 HTTPS 업로드 하나로 저장할 때 COPY를 사용합니다.

[DFQ와 DFE를 이용한 파일 변환](/kr/dbms/files/export/conversion/)

## 적재 방법 선택 {#load-method}

파일의 일반 열을 그대로 넣을 때는 [COPY FROM FILE](/kr/dbms/sql/syntax/copy-syntax/#copy-from)을 사용합니다.
열을 바꾸거나 조인·집계할 때는 [INSERT SELECT](/kr/dbms/sql/syntax/dml-syntax/#insert-select)를 사용합니다.
두 방법 모두 [적재 전 검사와 재처리](/kr/dbms/ingestion/validate-load/)를 지원합니다.
