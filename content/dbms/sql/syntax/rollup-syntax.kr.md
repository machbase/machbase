---
type: dbms
title: "ROLLUP · 저장 집계 정의와 조회"
weight: 180
toc: true
description: "원본 TAG에서 만들지, 하위 집계를 이어 받을지, 별도 TAG에 사용자 쿼리 결과를 저장할지 선택합니다."
aliases:
  - /dbms/reference/sql/syntax/rollup-syntax/
  - /dbms-9.0/reference/sql/syntax/rollup-syntax/
---

{{< dbms_since >}}

초 단위로 들어오는 측정값을 매번 분 단위로 조회한다면 시간축 TAG에 집계 결과를 미리 저장할 수 있습니다.
조회가 필요한 열, 간격, 조건을 먼저 정합니다.

| 만들려는 집계 | 정의 방식 | 결과 확인 |
|---|---|---|
| 원본 측정값의 분 평균 | `ON source_tag(value) INTERVAL 1 MIN` | `rollup('min', 1, time)`으로 그룹화 |
| 분 집계를 이용한 시간 집계 | `FROM source_rollup INTERVAL 1 HOUR` | 상위 간격과 하위 간격의 배수 관계 확인 |
| 특정 조건에 맞는 행만 집계 | 일반 정의 끝에 `WHERE` 추가 | 집계와 원본을 같은 조건으로 비교 |
| 첫 값과 마지막 값도 저장 | `EXTENSION`과 필요한 정렬 기준 추가 | `FIRST`와 `LAST`의 정렬 키 대조 |
| 직접 작성한 집계식의 결과 저장 | `INTO (destination_tag) AS (SELECT ...)` | 대상 TAG를 직접 조회하고 필요에 따라 재집계 |

예를 들어 첫 분의 값이 10, 20이고 둘째 분에 30만 있다면 분별 평균은 15와 30입니다.
[생성부터 조회까지 실습](/kr/dbms/tables/rollup/create-delete-rollup/#생성중복-확인조회-실습)에서
이 예제의 테이블과 데이터를 준비합니다.

<a id="create-rollup"></a>

## 생성

{{< sql_syntax name="rollup" >}}

{{< sql_syntax name="custom-rollup" >}}

다음은 문법 형식이며 대괄호와 중괄호를 그대로 실행하지 않습니다.

```text
CREATE ROLLUP [IF NOT EXISTS] name
    ON source_tag [(column_name | json_path_expression)]
    INTERVAL n { SEC | MIN | HOUR }
    [WAKEUP INTERVAL m { SEC | MIN | HOUR }]
    [EXTENSION [ORDER BY basetime_column [ASC | DESC], data_column [ASC | DESC] [, ...]]]
    [WHERE predicate];

CREATE ROLLUP [IF NOT EXISTS] name
    FROM source_rollup
    INTERVAL n { SEC | MIN | HOUR }
    [WAKEUP INTERVAL m { SEC | MIN | HOUR }]
    [EXTENSION [ORDER BY basetime_column [ASC | DESC], data_column [ASC | DESC] [, ...]]]
    [WHERE predicate];

CREATE ROLLUP [IF NOT EXISTS] name
    INTO (destination_tag)
    AS (SELECT ...)
    INTERVAL n { SEC | MIN | HOUR }
    [WAKEUP INTERVAL m { SEC | MIN | HOUR }];
```

- EXTENSION에는 선택적으로 ORDER BY 정렬 키를 지정합니다. 별도의 extension_name은 붙이지 않습니다.
- CREATE의 시간 단위는 SEC/MIN/HOUR입니다. DAY 등은 조회 단위와 구분합니다.
- 일반 숫자 컬럼은 SUMMARIZED 없이 명시할 수 있습니다. JSON 경로 집계와 JSON
  문서 전체 집계를 구분하며, 문서 전체와 WITH ROLLUP 자동 생성에는 SUMMARIZED 조건이 있습니다.
- FROM 간격은 소스보다 큰 정수배이며 확장 속성과 집계 모드가 맞아야 합니다.
- WAKEUP은 양수, 집계 간격 이하이며 그 간격을 나누어떨어지게 해야 합니다.
- Custom은 Standard 전용이고 소스 TAG 하나와 미리 만든 대상 TAG가 필요합니다.
  WHERE는 SELECT 내부에 쓰고 BASETIME 직접 조건, JOIN, FROM 서브쿼리는 허용하지 않습니다.
- `IF NOT EXISTS`는 이름이 있으면 기존 정의를 유지합니다. SQL 문법과 원본 확인은 여전히 필요합니다.
  `V$ROLLUP`에서 원본 테이블, 집계 간격과 실행 주기가 의도한 대로인지 확인합니다.

<a id="drop-rollup"></a>

## 삭제

```text
DROP ROLLUP rollup_name;
```

참조하는 상위 ROLLUP부터 삭제합니다. Custom 대상 TAG는 관련 작업이 남아 있으면 DROP이
거부됩니다. 원본 TAG의 CASCADE는 관련 ROLLUP 제거 범위까지 확인한 뒤 사용하며,
사용자 Custom 대상 테이블은 별도 수명주기로 관리합니다.

<a id="alter-rollup"></a>

## 제어

아래에서 `rollup_name`을 실제 이름으로 바꾼 뒤 필요한 문장만 실행합니다.
계층을 강제로 집계하는 경우 원본과 가까운 하위 작업부터 처리하세요.

```text
ALTER ROLLUP rollup_name STOP;
ALTER ROLLUP rollup_name START;
ALTER ROLLUP rollup_name WAKEUP;
ALTER ROLLUP rollup_name FORCE;
ALTER ROLLUP rollup_name SET WAKEUP INTERVAL 10 SEC;
```

이 명령은 이미 존재하는 작업과 간격 조건을 전제로 합니다.
생성 시 자동 시작되며 이미 시작되거나 중지된 상태를 반복 지정하면 오류가 날 수 있습니다.
WAKEUP은 완료를 기다리지 않고 FORCE는 대상의 소스 처리 범위를 따라잡도록 기다립니다.
과거 원본 보정에는 [REBUILD의 별도 지원 범위](/kr/dbms/sql/syntax/rollup-rebuild-syntax/)를 확인합니다.

## 조회와 후보 선택

```text
rollup(time_unit, period, basetime_column [, origin])
```

`rollup('min', 1, time)`처럼 단위에 작은따옴표를 쓰고 주기는 양의 정수로 지정합니다.
결과는 구간의 기준 시각을 나타내는 DATETIME입니다. 저장한 집계를 사용하려면 `rollup()`을 명시합니다.
`DATE_TRUNC`와 `GROUP BY`를 쓴 기존 쿼리는 원본 대조용으로 유지합니다.
적용 가능한 집계가 없으면 원본을 직접 조회합니다.

자동 선택은 컬럼, 경로, 모드와 FIRST/LAST의 정렬 키, 방향에 맞는 후보 중 조건 없는 후보를 먼저 찾습니다.
두 종류를 사용할 수 있는 일반 집계는 같은 조건 범주에서 값 컬럼이 NULL을 허용하면
정렬 정의 없는 후보를 우선하며, NOT NULL이 확인되면 동등하게 취급합니다.
`COUNT(*)`는 값 컬럼의 NOT NULL을 추정하지 않습니다.
그 뒤 조회 주기를 나누어떨어지게 하는 가장 큰 유효 간격을 선택하며, 같은 간격은 등록 순서를 따릅니다.
특정 데이터 집합을 고정하려면 ROLLUP_TABLE 힌트를 사용합니다.
[상세 선택 규칙](/kr/dbms/tables/rollup/extension-rollup/#ordered-rollup-selection)을 확인하십시오.

SEC/MIN의 후보 간격은 period초/분을 기준으로 하며 HOUR, DAY, WEEK, MONTH, YEAR는
후보 선택 단계에서 period시간을 기준으로 검사합니다. 결과 버킷의 달력 계산과 별개의
규칙입니다. 월과 년 origin은 월의 1일 조건을 확인합니다.

SELECT에 name을 반환하는 태그별 집계는 GROUP BY에도 name을 포함합니다.
시간 범위, origin, NULL 처리와 후보 조건을 맞춘 뒤 원본 결과와 비교합니다.
일반 숫자 ROLLUP은 MIN/MAX/SUM/COUNT/AVG/SUMSQ, 확장은 FIRST/LAST를 추가로 지원합니다.
원본 FIRST/LAST 사용과 저장 ROLLUP의 확장 필요조건을 구분합니다.
JSON 문서 전체 건수와 특정 경로에 값이 있는 건수를 구분합니다.

실행 가능한 생성, 조회, 오류 예제는 [ROLLUP 활용](/kr/dbms/tables/rollup/)과
[조회 문법](/kr/dbms/tables/rollup/query-syntax-rollup/)을 참고하십시오.

## 정렬 EXTENSION 정의

> {{< dbms_since "v8.5.13" >}} {{< dbms_since "v8.7.3" >}} 복합 키 FIRST/LAST와 정렬 EXTENSION ROLLUP은 8.5 계열에서는 8.5.13부터, 8.7 계열에서는 8.7.3부터 지원합니다. 아래의 에디션별 제약을 확인하세요.

```text
CREATE ROLLUP [IF NOT EXISTS] name
    ON source_tag (numeric_column)
    INTERVAL n { SEC | MIN | HOUR }
    [WAKEUP INTERVAL m { SEC | MIN | HOUR }]
    EXTENSION ORDER BY basetime_column [ASC | DESC],
                       data_column [ASC | DESC] [, ...]
    [WHERE predicate];
```

ON 정의의 EXTENSION 뒤에 ORDER BY를 지정합니다. 기존 EXTENSION만 사용하는 문법도 유지합니다.
FROM 계층은 ORDER BY를 생략하면 하위의 키와 방향을 상속합니다.
명시한다면 하위와 같은 키 및 방향이어야 합니다.
Custom INTO...AS에서는 이 절을 사용하지 않고 SELECT 내부에 복합 키 FIRST/LAST를 지정합니다.

[전체 데이터와 정렬 ROLLUP 예제](/kr/dbms/tables/rollup/extension-rollup/#composite-first-last).
