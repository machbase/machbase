---
type: dbms
title: 행 번호와 연속 구간 번호
weight: 20
toc: true
description: 한 행을 식별하는 순번과 연속해서 조건을 만족하는 여러 행을 묶는 구간 번호의 차이를 확인합니다.
aliases:
  - /dbms/reference/sql/functions/series/
  - /dbms-9.0/reference/sql/functions/series/
---

센서가 연속으로 기준치를 넘은 횟수를 구한다면 기준을 넘은 행 수와 구간 수가 다릅니다. [SERIESNUM](/kr/dbms/sql/functions/seriesnum/)에서 연속한 두 행이 동일한 번호를 받는 예를 확인하세요.

{{< dbms_since >}}

이 페이지는 결과 행에 번호를 붙이는 `ROWNUM()`과 연속 구간을 구분하는 `SERIESNUM()`을
설명합니다. `SERIES BY`는 정렬된 데이터에서 조건을 연속으로 만족하는 구간을 분석할 때
사용합니다. `LAG()`와 `LEAD()`처럼 `OVER` 절을 사용하는 함수는
[윈도 함수 문법](/kr/dbms/sql/syntax/window-function-over-syntax/)을 참고하십시오.

집계 함수의 이동, 누적 계산은 [OVER, ROWS 전체 문법](/kr/dbms/sql/syntax/window-function-over-syntax/#rows-bnf),
원본 행 선택 여부는 [LTTB, MINMAX, M4, UNIFORM, CADENCE, SDT](/kr/dbms/sql/functions/subsample/)에서 확인합니다.

## 빠른 참조

| 함수 | 문법 | 설명 |
|------|------|------|
| ROWNUM | `ROWNUM()` | SELECT 결과 행 번호 부여 |
| SERIESNUM | `SERIESNUM()` | 행이 속한 연속 구간의 번호 (같은 구간의 행은 같은 번호) |

---

## ROWNUM

`SELECT` 결과 행에 순서 번호를 부여합니다. 서브쿼리나 인라인 뷰 내부에서도 사용할 수 있습니다. 인라인 뷰의 Target List에서 사용할 경우 외부에서 참조할 수 있도록 Alias를 지정해야 합니다.

```sql
ROWNUM()
```

### 표본 네 행 준비

행 번호가 바뀌는 이유를 확인할 수 있도록 입력 순서와 이름순이 다른 LOG 테이블을 만듭니다.

```sql
CREATE LOG TABLE V2F_ROWS (c1 INTEGER, c2 DOUBLE, c3 VARCHAR(10));
INSERT INTO V2F_ROWS VALUES (1, 1.0, NULL);
INSERT INTO V2F_ROWS VALUES (2, 2.0, 'John');
INSERT INTO V2F_ROWS VALUES (3, 3.3, 'Sarah');
INSERT INTO V2F_ROWS VALUES (4, 4.3, 'Micheal');
```

### 사용 가능 절

| 사용 가능 | 사용 불가 |
|-----------|----------|
| SELECT Target List, GROUP BY, ORDER BY | WHERE, HAVING |

`WHERE` / `HAVING`에서 행 번호로 필터링하려면 인라인 뷰에서 `ROWNUM()`을 계산한 뒤 외부 쿼리에서 참조합니다.

```sql
-- 상위 2개 행만 선택
Mach> SELECT INNER_RANK, c3 AS NAME
        FROM (SELECT ROWNUM() AS INNER_RANK, * FROM V2F_ROWS)
       WHERE INNER_RANK < 3;
INNER_RANK           NAME
--------------------------
1                    Micheal
2                    Sarah
```

### ORDER BY와 함께 사용

`ORDER BY`를 포함한 쿼리를 인라인 뷰로 만들고 외부 `SELECT`에서 `ROWNUM()`을 호출하면 정렬된 순서로 번호가 부여됩니다.

```sql
Mach> SELECT ROWNUM(), c2 AS SORT, c3 AS NAME
        FROM (SELECT * FROM V2F_ROWS ORDER BY c3);
ROWNUM()    SORT    NAME
--------------------------
1           1       NULL
2           2       John
3           4.3     Micheal
4           3.3     Sarah
```

---

## SERIESNUM

`SERIES BY` 절로 그룹화된 시리즈에서 각 레코드가 몇 번째 시리즈에 속하는지 나타내는 번호를 반환합니다. `SERIES BY` 절을 사용하지 않으면 항상 1을 반환합니다. 반환 타입은 `BIGINT`입니다.

```sql
SERIESNUM()
```

```sql
Mach> CREATE LOG TABLE V2F_SERIES_LOG (C1 INTEGER, C2 INTEGER);
Mach> INSERT INTO V2F_SERIES_LOG VALUES (0, 1);
Mach> INSERT INTO V2F_SERIES_LOG VALUES (1, 2);
Mach> INSERT INTO V2F_SERIES_LOG VALUES (2, 3);
Mach> INSERT INTO V2F_SERIES_LOG VALUES (3, 2);
Mach> INSERT INTO V2F_SERIES_LOG VALUES (4, 1);
Mach> INSERT INTO V2F_SERIES_LOG VALUES (5, 2);
Mach> INSERT INTO V2F_SERIES_LOG VALUES (6, 3);
Mach> INSERT INTO V2F_SERIES_LOG VALUES (7, 1);

-- C2 > 1 조건을 만족하는 연속 구간을 시리즈로 분리
Mach> SELECT SERIESNUM(), C1, C2 FROM V2F_SERIES_LOG ORDER BY C1 SERIES BY C2 > 1;
SERIESNUM()  C1  C2
--------------------
1            1   2
1            2   3
1            3   2
2            5   2
2            6   3
[5] row(s) selected.
```

- `C1=1,2,3` (C2>1 조건 만족 연속 구간) → 시리즈 1
- `C1=4` (C2=1, 조건 불만족) → 시리즈 구분
- `C1=5,6` (C2>1 조건 만족 연속 구간) → 시리즈 2

---

## SERIES BY 절 개요

`SERIES BY` 절은 `ORDER BY`와 함께 사용하며, 지정한 조건을 연속으로 만족하는 행들을 하나의 시리즈로 묶습니다. `SERIESNUM()`으로 각 시리즈를 구분하고, 집계 함수와 조합하면 연속 구간별 통계를 계산할 수 있습니다.

[설비·이벤트 표본 준비](/assets/dbms/functions/sensors.sql) · [실습 범위와 정리](/kr/dbms/sql/functions/sample-data/#sensors)

구간별 통계는 내부 쿼리에서 구간 번호를 생성한 뒤 외부 쿼리에서 집계합니다.
아래 예제의 `threshold`는 표본에 저장한 임계값 24입니다.
시각 순서로 측정값이 20, 25, 27, 20, 28이면 24를 넘는 구간은 두 곳입니다.

```sql
SELECT series_id, COUNT(*), AVG(value)
  FROM (
      SELECT value, SERIESNUM() AS series_id
        FROM V2F_SENSOR_LOG
       ORDER BY ts
       SERIES BY value > threshold
  )
 GROUP BY series_id
 ORDER BY series_id;
```

앞의 행 번호와 구간 실습을 마친 뒤 직접 만든 테이블만 정리합니다.

```sql
DROP TABLE V2F_ROWS;
DROP TABLE V2F_SERIES_LOG;
```
