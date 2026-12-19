---
type: dbms
title: "SERIES BY · 연속 구간 구분"
weight: 90
toc: true
description: "압력이 기준값을 넘는 상태가 몇 번 이어졌는지 찾습니다. 조건이 참인 행마다 번호를 매기는 대신 연속 구간에 하나의 번호를 붙입니다."
aliases:
  - /dbms/reference/sql/syntax/series-syntax/
  - /dbms-9.0/reference/sql/syntax/series-syntax/
---

{{< dbms_since >}}

예를 들어 측정값 2, 3, 2, 1, 2, 3에 `값 > 1`을 적용하면 앞의 세 행과 뒤의 두 행이
서로 다른 구간입니다. 중간의 1이 두 구간을 나눕니다. 이 행을 `WHERE`에서 미리 제거하면
구간 경계를 판정할 때 빠지므로 결과가 달라질 수 있습니다.

## 문법

{{< sql_syntax name="series" >}}

```text
SELECT ...
  FROM table_name
 [WHERE ...]
 ORDER BY col [ASC | DESC]
 SERIES BY condition_expr
```

- `ORDER BY` 절이 없으면 `_ARRIVAL_TIME` 컬럼 기준으로 정렬됩니다.
- `GROUP BY`를 사용하거나 `_ARRIVAL_TIME` 컬럼이 없는 VOLATILE / LOOKUP 테이블에서는 반드시 `ORDER BY`를 명시해야 합니다.
- `SERIES BY` 조건을 연속으로 만족하는 같은 구간의 행들은 동일한 `SERIESNUM()` 반환값을 가집니다.

## 예시

### 기본 사용

비어 있는 실습 DB에서 테이블을 한 번만 만듭니다. `t1`이 이미 있다면 테이블명을 바꾸고
아래 문장과 다음 예제에도 같은 이름을 쓰세요. 중복 입력하면 구간별 행 수가 달라집니다.

```sql
CREATE LOG TABLE t1 (c1 INTEGER, c2 INTEGER);
INSERT INTO t1 VALUES (0, 1);
INSERT INTO t1 VALUES (1, 2);
INSERT INTO t1 VALUES (2, 3);
INSERT INTO t1 VALUES (3, 2);
INSERT INTO t1 VALUES (4, 1);
INSERT INTO t1 VALUES (5, 2);
INSERT INTO t1 VALUES (6, 3);
INSERT INTO t1 VALUES (7, 1);

SELECT c1, c2
  FROM t1
 ORDER BY c1
 SERIES BY c2 > 1;
```

아래 다섯 행이 남습니다. 조건을 만족하지 않는 C1 4가 중간의 경계를 만듭니다.

```text
C1          C2
---------------------------
1           2
2           3
3           2
5           2
6           3
```

### SERIESNUM()으로 구간 번호 확인

```sql
SELECT c1, c2, SERIESNUM() AS grp
  FROM t1
 ORDER BY c1
 SERIES BY c2 > 1;
```

C1 1부터 3까지는 구간 1, 5와 6은 구간 2입니다.

```text
C1          C2          GRP
-----------------------------------
1           2           1
2           3           1
3           2           1
5           2           2
6           3           2
```

### TAG 테이블에서 연속 구간 분석

아래 예제는 별도의 `tag` 테이블에서 PRESSURE-01 관측을 시간순으로 읽습니다.
내부에서 연속 구간에 번호를 부여하고, 외부에서 구간별 시작 시각과 종료 시각, 최댓값을 집계합니다.
조건을 벗어난 관측까지 내부 입력에 남겨 두세요.

```sql
-- 100을 초과하는 연속 구간별 시작/끝 시각과 최댓값 조회
SELECT MIN(time) AS start_time,
       MAX(time) AS end_time,
       MAX(value) AS peak_value,
       series_id
  FROM (
      SELECT time, value, SERIESNUM() AS series_id
        FROM tag
       WHERE name = 'PRESSURE-01'
         AND time >= TO_DATE('2024-01-01', 'YYYY-MM-DD')
       ORDER BY time
       SERIES BY value > 100.0
  )
 GROUP BY series_id
 ORDER BY series_id;
```

## 관련 문서

- [SELECT 힌트](/kr/dbms/sql/syntax/select-hint-syntax/) — SELECT 힌트 문법과 사용 예제
- [윈도 함수와 OVER](/kr/dbms/sql/syntax/window-function-over-syntax/) — 윈도우 기반 분석과의 차이
