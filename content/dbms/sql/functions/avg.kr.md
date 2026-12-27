---
type: dbms
title: AVG
weight: 216
toc: true
hiddenNav: true
funcgroup: 집계
description: 온도의 산술평균을 구합니다. NULL을 제외한 측정 건수가 분모입니다.
---

**Machbase 9.0 Standard 실행 예제**

[처음 한 번만 측정값 다섯 건 준비](/assets/dbms/functions/setup.sql) · [입력값과 예상 결과 확인](/kr/dbms/sql/functions/sample-data/)

아래 쿼리는 `V2_FN`의 ID 순서로 10, 20, 20, 50, NULL을 읽습니다.

```sql
SELECT AVG(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**이 입력의 결과 타입**  `DOUBLE`

**예상 결과**  `25`

## 문법과 사용 조건 {#reference}

{{< dbms-cut >}}

LONG·ULONG은 NULL을 제외한 정수 합계와 건수로 평균을 구한 뒤 DOUBLE로 반올림합니다. 유효한 값이 없으면 NULL입니다.
예를 들어 `9007199254740992`와 `9007199254740993`의 평균에서 소수부까지 보존하려면 `AVG(CAST(N AS DECIMAL(38,0)))`을 사용하세요. 평균을 구한 뒤 변환하면 이미 잃은 자릿수를 복원할 수 없습니다.

숫자형 컬럼의 평균값을 반환하는 집계 함수입니다.

Machbase 9.0 Standard Edition에서 윈도 결과를 SELECT 식에 바로 쓸 수 있습니다. 측정값에서 이동 평균을 직접 뺄 수 있습니다.
[이동 평균과의 차이](/kr/dbms/query/rows/#window-deviation)

```sql
AVG(column_name)
```

```sql
Mach> CREATE LOG TABLE avg_table (id1 INTEGER, id2 INTEGER);
Created successfully.

Mach> INSERT INTO avg_table VALUES(1, 1);
1 row(s) inserted.

Mach> INSERT INTO avg_table VALUES(1, 2);
1 row(s) inserted.

Mach> INSERT INTO avg_table VALUES(1, 3);
1 row(s) inserted.

Mach> INSERT INTO avg_table VALUES(2, 1);
1 row(s) inserted.

Mach> INSERT INTO avg_table VALUES(2, 2);
1 row(s) inserted.

Mach> INSERT INTO avg_table VALUES(2, 3);
1 row(s) inserted.

Mach> INSERT INTO avg_table VALUES(null, 4);
1 row(s) inserted.

Mach> SELECT id1, AVG(id2) FROM avg_table GROUP BY id1;
id1         AVG(id2)
-------------------------------------------
2                2
NULL             4
1                2
```
