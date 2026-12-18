---
type: dbms-v2
title: MCAP 읽기
weight: 80
toc: true
original: /kr/dbms/dfq/formats/mcap/
description: 토픽에서 센서 측정값을 조회하고, 메시지 한 건의 바이트와 이미지 파일·첨부 파일을 구분합니다.
nextstep: files/read/clients
---

{{< dbms_since "v9.0.0" >}}

로봇 기록 파일 하나에는 여러 토픽의 메시지와 첨부 파일이 들어갈 수 있습니다.
집계할 단위가 **채널**, **개별 메시지**, **필드의 바이트** 중 무엇인지 먼저 결정합니다.

| 목적 | 사용할 파일과 설정 |
|---|---|
| 센서값 합계와 기록 시각 | [`sensor.mcap`, `topic=/sensor`](#example-1) |
| 토픽별 메시지 수 | [`topics.mcap`, `target=messages`](/kr/dbms-v2/files/read/analysis-load/#mcap-topic-counts) |
| 같은 모터의 메시지 간격 | [`topics.mcap`에서 토픽별로 비교](#topic-gap) |
| 바이트 배열과 메시지 본문의 차이 | [`frame.mcap`의 첫 메시지](#byte-sequence) |
| 열 수 있는 사진 두 장 | [`robot.mcap`의 첨부 파일과 카메라 토픽](#mcap-images) |

`target=topics`는 채널 정보를 보여 줍니다. 측정 건수는 `target=messages`를 지정하거나 원하는 `topic`을 골라 셉니다.

원격 저장소의 한 토픽을 읽을 때는 [`remote_range`의 기본값과 인덱스의 역할](/kr/dbms-v2/files/read/remote-read/ranges/#conditions)을 확인합니다.

## 실습 준비

[실습 파일 묶음](/assets/dbms-9.0/dfq/samples.zip)을 **DB 서버**의 빈 `/srv/dfq`에 풉니다. 경로를 바꿨다면
SQL의 `/srv/dfq`도 바꿉니다. [접속과 권한 확인](/kr/dbms-v2/files/read/getting-started/) 후 SQL을 한 문장씩 실행합니다.

기본 파일의 `/sensor`에는 JSON 메시지 5개가 있습니다. [메시지 수와 디코딩](#count-messages), [ROS 2 배열](#byte-sequence), [카메라 이미지](#mcap-images)는 각 절의 별도 파일을 사용하세요.
이름이 같은 `frame.mcap`을 쓰는 실습도 서버의 **압축 해제 경로**가 다릅니다.

| 파일 묶음 | 예제에서 사용하는 경로 | 확인 기준 |
|---|---|---|
| [센서 샘플](/assets/dbms-9.0/dfq/samples.zip) | `/srv/dfq/sensor.mcap` | `/sensor`의 JSON 메시지 5건 |
| [배열 샘플](/assets/dbms-9.0/dfq/frame.zip) | `/tmp/frame.mcap` | 첫 `data` 필드 4바이트 |
| [메시지 개수 실습](#count-messages) | `/srv/dfq/mcap-count/` | `/frame`의 메시지 201건 |
| [이미지 추출 실습](/kr/dbms-v2/files/read/#binary-lab) | `/srv/dfq/binary/robot.mcap` | 첨부 파일과 카메라 토픽의 두 이미지 |

<a id="example-1"></a>

### 1. 토픽을 선택해 숫자 필드 조회

선택한 JSON 메시지의 본문을 native 컬럼으로 해석합니다.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.mcap', 'format=mcap', 'topic=/sensor') ;
```

| N | TOTAL |
| --- | --- |
| 5 | 150 |

반환 행 수: 1 · [SQL 다운로드](/assets/dbms-9.0/dfq/mcap/01.sql)

## 작업별 빠른 찾기

| 목적 | 조합한 설정 | 예제 |
|---|---|---|
| 토픽을 선택해 숫자 필드 조회 | `format`, `topic` | [예제 1](#example-1) |
| 본문과 기록 시각을 함께 조회 | `format`, `topic`, `column.time_ns`, `column.seq` | [예제 2](#example-2) |
| 메시지의 필드를 골라 투영 | `format`, `topic`, `project.key`, `project.reading`, `type.reading` | [예제 3](#example-3) |
| 메시지를 envelope로 확인 | `format`, `topic`, `columns`, `target`, `row` | [예제 4](#example-4) |
| 토픽 목록과 스키마 살펴보기 | `format`, `target`, `mode` | [예제 5](#example-5) |
| 컬럼과 SQL 타입 확인 | `format`, `topic`, `mode`, `view` | [예제 6](#example-6) |
| payload 원본을 작은 청크로 읽기 | `format`, `topic`, `target`, `row`, `mode`, `raw.representation`, `raw.chunk_bytes` | [예제 7](#example-7) |
| 토픽의 메시지 수 조회하기 | `topic`, `COUNT(*)` | [집계 예제](#count-messages) |
| 바이트 배열을 한 값으로 읽기 | `project.d=data`, `type.d=BINARY` | [4바이트 예제](#byte-sequence) |
| JPEG와 PNG 저장 | `target=attachments` 또는 `topic` | [이미지 실습](#mcap-images) |

[전체 옵션](#전체-포맷-옵션) · [오류와 해결](#오류와-해결) · [타입과 구조](#타입-구조-표현의-상세-규칙)

긴 출력은 앞부분만 표시합니다. 실제 반환 행 수와 표시한 예시 행 수를 구분하세요.

## 파일과 조회 대상

```text
sensor.mcap
 └─ channel: /sensor
     ├─ message 0: sequence=0, log_time=1000000000 → {id:1,v:10}
     ├─ message 1: sequence=1, log_time=1000000001 → {id:2,v:20}
     └─ ... 5 messages

 topic=/sensor                  → native id/v
 target=messages + row=0         → 첫 메시지
 raw.representation=message_bytes → 첫 메시지 payload 원본
 mode=raw (stored)              → MCAP 파일 자체
```

## 옵션 조합 예제

<a id="example-2"></a>

### 2. 본문과 기록 시각을 함께 조회

기록 시각과 본문에 포함된 시각은 별개입니다.

```sql
SELECT id,v,time_ns,seq
FROM READ('/srv/dfq/sensor.mcap', 'format=mcap', 'topic=/sensor',
 'column.time_ns=meta.mcap.log_time',
 'column.seq=meta.mcap.sequence') ORDER BY id LIMIT 3;
```

| id | v | time_ns | seq |
| --- | --- | --- | --- |
| 1 | 10 | 1000000000 | 0 |
| 2 | 20 | 1000000001 | 1 |
| 3 | 30 | 1000000002 | 2 |

반환 행 수: 3 · [SQL 다운로드](/assets/dbms-9.0/dfq/mcap/02.sql)

<a id="example-3"></a>

### 3. 메시지의 필드를 골라 투영

선택 토픽의 해석 가능한 필드만 투영합니다.

```sql
SELECT key,reading
FROM READ('/srv/dfq/sensor.mcap', 'format=mcap', 'topic=/sensor',
 'project.key=id',
 'project.reading=v',
 'type.reading=DOUBLE') ORDER BY key LIMIT 3;
```

| key | reading |
| --- | --- |
| 1 | 10.0 |
| 2 | 20.0 |
| 3 | 30.0 |

반환 행 수: 3 · [SQL 다운로드](/assets/dbms-9.0/dfq/mcap/03.sql)

<a id="example-4"></a>

### 4. 메시지를 envelope로 확인

본문의 논리 구조를 한 행씩 확인합니다.

```sql
SELECT DATA
FROM READ('/srv/dfq/sensor.mcap', 'format=mcap', 'topic=/sensor',
 'columns=envelope',
 'target=messages',
 'row=0') ;
```

| DATA |
| --- |
| {"id":1,"v":10} |

반환 행 수: 1 · [SQL 다운로드](/assets/dbms-9.0/dfq/mcap/04.sql)

<a id="example-5"></a>

### 5. 토픽 목록과 스키마 살펴보기

메시지 본문 대신 파일의 토픽 목록을 읽습니다.

```sql
SELECT *
FROM READ('/srv/dfq/sensor.mcap', 'format=mcap', 'target=topics',
 'mode=data') ;
```

| SOURCE | CHANNEL_ID | TOPIC | SCHEMA_ID | SCHEMA_NAME | MESSAGE_ENCODING |
| --- | --- | --- | --- | --- | --- |
| /srv/dfq/sensor.mcap | 1 | /sensor | 1 | Sensor | json |

반환 행 수: 1 · [SQL 다운로드](/assets/dbms-9.0/dfq/mcap/05.sql)

<a id="example-6"></a>

### 6. 컬럼과 SQL 타입 확인

토픽 선택에 따른 반환 컬럼을 확인합니다.

```sql
SELECT COLUMN_NAME,SQL_TYPE
FROM READ('/srv/dfq/sensor.mcap', 'format=mcap', 'topic=/sensor',
 'mode=inspect',
 'view=columns') ORDER BY COLUMN_ORDINAL;
```

| COLUMN_NAME | SQL_TYPE |
| --- | --- |
| id | LONG |
| v | LONG |

반환 행 수: 2 · [SQL 다운로드](/assets/dbms-9.0/dfq/mcap/06.sql)

<a id="example-7"></a>

### 7. payload 원본을 작은 청크로 읽기

JSON 표현이 아닌 원래 메시지 payload 바이트입니다. _OFFSET 순으로 재결합합니다.

```sql
SELECT *
FROM READ('/srv/dfq/sensor.mcap', 'format=mcap', 'topic=/sensor',
 'target=messages',
 'row=0',
 'mode=raw',
 'raw.representation=message_bytes',
 'raw.chunk_bytes=16') ;
```

결과는 2행이며 반환 열은 `_SOURCE`, `_TARGET`, `_ROW`, `_FIELD`, `_OFFSET`, `_LENGTH`, `_TOTAL_SIZE`, `_LAST`, `_CONTENT`, `_META`입니다.

반환 행 수: 2 · [SQL 다운로드](/assets/dbms-9.0/dfq/mcap/07.sql)

## 수치 배열 반환

해석한 메시지에서 지원되는 고정과 가변 길이 수치 배열 필드를 선택합니다.
반환 타입은 `type.payload=DOUBLE[65536]`처럼 지정합니다. 중첩 배열이나 선언 상한을 넘는 입력의
처리는 [READ의 숫자 목록 변환](/kr/dbms-v2/files/read/read-options/#typed-numeric-array)을 참고하십시오.

### ROS 2 바이트 배열 읽기 {#byte-sequence}

[실습 파일](/assets/dbms-9.0/dfq/frame.zip)을 DB 서버의 `/tmp`에 풉니다. `/frame` 토픽의 `data` 필드는 `uint8[]`입니다. 첫 메시지는 4바이트, 나머지 200개는 각각 4,000바이트입니다. 다른 경로를 쓰면 모든 예제의 경로를 바꾸세요.

메시지 수만 필요하면 [토픽별 집계](#count-messages)를 참고하세요. 두 실습의 `frame.mcap`은 같은 파일입니다.

| `type.d` | 첫 메시지의 결과 |
|---|---|
| 생략 | TEXT로 표현한 JSON 숫자 목록 `[255,216,255,224]` |
| `BINARY`, `VARBINARY` | 4바이트. machsql 표시값은 `FFD8FFE0` |
| `DOUBLE[16]` | 상한 16, 실제 길이 4인 숫자 ARRAY |

```sql
SELECT d FROM READ('/tmp/frame.mcap', 'format=mcap', 'topic=/frame',
    'project.d=data') LIMIT 1;
```

`project.d=data`는 메시지에서 `data` 필드를 선택하고 `type.d=BINARY`는 그 값을 한 행에 하나의 BINARY로 반환합니다. 첫 네 바이트는 JPEG
시작부를 본뜬 시험값입니다. 실제 이미지는 [이미지 추출 실습](#mcap-images)을 사용하세요.

```sql
SELECT d
FROM READ(
    '/tmp/frame.mcap', 'format=mcap', 'topic=/frame',
    'project.d=data', 'type.d=BINARY'
)
LIMIT 1;

SELECT LENGTH(d) AS bytes, TO_HEX(d) AS hex_value
FROM READ(
    '/tmp/frame.mcap', 'format=mcap', 'topic=/frame',
    'project.d=data', 'type.d=VARBINARY'
)
LIMIT 1;

SELECT COUNT(*) AS cnt, MIN(LENGTH(d)) AS min_bytes,
       MAX(LENGTH(d)) AS max_bytes, SUM(LENGTH(d)) AS total_bytes
FROM READ(
    '/tmp/frame.mcap', 'format=mcap', 'topic=/frame',
    'project.d=data', 'type.d=BINARY'
);
```

`LENGTH`는 4, `TO_HEX`는 `FFD8FFE0`을 반환합니다. 전체 메시지를 집계하면 다음과 같습니다.

| cnt | min_bytes | max_bytes | total_bytes |
|---:|---:|---:|---:|
| 201 | 4 | 4000 | 800004 |

ROS 2 CDR의 `uint8[]`, `byte[]`, 고정 배열, 스칼라와 중첩 레코드는 저장된 바이트 순서를 유지합니다. 필드 앞의 정렬 패딩, 바깥 길이 접두사와 단일
문자열의 종단 NUL은 제외합니다. 복합값 내부 패딩과 바이트 배열 끝의 0은 유지합니다.

JSON 메시지는 [JSON 원문 규칙](/kr/dbms-v2/files/read/formats/json/#field-bytes)을 따릅니다. 스키마와 첨부 파일의 `DATA`는 저장된 내용을 반환합니다. 전체 메시지는
[RAW 조회](/kr/dbms-v2/files/read/extract/#binary-or-raw)를 사용하세요.

### 가변 길이 ARRAY를 받을 수 없는 경우 {#array-client}

`LIMIT 1`으로 첫 메시지만 확인합니다. 전체 파일을 조회하려면 상한을 가장 긴 입력에 맞춰 4,000 이상으로 지정하세요.

```sql
SELECT d FROM READ('/tmp/frame.mcap', 'format=mcap', 'topic=/frame',
    'project.d=data', 'type.d=DOUBLE[16]') LIMIT 1;
```

machsql에서 성공해도 애플리케이션 드라이버가 가변 길이 결과를 처리하지 못하면 오류가 납니다. 첫 원소만 필요하면 서버에서 추출하세요. 결과는 255입니다.

```sql
SELECT ARRAY_AT(d, 0) AS first_byte FROM READ('/tmp/frame.mcap', 'format=mcap', 'topic=/frame',
    'project.d=data', 'type.d=DOUBLE[16]') LIMIT 1;
```

조회 대상이 모두 4개 원소일 때만 다음 변환을 사용합니다. 첫 메시지에서 `[255,216,255,224]`가 반환됩니다. 길이가 다른 메시지가 섞인 전체 파일에는 적용하지
마세요.

```sql
SELECT CAST(d AS DOUBLE[4]) AS four_bytes FROM READ('/tmp/frame.mcap', 'format=mcap', 'topic=/frame',
    'project.d=data', 'type.d=DOUBLE[16]') LIMIT 1;
```

[클라이언트 점검](/kr/dbms-v2/files/read/clients/#variable-array) · [읽기 통계](/kr/dbms-v2/files/read/operations/#source-bytes)

## 토픽의 메시지 수 조회하기 {#count-messages}

Machbase 9.0 Standard Edition에서 토픽별 메시지 수만 확인하려면 `decode`를 생략하고 `COUNT(*)`를 사용합니다.

[MCAP 집계 실습 파일](/assets/dbms-9.0/dfq/mcap-count/samples.zip) ·
[01-count.sql](/assets/dbms-9.0/dfq/mcap-count/01-count.sql) ·
[02-decode.sql](/assets/dbms-9.0/dfq/mcap-count/02-decode.sql) ·
[03-filter.sql](/assets/dbms-9.0/dfq/mcap-count/03-filter.sql)

DB 서버의 빈 `/srv/dfq/mcap-count` 디렉터리에 압축을 풉니다. 아래 예제는 [바이트 배열 실습](#byte-sequence)과 같은 `frame.mcap`을
사용합니다. 이미 `/tmp`에 풀었다면 이 파일의 경로만 `/tmp/frame.mcap`으로 바꾸면 됩니다.

```sql
SELECT COUNT(*) AS n
FROM READ(
    '/srv/dfq/mcap-count/frame.mcap', 'format=mcap', 'topic=/frame'
);
```

결과는 **201**입니다. `/frame`의 첫 메시지에는 4바이트, 나머지 200개에는 각각 4,000바이트의 ROS 2 `uint8[]` 배열이 있습니다.

위와 같이 한 토픽의 행 수만 집계하면 Machbase는 CDR 배열의 길이와 범위를 검사한 뒤 사용하지 않는 배열의 TEXT 변환을 생략할 수 있습니다. 변환 결과가 TEXT
크기 한도에 들어간다고 확정할 수 없으면 실제로 변환해 검사합니다.

### 전체 행과 값이 있는 행 구분하기

```sql
SELECT COUNT(data) AS n
FROM READ(
    '/srv/dfq/mcap-count/frame.mcap', 'format=mcap', 'topic=/frame'
);

SELECT COUNT(*) AS messages, COUNT(reading) AS non_null
FROM READ(
    '/srv/dfq/mcap-count/nullable.mcap', 'format=mcap', 'topic=/sensor'
);
```

`COUNT(data)`는 `data`가 NULL인 행을 제외합니다. `frame.mcap`은 모든 행에 값이 있으므로 결과가 201입니다. `nullable.mcap`의
`reading`은 차례로 10, NULL, 30입니다.

| messages | non_null |
|---:|---:|
| 3 | 2 |

### 메시지 길이로 필터링하기

```sql
SELECT COUNT(*) AS n
FROM READ(
    '/srv/dfq/mcap-count/frame.mcap', 'format=mcap', 'topic=/frame'
)
WHERE LENGTH(data) > 100;

SELECT COUNT(*) AS n
FROM READ(
    '/srv/dfq/mcap-count/frame.mcap', 'format=mcap', 'topic=/frame',
    'project.payload=data', 'type.payload=BINARY'
)
WHERE LENGTH(payload) > 100;
```

두 결과는 모두 200입니다. 첫 쿼리는 JSON 숫자 목록을 표현한 TEXT의 길이를, 둘째 쿼리는 `data` 배열의 실제 바이트 수를 검사합니다. 다른 입력에서는 결과가
달라질 수 있습니다.

`COUNT(data)`와 본문 조건이 있는 조회는 필드 값을 확인해야 합니다. `WHERE`, `JOIN`, `GROUP BY` 또는 정렬을 추가하면 단일 `COUNT(*)`와
같은 최적화를 기대할 수 없습니다. BINARY의 NULL 여부로 집계할 때는 `COUNT(LENGTH(payload))`를 사용합니다.

### 디코딩 옵션 선택하기 {#count-decode}

```sql
SELECT COUNT(*) AS n
FROM READ(
    '/srv/dfq/mcap-count/frame.mcap', 'format=mcap', 'topic=/frame',
    'decode=auto'
);

SELECT COUNT(*) AS n
FROM READ(
    '/srv/dfq/mcap-count/frame.mcap', 'format=mcap', 'topic=/frame',
    'decode=none'
);
```

| 설정 | 사용할 때 | 결과 |
|---|---|---:|
| 생략 | 토픽의 메시지 수를 세거나 해석 가능한 본문을 필드로 조회 | 201 |
| `decode=auto` | 공통 메시지 컬럼과 함께 디코딩 상태 확인 | 201 |
| `decode=none` | 본문 해석 없이 공통 메시지 정보 조회 | 201 |

옵션에 따라 반환 컬럼과 검출되는 오류가 달라집니다. [손상된 본문 비교](/kr/dbms-v2/files/read/troubleshooting/#mcap-decode-errors) ·
[읽기 통계](/kr/dbms-v2/files/read/operations/#source-bytes) · [여러 토픽 집계](/kr/dbms-v2/files/read/analysis-load/#mcap-topic-counts)

## MCAP에서 JPEG와 PNG 추출하기 {#mcap-images}

[바이너리 실습](/kr/dbms-v2/files/read/#binary-lab)의 `robot.mcap`에는 같은 JPEG와 PNG가 첨부 파일과 카메라 토픽 양쪽에 들어 있습니다. 촬영 데이터가 어디에
저장됐는지 먼저 확인합니다.

```text
robot.mcap
├── attachments
│   ├── front.jpg
│   └── rear.png
└── /camera/image/compressed
    └── sensor_msgs/msg/CompressedImage
        ├── header
        ├── format
        └── data  →  project.image=data, type.image=BINARY
```

실습 원본 · [front.jpg](/assets/dbms-9.0/dfq/binary/samples/front.jpg) ·
[rear.png](/assets/dbms-9.0/dfq/binary/samples/rear.png)

| 전방 카메라 예시 · JPEG | 후방 카메라 예시 · PNG |
|---|---|
| ![왼쪽부터 흰색과 노란색으로 시작하는 320×240 전방 시험 패턴](/assets/dbms-9.0/dfq/binary/samples/front.jpg) | ![왼쪽부터 남색과 파란색으로 시작하는 320×240 후방 시험 패턴](/assets/dbms-9.0/dfq/binary/samples/rear.png) |
| `front.jpg` · 10,016바이트 | `rear.png` · 2,672바이트 |

위 두 그림은 파일에서 꺼낼 시험용 원본입니다. 색상 띠의 순서가 다르므로 두 결과가 뒤바뀌었는지 육안으로 확인할 수 있습니다.
내용을 정확히 비교할 때는 [Python 검증](/kr/dbms-v2/files/read/clients/#save-images)을 사용하세요.
같은 이미지가 두 위치에 있으므로 첨부 파일 수와 토픽의 메시지 수를 더하면 사진을 중복 집계합니다.

### 첨부 파일 이름으로 찾기

```sql
SELECT NAME, MEDIA_TYPE, SIZE, LOG_TIME, CREATE_TIME
FROM READ(
    '/srv/dfq/binary/robot.mcap', 'format=mcap', 'target=attachments'
)
ORDER BY LOG_TIME;
```

| NAME | MEDIA_TYPE | SIZE |
|---|---|---:|
| front.jpg | image/jpeg | 10016 |
| rear.png | image/png | 2672 |

`SIZE`는 바이트 수입니다. `LOG_TIME`은 기록 시각, `CREATE_TIME`은 생성 시각이며 단위는 나노초입니다. 이름이 중복되면 `WHERE`에
`AND LOG_TIME = 1700000000000000000`처럼 원하는 기록 시각을 추가합니다.

```sql
SELECT DATA
FROM READ(
    '/srv/dfq/binary/robot.mcap', 'format=mcap', 'target=attachments',
    'type.DATA=BINARY'
)
WHERE NAME = 'front.jpg'
LIMIT 1;
```

### 카메라 토픽에서 한 장 읽기

첨부가 비어 있어도 토픽에 이미지가 있을 수 있습니다. `SCHEMA_NAME`이 `sensor_msgs/msg/CompressedImage`인 행의 `TOPIC`을 확인합니다.

```sql
SELECT TOPIC, SCHEMA_NAME, MESSAGE_ENCODING
FROM READ(
    '/srv/dfq/binary/robot.mcap', 'format=mcap', 'target=topics'
);

SELECT image
FROM READ(
    '/srv/dfq/binary/robot.mcap', 'format=mcap',
    'topic=/camera/image/compressed', 'project.image=data',
    'type.image=BINARY'
)
LIMIT 1;
```

첫 메시지의 `data`에는 JPEG 10,016바이트가 있습니다. CDR 헤더와 배열 길이는 제외됩니다. 두 번째 메시지는 PNG 2,672바이트입니다.
[Python으로 파일 저장하기](/kr/dbms-v2/files/read/clients/#save-images) ·
[BINARY 컬럼에 적재하기](/kr/dbms-v2/files/read/analysis-load/#camera-binary)

## 토픽별 메시지 간격 계산하기 {#topic-gap}

[TEXT 파티션 실습](/kr/dbms-v2/files/read/analysis-load/#topic-files)의 `topics.mcap`에는 `/motor/left`와 `/motor/right`가 번갈아
기록되어 있습니다. `TOPIC`을 TEXT로 지정하고 각 토픽의 기록 시각 순으로 직전 시각을 구합니다. 이 예제의 나노초 시각은 LONG 범위 안에 있고 토픽 내에서 중복되지
않습니다.

Machbase 9.0 Standard Edition에서는 같은 토픽의 직전 시각을 직접 뺄 수 있습니다. 두 시각 모두 LONG으로 변환하여 나노초 단위로 계산합니다.

```sql
SELECT topic, CAST(log_time AS LONG) AS ts,
       CAST(log_time AS LONG) - LAG(CAST(log_time AS LONG), 1) OVER (
           PARTITION BY CAST(topic AS TEXT) ORDER BY CAST(log_time AS LONG)
       ) AS gap_ns
FROM READ('/srv/dfq/text-partition/topics.mcap',
          'format=mcap', 'target=messages')
ORDER BY ts;
```

[11-files.sql](/assets/dbms-9.0/time-series-sql/window-expression/11-files.sql)

하위 쿼리로도 같은 결과를 얻습니다. 아래 결과표는 두 쿼리에 공통입니다.

```sql
SELECT topic, ts, ts - prev_ts AS gap_ns
FROM (
    SELECT topic, CAST(log_time AS LONG) AS ts,
           LAG(CAST(log_time AS LONG), 1) OVER (
               PARTITION BY CAST(topic AS TEXT) ORDER BY CAST(log_time AS LONG)
           ) AS prev_ts
    FROM READ('/srv/dfq/text-partition/topics.mcap',
              'format=mcap', 'target=messages')
) Q
ORDER BY ts;
```

| topic | ts | gap_ns |
|---|---:|---:|
| /motor/left | 1700000000000000000 | NULL |
| /motor/right | 1700000000001000000 | NULL |
| /motor/left | 1700000000005000000 | 5000000 |
| /motor/right | 1700000000009000000 | 8000000 |

왼쪽 모터의 기록 간격은 5밀리초, 오른쪽은 8밀리초입니다. 각 토픽의 첫 행은 간격을 계산할 이전 메시지가 없습니다.

[07-dfq.sql](/assets/dbms-9.0/time-series-sql/text-partition/07-dfq.sql)

## 오류와 해결

### 지원하지 않는 옵션 사용

```sql
SELECT *
FROM READ('/srv/dfq/sensor.mcap',
 'format=mcap',
 'unknown_option=true');
```

예상 오류: `INVALID_OPTION`. `unknown_option`을 제거하세요. [옵션표](#전체-포맷-옵션)에서 정확한 이름과 대소문자를 확인합니다.

[오류 SQL 다운로드](/assets/dbms-9.0/dfq/mcap/08.sql)

### 형식 또는 선택 조건 오류

```sql
SELECT *
FROM READ('/srv/dfq/bad.mcap',
 'format=mcap');
```

예상 오류: `CORRUPT_DATA`. `bad.mcap`는 의도적으로 손상된 샘플입니다. 원본을 다시 받거나 정상 실습 파일로 바꿔 조회하세요.

[오류 SQL 다운로드](/assets/dbms-9.0/dfq/mcap/09.sql)

## 전체 포맷 옵션

| 옵션 | 기본값 | 허용값과 범위 | 역할 |
|---|---|---|---|
| `topic` | 지정하지 않음 | 형식별 규칙 참조 | 대소문자를 구분하는 정확한 MCAP 토픽명 |
| `remote_range` | false | true, false | [원격 파일 한 개의 토픽을 범위로 읽기](/kr/dbms-v2/files/read/remote-read/ranges/#binary). 강한 일관성을 선택하면 전체 사본 사용 |
| `decode` | 지정하지 않음 | none,auto | 명시적인 메시지 해석 정책. 생략한 자동 native 조회와 구분  · [생략과 명시의 차이](#count-decode) |
| `sensor` | 지정하지 않음 | points,pixels,joints | 해석된 points/pixels/joints 배열 선택 |
| `names` | 지정하지 않음 | CSV 인용을 사용하는 쉼표 목록 | 원본 순서대로 출력 컬럼명 지정 |
| `type.*` | 지정하지 않음 | VARCHAR,TEXT,SHORT,INTEGER,LONG,USHORT,UINTEGER,ULONG,FLOAT,DOUBLE,DECIMAL,NUMERIC,DATETIME,TIMESTAMP,JSON,BINARY,VARBINARY | 열별 SQL 타입. `*` 자리에 열 이름 사용  [바이트 배열 읽기](#byte-sequence) |
| `filename` | false | true / false | 출처 파일명 컬럼 추가 |
| `union_by_name` | true | true / false | 여러 입력의 컬럼 결합 정책. 형식별 제약 확인 |
| `on_error` | error | error | 복구 가능한 완전한 행의 변환 오류 처리. 손상 전체를 무시하는 기능 아님 |
| `max_uncompressed_bytes` | 1073741824 | 1–9223372036854775807 | 선택 압축 chunk/member의 해제 바이트 상한 |
| `max_spool_bytes` | 4294967296 | 1–9223372036854775807 | 실행 단위 spool 바이트 상한 |
| `parallel` | auto | auto / false (순차 실행) | 실제로 지원하는 값은 아래 조합 규칙 참조 |
| `threads` | 지정하지 않음 | 1–32 | 작업자 수 상한. 형식에 따라 순차 실행 가능 |
| `sources` | 지정하지 않음 | 쉼표 목록. 필요하면 큰따옴표로 인용 | 순서 있는 파일 목록. 위치 인자, `source`와 함께 사용 불가 |

[READ 공통 옵션](/kr/dbms-v2/files/read/read-options/)에서 `mode`, `columns`, `target`, `row`, `field`, `project.*`, `column.*`, `source`, `raw`를 확인합니다.
`parallel` 옵션이 있어도 실제 병렬 실행 여부는 형식과 입력에 따라 다릅니다.
현재 파일에서 가능한 작업은 [`view=capabilities`](/kr/dbms-v2/files/read/inspect/#목적별-탐색)로 확인하세요.

## 우선순위와 허용 조합

- 토픽은 대소문자를 포함해 정확한 이름을 사용합니다.
- 토픽을 선택하고 `decode`를 생략하면 해석 가능한 본문을 일반 열로 받습니다. `decode=auto`를 명시한 결과와는 [행 구조가 다릅니다](#count-decode).
- `message_bytes`는 직렬화된 메시지를, `payload_bytes`는 스키마 또는 첨부 파일의 원본 데이터를 반환합니다.
- `parallel=true`는 지원하지 않습니다.

[여러 파일](/kr/dbms-v2/files/read/multiple-files/#format-rules)을 읽을 때 URI는 같은 방식으로 하나씩 나열합니다. glob은 일반 경로에서만 사용합니다.
같은 토픽의 메시지를 열로 펼칠 때는 파일 간 필드 타입이 호환되는지 확인합니다.

## 타입, 구조, 표현의 상세 규칙

MCAP 파일은 여러 토픽의 메시지를 담은 기록 파일입니다. 처음에는 파일을 열고,
토픽 목록에서 이름을 확인한 뒤, 그 토픽을 지정하면 메시지 필드를 SQL 컬럼으로 읽을 수 있습니다.

위의 파일 구조와 예제 1–7은 제공하는 sensor.mcap을 기준으로 합니다.
다른 파일에서는 실제 토픽과 컬럼 이름으로 바꾸십시오. 기본 목록 조회는 본문을 해석하지 않으며,
topic만 지정한 조회는 지원되는 본문을 필드 컬럼으로 해석합니다.

### 먼저 파일 안의 메시지 확인하기

옵션 없이 읽으면 **메시지 한 개가 한 행**입니다. 메시지 본문을 해석하지 않고
토픽, 시각, 타입과 원본 조회 참조를 반환합니다. 여러 토픽이 섞이거나 일부 타입의
decoder가 없어도 파일을 탐색할 수 있습니다. 형식은 파일 내용으로 자동 감지하며,
필요하면 `'format=mcap'`으로 고정합니다. `profile=mcap.standard@1`도 형식만
고정하며 토픽이나 메시지 스키마를 고정하지 않습니다.

출력은 파일에 기록된 순서입니다. `LOG_TIME`이 증가한다고 가정하지 마십시오. 시간순
정렬이 필요하면 SQL `ORDER BY LOG_TIME`을 사용합니다. 여러 파일도 요청한 source
순서로 읽으며 자동으로 시간순 병합하지 않습니다.

실습의 sensor.mcap은 /sensor 토픽의 JSON 메시지 5개를 포함합니다.
메시지의 직렬화 payload와 MCAP 파일 전체의 원문 바이트는 서로 다릅니다.
제공한 SQL의 실행 결과는 각 예제의 결과표에서 확인합니다.

기본 조회의 `DATA`는 NULL이고 상태는 `NOT_DECODED`입니다. 이것은 원본 메시지 값이
NULL이라는 뜻이 아닙니다. `_REFS`를 통해 원본 payload를 읽을 수 있습니다.

### 토픽을 고르면 필드를 컬럼으로 조회하기

먼저 토픽 목록을 확인합니다.

`topic=`만 지정하면 지원되는 메시지의 최상위 필드를 SQL 컬럼으로 반환합니다.

이 실습의 JSON 메시지는 id=1–5와 v=10–50을 담고 있으며, 두 컬럼 모두 LONG입니다. 문자열은 TEXT, 중첩 객체와 배열은 정규 JSON을 담은
TEXT 컬럼으로 반환합니다. SQL 타입은 준비 단계에 고정하며 첫 행이 작다고 JSON으로
반환했다가 뒤에서 TEXT로 바꾸지 않습니다. TEXT 한도는 UTF-8 바이트 기준 64MiB입니다.

토픽 이름은 대소문자를 구분하는 정확한 이름입니다. `/joint_states`와
`joint_states`를 같은 이름으로 바꾸지 않습니다. 실제 공개 샘플에는
`io_teleop/joint_states`처럼 선행 `/`가 없는 토픽도 있습니다.

컬럼 전체에 별칭을 주려면 `names=`를 사용합니다. 목록 순서는 원래 컬럼 순서이며
개수가 맞아야 합니다.

같은 토픽에 서로 호환되지 않는 스키마가 섞이면 native 조회는
`SCHEMA_CHANGED` 오류입니다. 같은 필드 이름이라도 배열 길이나 중첩 필드 타입이
다르면 호환되지 않을 수 있습니다. 단순한 주석, 기본값, 타입 이름 alias의 차이는
실제 타입 구조를 비교합니다.

### 큰 이미지에서 작은 필드만 조회하기

큰 byte 배열도 기본 TEXT에 정규 JSON으로 표현하지만, JSON 숫자 배열은 원래 byte
배열보다 커질 수 있습니다. 필요한 필드만 `project`로 지정하면 출력 크기와 작업 메모리를
줄일 수 있습니다. 64MiB를 넘는 값은 원본과 canonical 청크로 조회합니다.

문자열 컬럼은 TEXT로 설명될 수 있습니다. MIN 같은 기존 SQL 함수가 VARCHAR 인자를
요구하면 실제 값보다 충분한 길이로 먼저 변환합니다. 예를 들어 format이 jpeg이면 네 글자를 보존할 수 있는 길이를 지정합니다.

`CompressedImage`의 `format`과 압축된 이미지 바이트는 조회 대상이지만, JPEG나
PNG를 픽셀로 복호화하는 기능은 지원 범위에 포함하지 않습니다.

### 전체 목록에 해석 결과를 함께 보기

`decode=auto`는 지원되는 메시지의 내용을 해석하면서 기본 공통 컬럼을 유지합니다.
`topic=/sensor`와 함께 쓰면 그 토픽만 공통 컬럼으로 반환합니다.

미지원 메시지나 잘못된 본문은 기본 목록과 원본 바이트 조회를 막지 않습니다.
`decode=auto`는 메시지별 상태와 이유를 제공합니다. 반면 native 필드 조회나 명시한
센서 의미 해석에서 실패하면 오류를 반환합니다. 컨테이너 구조, CRC, I/O, 메모리, 취소
오류는 메시지 상태로 숨기지 않습니다.

공통 컬럼의 상태 경로는 `_META.mcap`입니다. 기존 공통 READ envelope를 요청하는
`columns=envelope`에서는 같은 MCAP 확장 정보가 `_META.extensions.mcap`에 있습니다.

### DATA와 native 컬럼의 SQL 타입

TEXT로 반환해도 원래 논리 kind, source type, 배열 shape는 유지됩니다. 예를 들어 배열을
TEXT로 읽었다고 `_META.types`에서 원래 배열을 문자열 타입으로 바꾸지 않습니다.

SQL JSON 타입이 필요하면 type.필드=JSON을 명시합니다. 다음 설명의 obj는 객체 필드의 예시 이름입니다.

`type.필드=...`는 자동 선택보다 우선합니다. 이름을 바꾼 project 컬럼은
`project.payload=obj`, `type.payload=JSON`처럼 별칭으로 지정합니다. 논리 DATA의
명시 타입은 TEXT 또는 JSON입니다. JSON은 32,768바이트, TEXT는 67,108,864바이트입니다.
`mode=inspect, view=columns`에서 실제 SQL 타입과 컬럼 크기를 확인할 수 있습니다.

### TEXT 안의 JSON 필드 꺼내기

MCAP의 TEXT 객체와 배열에는 JSON_EXTRACT, JSON_EXTRACT_STRING, JSON_EXTRACT_TEXT,
JSON_EXTRACT_INTEGER, JSON_EXTRACT_DOUBLE을 사용할 수 있습니다.

예를 들어 배열을 선택하면 [1,2,true]처럼 직렬화한 TEXT를 반환합니다. `JSON_EXTRACT_TEXT`는 JSON 문자열에서
인용 부호를 제거한 내용, 객체와 배열에서는 직렬화된 JSON을 반환합니다. 잘못된 JSON과
존재하지 않는 경로는 오류입니다. `JSON_EXTRACT_STRING`은 기존처럼 없는 경로에서 NULL을
반환합니다. 문자열 반환 함수의 출력 한도 초과는 오류이며 자동 참조로 바뀌지 않습니다.

기존 두 VARCHAR 함수의 반환 한도는 TEXT 입력을 받더라도 늘어나지 않습니다. INTEGER와
DOUBLE은 기존 수치 변환 범위를 유지하며, READ가 보존한 큰 정수 원문까지 모든 JSON
수치 함수가 정밀하게 추출하도록 범위를 확장한 것은 아닙니다.

### NULL, 빈 값, 내부 NUL 구분

nodes는 object/array의 DATA를 생략하고 자식 노드를 별도로 반환합니다. native 조회의 객체와 배열 표현 규칙을 nodes 컨테이너 행에 그대로 적용하지 않습니다.

명시 JSON의 기존 NULL 동작은 유지합니다. 공통 messages DATA의 JSON null은 SQL NULL이며,
envelope/elements/nodes의 scalar JSON null은 `null` JSON 바이트로 표현합니다.

새 `JSON_EXTRACT_TEXT`는 JSON 문자열 안의 NUL도 길이에 포함해 보존합니다. 예를 들어
JSON 문자열 내용이 a, NUL, b이면 길이는 3바이트입니다. 기존 `JSON_EXTRACT`와
`JSON_EXTRACT_STRING`의 문자열 처리는 그대로여서 이 입력에서는 NUL 앞 1바이트를
반환합니다. MCAP 문자열을 native TEXT로 직접 읽을 때의 내부 NUL 오류 정책은 유지합니다.

CLI/JDBC 같은 클라이언트에서도 NUL을 포함한 값을 읽을 때는 반환 길이를 함께 사용합니다.
TEXT 입력 지원은 위 다섯 함수에 적용되며 다른 JSON 함수의 지원 확대를 뜻하지 않습니다.
문자열의 숫자 변환도 기존 규칙을 따릅니다. 예를 들어 `JSON_EXTRACT_DOUBLE`은 문자열
`bad`를 0.0으로 변환하지만 지수 범위 오류는 NULL로 반환할 수 있으므로, 숫자 문자열의
유효성 검사용 함수로 사용하지 않습니다.

### 스키마, 첨부파일, 메타데이터 살펴보기

- `topics`는 채널당 한 행, `schemas`는 schema ID당 한 행입니다. Summary에 반복된
  같은 정의를 중복 출력하지 않습니다.
- 스키마 `DATA`는 표현 가능한 UTF-8 원문을 JSON 문자열로 제공합니다. 바이너리
  스키마나 큰 원문은 참조로 조회합니다.
- 첨부파일은 설명과 크기를 반환하고 실제 내용은 원본 payload로 조회합니다.
- Metadata는 원래 레코드의 key/value별로 행을 반환합니다.

파일 `DESC`는 옵션 없는 기본 조회의 공통 컬럼을 설명합니다.

특정 토픽의 필드 타입은 다음과 같이 확인합니다.

`mode=schema`의 `DETAILS`는 READ가 생성하는 고정 JSON 컬럼입니다. `type.details=json`은
이 컬럼의 타입을 지정하지 않고 원본 MCAP 데이터에서 details라는 컬럼을 찾으므로,
그런 컬럼이 없으면 `MCAP type.* names an absent output column` 오류가 발생합니다.
DETAILS 조회에는 type 옵션을 넣지 않습니다.

토픽을 생략하면 기본 공통 메시지 컬럼의 스키마를 설명합니다. 필드 정의가 SQL JSON
셀 한도를 넘으면 DETAILS의 type.locator에 전체 정의를 읽는 참조가 반환됩니다.
전체 정의는 locator의 raw_canonical 재조회 SQL로 읽습니다. 필드별 컬럼명과 SQL
타입만 필요하면 위 inspect/columns가 간단합니다.

### 중첩 필드와 센서 배열 접근하기

`row=`는 선택한 target과 topic 결과에서의 **0부터 시작하는 메시지 순번**입니다.
MCAP의 `SEQUENCE` 값이나 타임스탬프와 구분합니다. 여러 파일에서는 선택 결과 전체의
순번입니다. `field=`에는 기존 READ의 SQL형 경로를 사용합니다.

선택 배열의 크기는 행을 지정하고 dimensions로 확인합니다. 빈 배열은 extent 0인
축을 반환하고 scalar는 축을 반환하지 않습니다.

envelope의 `_META.types`는 원본 필드 경로를 사용합니다. SQL 컬럼 별칭을 주더라도
원본 경로를 바꾸지 않습니다. 넓은 객체의 필드 주석이 작업 한도를 넘으면 개별
필드 주석 대신 객체 전체의 주석을 반환하고,
`_META.extensions.mcap.type_coverage`에 `root_only_size_limit`을 표시합니다.
명시적으로 선택한 배열의 shape는 이 축약과 별도로 제공합니다.

센서의 저장 배열을 실제 포인트, 픽셀, 관절 객체로 보려면 `sensor=`를 지정합니다.
`decode=auto`, `target=messages`, 명시적인 `row=`가 필요합니다.

예를 들어 PointCloud2 메시지에 `{x:1,y:2,z:3,intensity:0.5}`와
`{x:2,y:4,z:6,intensity:0.5}`의 두 점이 있다면 저장 padding은 점 속성으로 읽지 않습니다.
mono8 Image의 픽셀 값이나 JointState의 left/right 이름과 position 0.5/1.0도
원본 선언에 따라 해석합니다. 다음 규칙으로 빈 velocity와 effort를 구분합니다.

PointCloud2는 원래 `fields`의 이름, offset, datatype, count와 point/row 간격을
사용합니다. x/y/z의 존재를 가정하지 마십시오. Image 픽셀은 행 우선이며, 여러 채널은
원 encoding 순서로 반환합니다. JointState의 빈 선택 배열은 관절별 값에서 NULL로
보이고 메타데이터에 원래 배열이 비어 있었다는 정보를 남깁니다.

픽셀 해석은 `mono8`, `mono16`, `rgb8`, `bgr8`, `rgba8`, `bgra8`, `16UC1`,
`32FC1`을 지원 대상으로 합니다. 다른 encoding도 메시지 필드와 원본 data는 보존합니다.

### 원본 바이트와 큰 값을 청크로 읽기

예를 들어 20바이트 payload를 7바이트 청크로 읽으면 7, 7, 6바이트로 나뉩니다. `_OFFSET`은
이 **반환 byte열 안의 위치**입니다. 압축된 MCAP 파일 안의 물리 offset과 혼동하지 마십시오.
메시지 본문이 해석 불가능해도 원본 조회는 가능합니다. `message_bytes`는 메시지 전체를
대상으로 하며 임의 하위 `field`의 직렬화 byte 추출을 뜻하지 않습니다.

기본 TEXT의 한도는 64MiB이고 명시 JSON의 한도는 32KiB입니다. native/project 값이
TEXT 한도를 넘으면 `LIMIT_EXCEEDED` 오류이며, 공통과 논리 DATA는 기존 참조 경로를
사용합니다. 명시 JSON의 native/project 한도 초과도 오류입니다. 더 큰 값은 위 청크 조회로
읽습니다. NaN과 Infinity는 JSON number로 나타낼 수 없으므로 canonical 변환은 명시 오류를
반환하고 원본 메시지 바이트를 대안으로 제공합니다. 원본 바이트에 포함된 padding과
IEEE 비트는 그대로 유지합니다.

### 같은 원본 재조회와 strong snapshot

READ_SQL은 그대로 실행할 수 있는 조회문입니다. READ_TOKEN이 발급되면
[READ 공통 재조회 절차](/kr/dbms-v2/files/read/inspect/)에 따라 실제 발급된 토큰으로 실행합니다.

`_REFS`에도 조회 인자와 예제 SQL이 있습니다. 원본 메시지 작업 이름은 `raw_message`,
스키마와 첨부 원문은 `raw_payload`, canonical JSON은 `raw_canonical`입니다. 참조는
source 집합, topic, target, row, field, 표현과 명시 타입 및 mapping/source guard를 유지합니다.

자동 TEXT 정책은 mapping fingerprint에 포함됩니다. 변경 전 JSON 기본 정책으로 발급한
토큰이나 `source.expected_mapping`이 새 정책과 다르면 `MAPPING_CHANGED` 오류로
거부합니다. 예전 mapping을 그대로 받아 출력 타입만 조용히 바꾸지 않습니다. 현재 환경에서
참조를 새로 발급하고, JSON 타입이 필요하면 `type.필드=JSON`을 명시합니다.

`source.consistency=strong`은 선택한 source 집합의 snapshot을 사용합니다.

- 열린 실행의 잔여 행과 같은 실행 안의 재스캔은 pin한 snapshot을 읽습니다.
- 다음 실행이나 발급된 참조의 재조회는 원래 선택한 파일의 변경과 삭제를 검사합니다.
- glob에 나중에 추가된 파일을 기존 prepared/ref의 source 집합에 섞지 마십시오.
  새 독립 READ에서는 새로운 파일을 포함할 수 있습니다.

### 지원 범위와 한도

64MiB는 결과 한 셀의 표현 한도이며 질의 메모리 예산과 별개입니다. 결과 셀뿐 아니라
입력, 파싱 DOM, 직렬화 버퍼, 다른 컬럼도 `MAX_QPX_MEM`을 사용하므로, 64MiB 이하의 값도
질의 예산이 부족하면 실패할 수 있습니다. 예산, I/O, 취소 오류는 참조 행으로 숨기지 않습니다.

큰 값을 읽을 때는 세션의 실행 메모리 한도를 지정할 수 있습니다. 예를 들어 512 MiB로 설정해도 모든
파일과 질의에서 충분한 메모리를 보장하지는 않습니다.

ROS2 정수는 native 타입의 SQL NULL 예약값과 충돌할 수 있습니다. 예를 들어
INT64 최솟값 `-9223372036854775808`은 LONG의 NULL 예약값이고, UINT64 최댓값
`18446744073709551615`는 ULONG의 NULL 예약값입니다. 원래 숫자를 조용히 NULL로
바꾸지 않고 오류로 알립니다. 해당 값까지 읽으려면 명시적으로 타입을 바꿉니다.

일반적인 int64, uint64 필드는 각각 LONG, ULONG으로 읽고, 예약값을 포함한 전체
정수 범위가 필요할 때 `type.컬럼=DECIMAL(20,0)`을 사용합니다. 시간 메타데이터는
처음부터 DECIMAL(20,0)으로 반환하므로 uint64 전체 범위를 유지합니다. 문자열의 내부 NUL,
큰 JSON, 비유한 실수처럼 native 표현에 제한이 있으면 원본과 envelope 경로를 사용합니다.

## 관련 문서

- [구조와 컬럼 확인](/kr/dbms-v2/files/read/inspect/)
- [구조화된 값과 원문 추출](/kr/dbms-v2/files/read/extract/)
- [권한과 운영](/kr/dbms-v2/files/read/operations/)
