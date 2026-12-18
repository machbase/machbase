---
type: dbms-v2
title: LeRobot 읽기
weight: 100
toc: true
original: /kr/dbms/dfq/formats/lerobot/
---

{{< dbms_since "v9.0.0" >}}

서버에 준비한 LeRobot v2.1/v3.0 디렉터리를 하나의 데이터셋으로 읽습니다. 포함된 학습용 샘플은 200 step과 2 episode입니다. 상태 및 동작 값은 학습용 합성 데이터이며 영상 프레임과 물리적으로 동기화된 측정값이 아닙니다. 미디어 참조와 미디어 디코딩은 별개입니다.

## 실습 준비

[실습 파일 묶음](/assets/dbms-9.0/dfq/samples.zip)을 **DB 서버**의 `/srv/dfq`에 풉니다.
경로가 다르면 SQL의 `/srv/dfq`를 실제 서버 경로로 바꿉니다. 접속과 권한 준비는
[시작하기](/kr/dbms-v2/files/read/getting-started/)를 참고하십시오. SQL마다 별도의 준비 명령 없이 같은 입력을 사용합니다.
센서 샘플의 id=1~5, v=id×10이므로 COUNT=5, SUM(id)=15, SUM(v)=150입니다.
LeRobot 샘플은 이 센서 파일과 별개입니다.

## 필드의 바이트를 BINARY로 읽기 {#field-bytes}

[바이너리 실습](/kr/dbms-v2/files/read/#binary-lab)의 별도 샘플을 사용합니다. `TO_HEX`로 반환된 바이트를 확인합니다.

```sql
SELECT TO_HEX(frame_index)
FROM READ(
    '/srv/dfq/binary/samples/lerobot/v21', 'format=lerobot',
    'type.frame_index=BINARY'
)
LIMIT 2;
```

steps의 저장 컬럼에는 [Parquet 규칙](/kr/dbms-v2/files/read/formats/parquet/#field-bytes)을 적용합니다. 첫 두 frame_index는 0과 1로, 각각
`0000000000000000`과 `0100000000000000`입니다. 미디어는 저장된 경로나 내장 바이트를 반환합니다. 외부 영상 파일은 열지 않습니다.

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

## 전체 포맷 옵션

| 옵션 | 기본값 | 허용값과 범위 | 역할 |
|---|---|---|---|
| `names` | 지정하지 않음 | CSV 인용을 사용하는 쉼표 목록 | 원본 순서대로 출력 컬럼명 지정 |
| `type.*` | 지정하지 않음 | 아래 설명의 문자열과 타입 규칙 | 컬럼별 SQL 타입. * 위치에 컬럼명 사용 |
| `parallel` | auto | auto,false | 실행 정책. 아래 지원 조합 확인 |
| `on_error` | error | error | error만 지원. 오류 행 건너뛰기 미지원 |
| `union_by_name` | false | false만 지원 | 여러 입력의 컬럼 결합 정책. 아래 reader별 제약 확인 |
| `media_id` | 지정하지 않음 | 아래 설명의 문자열과 타입 규칙 | 안정적인 미디어 자산 식별자 선택 |
| `filename` | false | false만 지원 | 데이터셋 행에는 출처 파일명 컬럼 추가 미지원 |
| `sources` | 지정하지 않음 | CSV 인용을 사용하는 쉼표 목록 | 순서 있는 파일 목록. 위치형, source와 혼용 금지 |

공통 mode, columns, target, row, field, project, column, source, raw 설정은
[READ 공통 옵션](/kr/dbms-v2/files/read/read-options/)을 함께 적용합니다. 위 표의 값 목록은 입력 형식이며
아래 제약에서 제한한 값은 해당 reader에서 실행할 수 없습니다. 특히 parallel의 등록된 값 목록이
실제 병렬 처리 지원을 뜻하지 않습니다. view별 상세 설정은 inspect의 options/capabilities도 확인합니다.

## 우선순위와 허용 조합

입력은 데이터셋 root 하나입니다. sources의 여러 root, filename=true, parallel=true는 지원하지 않습니다. task, episode, step은 별도 target이며 episode ID는 row가 아닙니다. 외부 파일은 root 아래의 허용된 상대 경로를 사용합니다. 영상, 음성, 이미지의 재생, 재인코딩, 프레임 디코딩은 클라이언트가 수행합니다.

## 옵션 조합 예제

<a id="example-1"></a>

### 1. v3 데이터셋의 step 수

데이터셋 전체의 step을 읽습니다.

```sql
SELECT COUNT(*) AS N
FROM READ('/srv/dfq/lerobot/v30', 'format=lerobot', 'target=steps',
 'parallel=false') ;
```

반환 컬럼: `N`. 반환 행 수: 1.

다음은 처음 최대 3행의 표시입니다. 긴 값은 미리보기로 줄였습니다.

| N |
| --- |
| 200 |

[SQL 다운로드](/assets/dbms-9.0/dfq/lerobot/01.sql)

<a id="example-2"></a>

### 2. 특정 episode의 step 조회

row 번호와 episode ID는 다르므로 episode는 SQL 조건으로 선택합니다.

```sql
SELECT episode_index,frame_index,"index"
FROM READ('/srv/dfq/lerobot/v30', 'format=lerobot', 'target=steps',
 'parallel=false') WHERE episode_index=42 ORDER BY "index" LIMIT 3;
```

반환 컬럼: `episode_index`, `frame_index`, `index`. 반환 행 수: 3.

다음은 처음 최대 3행의 표시입니다. 긴 값은 미리보기로 줄였습니다.

| episode_index | frame_index | index |
| --- | --- | --- |
| 42 | 0 | 100 |
| 42 | 1 | 101 |
| 42 | 2 | 102 |

[SQL 다운로드](/assets/dbms-9.0/dfq/lerobot/02.sql)

<a id="example-3"></a>

### 3. episode 길이와 원본 정보

episode 단위 metadata를 조회합니다.

```sql
SELECT episode_index,"length"
FROM READ('/srv/dfq/lerobot/v30', 'format=lerobot', 'target=episodes',
 'columns=native') ORDER BY episode_index;
```

반환 컬럼: `episode_index`, `length`. 반환 행 수: 2.

다음은 처음 최대 3행의 표시입니다. 긴 값은 미리보기로 줄였습니다.

| episode_index | length |
| --- | --- |
| 10 | 100 |
| 42 | 100 |

[SQL 다운로드](/assets/dbms-9.0/dfq/lerobot/03.sql)

<a id="example-4"></a>

### 4. task의 텍스트 조회

task와 step을 구분합니다.

```sql
SELECT task_index,task
FROM READ('/srv/dfq/lerobot/v30', 'format=lerobot', 'target=tasks',
 'columns=native') ORDER BY task_index;
```

반환 컬럼: `task_index`, `task`. 반환 행 수: 2.

다음은 처음 최대 3행의 표시입니다. 긴 값은 미리보기로 줄였습니다.

| task_index | task |
| --- | --- |
| 0 | pick red block |
| 1 | place blue block 한글 |

[SQL 다운로드](/assets/dbms-9.0/dfq/lerobot/04.sql)

<a id="example-5"></a>

### 5. 미디어 자산 목록 확인

미디어 참조의 존재와 실제 디코딩은 별개입니다.

```sql
SELECT media_id,path,kind
FROM READ('/srv/dfq/lerobot/v30', 'format=lerobot', 'target=media',
 'columns=native') LIMIT 3;
```

반환 컬럼: `media_id`, `path`, `kind`. 반환 행 수: 2.

다음은 처음 최대 3행의 표시입니다. 긴 값은 미리보기로 줄였습니다.

| media_id | path | kind |
| --- | --- | --- |
| videos/observation.images.front/chunk-000/file-000.mp4 | videos/observation.images.front/chunk-000/file-000.mp4 | video |
| videos/observation.images.wrist/chunk-000/file-000.mp4 | videos/observation.images.wrist/chunk-000/file-000.mp4 | video |

[SQL 다운로드](/assets/dbms-9.0/dfq/lerobot/05.sql)

<a id="example-6"></a>

### 6. 출력 컬럼과 타입 확인

점이 들어간 원본 컬럼은 SQL에서 큰따옴표로 선택합니다.

```sql
SELECT COLUMN_NAME,SQL_TYPE
FROM READ('/srv/dfq/lerobot/v30', 'format=lerobot', 'target=steps',
 'mode=inspect',
 'view=columns') ORDER BY COLUMN_ORDINAL;
```

반환 컬럼: `COLUMN_NAME`, `SQL_TYPE`. 반환 행 수: 9.

다음은 처음 최대 3행의 표시입니다. 긴 값은 미리보기로 줄였습니다.

| COLUMN_NAME | SQL_TYPE |
| --- | --- |
| episode_index | LONG |
| frame_index | LONG |
| index | LONG |

[SQL 다운로드](/assets/dbms-9.0/dfq/lerobot/06.sql)

<a id="example-7"></a>

### 7. v2.1 데이터셋의 step 조회

같은 SQL 인터페이스로 v2.1의 episode별 파일을 읽습니다.

```sql
SELECT COUNT(*) AS N
FROM READ('/srv/dfq/lerobot/v21', 'format=lerobot', 'target=steps',
 'parallel=false') ;
```

반환 컬럼: `N`. 반환 행 수: 1.

다음은 처음 최대 3행의 표시입니다. 긴 값은 미리보기로 줄였습니다.

| N |
| --- |
| 200 |

[SQL 다운로드](/assets/dbms-9.0/dfq/lerobot/07.sql)

<a id="example-8"></a>

### 8. 선택 미디어의 원본 바이트 추출

media 목록에서 받은 media_id로 자산을 먼저 선택한 뒤 row=0을 지정합니다. MP4 컨테이너 전체의 원래 바이트이며 episode 구간만 자르거나 프레임을 디코딩하지 않습니다.

```sql
SELECT _OFFSET,_LENGTH,_LAST,_CONTENT FROM READ('/srv/dfq/lerobot/v30','format=lerobot','target=media','media_id=videos/observation.images.front/chunk-000/file-000.mp4','row=0','mode=raw','raw.representation=payload_bytes','raw.chunk_bytes=65536') ORDER BY _OFFSET;
```

반환 컬럼: `_OFFSET`, `_LENGTH`, `_LAST`, `_CONTENT`. 반환 행 수: 1.

바이트열은 _OFFSET 순으로 합칩니다. _LENGTH의 합은 제공한 원본 미디어 파일의 크기와 같아야 합니다. _CONTENT의 화면상 hex와 실제 BINARY bytes를 구분합니다.

[SQL 다운로드](/assets/dbms-9.0/dfq/lerobot/08.sql)

<a id="example-9"></a>

### 9. step의 동작 배열을 원소로 조회

원래 첫 step의 action 배열을 펼칩니다. row=0은 episode ID가 아니라 전체 step의 논리 첫 행입니다.

```sql
SELECT * FROM READ('/srv/dfq/lerobot/v30','format=lerobot','target=steps','row=0','mode=elements','field=action');
```

반환 컬럼: `_SOURCE`, `_TARGET`, `_ROW`, `_TIME_NS`, `_CLOCK`, `DATA`, `_META`, `_REFS`, `_ELEMENT`, `_INDEX`. 반환 행 수: 2.

샘플 action의 두 성분이 순서대로 반환됩니다.

[SQL 다운로드](/assets/dbms-9.0/dfq/lerobot/09.sql)

## 오류와 해결

### 지원하지 않는 옵션 사용

```sql
SELECT *
FROM READ('/srv/dfq/lerobot/v30',
 'format=lerobot',
 'unknown_option=true');
```

예상 오류: `INVALID_OPTION`. 등록되지 않은 옵션은 무시되지 않고 INVALID_OPTION으로 거부됩니다. 옵션표의 이름을 사용합니다.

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

`target=media`로 자산 목록을 받습니다. 영상 자산과 내장 또는 외부의 image 및 audio 자산이
나열되며, 식별 방식이 다릅니다.

- 공유 영상과 외부 파일은 경로로 중복을 제거합니다.
- 내장 자산은 원본 Parquet 위치, 행, feature로 식별합니다.

`_CONTENT`는 SQL BINARY입니다. 이를 위해 별도의 BLOB 타입을 새로 만들지는 않았습니다. 청크
기본값은 64KiB이고 허용 범위는 1byte부터 1MiB까지입니다.

`_OFFSET`은 선택한 **원본 자산 바이트열 안에서의** 위치입니다. Parquet 파일의 물리 압축
offset도, 영상 시각도 아닙니다. `_OFFSET` 순으로 이어 붙이면 원본 자산을 그대로 복원할 수
있습니다.

MP4는 여러 episode를 포함한 **원본 컨테이너 전체**를 반환합니다. episode의 시간 범위로
seek, clip, decode하는 일은 클라이언트가 합니다.

- 컨테이너 안의 음성 트랙도 원본 컨테이너의 일부입니다. 따로 추출하지 않습니다.
- 내장 PNG나 WAV 등은 Parquet cell에 저장된 bytes를 그대로 반환합니다.
- codec과 확장자가 알려져 있어도 서버는 재생 가능성을 확인하지 않습니다.

내장 자산의 `size`는 원본 bytes 길이입니다. 외부 영상, 이미지, 음성 파일은 목록 조회에서 본문을 열지 않으므로 `size`가 NULL일 수 있습니다. 누락된 미디어도 참조 목록에 남기고 실제 payload 요청 시 오류를 반환합니다.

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

prepare는 그 시점의 데이터셋 metadata를 기준으로 schema를 정합니다. 그 뒤 metadata가 바뀌면
Execute가 `SCHEMA_CHANGED`로 실패합니다.

이때 오류가 난 prepared statement를 정리하고 같은 SQL을 다시 prepare하면 새 metadata를
기준으로 준비됩니다. 기존 prepared statement의 Execute가 저절로 성공하지는 않습니다.

- 이 폐기 계약은 `SCHEMA_CHANGED` 분류에만 적용됩니다. 다른 SQL 오류를 이유 없이 같은 방식으로
  처리한다는 뜻이 아닙니다.
- 같은 SQL에 lease/idle handle이 여러 개 있고 cache plan 수가 제한된 경우에도, 남아 있는 stale
  entry가 새 prepare를 계속 막지는 않습니다.

`source.consistency`는 두 수준을 제공합니다.

- `best_effort`는 metadata 파일과 현재 data source의 열린 FD, 그리고 이름이 가리키는 파일
  identity를 검사해 중간 수정과 atomic rename을 감지합니다.
- `strong`은 캡처한 metadata와 data의 동일 source를 Dataset 수명 동안 보존하고 reader가 그것을
  차용합니다.

어느 쪽이든 아직 읽지 않은 외부 미디어는 그 snapshot에 포함했다고 표시하지 않습니다. 같은
snapshot에서 미디어를 다시 읽을 수 있다는 보장을 임의로 부여하지 않습니다.

구조 한도는 다음과 같습니다.

| 항목 | 한도 |
|---|---:|
| metadata index 행 수 | 1,048,576 |
| feature 수 | 4,096 |
| shape rank | 64 |
| 열린 의존 파일 수 | 4,096 |

이 한도에 닿기 전에 SQL과 Arrow, 문서의 실제 메모리 예산이나 spool 제한이 먼저 적용될 수
있습니다.

메모리를 아끼기 위해 내장 미디어 자산 목록은 bytes를 base64로 복제하지 않고, Arrow가 빌려 준
bytes나 경로와 길이만 조사합니다. raw 반환도 원본 cell을 BINARY 청크로 그대로 전달합니다.

내부 Parquet schema는 Dataset이 소유한 scratch arena에 할당하고, 내부 reader가 끝날 때마다
회수합니다. Arrow와 JSON 입력, DOM 예산의 실제 소유자는 원래 statement입니다.

schema 단계별 사용량과 runtime 동안의 schema 사용량도 statement 작업 예산에 반영합니다. 다만
개별 recursive field clone 안의 순간 peak까지 새 allocator로 미리 예약하지는 않습니다.

성공, 오류, 취소, Dataset 종료 가운데 어떤 경로로 끝나도 Arrow reader → scratch arena → 최종
문서 순으로 소유권을 정리합니다.

행이 없는 데이터셋은 Parquet footer가 있는지에 따라 다르게 동작합니다.

- 0행 Parquet의 footer가 있으면 그 native schema를 사용해 `COUNT` 0을 반환합니다.
- Parquet 자체가 없는 0 episode 데이터셋은 metadata와 list는 제공하지만, shape만으로 임의의
  SQL step schema를 만들어내지 않습니다. native steps 조회와 기본 DESC는
  `SCHEMA_UNAVAILABLE`을 반환합니다.

집계에 필요하지 않은 미디어 참조는 가능한 경우 생성하지 않습니다. `COUNT(media_column)`은 실제 미디어 값과 NULL을 확인하며, 미선택 컬럼의 기존 타입 오류 검사도 유지합니다. 행 반환 전 원본 변경과 READ 권한 검사를 생략하는 옵션은 추가하지 않습니다.

`READ_COMPOSITE`는 처리한 행 수, logical과 native 값, 미디어 참조, source 검사와 행 내부 중복
제거, 준비 계획 재사용 횟수를 표시합니다.

- `plan_admitted`는 준비 계획을 저장했는지 나타내는 상태값입니다.
- `plan_reuses`는 계획을 실제로 재사용한 횟수입니다. 같은 실행 안에서 rescan할 때마다 중복으로
  늘지 않습니다.

준비 계획은 실행마다 원본, 권한, 파일 목록, 내용 fingerprint를 확인한 뒤에 사용합니다.

계획 저장 한도나 weak fingerprint의 추가 해시 한도를 넘으면 캐시를 쓰지 않고 원래 해석 경로로
돌아갑니다. 이 한도는 캐시에만 적용되며 정상 READ 입력의 크기 제한이 아닙니다.
`source.consistency=strong`은 이미 캡처한 snapshot의 SHA256을 재사용합니다.

## 관련 문서

- [구조와 컬럼 확인](/kr/dbms-v2/files/read/inspect/)
- [구조화된 값과 원문 추출](/kr/dbms-v2/files/read/extract/)
- [권한과 운영](/kr/dbms-v2/files/read/operations/)

## 수치 배열 반환

LeRobot v3.0에서는 `project.payload="observation.state"`로 점이 포함된 컬럼 이름을 지정합니다.
반환 타입은 `type.payload=DOUBLE[65536]`처럼 지정합니다. 중첩 배열이나 선언 상한을 넘는 입력의
처리는 [READ의 숫자 목록 변환](/kr/dbms-v2/files/read/read-options/#typed-numeric-array)을 참고하십시오.
