---
type: dbms-v2
title: COUNT
weight: 223
toc: true
hiddenNav: true
funcgroup: 집계
description: 전체 행 수와 값이 있는 측정 건수를 나란히 셉니다. 두 수의 차이는 NULL 개수입니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard 실행 예제**

[처음 한 번만 측정값 다섯 건 준비](/assets/dbms-v2/functions/setup.sql) · [입력값과 예상 결과 확인](/kr/dbms-v2/sql/functions/sample-data/)

아래 쿼리는 `V2_FN`의 ID 순서로 10, 20, 20, 50, NULL을 읽습니다.

```sql
SELECT COUNT(*), COUNT(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**이 입력의 결과 타입**  `LONG`, `LONG`

**예상 결과**  `5`, `4`

측정 5행 중 ID 5만 NULL입니다. 값이 0인 행도 COUNT(v)에 포함됩니다.

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

컬럼의 레코드 개수를 구하는 집계 함수입니다.

```sql
COUNT(column_name)
```

```sql
Mach> CREATE LOG TABLE count_table (id1 INTEGER, id2 INTEGER);
Created successfully.

Mach> INSERT INTO count_table VALUES(1, 1);
1 row(s) inserted.

Mach> INSERT INTO count_table VALUES(1, 2);
1 row(s) inserted.

Mach> INSERT INTO count_table VALUES(1, 3);
1 row(s) inserted.

Mach> INSERT INTO count_table VALUES(2, 1);
1 row(s) inserted.

Mach> INSERT INTO count_table VALUES(2, 2);
1 row(s) inserted.

Mach> INSERT INTO count_table VALUES(2, 3);
1 row(s) inserted.

Mach> INSERT INTO count_table VALUES(null, 4);
1 row(s) inserted.

Mach> SELECT COUNT(*) FROM count_table;
COUNT(*)
-----------------------
7
[1] row(s) selected.

Mach> SELECT COUNT(id1) FROM count_table;
COUNT(id1)
-----------------------
6
[1] row(s) selected.
```

각 행에 전체 행 수를 표시하려면 `COUNT(*) OVER ()`를 사용합니다. 센서별 개수는 `COUNT(*) OVER (PARTITION BY sensor)`로, NULL이
아닌 측정값의 개수는 `COUNT(v) OVER (PARTITION BY sensor)`로 구합니다.
[전체 개수와 누적 합계](/kr/dbms-v2/sql/syntax/window-function-over-syntax/#sensor-counts)
