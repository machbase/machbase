---
type: dbms-v2
title: NVL
weight: 277
toc: true
hiddenNav: true
funcgroup: 조건과 NULL
description: 값이 NULL인 행에만 표시용 대체값을 지정합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT NVL(CAST(NULL AS INTEGER), 0);
```

**이 입력의 결과 타입**  `INTEGER`

**예상 결과**  `0`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

컬럼 값이 NULL이면 지정한 값으로 대체하고, NULL이 아니면 원래 값을 반환합니다.

```sql
NVL(string1, replace_with)
```

```sql
Mach> CREATE LOG TABLE nvl_table (c1 varchar(10));
Created successfully.

Mach> INSERT INTO nvl_table VALUES ('Johnathan');
1 row(s) inserted.

Mach> INSERT INTO nvl_table VALUES (NULL);
1 row(s) inserted.

Mach> SELECT NVL(c1, 'Thomas') FROM nvl_table;
NVL(c1, 'Thomas')
---------------------
Thomas
Johnathan
```
