---
type: dbms
title: LeRobot 읽기
weight: 100
toc: true
description: 작업, 에피소드, 프레임을 구분하고 에피소드 안의 관측값과 동작 배열을 조회합니다.
nextstep: files/read/extract
aliases:
  - /dbms/dfq/formats/lerobot/
  - /dbms-9.0/dfq/formats/lerobot/
---

{{< dbms_since "v9.0.0" >}}

STAGE의 `/`로 끝나는 경로는 기본적으로 [폴더 목록](/kr/dbms/files/stage/listing/#contents)을 반환합니다. LeRobot 데이터를 읽으려면
`READ('@SYS.MYSTAGE/robot/', 'format=lerobot')`처럼 형식을 지정하세요.

학습 데이터셋의 한 작업이 여러 에피소드에 걸쳐 수행되고 각 에피소드에는 여러 단계가 있습니다.
전체 단계 수와 특정 에피소드 안의 순번을 구분하세요. `READ`에는 낱개 Parquet 파일 대신
[준비한 데이터셋 루트](#실습-준비) 하나를 지정합니다.

| 알고 싶은 것 | 선택할 대상 | 예시 |
|---|---|---|
| 단계별 상태와 행동 | [`target=steps`](#example-2) | 에피소드 42의 첫 프레임은 `frame_index=0`, 전체 `index=100` |
| 에피소드 길이 | [`target=episodes`](#example-3) | 에피소드 단위의 건수 확인 |
| 수행 지시문 | [`target=tasks`](#example-4) | 작업 목록의 텍스트 |
| 영상 경로·미디어 참조 | [`target=media`](#example-5) | 애플리케이션이 재생할 파일 식별 |

상태와 동작은 학습용 합성 데이터입니다. 미디어 참조가 보이더라도 해당 프레임과 측정 시각의 물리적 동기화를 보장하지 않습니다.

## 실습 준비

[실습 파일 묶음](/assets/dbms-9.0/dfq/samples.zip)을 **DB 서버**의 빈 `/srv/dfq`에 풉니다. 경로를 바꿨다면
SQL의 `/srv/dfq`도 바꿉니다. [접속과 권한 확인](/kr/dbms/files/read/getting-started/) 후 SQL을 한 문장씩 실행합니다.

`lerobot/v21`과 `lerobot/v30` 디렉터리 구조를 그대로 둡니다. 각 샘플은 에피소드 2개, 전체 200단계입니다. v3.0에서 시작해 [v2.1의 건수](#example-7)도 비교합니다.

<a id="example-1"></a>

### 1. v3 데이터셋의 step 수

데이터셋 전체의 step을 읽습니다.

```sql
SELECT COUNT(*) AS N
FROM READ('/srv/dfq/lerobot/v30', 'format=lerobot', 'target=steps',
 'parallel=false') ;
```

| N |
| --- |
| 200 |

반환 행 수: 1 · [SQL 다운로드](/assets/dbms-9.0/dfq/lerobot/01.sql)

## 작업별 빠른 찾기

| 목적 | 조합한 설정 | 예제 |
|---|---|---|
| v3 데이터셋의 step 수 | `format`, `target`, `parallel` | [예제 1](#example-1) |
| 특정 episode의 step 조회 | `format`, `target`, `parallel` | [예제 2](#example-2) |
| episode 길이와 원본 정보 | `format`, `target`, `columns` | [예제 3](#example-3) |
| task의 텍스트 조회 | `format`, `target`, `columns` | [예제 4](#example-4) |
| 미디어 자산 목록 확인 | `format`, `target`, `columns` | [예제 5](#example-5) |
| 출력 컬럼과 타입 확인 | `format`, `target`, `mode`, `view` | [예제 6](#example-6) |
| v2.1 데이터셋의 step 조회 | `format`, `target`, `parallel` | [예제 7](#example-7) |
| 선택 미디어의 원본 바이트 추출 | target, row, mode와 media_id, raw 표현 | [예제 8](#example-8) |
| step의 동작 배열을 원소로 조회 | target, row, mode와 field | [예제 9](#example-9) |

[전체 옵션](#전체-포맷-옵션) · [오류와 해결](#오류와-해결) · [타입과 구조](#타입-구조-표현의-상세-규칙) · [바이트 추출](#field-bytes)

긴 출력은 앞부분만 표시합니다. 실제 반환 행 수와 표시한 예시 행 수를 구분하세요.

## 파일과 조회 대상

```text
dataset root
 ├─ meta/info.json              → 버전, feature, data/media 경로 선언
 ├─ meta의 episode/task 정보     → target=episodes / tasks
 ├─ data의 Parquet step 정보     → target=steps
 └─ 미디어 경로/내장 자산 참조    → target=media

 v2.1: episode별 파일
 v3.0: 공유 shard와 episode의 행 구간

 media 목록/참조 ≠ 영상, 음성, 이미지 디코딩
```

## 옵션 조합 예제

<a id="example-2"></a>

### 2. 특정 episode의 step 조회

row 번호와 episode ID는 다르므로 episode는 SQL 조건으로 선택합니다.

```sql
SELECT episode_index,frame_index,"index"
FROM READ('/srv/dfq/lerobot/v30', 'format=lerobot', 'target=steps',
 'parallel=false') WHERE episode_index=42 ORDER BY "index" LIMIT 3;
```

| episode_index | frame_index | index |
| --- | --- | --- |
| 42 | 0 | 100 |
| 42 | 1 | 101 |
| 42 | 2 | 102 |

반환 행 수: 3 · [SQL 다운로드](/assets/dbms-9.0/dfq/lerobot/02.sql)

<a id="example-3"></a>

### 3. episode 길이와 원본 정보

episode 단위 metadata를 조회합니다.

```sql
SELECT episode_index,"length"
FROM READ('/srv/dfq/lerobot/v30', 'format=lerobot', 'target=episodes',
 'columns=native') ORDER BY episode_index;
```

| episode_index | length |
| --- | --- |
| 10 | 100 |
| 42 | 100 |

반환 행 수: 2 · [SQL 다운로드](/assets/dbms-9.0/dfq/lerobot/03.sql)

<a id="example-4"></a>

### 4. task의 텍스트 조회

task와 step을 구분합니다.

```sql
SELECT task_index,task
FROM READ('/srv/dfq/lerobot/v30', 'format=lerobot', 'target=tasks',
 'columns=native') ORDER BY task_index;
```

| task_index | task |
| --- | --- |
| 0 | pick red block |
| 1 | place blue block 한글 |

반환 행 수: 2 · [SQL 다운로드](/assets/dbms-9.0/dfq/lerobot/04.sql)

<a id="example-5"></a>

### 5. 미디어 자산 목록 확인

공유 뷰의 [STAGE](/kr/dbms/files/stage/#path)에서 받은 미디어 참조를 재사용할 때는 `locator.source`, `query_args`, `example_sql`의 소유자 이름을 유지합니다. 다시 조회하는 계정에도 원본 STAGE의 READ 권한이 필요합니다.

미디어 참조의 존재와 실제 디코딩은 별개입니다.

```sql
SELECT media_id,path,kind
FROM READ('/srv/dfq/lerobot/v30', 'format=lerobot', 'target=media',
 'columns=native') LIMIT 3;
```

| media_id | path | kind |
| --- | --- | --- |
| videos/observation.images.front/chunk-000/file-000.mp4 | videos/observation.images.front/chunk-000/file-000.mp4 | video |
| videos/observation.images.wrist/chunk-000/file-000.mp4 | videos/observation.images.wrist/chunk-000/file-000.mp4 | video |

반환 행 수: 2 · [SQL 다운로드](/assets/dbms-9.0/dfq/lerobot/05.sql)

<a id="example-6"></a>

### 6. 출력 컬럼과 타입 확인

점이 들어간 원본 컬럼은 SQL에서 큰따옴표로 선택합니다.

```sql
SELECT COLUMN_NAME,SQL_TYPE
FROM READ('/srv/dfq/lerobot/v30', 'format=lerobot', 'target=steps',
 'mode=inspect',
 'view=columns') ORDER BY COLUMN_ORDINAL;
```

결과 9행 중 처음 3행입니다.

| COLUMN_NAME | SQL_TYPE |
| --- | --- |
| episode_index | LONG |
| frame_index | LONG |
| index | LONG |

반환 행 수: 9 · [SQL 다운로드](/assets/dbms-9.0/dfq/lerobot/06.sql)

<a id="example-7"></a>

### 7. v2.1 데이터셋의 step 조회

같은 SQL 인터페이스로 v2.1의 episode별 파일을 읽습니다.

```sql
SELECT COUNT(*) AS N
FROM READ('/srv/dfq/lerobot/v21', 'format=lerobot', 'target=steps',
 'parallel=false') ;
```

| N |
| --- |
| 200 |

반환 행 수: 1 · [SQL 다운로드](/assets/dbms-9.0/dfq/lerobot/07.sql)

<a id="example-8"></a>

### 8. 선택 미디어의 원본 바이트 추출

media 목록에서 받은 media_id로 자산을 먼저 선택한 뒤 row=0을 지정합니다. MP4 컨테이너 전체의 원래 바이트이며 episode 구간만 자르거나 프레임을 디코딩하지 않습니다.

```sql
SELECT _OFFSET,_LENGTH,_LAST,_CONTENT FROM READ('/srv/dfq/lerobot/v30','format=lerobot','target=media','media_id=videos/observation.images.front/chunk-000/file-000.mp4','row=0','mode=raw','raw.representation=payload_bytes','raw.chunk_bytes=65536') ORDER BY _OFFSET;
```

결과는 1행이며 반환 열은 `_OFFSET`, `_LENGTH`, `_LAST`, `_CONTENT`입니다.

바이트열은 _OFFSET 순으로 합칩니다. _LENGTH의 합은 제공한 원본 미디어 파일의 크기와 같아야 합니다. _CONTENT의 화면상 hex와 실제 BINARY bytes를 구분합니다.

반환 행 수: 1 · [SQL 다운로드](/assets/dbms-9.0/dfq/lerobot/08.sql)

<a id="example-9"></a>

### 9. step의 동작 배열을 원소로 조회

원래 첫 step의 action 배열을 펼칩니다. row=0은 episode ID가 아니라 전체 step의 논리 첫 행입니다.

```sql
SELECT * FROM READ('/srv/dfq/lerobot/v30','format=lerobot','target=steps','row=0','mode=elements','field=action');
```

결과는 2행이며 반환 열은 `_SOURCE`, `_TARGET`, `_ROW`, `_TIME_NS`, `_CLOCK`, `DATA`, `_META`, `_REFS`, `_ELEMENT`, `_INDEX`입니다.

샘플 action의 두 성분이 순서대로 반환됩니다.

반환 행 수: 2 · [SQL 다운로드](/assets/dbms-9.0/dfq/lerobot/09.sql)

## 수치 배열 반환

LeRobot v3.0에서는 `project.payload="observation.state"`로 점이 포함된 컬럼 이름을 지정합니다.
반환 타입은 `type.payload=DOUBLE[65536]`처럼 지정합니다. 중첩 배열이나 선언 상한을 넘는 입력의
처리는 [READ의 숫자 목록 변환](/kr/dbms/files/read/read-options/#typed-numeric-array)을 참고하십시오.

## 필드의 바이트를 BINARY로 읽기 {#field-bytes}

[바이너리 실습](/kr/dbms/files/read/#binary-lab)의 별도 파일을 준비하고 `TO_HEX`로 바이트를 확인합니다.

```sql
SELECT TO_HEX(frame_index)
FROM READ(
    '/srv/dfq/binary/samples/lerobot/v21', 'format=lerobot',
    'type.frame_index=BINARY'
)
LIMIT 2;
```

steps의 저장 컬럼에는 [Parquet 규칙](/kr/dbms/files/read/formats/parquet/#field-bytes)을 적용합니다. 첫 두 frame_index는 0과 1로, 각각
`0000000000000000`과 `0100000000000000`입니다. 미디어는 저장된 경로나 내장 바이트를 반환합니다. 외부 영상 파일은 열지 않습니다.

## 오류와 해결

### 지원하지 않는 옵션 사용

```sql
SELECT *
FROM READ('/srv/dfq/lerobot/v30',
 'format=lerobot',
 'unknown_option=true');
```

예상 오류: `INVALID_OPTION`. `unknown_option`을 제거하세요. [옵션표](#전체-포맷-옵션)에서 정확한 이름과 대소문자를 확인합니다.

[오류 SQL 다운로드](/assets/dbms-9.0/dfq/lerobot/10.sql)

### 형식 또는 선택 조건 오류

```sql
SELECT *
FROM READ('/srv/dfq/lerobot/v30',
 'format=lerobot',
 'parallel=true');
```

예상 오류: `INVALID_OPTION`. LeRobot은 동기 reader입니다. parallel=auto 또는 false를 사용합니다.

[오류 SQL 다운로드](/assets/dbms-9.0/dfq/lerobot/11.sql)

## 전체 포맷 옵션

| 옵션 | 기본값 | 허용값과 범위 | 역할 |
|---|---|---|---|
| `names` | 지정하지 않음 | CSV 인용을 사용하는 쉼표 목록 | 원본 순서대로 출력 컬럼명 지정 |
| `type.*` | 지정하지 않음 | 형식별 규칙 참조 | 열별 SQL 타입. `*` 자리에 열 이름 사용 |
| `parallel` | auto | auto,false | 실제로 지원하는 값은 아래 조합 규칙 참조 |
| `on_error` | error | error | error만 지원. 오류 행 건너뛰기 미지원 |
| `union_by_name` | false | false만 지원 | 여러 입력의 컬럼 결합 정책. 형식별 제약 확인 |
| `media_id` | 지정하지 않음 | 형식별 규칙 참조 | 안정적인 미디어 자산 식별자 선택 |
| `filename` | false | false만 지원 | 데이터셋 행에는 출처 파일명 컬럼 추가 미지원 |
| `sources` | 지정하지 않음 | 여러 루트 결합 미지원 | LeRobot 데이터셋 루트 한 곳만 선택 |

[READ 공통 옵션](/kr/dbms/files/read/read-options/)에서 `mode`, `columns`, `target`, `row`, `field`, `project.*`, `column.*`, `source`, `raw`를 확인합니다.
`parallel` 옵션이 있어도 실제 병렬 실행 여부는 형식과 입력에 따라 다릅니다.
현재 파일에서 가능한 작업은 [`view=capabilities`](/kr/dbms/files/read/inspect/#목적별-탐색)로 확인하세요.

## 우선순위와 허용 조합

- 한 번에 데이터셋 루트 하나를 지정합니다. 여러 루트, `filename=true`, `parallel=true`는 지원하지 않습니다.
- 작업, 에피소드와 각 단계는 별도의 `target`입니다. 에피소드 ID를 `row` 값으로 사용하지 마세요.
- 외부 파일은 루트 아래의 허용된 상대 경로로 참조합니다. 재생, 재인코딩, 프레임 디코딩은 클라이언트에서 수행합니다.

## 타입, 구조, 표현의 상세 규칙

### target별 기본 반환 컬럼

| Target | 기본 native 결과 |
|---|---|
| steps | 원본 Parquet의 step 컬럼과 미디어 descriptor |
| episodes | episode_index LONG, length LONG, tasks JSON, data JSON, media JSON, details JSON |
| tasks | task_index LONG, task TEXT |
| media | media_id TEXT, path TEXT, kind VARCHAR, feature TEXT, size LONG, details JSON |

서버 로컬 디렉터리의 LeRobot v2.1/v3.0을 `READ()`의 **하나의 논리 소스**로 읽습니다. 같은
디렉터리의 JSON이나 Parquet 파일을 따로 읽을 때의 의미는 그대로 유지됩니다.

데이터셋은 서버에 미리 내려받아 두어야 합니다. Hub 인증과 다운로드는 클라이언트나 JSH의
역할입니다.

`"observation.state"`는 점이 들어 있는 **하나의** 원본 컬럼명입니다. 중첩 경로가 아니므로
SQL에서 선택할 때 큰따옴표로 감쌉니다.

값은 원본 그대로 돌려줍니다.

- `timestamp`는 원래의 상대 초 값을 보존합니다. 임의의 Unix epoch DATETIME으로 바꾸지
  않습니다.
- 배열은 원래 순서와 구조를 유지합니다. dtype, shape, 관절 이름은 metadata로 제공합니다.

v3 task 설명이 pandas의 이름 없는 문자열 index `__index_level_0__`에 저장되어 있어도 `task`로
정규화해 돌려줍니다. 원래 index 행은 episode의 `details`에 보존합니다.

범위를 나타내는 값은 기준이 서로 다릅니다.

- `data.slices`는 파일별 행 범위이며 `from_row`는 포함, `to_row`는 제외입니다.
- `media`의 시간 범위는 원본 컨테이너 안에서의 범위입니다.
- 논리 `row` 옵션은 episode ID가 아닙니다.

### 미디어 bytes 얻기

기본 `target=steps`는 영상 파일이나 내장 이미지와 음성 bytes를 **매 행마다 보내지 않습니다**.
대신 descriptor와 재조회 경로를 제공합니다.

`target=media`로 자산 목록을 받습니다. 동영상과 이미지, 음성의 식별 방식은 저장 위치에 따라 다릅니다.

- 공유 영상과 외부 파일은 경로로 중복을 제거합니다.
- 내장 자산은 원본 Parquet 위치, 행, feature로 식별합니다.

`_CONTENT`의 SQL 타입은 BINARY입니다. 청크의 기본 크기는 64 KiB이며 1바이트부터 1 MiB까지 지정할 수 있습니다.

`_OFFSET`은 선택한 **원본 자산 바이트열 안에서의** 위치입니다. Parquet 파일의 물리 압축
offset도, 영상 시각도 아닙니다. `_OFFSET` 순으로 이어 붙이면 원본 자산을 그대로 복원할 수
있습니다.

MP4는 에피소드가 여러 개여도 **원본 컨테이너 전체**를 반환합니다. 특정 에피소드의 구간을 찾아 자르거나 디코딩하려면 클라이언트에서 그 시간 범위를 지정하세요.

- 컨테이너 안의 음성 트랙도 원본 컨테이너의 일부입니다. 따로 추출하지 않습니다.
- 내장 PNG나 WAV 등은 Parquet cell에 저장된 bytes를 그대로 반환합니다.
- codec과 확장자가 알려져 있어도 서버는 재생 가능성을 확인하지 않습니다.

내장 자산의 `size`는 원본 바이트 길이입니다. 외부 미디어는 목록을 만들 때 본문을 열지 않으므로 `size`가 NULL일 수 있습니다.
원본 미디어가 사라져도 참조 목록에 남을 수 있으며 실제 파일을 요청할 때 오류가 발생합니다.

재조회에는 descriptor나 `_REFS`의 `locator.operations.raw_payload.example_sql`을 사용하는 것이
좋습니다. 생성된 SQL에는 안정적인 `media_id`와 경로 quoting이 이미 들어 있습니다.

직접 작성한다면 `target=media`, `media_id=<반환된 값>`, `row=0`을 조합합니다. `media_id`로 한
자산을 고른 결과의 논리 첫 행이라서 `row=0`입니다.

### 공통 READ 인터페이스와 옵션

다른 포맷과 같은 인터페이스를 그대로 사용합니다. `name=value` 인자, native와 envelope,
list, schema, inspect, elements, nodes, canonical JSON, 추가 column/project, 참조 재조회가
모두 연결됩니다.

반환 가능한 target은 `mode=inspect, view=targets`로 확인합니다.

LeRobot reader가 받는 옵션은 `names`, `type.*`, `parallel`, `on_error`, `union_by_name`,
`media_id` 여섯 개입니다. 각각 허용 범위가 좁습니다.

- `parallel`은 `auto`와 `false`만 받고 어느 쪽이든 동기 방식으로 읽습니다.
- `on_error`는 `error`만 받습니다. 손상 행을 건너뛰지 않습니다.
- `union_by_name`은 `false`만 받습니다. step schema가 모두 같다고 보기 때문입니다.
- 입력은 dataset root 하나입니다. `sources`로 여러 root를 합치거나 `filename=true`를 쓸 수
  없습니다.

다른 포맷의 전용 decoder 옵션과 `time`, `axis` 옵션도 지원하지 않습니다.

metadata의 `info` 원문과, 있으면 `stats.json`과 `episodes_stats.jsonl` 원문도 schema/type
정의와 facts에 보존합니다.

- 선택 파일은 **파일이 없을 때(ENOENT)만** NULL로 처리합니다. 파일이 있는데 손상됐거나 권한이
  거부되거나 링크인 경우는 무시하지 않고 오류로 알립니다.
- 숫자 lexeme는 정밀도를 보존하고, 배열 순서와 문자열 타입을 구분합니다.
- 설명이 크면 다른 READ와 같은 bounded catalog/locator 규약을 따릅니다.

### 일관성, 권한, 자원 계약

SQL을 준비하는 시점의 데이터셋 메타데이터에 따라 스키마가 정해집니다.
그 후 메타데이터가 바뀌어 실행 시 `SCHEMA_CHANGED`가 발생하면 해당 준비문을 닫고 같은 SQL을 다시 준비합니다.
기존 연결에 다른 준비문이 남아 있어도 새로 준비한 문장은 새 스키마를 사용합니다.
다른 오류라면 먼저 원인을 확인하세요.

`source.consistency`는 두 수준을 제공합니다.

- `best_effort`는 메타데이터와 현재 연 데이터 파일, 경로가 가리키는 파일의 식별 정보를 확인합니다.
  조회 중 파일을 수정하거나 같은 이름으로 교체하는 경우를 감지합니다.
- `strong`은 캡처한 메타데이터와 데이터를 해당 데이터셋을 읽는 동안 유지합니다.

두 방식 모두 아직 읽지 않은 외부 동영상 등의 내용까지 고정하지 않습니다.
영상 자체가 필요한 경우에는 같은 파일을 보관해 두세요.

구조 한도는 다음과 같습니다.

| 항목 | 한도 |
|---|---:|
| metadata index 행 수 | 1,048,576 |
| feature 수 | 4,096 |
| shape rank | 64 |
| 열린 의존 파일 수 | 4,096 |

이 한도 전에 SQL, Arrow, JSON 구조를 읽는 데 필요한 메모리나 임시 디스크의 한도에 도달할 수 있습니다.
목록 조회에서는 내장 미디어 전체를 Base64 문자열로 복제하지 않고 바이트나 경로와 길이를 조사합니다.
원본을 추출할 때는 `BINARY` 청크가 반환됩니다.

스키마 해석에 쓰는 메모리도 문장의 작업량에 포함됩니다.
여러 단계로 중첩된 구조를 읽는 동안의 순간 사용량까지 미리 확보하지는 않으므로
큰 파일은 필요한 작업·에피소드·열부터 선택해 확인하세요.

행이 없는 데이터셋은 Parquet footer가 있는지에 따라 다르게 동작합니다.

- 0행 Parquet의 footer가 있으면 그 native schema를 사용해 `COUNT` 0을 반환합니다.
- Parquet 자체가 없는 0 episode 데이터셋은 metadata와 list는 제공하지만, shape만으로 임의의
  SQL step schema를 만들어내지 않습니다. native steps 조회와 기본 DESC는
  `SCHEMA_UNAVAILABLE`을 반환합니다.

`COUNT(*)`만 요청하면 필요 없는 미디어 참조 생성을 줄일 수 있습니다.
`COUNT(media_column)`은 실제 값과 NULL을 구분합니다. 선택하지 않은 열의 타입 오류와
원본 변경, 읽기 권한도 점검합니다.

`READ_COMPOSITE`는 처리한 행 수, logical과 native 값, 미디어 참조, source 검사와 행 내부 중복
제거, 준비 계획 재사용 횟수를 표시합니다.

- `plan_admitted`는 준비 계획을 저장했는지 나타내는 상태값입니다.
- `plan_reuses`는 계획을 실제로 재사용한 횟수입니다. 같은 실행 안에서 rescan할 때마다 중복으로
  늘지 않습니다.

준비된 실행 계획을 다시 쓸 때는 원본, 접근 권한, 파일 목록과 내용 식별 정보를 대조합니다.
계획 저장이나 추가 해시의 한도를 넘으면 캐시 사용을 생략하고 원본을 다시 해석합니다.
이 한도는 일반 파일 읽기의 크기 제한과 다릅니다.
`source.consistency=strong`은 이미 확보한 스냅샷의 SHA-256 값을 재사용합니다.

## 관련 문서

- [구조와 컬럼 확인](/kr/dbms/files/read/inspect/)
- [구조화된 값과 원문 추출](/kr/dbms/files/read/extract/)
- [권한과 운영](/kr/dbms/files/read/operations/)
