---
type: dbms
title: "PIVOT · 범주별 집계를 열로 변환"
weight: 70
toc: true
description: "비교할 축과 남겨 둘 그룹을 정하고 빈 셀의 COUNT 0, SUM NULL과 조인에서 행 자체가 없는 경우를 구분합니다."
aliases:
  - /dbms/reference/sql/syntax/pivot-syntax/
  - /dbms-9.0/reference/sql/syntax/pivot-syntax/
---

{{< dbms_since "v8.5.0" >}}

같은 시각에 여러 축에서 읽은 토크를 나란히 비교하려면, 안쪽 `SELECT`에서 시각과 축 이름,
측정값을 가져온 뒤 축 이름별로 결과 열을 만듭니다.

| 결정할 항목 | 토크 비교 예 |
|---|---|
| 한 행에 남길 기준 | 측정 시각 `regtime` |
| 결과 열로 바꿀 기준 | 축 이름 `FOR tagid` |
| 비교할 축과 열 순서 | `IN ('FRONT_AXIS_TORQUE', 'REAR_AXIS_TORQUE', …)` |
| 같은 시각·축에 여러 값이 있을 때 | 합계 `SUM(dvalue)` 또는 평균 `AVG(dvalue)` |

> PIVOT 구문은 Machbase 5.6 버전부터 지원됩니다.

## 문법

{{< sql_syntax name="pivot" >}}

{{< dbms_since "v9.0.0" >}} 단일 집계와 고정 IN 목록은 8.5 계열에서도 지원합니다. 여러 집계, 별칭, 명시적 GROUP BY, IN (SELECT ...)는 9.0 계열부터 지원합니다.

```text
SELECT *
  FROM (inline_view)
 PIVOT (aggregate_expr [AS agg_alias] [, ...]
        FOR category_col IN ('val1' AS col1, 'val2' AS col2, ...)
        [GROUP BY group_expr, ...])
[WHERE ...]
```

- 명시 GROUP BY를 생략하면 입력에서 집계 인자와 FOR 키를 제외한 컬럼으로 그룹을 만듭니다.
- `FOR category_col IN (...)`: 피벗 기준 컬럼과 열로 변환할 값 목록을 지정합니다.
- 복수 집계는 IN 키 순서와 집계식 순서로 열을 만들며 `IN별칭_집계별칭` 이름을 사용합니다.
- 명시 GROUP BY가 있으면 해당 식만 그룹 키로 사용합니다.
- IN에는 한 열을 반환하는 SELECT도 사용할 수 있으며 prepare 시 결과 스키마가 고정됩니다.
  새 키를 결과 열로 추가하려면 다시 prepare합니다.
- 존재하는 그룹의 빈 COUNT 셀은 0입니다. 중복 IN 키는 ERR-02385입니다.

복수 집계, 집계 결과 식, 동적 열, 그룹 구성의 전체 실행 예제는
[PIVOT으로 시계열 비교하기](/kr/dbms/query/pivot/)를 참고하십시오.

### PIVOT 전체 BNF {#pivot-bnf}

{{< dbms_since "v9.0.0" >}}

아래 ε는 생략이며 expression_list는 하나 이상의 쉼표로 구분한 SQL 식입니다.

```bnf
<pivot_clause> ::= "PIVOT" "(" <cell_list> "FOR" <column>
                   "IN" "(" <palette> ")" <group_opt> ")"
<cell_list> ::= <cell> | <cell_list> "," <cell>
<cell> ::= <aggregate_expression> <alias_opt>
<alias_opt> ::= ε | "AS" <alias> | <alias>
<palette> ::= <pivot_values> | <single_column_select>
<pivot_values> ::= <pivot_value> | <pivot_values> "," <pivot_value>
<pivot_value> ::= <constant_expression> <alias_opt>
<group_opt> ::= ε | "GROUP" "BY" <expression_list>
```

집계식이나 집계 결과를 사용하는 scalar 식을 셀로 지정합니다. 셀 안에는 OVER와 SUBSAMPLE을
넣지 않습니다. IN 키 순서 안에서 집계식 순서로 열을 만듭니다. 명시 GROUP BY는 해당
키만 사용하며 생략 시 FOR 키와 집계 인자를 제외한 입력 열이 암묵적 그룹 키입니다.
동적 IN SELECT는 한 열을 반환하고 스키마를 prepare에서 확정하므로 바인드를 받지 않습니다.
같은 준비문 재실행은 열 구성을 유지합니다. 새 열은 재prepare하고 저장 VIEW는 재정의합니다.
빈 IN, 중복 키와 열 이름은 오류입니다. SQL NULL과 문자열 'NULL'은 서로 다른 키입니다.
동적 IN이 JSON, ARRAY, VECTOR를 반환하면 거부하며 지원 scalar로 먼저 추출합니다.
존재하는 그룹의 COUNT 빈 셀은 0입니다. OUTER JOIN에서 PIVOT 행 전체가 미매칭이면 NULL입니다.

## 예시

### 빈 셀과 숫자 0 구분

[복수 집계 실습](/kr/dbms/query/pivot/#example-3)의 `TS13_PIVOT`를 사용합니다.
입력에 `K`와 `V`만 남기면 그룹을 나눌 다른 열이 없어 한 행으로 집계됩니다.

```sql
SELECT * FROM (SELECT K, V FROM TS13_PIVOT)
PIVOT (
    SUM(V) AS TOTAL, COUNT(V) AS N
    FOR K IN (1 AS K1, 2 AS K2, 3 AS K3)
);
```

| K1_TOTAL | K1_N | K2_TOTAL | K2_N | K3_TOTAL | K3_N |
|---:|---:|---:|---:|---:|---:|
| 74 | 3 | 12 | 2 | NULL | 0 |

`K3`에 더할 값이 없어서 합계는 NULL이고, 셀에서 센 값은 0개입니다.
0을 한 번 측정했다면 합계는 0이고 건수는 1입니다. 바깥쪽 조인에서 PIVOT 결과 행을
찾지 못했다면 건수 열도 NULL이 될 수 있습니다.

### 센서별 집계를 열로 변환

안쪽 `WHERE`로 입력 기간을 정한 뒤 바깥 `WHERE`로 앞축과 뒤축의 **집계 결과**를 검사합니다.
`BETWEEN`은 두 경계를 포함하므로 아래 예제에는 다음 날 자정 값도 포함됩니다.

```sql
-- 인라인 뷰를 사용한 PIVOT
SELECT * FROM (
    SELECT regtime, tagid, dvalue FROM result_d
     WHERE regtime BETWEEN TO_DATE('2024-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS')
                       AND TO_DATE('2024-01-02 00:00:00', 'YYYY-MM-DD HH24:MI:SS')
) PIVOT (
    SUM(dvalue) FOR tagid IN ('FRONT_AXIS_TORQUE', 'REAR_AXIS_TORQUE', 'HOIST_AXIS_TORQUE', 'SLIDE_AXIS_TORQUE')
)
WHERE FRONT_AXIS_TORQUE >= 40 AND REAR_AXIS_TORQUE >= 20;
```

### CASE 문 대비 간결한 표현

두 예제는 센서별 합계를 만듭니다. 특정 시각에 SENSOR_B만 있다면 첫 예제는 SENSOR_A 자리에
`ELSE 0`으로 0을 더하고, 두 번째 예제의 SENSOR_A 합계는 NULL입니다.
누락된 값과 0을 구분하려면 이 차이를 확인하세요.

```sql
-- PIVOT 없이 CASE 사용
SELECT regtime,
       SUM(CASE WHEN tagid = 'SENSOR_A' THEN dvalue ELSE 0 END) AS sensor_a,
       SUM(CASE WHEN tagid = 'SENSOR_B' THEN dvalue ELSE 0 END) AS sensor_b
  FROM result_d
 GROUP BY regtime;

-- PIVOT으로 간결하게 표현
SELECT * FROM (
    SELECT regtime, tagid, dvalue FROM result_d
) PIVOT (SUM(dvalue) FOR tagid IN ('SENSOR_A', 'SENSOR_B'));
```

### TAG 테이블과 PIVOT 조합

```sql
SELECT * FROM (
    SELECT name, time, value
      FROM sensor_tag
     WHERE time BETWEEN TO_DATE('2024-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS')
                    AND TO_DATE('2024-01-01 01:00:00', 'YYYY-MM-DD HH24:MI:SS')
) PIVOT (
    AVG(value) FOR name IN ('sensor-01', 'sensor-02', 'sensor-03')
);
```

## 제약사항

- PIVOT은 반드시 인라인 뷰(서브쿼리)와 함께 사용해야 합니다.
- 명시 GROUP BY를 생략한 경우에만 집계 인자와 FOR 키를 제외한 입력 열을 그룹 키로 사용합니다.
- IN에는 정적 값 목록 또는 한 열을 반환하는 SELECT를 지정합니다. 동적 목록의 결과 열은 prepare 시점에 확정됩니다.

## 관련 문서

- [SELECT 힌트](/kr/dbms/sql/syntax/select-hint-syntax/) — SELECT 힌트 문법과 사용 예제
