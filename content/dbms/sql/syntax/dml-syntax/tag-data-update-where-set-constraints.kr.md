---
type: dbms
title: "TAG · WHERE와 SET 제약"
weight: 20
toc: true
description: "측정값을 수정할 수 없을 때 대상 열의 역할, 태그 선택자, 시각 조건, 우변의 식을 순서대로 확인합니다."
aliases:
  - /dbms/reference/sql/syntax/dml-syntax/tag-data-update-where-set-constraints/
  - /dbms-9.0/reference/sql/syntax/dml-syntax/tag-data-update-where-set-constraints/
---

{{< dbms_since >}}

측정값 보정이 실패하면 먼저 `DESC sensor_tag;`로 열의 역할을 확인합니다.
그 뒤 [수정할 값](#set-절-제약)과 [수정할 행](#where-절-제약)을 따로 점검하세요.
같은 범위를 `SELECT`로 조회할 수 있어도 `UPDATE`에서는 조건이 더 제한됩니다.

{{< dbms_since "v8.7.0" >}} Machbase 8.7.0부터 지원되는 기능

## SET 절 제약

| 컬럼 역할 | SET 가능 여부 | 설명 |
|-----------|:------------:|------|
| 데이터 컬럼 | O | `value`, 보조 수치/문자열 컬럼 등 |
| `SUMMARIZED` 데이터 컬럼 | O | 원본만 변경. 기존 롤업은 별도 재집계 |
| BASETIME 컬럼 | X | 시간 축 컬럼은 변경 불가 |
| PRIMARY KEY 컬럼 (`name`) | X | 태그 이름 변경 불가 |
| 메타데이터 컬럼 | X | `UPDATE ... METADATA`로 별도 처리 |
| 숨김/시스템 컬럼 | X | 내부 컬럼은 SET 대상이 아님 |

SET 표현식에는 상수, bind 변수, 기존 행 컬럼을 참조하지 않는 산술식과 문자열식, `CASE`,
허용된 형변환 함수와 NULL을 사용할 수 있습니다. 기존 행 컬럼을 참조하는 식, 서브쿼리와
집계식은 `SET` 오른쪽에 쓸 수 없습니다.

예를 들어 `SET value = value + 1`은 기존 값이 필요해 거부됩니다.
변경할 값을 먼저 구한 뒤 `SET value = 21`처럼 직접 지정하거나 바인딩합니다.
태그와 시각이 같은 행이 여러 건이면 모두 같은 값으로 바뀌므로 대상 건수를 먼저 확인합니다.

## WHERE 절 제약

```text
UPDATE table_name
   SET col = expr
 WHERE name = 'tag-name'
   AND time >= TO_DATE('2026-07-01', 'YYYY-MM-DD');
```

| WHERE 조건 | 지원 여부 |
|-----------|:---------:|
| `name = '...'` | O |
| `name = ?`, `name = :tag_name` | O |
| `? = name`, `:tag_name = name` | O |
| `name IN ('...', '...')` | O |
| `name LIKE '...'` | O |
| `time = t1` | O |
| `time = ?`, `time = :base_time` | O |
| `? = time`, `:base_time = time` | O |
| `time BETWEEN t1 AND t2` | O |
| `time >= t1 AND time < t2` | O |
| `time >= ? AND time < ?` | O |
| 한쪽 시간 조건 | O |
| 데이터 컬럼 조건 | O |
| 태그 선택 없는 조건 | X |
| 시간 조건 없는 조건 | X |
| `OR` 조건 | X |
| `IN (SELECT ...)` | X |
| 태그/축 컬럼을 함수와 연산식으로 감싼 표현식 | X |

Bind parameter는 조건의 값 위치에만 사용합니다. 태그 이름과 BASETIME 컬럼을 marker로
대체할 수 없으며, bind를 사용해도 태그 선택 조건과 시간 조건은 모두 필요합니다. 같은
prepared statement를 다시 실행하면 새로 바인딩한 값으로 대상을 선택하고, 일치하는 행이
없으면 affected rows `0`으로 성공합니다.

NAME과 TIME parameter의 타입 정보와 SDK별 API는
[TAG data UPDATE의 bind parameter](/kr/dbms/sql/syntax/dml-syntax/tag-data-update-syntax/#tag-data-update-predicate-bind) 및
[Named Bind Parameter](/kr/dbms/sql/syntax/named-bind-parameter-syntax/)를 참고하십시오.

## 메타데이터 UPDATE

```text
UPDATE table_name METADATA
   SET meta_col = value
 WHERE condition;
```

메타데이터 UPDATE는 태그 속성을 수정합니다. 태그의 설치 위치를 바꿀 때는 시각 조건이 필요하지 않습니다.

## 컬럼 역할 확인 방법

`DESC` 명령으로 컬럼 속성을 확인합니다.

```sql
DESC sensor_tag;
```

또는 시스템 테이블에서 열의 `FLAG`를 조회합니다. 아래 조회는 `SENSOR_TAG` 이름이
하나인 경우에 사용합니다. 같은 이름의 테이블이 둘 이상이면 먼저 데이터베이스와 소유자부터 확인합니다.

```sql
SELECT NAME, TYPE, FLAG
  FROM M$SYS_COLUMNS
 WHERE TABLE_ID = (
     SELECT ID FROM M$SYS_TABLES WHERE NAME = 'SENSOR_TAG'
 );
```

| FLAG 값 | 의미 |
|---------|------|
| 134217728 | Tag Name |
| 16777216 | Base Time / Base Distance |
| 33554432 | Summarized |
| 67108864 | Metadata |

## 오류 사례

다음은 의도적으로 거부되는 세 문장입니다. 변경하려는 내용에 따라 다음과 같이 고칩니다.

| 문제 | 고치는 방법 |
|---|---|
| 시각을 `SET`에 지정 | 시각은 행을 찾는 조건으로 사용하고 `SET`에는 바꿀 데이터 열만 지정 |
| 태그 조건만 지정 | 한 시점 또는 시작과 끝을 `AND`로 추가 |
| 두 태그를 `OR`로 연결 | `name IN ('TEMP-01','TEMP-02')`로 묶고 시간 조건도 추가 |

```sql
-- 오류: BASETIME 컬럼을 SET 대상으로 지정
UPDATE sensor_tag
   SET time = TO_DATE('2026-07-01', 'YYYY-MM-DD')
 WHERE name = 'TEMP-01'
   AND time >= TO_DATE('2026-07-01', 'YYYY-MM-DD');

-- 오류: 시간 조건이 없음
UPDATE sensor_tag
   SET value = 0.0
 WHERE name = 'TEMP-01';

-- 오류: OR 조건 사용
UPDATE sensor_tag
   SET value = 0.0
 WHERE name = 'TEMP-01'
    OR name = 'TEMP-02';
```

## 관련 문서

- [TAG 측정 데이터 보정 예제](/kr/dbms/sql/syntax/dml-syntax/tag-data-update-syntax/)
- [Named Bind Parameter](/kr/dbms/sql/syntax/named-bind-parameter-syntax/)
- [ROLLUP_REBUILD syntax](/kr/dbms/sql/syntax/rollup-rebuild-syntax/)
