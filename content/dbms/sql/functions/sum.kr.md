---
type: dbms
title: SUM
weight: 309
toc: true
hiddenNav: true
funcgroup: 집계
description: 합산 가능한 측정값을 더합니다. 누적 계량기 지침은 구간 차이를 먼저 계산하세요.
---

**Machbase 9.0 Standard 실행 예제**

[처음 한 번만 측정값 다섯 건 준비](/assets/dbms/functions/setup.sql) · [입력값과 예상 결과 확인](/kr/dbms/sql/functions/sample-data/)

아래 쿼리는 `V2_FN`의 ID 순서로 10, 20, 20, 50, NULL을 읽습니다.

```sql
SELECT SUM(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**이 입력의 결과 타입**  `DOUBLE`

**예상 결과**  `100`

## 문법과 사용 조건 {#reference}

{{< dbms-cut >}}

LONG·ULONG의 `SUM`, `SUMSQ`, 곱셈은 중간 계산이 [유효 범위](/kr/dbms/sql/types/#integer-storage)를 벗어나거나 NULL 예약값에 닿으면 오류를 반환합니다.
집계는 NULL을 건너뜁니다. 큰 값은 **계산 전에** `SUM(CAST(V AS DECIMAL(38,0)))`로 합산하세요. 제곱합은 `SUM(CAST(V AS DECIMAL(38,0)) * CAST(V AS DECIMAL(38,0)))`로 계산할 수 있습니다.

숫자 컬럼의 합계를 반환하는 집계 함수입니다.

Machbase 9.0 Standard Edition에서 윈도 결과를 SELECT 식에 바로 쓸 수 있습니다. 윈도 합계는 다른 값과 직접 계산할 수 있습니다. 윈도 결과들을 다시
일반 SUM으로 합산하려면 쿼리를 분리하세요.
[SELECT 결과 식에서 윈도 함수 사용하기](/kr/dbms/sql/syntax/window-function-over-syntax/#window-combine)

```sql
SUM(column_name)
```

```sql
Mach> CREATE LOG TABLE sum_table (c1 INTEGER, c2 INTEGER);
Created successfully.

Mach> INSERT INTO sum_table VALUES(1, 1);
1 row(s) inserted.

Mach> INSERT INTO sum_table VALUES(1, 2);
1 row(s) inserted.

Mach> INSERT INTO sum_table VALUES(1, 3);
1 row(s) inserted.

Mach> INSERT INTO sum_table VALUES(2, 1);
1 row(s) inserted.

Mach> INSERT INTO sum_table VALUES(2, 2);
1 row(s) inserted.

Mach> INSERT INTO sum_table VALUES(2, 3);
1 row(s) inserted.

Mach> INSERT INTO sum_table VALUES(3, 4);
1 row(s) inserted.

Mach> SELECT c1, SUM(c1) from sum_table group by c1;
c1          SUM(c1)
------------------------------------
2           6
3           3
1           3
[3] row(s) selected.

Mach> SELECT c1, SUM(c2) from sum_table group by c1;
c1          SUM(c2)
------------------------------------
2           6
3           4
1           6
[3] row(s) selected.
```

각 측정 행을 유지하면서 센서별로 누적하려면 `SUM(v) OVER (PARTITION BY sensor ORDER BY tick, id)`를 사용합니다. 최근 몇 행만 더할 때는
`ROWS`로 범위를 지정합니다. [전체 개수와 누적 합계](/kr/dbms/sql/syntax/window-function-over-syntax/#window-aggregate)
