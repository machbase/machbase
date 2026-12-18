---
type: dbms-v2
title: VAR_POP
weight: 332
toc: true
hiddenNav: true
funcgroup: 집계
description: 모집단 전체에 대한 분산을 계산합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard 실행 예제**

[처음 한 번만 측정값 다섯 건 준비](/assets/dbms-v2/functions/setup.sql) · [입력값과 예상 결과 확인](/kr/dbms-v2/sql/functions/sample-data/)

아래 쿼리는 `V2_FN`의 ID 순서로 10, 20, 20, 50, NULL을 읽습니다.

```sql
SELECT VAR_POP(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**이 입력의 결과 타입**  `DOUBLE`

**예상 결과**  `225`

함께 보기 · [VARIANCE](/kr/dbms-v2/sql/functions/variance/)

## 인자와 제약

같은 계열의 [VARIANCE](/kr/dbms-v2/sql/functions/variance/) 문서에서 인자 범위, 반환값과 관련 예제를 비교하세요.
