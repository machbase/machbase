---
type: dbms-v2
title: SERIESNUM
weight: 299
toc: true
hiddenNav: true
funcgroup: 순번과 구간
description: SERIES BY 조건이 연속으로 성립한 구간을 구분합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**

빈 실습 DB에 `V2_TEMP_FN`이 없는지 확인한 후 순서대로 실행하세요.

```sql
CREATE LOG TABLE V2_TEMP_FN (id INTEGER, v INTEGER);
INSERT INTO V2_TEMP_FN VALUES(1,0);
INSERT INTO V2_TEMP_FN VALUES(2,1);
INSERT INTO V2_TEMP_FN VALUES(3,1);
INSERT INTO V2_TEMP_FN VALUES(4,0);
SELECT SERIESNUM(), id, v FROM V2_TEMP_FN ORDER BY id SERIES BY v > 0;
```

ID 2, 3은 모두 조건을 만족하며 연속하므로 두 행 모두 구간 번호 1을 받습니다.

실습 후 직접 만든 테이블만 정리합니다.

```sql
DROP TABLE V2_TEMP_FN;
```

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

`SERIES BY`로 구분한 연속 구간 중 각 행이 속한 구간의 번호를 반환합니다. 같은 구간의
행에는 같은 번호를 부여하므로 구간 안의 행 순번과는 다릅니다. 반환 타입은 BIGINT이며,
`SERIES BY` 절을 사용하지 않으면 항상 1을 반환합니다.

```sql
SERIESNUM()
```

```sql
Mach> CREATE LOG TABLE T1 (C1 INTEGER, C2 INTEGER);
Created successfully.

Mach> INSERT INTO T1 VALUES (0, 1);
1 row(s) inserted.

Mach> INSERT INTO T1 VALUES (1, 2);
1 row(s) inserted.

Mach> INSERT INTO T1 VALUES (2, 3);
1 row(s) inserted.

Mach> INSERT INTO T1 VALUES (3, 2);
1 row(s) inserted.

Mach> INSERT INTO T1 VALUES (4, 1);
1 row(s) inserted.

Mach> INSERT INTO T1 VALUES (5, 2);
1 row(s) inserted.

Mach> INSERT INTO T1 VALUES (6, 3);
1 row(s) inserted.

Mach> INSERT INTO T1 VALUES (7, 1);
1 row(s) inserted.


Mach> SELECT SERIESNUM(), C1, C2 FROM T1 ORDER BY C1 SERIES BY C2 > 1;
SERIESNUM() C1 C2
-------------------------------------------------
1 1 2
1 2 3
1 3 2
2 5 2
2 6 3
[5] row(s) selected.
```
