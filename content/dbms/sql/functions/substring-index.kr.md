---
type: dbms
title: SUBSTRING_INDEX
weight: 308
toc: true
hiddenNav: true
funcgroup: 문자열
description: 구분자가 나타나는 횟수를 기준으로 경로의 앞부분이나 뒷부분을 나눕니다.
---

**Machbase 9.0 Standard 실행 예제**

```sql
SELECT SUBSTRING_INDEX('site/line/sensor','/',2);
```

**이 입력의 결과 타입**  `VARCHAR`

**예상 결과**  `site/line`

## 문법과 사용 조건 {#reference}

{{< dbms-cut >}}

`::`처럼 여러 문자로 된 구분자는 전체가 일치해야 합니다. 양수는 왼쪽부터, 음수는 오른쪽부터 겹치지 않게 셉니다. 아래 결과는 `A::B`와 `B::C`입니다.

```sql
SELECT SUBSTRING_INDEX('A::B::C', '::', 2),
       SUBSTRING_INDEX('A::B::C', '::', -2);
```

입력된 count만큼 구분자(delim)를 찾을 때까지의 부분 문자열을 반환합니다. count가 음수이면 문자열 끝에서부터 구분자를 찾고, 구분자를 찾은 위치부터 문자열 끝까지 반환합니다.

count가 0이면 NULL을 반환합니다. count가 0이 아니고 문자열에 구분자가 없으면 입력 문자열 전체를 반환합니다.

```sql
SUBSTRING_INDEX(expression, delim, count)
```

```sql
Mach> CREATE LOG TABLE substring_table (url VARCHAR(30));
Created successfully.

Mach> INSERT INTO substring_table VALUES('www.machbase.com');
1 row(s) inserted.

Mach> SELECT SUBSTRING_INDEX(url, '.', 1) FROM substring_table;
SUBSTRING_INDEX(url, '.', 1)
----------------------------------
www
[1] row(s) selected.

Mach> SELECT SUBSTRING_INDEX(url, '.', 2) FROM substring_table;
SUBSTRING_INDEX(url, '.', 2)
----------------------------------
www.machbase
[1] row(s) selected.

Mach> SELECT SUBSTRING_INDEX(url, '.', -1) FROM substring_table;
SUBSTRING_INDEX(url, '.', -1)
----------------------------------
com
[1] row(s) selected.

Mach> SELECT SUBSTRING_INDEX(SUBSTRING_INDEX(url, '.', 2), '.', -1) FROM substring_table;
SUBSTRING_INDEX(SUBSTRING_INDEX(url, '.', 2), '.', -1)
-------------------------------------------
machbase
[1] row(s) selected.

Mach> SELECT SUBSTRING_INDEX(url, '.', 0) FROM substring_table;
SUBSTRING_INDEX(url, '.', 0)
----------------------------------
NULL
[1] row(s) selected.
```
