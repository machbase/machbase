---
type: dbms
title: "TAG · 측정 데이터 보정"
weight: 10
toc: true
description: "태그 이름과 시간 범위로 원본 행을 골라 값을 바로잡고 메타데이터 수정과 롤업 재집계를 구분합니다."
aliases:
  - /dbms/reference/sql/syntax/dml-syntax/tag-data-update-syntax/
  - /dbms-9.0/reference/sql/syntax/dml-syntax/tag-data-update-syntax/
---

{{< dbms_since >}}

TAG 테이블의 시계열 데이터는 일반 `UPDATE` 문으로 수정합니다. `UPDATE TAG TABLE`이라는
별도 키워드는 사용하지 않습니다.

{{< dbms_since "v8.7.0" >}} Machbase 8.7.0부터 지원되는 기능

Standard Edition에서 사용자가 만든 TAG 테이블을 대상으로 실행합니다.
먼저 수정하려는 값이 어떤 열에 있는지 확인하세요.

| 바꿀 값 | 사용할 구문 |
|---|---|
| 특정 시각에 잘못 측정된 온도·상태 코드 | `UPDATE ... SET ... WHERE`에 태그와 시간 조건 지정 |
| 센서의 설치 장소·담당자 | [UPDATE ... METADATA](#metadata-update)에 태그 조건 지정 |
| 이미 집계해 둔 분·시간별 값 | 원본을 고친 뒤 [ROLLUP_REBUILD](/kr/dbms/sql/syntax/rollup-rebuild-syntax/) 실행 |

<a id="syntax"></a>

## 문법

```text
UPDATE table_name
   SET data_column = expression [, data_column = expression ...]
 WHERE tag_selector
   AND time_condition
   [AND data_predicate ...];
```

`tag_selector`에는 `name = ...`, `name IN (...)`, `name LIKE ...` 조건을 사용할 수 있습니다.
`time_condition`은 BASETIME 컬럼의 등치, `BETWEEN`, 양쪽 범위, 한쪽 범위 조건을 사용할 수
있습니다.

<a id="examples"></a>

## 예제

`sensor_tag`의 이름과 시각 열은 `name`, `time`입니다.
`value`와 `status`는 숫자 열이고 `note`와 `grade`는 문자열 열입니다.
각 문장은 별도로 실행합니다. 준비 데이터가 필요하면
[오류 값을 찾아 고치는 실습](/kr/dbms/tables/tag/tag-data-update-correction/)부터 진행하세요.

여러 태그를 고치다가 오류가 나면 일부 대상에 이미 적용됐을 수 있습니다.
수정 전 값을 보관하고, 같은 조건으로 변경 결과를 조회해 남은 범위만 다시 처리하세요.

### 단일 태그와 시간 범위

7월 1일 하루 전체를 지정합니다. 시작 시각은 포함하고 다음 날 자정은 제외합니다.
지정한 날짜에 `TEMP-01`이 여러 건이면 모두 `value=110`, `status=1`로 변경됩니다.

```sql
UPDATE sensor_tag
   SET value = 110,
       status = 1
 WHERE name = 'TEMP-01'
   AND time >= TO_DATE('2026-07-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS')
   AND time <  TO_DATE('2026-07-02 00:00:00', 'YYYY-MM-DD HH24:MI:SS');
```

### 여러 태그

`BETWEEN`은 양쪽 경계를 포함합니다. 다음 예제는 23시 59분 59초 **정각**까지 포함합니다.
그 뒤의 소수 초도 고쳐야 하면 위 예제처럼 다음 날 자정 미만으로 지정하세요.

```sql
UPDATE sensor_tag
   SET note = 'corrected'
 WHERE name IN ('TEMP-01', 'TEMP-02')
   AND time BETWEEN TO_DATE('2026-07-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS')
                AND TO_DATE('2026-07-01 23:59:59', 'YYYY-MM-DD HH24:MI:SS');
```

### LIKE와 데이터 컬럼 predicate

```sql
UPDATE sensor_tag
   SET status = 7
 WHERE name LIKE 'TEMP-%'
   AND time >= TO_DATE('2026-07-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS')
   AND value > 100;
```

### CASE 표현식

기존 행의 값을 읽지 않는 표현식만 사용할 수 있습니다. 아래 상수 조건은 항상 참이므로
선택한 모든 행의 `grade`가 `HIGH`로 바뀝니다. `WHEN value > 100` 같은 판정은
앞의 예처럼 `WHERE`로 옮겨 대상을 먼저 나누세요.

```sql
UPDATE sensor_tag
   SET grade = CASE
                 WHEN 1 = 1 THEN 'HIGH'
                 ELSE 'LOW'
               END
 WHERE name = 'TEMP-01'
   AND time >= TO_DATE('2026-07-01', 'YYYY-MM-DD');
```

<a id="tag-data-update-predicate-bind"></a>

### NAME과 TIME 조건에 bind parameter 사용

`WHERE` 절의 태그 이름과 BASETIME 조건 값에 positional marker `?` 또는 named marker
`:name`을 사용할 수 있습니다. 한 SQL 문에서는 marker 방식을 혼용하지 않습니다.

Positional marker는 SQL에 나타난 순서대로 SET 값, 태그 이름, 기준 시간을 바인딩합니다.

```sql
UPDATE sensor_tag
   SET value = ?,
       status = ?,
       note = ?
 WHERE name = ?
   AND time = ?;
```

Named marker는 SDK의 이름 기반 API로 SQL 출현 순서와 관계없이 값을 전달할 수 있습니다.

```sql
UPDATE sensor_tag
   SET value = :value,
       status = :status,
       note = :note
 WHERE name = :name
   AND time = :time;
```

같은 prepared statement를 다시 실행하면 새로 바인딩한 SET, NAME, TIME 값으로 대상 행을
선택합니다. NAME parameter는 `VARCHAR`, TIME parameter는 `DATETIME` 타입 정보를 유지하며,
조건에 일치하는 행이 없으면 오류 없이 affected rows `0`을 반환합니다.

`? = name`, `:name = name`, `? = time`, `:time = time`처럼 컬럼이 오른쪽에 있는 등치 조건도
지원하지만, 가독성을 위해 컬럼을 왼쪽에 쓰는 형식을 권장합니다. 기존에 허용되는 BASETIME
범위 조건의 값 위치에도 marker를 사용할 수 있습니다.

SDK별 이름 기반 API와 ordinal 규칙은
[Named Bind Parameter](/kr/dbms/sql/syntax/named-bind-parameter-syntax/)를 참고하십시오.

<a id="metadata-update"></a>

## 태그 속성 변경

TAG 메타데이터 컬럼은 TAG data UPDATE의 SET 대상이 아닙니다. 메타데이터는
`UPDATE ... METADATA` 구문으로 수정합니다.

```sql
UPDATE sensor_tag METADATA
   SET location = 'zone-2',
       owner = 'ops'
 WHERE name = 'TEMP-01';
```

<a id="restrictions"></a>

## 수정 범위와 제한

- WHERE 절에는 하나의 태그 선택 조건과 하나 이상의 BASETIME 조건이 필요합니다. `name =`,
  `name IN (...)`, `name LIKE ...`와 등치, BETWEEN, 양쪽/한쪽 시간 범위를 사용할 수 있으며,
  데이터 컬럼 조건은 `AND`로 추가할 수 있습니다.
- `OR`, 서브쿼리, 집계식, 태그나 시간 열을 함수로 감싼 식은 UPDATE 대상 조건으로 사용할 수 없습니다.
- `name`(PRIMARY KEY), `time`(BASETIME), 메타데이터 컬럼, 숨김/시스템 컬럼은 data UPDATE의
  SET 대상이 될 수 없습니다.
- SET 우변은 상수, bind 변수, 기존 행 컬럼을 참조하지 않는 함수와 연산식, `CASE`, NULL만
  사용할 수 있습니다. `value = value + 1`처럼 기존 행 컬럼을 참조하는 식은 허용되지 않습니다.
- bind parameter는 값만 대체하며 태그 선택 조건, BASETIME 조건, SET 대상 컬럼 제약을
  변경하지 않습니다.
- UPDATE는 이미 저장된 롤업 결과를 자동으로 보정하지 않습니다. 롤업 조회 전에 영향을
  받은 구간을 `ROLLUP_REBUILD`로 재구성합니다.

<a id="related"></a>

## 관련 문서

- [TAG UPDATE의 WHERE와 SET 제약](/kr/dbms/sql/syntax/dml-syntax/tag-data-update-where-set-constraints/)
- [Named Bind Parameter](/kr/dbms/sql/syntax/named-bind-parameter-syntax/)
- [ROLLUP_REBUILD syntax](/kr/dbms/sql/syntax/rollup-rebuild-syntax/)
