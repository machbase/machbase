---
type: dbms
title: TAG 메타데이터 조회와 변경
weight: 100
toc: true
description: 측정값과 현재 속성을 구분하고 태그별 위치, 변경 시각, JSON 경로, 숫자 배열을 관리합니다.
nextstep: tables/tag/tagmetaimport
aliases:
  - /dbms/tag-table-usage/tag-metadata/
  - /dbms-9.0/tag-table-usage/tag-metadata/
---

{{< dbms_since >}}

온도계를 1층에서 2층으로 옮겼습니다. 위치를 `METADATA`에서 2층으로 바꾸면 어제의 측정 이력을
일반 TAG 조회로 다시 읽을 때도 새 위치가 붙습니다. 측정 당시의 위치가 필요하면 관측 행에 기록하거나
유효 기간이 있는 별도 이력을 두세요.

<a id="original-85-tag-metadata"></a>

## Tag 메타데이터

### 개요

| 알고 싶은 내용 | 조회하거나 변경할 곳 |
|---|---|
| 아직 측정하지 않은 센서도 포함한 등록 목록 | [METADATA 조회](#metadata-query-tag)로 이름당 한 행 확인 |
| 측정값과 현재 위치 | 일반 TAG 조회로 관측 한 건마다 현재 속성 확인 |
| 등록한 속성이 마지막으로 바뀐 시각 | `_LAST_UPDATE_TIME` 명시. 센서가 값을 측정한 시각과 구분 |
| 기본값이 있는 숫자 배열을 추가한 결과 | [ARRAY 추가·삭제](#meta-array-default)에서 기존 태그와 새 태그 비교 |
| JSON 장비 정보 속의 소유자와 경로 | [JSON 메타데이터](#metadata-design-json)에서 경로 조회, 인덱스, 부분 갱신 |
| 등록된 센서의 위치 변경 또는 등록 해제 | [속성 수정](#meta-update)과 [삭제 조건](#meta-delete) 확인 |

기본 실습은 `ch5_meta`를 사용하며 JSON 문서와 종합 실습은 별도 테이블을 만듭니다.
일반 형식의 `TAG METADATA`에서 `TAG` 자리에 실제 테이블 이름을 넣으세요.
설비 목록이 CSV라면 [tagmetaimport](/kr/dbms/tables/tag/tagmetaimport/)로 한 번에 등록할 수 있습니다.

### 메타데이터 컬럼 정의

메타데이터 컬럼은 `CREATE TAG TABLE` 의 `METADATA (...)` 절에서 정의합니다.

```sql
CREATE TAG TABLE ch5_meta (
    name VARCHAR(20) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE
)
METADATA (
    location VARCHAR(100),
    status VARCHAR(20),
    srcip IPV4
);
```

메타데이터 컬럼은 태그 이름별로 1행만 저장됩니다.

<a id="meta-array-default"></a>

### ARRAY 메타데이터 컬럼 추가와 삭제

Standard Edition에서는 기존 TAG 테이블의 METADATA 영역에 숫자 ARRAY 컬럼을
추가하고 삭제할 수 있습니다.

```sql
INSERT INTO ch5_meta (name, time, value)
VALUES ('TEMP_OLD', TO_DATE('2026-09-05 00:00:00'), 10.0);

ALTER TABLE ch5_meta METADATA
    ADD COLUMN (limits DECIMAL(12,4)[2] DEFAULT [0.0000, NULL]);

INSERT INTO ch5_meta (name, time, value)
VALUES ('TEMP_NEW', TO_DATE('2026-09-05 00:00:01'), 20.0);

SELECT name, limits
  FROM ch5_meta METADATA
 ORDER BY name;
```

이 절은 앞의 `ALTER TABLE … METADATA ADD COLUMN`까지 성공한 경우에만 계속하세요.
`ERR-02056`과 함께 `LIMITS`를 찾을 수 없다고 나오면 컬럼 추가 여부를 먼저 확인합니다.
해당 열이 없다면 다음 인덱스 실패 사례도 같은 이유로 거부되므로 비교할 수 없습니다.

두 센서 모두 `limits`를 직접 넣지 않았습니다. 어느 시점에 등록됐는지에 따라 값이 다릅니다.

| 태그 | 등록한 시점 | `limits` 조회 결과 |
|---|---|---|
| `TEMP_OLD` | 컬럼을 추가하기 전 | 지정한 기본값 `[0.0000, NULL]`. 첫 번째 원소는 0, 두 번째는 NULL |
| `TEMP_NEW` | 컬럼 추가 뒤 처음 측정값 입력 | 자동 등록 시 기본값을 적용하지 않아 배열 전체가 NULL |

컬럼을 추가할 때 기본값을 생략하면 기존 태그의 배열도 전체가 NULL입니다.
일반 TAG 조회에서 배열 컬럼 이름을 지정하거나 `SELECT *`로 읽을 수 있습니다.
배열인 메타데이터 컬럼에는 인덱스가 자동 생성되지 않으며 직접 만들 수도 없습니다.

```sql
-- 지원하지 않으며 오류를 반환합니다.
CREATE INDEX idx_sensor_limits ON ch5_meta METADATA(limits);
```

컬럼을 제거할 때도 `METADATA`를 지정합니다.

```sql
ALTER TABLE ch5_meta METADATA DROP COLUMN (limits);
```

TAG DATA의 일반 ARRAY 컬럼은 `CREATE TAG TABLE`에서 선언할 수 있지만 ALTER로 추가할 수
없습니다. 지원 요소 타입, cardinality와 DEFAULT 규칙은
[숫자 ARRAY 타입](/kr/dbms/sql/types/array/)을 참고하십시오.

### 메타데이터 입력

메타데이터는 `INSERT INTO ... METADATA` 로 입력합니다.

```sql
INSERT INTO ch5_meta METADATA VALUES (
    'TEMP_001',
    'Building-A/F1',
    'READY',
    '192.168.0.11'
);
```

컬럼 목록을 지정할 수도 있습니다.

```sql
INSERT INTO ch5_meta METADATA (name, status, srcip, location)
VALUES ('TEMP_002', 'STOP', '192.168.0.12', 'Building-A/F2');
```

첫 번째 입력은 선언 순서대로 값을 전달하고, 두 번째는 순서를 바꿔 컬럼 이름을 명시했습니다.

- 컬럼 목록을 생략한 VALUES는 태그명 다음에 메타데이터 선언 순서를 따릅니다.
- 컬럼 목록을 지정했다면 그 목록의 순서대로 값을 전달합니다.
- 생략한 입력의 NULL 및 DEFAULT 처리는 해당 DDL과 입력 경로의 규칙을 따릅니다.
- 식별자는 TAG의 태그명 컬럼입니다. 이 예제에서는 그 이름을 `name`으로 선언했습니다.
- 메타데이터 행이 생성되면 `_LAST_UPDATE_TIME` 이 서버 시각으로 자동 기록됩니다.

<a id="metadata-query-tag"></a>

### 메타데이터 조회

#### 메타데이터만 조회

메타데이터 전용 조회는 `FROM TAG METADATA` 를 사용합니다.

```sql
SELECT name, location, status, srcip
  FROM ch5_meta METADATA
 ORDER BY name;
```

이 조회는 태그 이름당 한 행을 반환합니다. 위 배열 실습까지 했다면 `TEMP_OLD`와 `TEMP_NEW`도
자동 등록되었으므로 지금까지 총 네 행입니다. 배열 실습을 생략했다면 `TEMP_001`과 `TEMP_002`만 보입니다.

```sql
SELECT *
  FROM ch5_meta METADATA
 ORDER BY name;
```

`SELECT *` 와 `table_alias.*` 는 `NAME` 과 메타데이터 컬럼만 반환합니다.

`_LAST_UPDATE_TIME` 같은 시스템 관리 컬럼은 `SELECT *` 결과에 표시되지 않습니다. 필요한 경우 컬럼명을 명시합니다.

#### 마지막 변경 시각 조회

시스템 관리 컬럼 `_LAST_UPDATE_TIME`은 태그가 등록된 시각이나 마지막으로 메타데이터 값이 바뀐 시각입니다.
가장 최근에 입력한 측정값의 시각은 [태그별 통계](/kr/dbms/tables/tag/query-analysis/#tag-stat-axis-schema)에서 확인하세요.

##### 조회 방법

`_LAST_UPDATE_TIME`은 컬럼 이름을 명시해서 조회합니다.

```sql
SELECT name, _last_update_time
  FROM ch5_meta METADATA;
```

다른 메타데이터 컬럼과 함께 조회하거나 조건에 사용할 수 있습니다.

```sql
SELECT name, location, status, _last_update_time
  FROM ch5_meta METADATA
 WHERE name = 'TEMP_001';
```

`SELECT *` 와 `table_alias.*` 결과에는 `_LAST_UPDATE_TIME` 이 표시되지 않습니다.

##### 자동 기록 및 갱신 규칙

새 센서를 등록하면 서버가 `_LAST_UPDATE_TIME`을 기록합니다.

```sql
INSERT INTO ch5_meta METADATA(name, location, status)
VALUES('TEMP_003', 'Building-A/F3', 'READY');
```

`TEMP_003`의 상태가 `READY`에서 `DONE`으로 바뀌므로 변경 시각이 갱신됩니다.

```sql
UPDATE ch5_meta METADATA
   SET status = 'DONE'
 WHERE name = 'TEMP_003';
```

같은 센서에 `DONE`을 한 번 더 설정하면 값이 그대로여서 변경 시각도 유지됩니다.

```sql
UPDATE ch5_meta METADATA
   SET status = 'DONE'
 WHERE name = 'TEMP_003';
```

[JSON 메타데이터](#metadata-design-json)의 없는 경로를 제거해도 문서가 바뀌지 않으면 변경 시각이 유지됩니다.

##### 직접 입력 및 수정 제한

`_LAST_UPDATE_TIME` 은 시스템 관리 컬럼이므로 사용자가 직접 값을 넣거나 수정할 수 없습니다.

다음 두 문장은 의도적으로 실패합니다. `INSERT`에서 `ERR-02030`, `UPDATE`에서 `ERR-02178`이 예상됩니다.
조회할 수 있는 시스템 컬럼이어도 입력·수정 대상으로 지정할 수 없습니다.

```sql
INSERT INTO ch5_meta METADATA(name, location, status, _last_update_time)
VALUES('TEMP_004', 'Building-A/F4', 'READY', now);
```

```sql
UPDATE ch5_meta METADATA
   SET _last_update_time = now
 WHERE name = 'TEMP_003';
```

다음 두 생성문도 `ERR-02115`로 거부됩니다. 태그 이름이나 메타데이터 컬럼에 `_LAST_UPDATE_TIME`을 사용할 수 없습니다.
`ALTER TABLE ... METADATA ADD COLUMN`으로 이 이름을 추가하거나 `DROP COLUMN`으로 삭제할 수도 없습니다.

```sql
CREATE TAG TABLE invalid_sensor (
    _last_update_time VARCHAR(128) PRIMARY KEY,
    time              DATETIME BASETIME,
    value             DOUBLE
);
```

```sql
CREATE TAG TABLE invalid_sensor_meta (
    name  VARCHAR(128) PRIMARY KEY,
    time  DATETIME BASETIME,
    value DOUBLE
)
METADATA (
    _last_update_time DATETIME
);
```

`_LAST_UPDATE_TIME2`처럼 접두어만 같은 이름은 별도 사용자 컬럼으로 사용할 수 있습니다.

##### 시간 조건 조회 및 자동 인덱스

`_LAST_UPDATE_TIME` 에는 시간 조건 조회를 위한 인덱스가 자동으로 제공됩니다.

```sql
SELECT name, location, _last_update_time
  FROM ch5_meta METADATA
 WHERE _last_update_time >= TO_DATE('2026-06-08 00:00:00')
 ORDER BY _last_update_time;
```

위 날짜 조건에 일치하는 행만 표시됩니다. 실습을 진행한 서버의 시각과 초기 등록 시점에 따라 행 수가 달라집니다.
같은 컬럼에 별도 인덱스를 중복 생성할 필요는 없습니다.

##### machloader / tagmetaimport 사용 시 주의사항

[tagmetaimport](/kr/dbms/tables/tag/tagmetaimport/)의 입력 파일과 `machloader`의 형식 파일에는 태그 이름과
사용자 메타데이터만 포함합니다. `_ID`와 `_LAST_UPDATE_TIME`은 제외하세요.

아래는 `location`과 `status`만 선언한 별도 입력 형식입니다.
위의 `ch5_meta`는 `srcip`도 선언했으므로 입력 대상의 컬럼 순서를 다시 확인하세요.

```text
TEMP_001,Building-A/F1,READY
TEMP_002,Building-A/F2,STOP
```

가져오는 동안 서버가 `_LAST_UPDATE_TIME`을 채웁니다. 일반 LOG, LOOKUP, VOLATILE 테이블에서
이 이름을 사용한 컬럼은 사용자가 관리하며 TAG 메타데이터의 자동 기록 규칙은 적용되지 않습니다.

#### 데이터와 함께 조회

메타데이터 조건으로 시계열 데이터를 조회할 때는 일반 `FROM TAG` 를 사용합니다.

```sql
SELECT name, status, time, value
  FROM ch5_meta
 WHERE status = 'READY'
 ORDER BY name, time;
```

이 예제를 순서대로 실행했다면 위 조회는 **0행**입니다. `READY`인 `TEMP_001`은 등록만 했고
아직 측정값이 없습니다. 배열 실습의 `TEMP_OLD`와 `TEMP_NEW`에는 측정값이 있지만 `READY`를 지정하지 않았습니다.
아래 [전체 예제](#meta-complete)에서는 `SHIP_001`에 측정값까지 넣어 한 행을 확인합니다.

일반 TAG 조회는 관측 행마다 그 태그의 현재 속성을 함께 보여 줍니다.

- `FROM TAG METADATA` 에서는 `TIME`, `VALUE` 같은 데이터 컬럼을 조회할 수 없습니다.
- `FROM TAG` 는 데이터 조회 모드이고, `FROM TAG METADATA` 는 메타데이터 조회 모드입니다.
- `TAG METADATA` 에서는 내부 컬럼 `_ID`, `_RID` 를 사용할 수 없습니다.

<a id="meta-update"></a>

### 메타데이터 수정

메타데이터 수정은 `UPDATE TAG METADATA` 를 사용합니다.

```sql
UPDATE ch5_meta METADATA
   SET status = 'DONE',
       srcip = '10.0.0.20'
 WHERE name = 'TEMP_001';
```

메타데이터 조건으로 여러 태그를 한 번에 수정할 수도 있습니다.

```sql
UPDATE ch5_meta METADATA
   SET status = 'DONE'
 WHERE status = 'READY';
```

같은 상태를 다시 지정하면 변경 시각은 유지됩니다.

- 수정 대상은 `NAME` 과 메타데이터 컬럼입니다.
- `TIME`, `VALUE` 같은 데이터 컬럼은 `UPDATE ... METADATA` 에서 수정할 수 없습니다.
- 내부 컬럼은 수정할 수 없습니다.
- 실제 metadata 값이 바뀐 경우에만 `_LAST_UPDATE_TIME` 이 갱신됩니다.

<a id="meta-delete"></a>

### 메타데이터 삭제

메타데이터 삭제는 `DELETE FROM TAG METADATA` 를 사용합니다.

특정 태그의 메타데이터를 삭제하려면 `WHERE` 절에서 tag name 조건을 지정합니다.

```sql
DELETE FROM ch5_meta METADATA
 WHERE name = 'TEMP_002';
```

메타데이터 조건으로 여러 태그를 한 번에 삭제할 수도 있습니다.

```sql
DELETE FROM ch5_meta METADATA
 WHERE status = 'STOP';
```

{{< dbms_since "v8.5.0" >}} Cluster Edition 지원.

{{< dbms_since "v8.5.4" >}} Standard Edition 지원.

{{< callout type="warning" >}}
`WHERE`가 없으면 **전체 등록 정보**가 삭제 대상입니다. 위 배열 실습의 `TEMP_OLD`와 `TEMP_NEW`에 DATA가
남아 있을 때만 다음 문장의 실패를 확인하세요. 배열 실습을 건너뛰었다면 삭제가 성공할 수 있으므로 이 문장도 건너뜁니다.
{{< /callout >}}

```sql
DELETE FROM ch5_meta METADATA;
```

대상 중 하나라도 관측 행이 남아 있으면 `ERR-02324`로 메타데이터 삭제 문장 전체가 실패합니다.
실행 전 반드시 데이터를 지워도 되는지 확인하세요.

아래 두 문장은 DATA를 먼저 정리하고 등록 정보를 삭제하는 순서입니다.
이 예제에서 `TEMP_001`에 따로 값을 넣지 않았다면 첫 삭제는 0건이고 두 번째 삭제로 등록 정보만 사라집니다.

```sql
DELETE FROM ch5_meta
 WHERE name = 'TEMP_001';

DELETE FROM ch5_meta METADATA
 WHERE name = 'TEMP_001';
```

<a id="metadata-design-json"></a>

### JSON 메타데이터 컬럼

메타데이터에 `JSON` 컬럼을 선언할 수 있습니다.

```sql
CREATE TAG TABLE ch5_meta_json (
    name VARCHAR(20) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE
)
METADATA (
    status VARCHAR(20),
    info JSON
);
```

선박 `SHIP_001`의 일반 상태와 JSON 문서 안의 운항 상태를 각각 `READY`로 등록합니다.

```sql
INSERT INTO ch5_meta_json METADATA VALUES (
    'SHIP_001',
    'READY',
    '{"name":"alpha","ship":{"status":"READY"}}'
);
```

일반 컬럼 `status`와 JSON 경로 `$.ship.status`는 각각 저장됩니다. 한쪽을 갱신해도 다른 쪽은 유지됩니다.

- `JSON` 메타데이터 컬럼은 길이를 지정하지 않습니다.
- 유효하지 않은 JSON 문자열을 입력하면 오류가 발생합니다.
- JSON 문서 전체에는 자동 인덱스가 생성되지 않습니다.

### JSON 값이 바뀌지 않는 경우

```sql
SELECT name, _last_update_time FROM ch5_meta_json METADATA;
UPDATE ch5_meta_json METADATA
   SET info = JSON_REMOVE(info, '$.missing')
 WHERE name = 'SHIP_001';
SELECT name, _last_update_time FROM ch5_meta_json METADATA;
```

경로가 없어 저장값이 그대로이면 변경 시각도 유지됩니다.

### JSON path 조회

JSON 메타데이터는 `->` 연산자로 조회할 수 있습니다.

```sql
SELECT name,
       info->'$.name',
       info->'$.ship.status'
  FROM ch5_meta_json METADATA
 WHERE info->'$.ship.status' = 'READY'
 ORDER BY name;
```

위 결과는 `SHIP_001`, `alpha`, `READY` 한 행입니다. 다음은 같은 조건을 일반 데이터에 적용합니다.
`ch5_meta_json`에는 등록 정보만 넣었으므로 **측정값 조회는 0행**입니다.
[전체 예제](#meta-complete)에서는 측정값도 함께 입력합니다.

```sql
SELECT name, time, value
  FROM ch5_meta_json
 WHERE info->'$.ship.status' = 'READY'
 ORDER BY name, time;
```

#### 경로 표기 규칙

`$.name`은 최상위 이름이고 `$.ship.status`는 `ship` 객체 안의 `status`입니다.
키 이름에 점이나 하이픈 자체가 포함되어 있으면 아래와 같이 대괄호를 씁니다.
현재 문서에는 `ship.owner`와 `ship-owner`라는 키가 없으므로 두 조회는 각각 한 행의 NULL을 반환합니다.

```sql
SELECT info->'$[''ship.owner'']'
  FROM ch5_meta_json METADATA;

SELECT info->'$[''ship-owner'']'
  FROM ch5_meta_json METADATA;
```

### JSON path 인덱스

#### 테이블 생성 시 함께 선언

자주 조회하는 JSON path는 메타데이터 정의 시 함께 인덱싱할 수 있습니다.

```sql
CREATE TAG TABLE ch5_meta_json_indexed (
    name VARCHAR(20) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE
)
METADATA (
    status VARCHAR(20),
    info JSON INDEX('name', 'ship.status')
);
```

`INDEX(...)` 안의 문자열은 다음 규칙으로 해석합니다.

- `'name'` 은 `$.name`
- `'ship.status'` 는 `$.ship.status`
- 특수 문자가 있는 키나 복잡한 경로에는 전체 JSONPath를 사용

아래 표기는 메타데이터 컬럼 선언의 일부입니다. 앞의 `CREATE TAG TABLE` 문 안에서 사용하세요.

```text
INFO JSON INDEX('$[''ship.owner'']')
```

#### 생성 후 인덱스 추가

테이블 생성 후에도 JSON path 인덱스를 추가할 수 있습니다.

```sql
CREATE INDEX idx_ship_owner
ON ch5_meta_json METADATA (info->'$.owner');
```

#### 인덱스 삭제

machsql에서는 먼저 아래 명령으로 인덱스를 확인하세요. SDK에서 실행한다면 이 명령은 생략합니다.

```text
SHOW INDEX idx_ship_owner;
```

이 실습에서 만든 인덱스만 이름으로 삭제합니다.

```sql
DROP INDEX idx_ship_owner;
```

명시적으로 만든 인덱스는 생성 시 정한 이름으로 관리합니다. `SHOW INDEX idx_ship_owner;`는
DROP 전에 실행합니다. 삭제 후 같은 이름을 조회하면 존재하지 않는 객체입니다.

#### 인덱스 사용 시 주의사항

경로 인덱스는 문자열 비교에 사용할 수 있습니다. 먼저 **실제로 존재하는 경로**인지 확인하세요.
다음은 일부러 최상위 경로 `$.status`를 사용한 예입니다.
이 표본의 상태는 `$.ship.status` 안에 있으므로 결과는 0행입니다.
앞에서 인덱스를 만든 `ch5_meta_json_indexed`는 별도 테이블이고 아직 데이터도 없습니다.

```sql
SELECT name
  FROM ch5_meta_json METADATA
 WHERE info->'$.status' = 'READY';
```

같은 경로라도 비교값의 타입에 따라 실행 계획이 달라질 수 있습니다.

| 비교 조건 | 확인할 사항 |
|---|---|
| `info->'$.num' = '10'` | 문자열로 비교하므로 경로 인덱스 사용 가능 |
| `info->'$.num' = 10` | 숫자와 비교해 전체를 읽을 수 있음 |

실제 문서에 `num` 경로가 있고 해당 인덱스가 있는 경우의 비교입니다.

### JSON 부분 갱신

JSON 함수는 지정 경로를 바꾼 새 문서 값을 반환합니다. UPDATE는 그 결과를 컬럼에 저장합니다.
이는 경로 단위의 논리적 갱신이며 저장 파일 일부만 제자리에서 수정한다는 성능 보장은 아닙니다.

#### JSON_SET

문자열이나 숫자처럼 SQL의 단일 값을 해당 JSON 값으로 저장합니다.

```sql
UPDATE ch5_meta_json METADATA
   SET info = JSON_SET(info, '$.ship.status', 'DONE')
 WHERE name = 'SHIP_001';
```

#### JSON_SET_JSON

입력 문자열을 JSON으로 해석해 객체 또는 배열을 저장합니다.

```sql
UPDATE ch5_meta_json METADATA
   SET info = JSON_SET_JSON(info, '$.owner', '{"name":"machbase","team":"db"}')
 WHERE name = 'SHIP_001';
```

#### JSON_REMOVE

특정 멤버 또는 하위 경로를 삭제합니다.

```sql
UPDATE ch5_meta_json METADATA
   SET info = JSON_REMOVE(info, '$.owner.team')
 WHERE name = 'SHIP_001';
```

#### 부분 갱신 규칙

| 조건 | 결과 |
|---|---|
| `JSON_SET(..., path, NULL)` | 지정 경로에 JSON `null` 저장 |
| `JSON_SET_JSON(..., path, NULL)` | 함수 결과가 SQL NULL |
| JSON 문서 인자가 SQL NULL | 함수 결과가 SQL NULL |
| 경로가 NULL 또는 빈 문자열 | 오류 |
| 없는 경로에 `JSON_REMOVE` 사용 | 기존 문서 유지 |
| `JSON_REMOVE(..., '$')` | 최상위 문서 삭제는 허용하지 않음 |
| `$.items[0]`처럼 배열 원소 경로 갱신 | 미지원. 객체 경로의 부분 변경에 사용 |

<a id="meta-complete"></a>

### 전체 예제

```sql
CREATE TAG TABLE ch5_meta_complete (
    name VARCHAR(20) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE
)
METADATA (
    status VARCHAR(20),
    srcip IPV4,
    info JSON INDEX('name', 'ship.status')
);

INSERT INTO ch5_meta_complete METADATA VALUES (
    'SHIP_001',
    'READY',
    '192.168.0.11',
    '{"name":"alpha","ship":{"status":"READY"}}'
);

INSERT INTO ch5_meta_complete VALUES ('SHIP_001', '2026-04-01 00:00:00', 10.5);

SELECT name, status, info
  FROM ch5_meta_complete METADATA;

SELECT name, time, value
  FROM ch5_meta_complete
 WHERE info->'$.ship.status' = 'READY';

CREATE INDEX idx_ship_owner
ON ch5_meta_complete METADATA (info->'$.owner');

UPDATE ch5_meta_complete METADATA
   SET info = JSON_SET(info, '$.ship.status', 'DONE')
 WHERE name = 'SHIP_001';

DROP INDEX idx_ship_owner;
```

일반 상태와 JSON 상태가 모두 `READY`일 때 두 조회에서 각각 한 행이 나옵니다.
측정값으로는 10.5가 보입니다. 마지막 `UPDATE`는 JSON 안의 상태만 `DONE`으로 바꾸므로
같은 JSON 조건으로 다시 조회하면 0행입니다. 일반 `status` 컬럼에는 `READY`가 남습니다.

### 요약

- 메타데이터 전용 조회는 `FROM TAG METADATA`
- 데이터 조회는 `FROM TAG`
- 메타데이터 수정/삭제는 `UPDATE/DELETE ... METADATA`
- 메타데이터 배열 컬럼 변경은 `ALTER TABLE ... METADATA ADD/DROP COLUMN`
- JSON 메타데이터는 `INFO JSON`
- `_LAST_UPDATE_TIME`은 등록 정보가 마지막으로 바뀐 시각이며 이름을 명시해 조회합니다.
- JSON path 인덱스는 `INFO JSON INDEX(...)` 또는 `CREATE INDEX ... ON TAG METADATA (...)`
- JSON 부분 갱신은 `JSON_SET`, `JSON_SET_JSON`, `JSON_REMOVE`
- `_LAST_UPDATE_TIME`은 Standard와 Cluster에서 서버가 같은 규칙으로 관리합니다.

<a id="metadata-design-tag"></a>

## 실습 정리

전체 삭제 실패 예제와 달리 DROP은 테이블과 DATA 및 METADATA를 모두 제거합니다.
아래 이름이 이번 실습에서 만든 객체인지 확인한 뒤 실행합니다.

```sql
DROP TABLE ch5_meta;
DROP TABLE ch5_meta_json;
DROP TABLE ch5_meta_json_indexed;
DROP TABLE ch5_meta_complete;
```

## 메타 테이블 찾기

{{< dbms_since "v9.0.0" >}}

`M$SYS_TAG_TABLES`에서 TABLE_ID와 META_TABLE_ID의 관계를 확인한 뒤 `M$SYS_TAG_COLUMNS`에서 컬럼 역할을 확인합니다.

[조회 예제](/kr/dbms/reference/system-catalog/meta/#tag90)

## 변경 실패 후 확인 {#metadata-help}

다른 작업과 겹친 `ERR-02031`, 자동 인덱스 이름 중복으로 발생한 `ERR-02058`과 조회 차단은 [오류별 처리 방법](/kr/dbms/tables/tag/constraints-errors-troubleshooting/#metadata-conflict)이 다릅니다.
