---
type: dbms-v2
title: LOWER
weight: 264
toc: true
hiddenNav: true
funcgroup: 문자열
description: 대소문자가 섞인 영문 장비 이름을 소문자로 통일합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT LOWER('LineA');
```

**이 입력의 결과 타입**  `VARCHAR`

**예상 결과**  `linea`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

영문 문자열을 소문자로 변환합니다.

```sql
LOWER(column_name)
```

```sql
Mach> CREATE LOG TABLE lower_table (name VARCHAR(20));
Created successfully.

Mach> INSERT INTO lower_table VALUES('');
1 row(s) inserted.

Mach> INSERT INTO lower_table VALUES('James Backley');
1 row(s) inserted.

Mach> INSERT INTO lower_table VALUES('Alfreds Futterkiste');
1 row(s) inserted.

Mach> INSERT INTO lower_table VALUES('Antonio MORENO');
1 row(s) inserted.

Mach> INSERT INTO lower_table VALUES (NULL);
1 row(s) inserted.

Mach> SELECT LOWER(name) FROM lower_table;
LOWER(name)
------------------------
NULL
antonio moreno
alfreds futterkiste
james backley
NULL
[5] row(s) selected.
```
