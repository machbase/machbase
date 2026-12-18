---
type: dbms-v2
title: LAST
weight: 256
toc: true
hiddenNav: true
funcgroup: 집계
description: 시간 또는 순번이 가장 늦은 행의 값을 선택합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard 실행 예제**

[처음 한 번만 측정값 다섯 건 준비](/assets/dbms-v2/functions/setup.sql) · [입력값과 예상 결과 확인](/kr/dbms-v2/sql/functions/sample-data/)

아래 쿼리는 `V2_FN`의 ID 순서로 10, 20, 20, 50, NULL을 읽습니다.

```sql
SELECT LAST(id, v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**이 입력의 결과 타입**  `DOUBLE`

**예상 결과**  `NULL`

마지막 ID 5의 값이 NULL입니다. 마지막으로 값이 있던 행을 선택하려면 [LAST_NOT_NULL](/kr/dbms-v2/sql/functions/last-not-null/)을 비교하세요.

함께 보기 · [FIRST](/kr/dbms-v2/sql/functions/first/)

## 인자와 제약

같은 계열의 [FIRST](/kr/dbms-v2/sql/functions/first/) 문서에서 인자 범위, 반환값과 관련 예제를 비교하세요.
