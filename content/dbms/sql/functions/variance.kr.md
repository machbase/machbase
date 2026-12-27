---
type: dbms
title: VARIANCE
weight: 331
toc: true
hiddenNav: true
funcgroup: 집계
description: 표본 분산을 계산합니다. 전체 모집단의 분산에는 VAR_POP을 사용합니다.
---

**Machbase 9.0 Standard 실행 예제**

[처음 한 번만 측정값 다섯 건 준비](/assets/dbms/functions/setup.sql) · [입력값과 예상 결과 확인](/kr/dbms/sql/functions/sample-data/)

아래 쿼리는 `V2_FN`의 ID 순서로 10, 20, 20, 50, NULL을 읽습니다.

```sql
SELECT VARIANCE(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**이 입력의 결과 타입**  `DOUBLE`

**예상 결과**  `300`

함께 보기 · [VAR_POP](/kr/dbms/sql/functions/var-pop/)

## 문법과 사용 조건 {#reference}

{{< dbms-cut >}}

누적 계량값이 `9007199254740992`부터 1씩 증가할 때 인접한 두 값이 DOUBLE에서는 같아질 수 있습니다.
작은 변화까지 분석할 때는 LONG 또는 ULONG 원본을 그대로 전달하세요. 미리 DOUBLE로 바꾸면 변동 폭이나 기울기가 왜곡될 수 있습니다.

지정한 숫자 컬럼의 분산을 반환하는 집계 함수입니다. VARIANCE는 표본 분산, VAR_POP은 모분산을 반환합니다.

```sql
VARIANCE(column_name)
VAR_POP(column_name)
```

```sql
Mach> CREATE LOG TABLE var_table(c1 INTEGER, c2 DOUBLE);
Created successfully.

Mach> INSERT INTO var_table VALUES (1, 1);
1 row(s) inserted.

Mach> INSERT INTO var_table VALUES (2, 1);
1 row(s) inserted.

Mach> INSERT INTO var_table VALUES (1, 2);
1 row(s) inserted.

Mach> INSERT INTO var_table VALUES (2, 2);
1 row(s) inserted.

Mach> SELECT VARIANCE(c1) FROM var_table;
VARIANCE(c1)
------------------------------
0.333333
[1] row(s) selected.

Mach> SELECT VAR_POP(c1) FROM var_table;
VAR_POP(c1)
------------------------------
0.25
[1] row(s) selected.
```
