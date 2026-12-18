---
type: dbms-v2
title: ISNAN
weight: 250
toc: true
hiddenNav: true
funcgroup: 조건과 NULL
description: 계산 결과가 NaN인지 확인합니다. SQL NULL 판정과 구분합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard 실행 예제**

```sql
SELECT ISNAN(3.5);
```

**이 입력의 결과 타입**  `SHORT`

**예상 결과**  `0`

함께 보기 · [ISINF](/kr/dbms-v2/sql/functions/isinf/)

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

`ISNAN`은 계산 결과가 숫자로 정의되지 않는 NaN인지 검사합니다.
`ISINF`는 양수 또는 음수 무한대인지 검사합니다. 각각 해당하면 1, 해당하지 않으면 0,
입력이 SQL NULL이면 NULL을 반환합니다.

```sql
ISNAN(number)
ISINF(number)
```

### Python으로 특수한 값 준비

SQL에서 `nan` 또는 `inf`라는 단어를 값으로 직접 입력할 수는 없습니다.
[Python DB-API로 접속](/kr/dbms-v2/connect/python/#first-query)하는 코드에서 첫 조회 부분을 다음 코드로 교체합니다.
`with closing(conn.cursor(...)) as cur:` 블록 **안에** 들여쓰기해 커서가 열려 있을 때 실행하세요.
이름이 같은 테이블이 없는 환경에서 한 번만 실행하세요.

```python
cur.execute("CREATE LOG TABLE V2F_NAN_TEST (i1 DOUBLE, i2 DOUBLE, i3 INTEGER)")
rows = [
    (None, None, None),
    (float("nan"), float("inf"), 0),
    (1.0, 1.0, 1),
]
for row in rows:
    cur.execute("INSERT INTO V2F_NAN_TEST VALUES (?, ?, ?)", row)
```

### 검사 결과 비교

두 번째 행에서 `i1`은 NaN이므로 `ISNAN(i1)`은 1입니다.
`i2`는 무한대이므로 `ISNAN(i2)`는 0이고 `ISINF(i2)`는 1입니다.

```sql
Mach> SELECT * FROM V2F_NAN_TEST;
I1                          I2                          I3
------------------------------------------------------------------------
1                           1                           1
nan                         inf                         0
NULL                        NULL                        NULL
[3] row(s) selected.


Mach> SELECT ISNAN(i1), ISNAN(i2), ISNAN(i3), i3 FROM V2F_NAN_TEST ;
ISNAN(i1)   ISNAN(i2)   ISNAN(i3)   i3
-----------------------------------------------------
0           0           0           1
1           0           0           0
NULL        NULL        NULL        NULL
[3] row(s) selected.

Mach> SELECT * FROM V2F_NAN_TEST WHERE ISNAN(i1) = 1;
I1                          I2                          I3
------------------------------------------------------------------------
nan                         inf                         0
[1] row(s) selected.
```

마지막으로 아래 두 열의 값을 대조하세요. 각각 0, 1입니다.

```sql
SELECT ISNAN(i2), ISINF(i2) FROM V2F_NAN_TEST WHERE i3 = 0;
```

직접 만든 실습 테이블만 정리합니다.

```sql
DROP TABLE V2F_NAN_TEST;
```
