---
type: dbms
title: NVL
weight: 277
toc: true
hiddenNav: true
funcgroup: 조건과 NULL
description: 값이 NULL인 행에만 표시용 대체값을 지정합니다.
---

**Machbase 9.0 Standard 실행 예제**

```sql
SELECT NVL(CAST(NULL AS INTEGER), 0);
```

**이 입력의 결과 타입**  `INTEGER`

**예상 결과**  `0`

## 문법과 사용 조건 {#reference}

{{< dbms-cut >}}

두 인자가 모두 NULL이면 타입에 관계없이 NULL입니다. `DECODE`나 `CASE`에서도 선택한 결과가 NULL이면 그대로 NULL입니다.
이전 빌드에서 두 INTEGER가 NULL일 때 0이 표시되던 쿼리는 대체값을 명시하세요. 아래 결과는 각각 NULL과 0입니다.

```sql
SELECT NVL(CAST(NULL AS INTEGER), CAST(NULL AS INTEGER)) AS RAW_VALUE,
       NVL(NVL(CAST(NULL AS INTEGER), CAST(NULL AS INTEGER)), 0) AS DISPLAY_VALUE;
```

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
