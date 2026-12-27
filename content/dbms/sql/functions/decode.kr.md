---
type: dbms
title: DECODE
weight: 231
toc: true
hiddenNav: true
funcgroup: 조건과 NULL
description: 장비 상태 번호를 운영자가 읽을 수 있는 표시명으로 바꿉니다.
---

**Machbase 9.0 Standard 실행 예제**

```sql
SELECT DECODE(1, 1, 'RUN', 0, 'STOP', 'UNKNOWN');
```

**이 입력의 결과 타입**  `VARCHAR`

**예상 결과**  `RUN`

## 문법과 사용 조건 {#reference}

{{< dbms-cut >}}

일치하는 분기가 없고 기본값도 NULL이면 `INSERT`와 `UPDATE`에서도 NULL을 저장합니다. 숫자 0이 필요하면 [NVL](/kr/dbms/sql/functions/nvl/)로 최종 결과를 감싸세요.

컬럼 값을 search 값들과 비교하여 일치하면 대응하는 return 값을 반환합니다. 일치하는 search 값이 없으면 default 값을, default를 생략하면 NULL을 반환합니다.

```sql
DECODE(column, [search, return],.. default)
```

```sql
Mach> CREATE LOG TABLE decode_table (id1 VARCHAR(11));
Created successfully.

Mach> INSERT INTO decode_table VALUES('decodetest1');
1 row(s) inserted.

Mach> INSERT INTO decode_table VALUES('decodetest2');
1 row(s) inserted.

Mach> SELECT id1, DECODE(id1, 'decodetest1', 'result1', 'decodetest2', 'result2', 'DEFAULT') FROM decode_table;
id1          DECODE(id1, 'decodetest1', 'result1', 'decodetest2', 'result2', 'DEFAULT')
---------------------------------------------------------
decodetest2  result2
decodetest1  result1
[2] row(s) selected.

Mach> SELECT id1, DECODE(id1, 'codetest', 2, 99) FROM decode_table;
id1          DECODE(id1, 'codetest', 2, 99)
-----------------------------------------------
decodetest2  99
decodetest1  99
[2] row(s) selected.

Mach> SELECT DECODE(id1, 'decodetest1', 2) FROM decode_table;
DECODE(id1, 'decodetest1', 2)
--------------------------------
NULL
2
[2] row(s) selected.

Mach> SELECT DECODE(id1, 'codetest', 2) FROM decode_table;
DECODE(id1, 'codetest', 2)
-----------------------------
NULL
NULL
[2] row(s) selected.
```
