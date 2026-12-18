---
type: dbms-v2
title: UPPER
weight: 330
toc: true
hiddenNav: true
funcgroup: 문자열
description: 영문 코드를 대문자로 통일합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT UPPER('lineA');
```

**이 입력의 결과 타입**  `VARCHAR`

**예상 결과**  `LINEA`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

영문 문자열을 대문자로 변환합니다.

```sql
UPPER(string_value)
```

```sql
Mach> CREATE LOG TABLE upper_table(id INTEGER,name VARCHAR(10));
Created successfully.

Mach> INSERT INTO upper_table VALUES(1, '');
1 row(s) inserted.

Mach> INSERT INTO upper_table VALUES(2, 'James');
1 row(s) inserted.

Mach> INSERT INTO upper_table VALUES(3, 'sarah');
1 row(s) inserted.

Mach> INSERT INTO upper_table VALUES(4, 'THOMAS');
1 row(s) inserted.

Mach> SELECT id, UPPER(name) FROM upper_table;
id          UPPER(name)
----------------------------
4           THOMAS
3           SARAH
2           JAMES
1           NULL
[4] row(s) selected.
```
