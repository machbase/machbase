---
type: dbms-v2
title: APPROX_P90
weight: 205
toc: true
hiddenNav: true
funcgroup: 집계
description: 분포의 90% 지점에 가까운 값을 구합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard 실행 예제**

[처음 한 번만 측정값 다섯 건 준비](/assets/dbms-v2/functions/setup.sql) · [입력값과 예상 결과 확인](/kr/dbms-v2/sql/functions/sample-data/)

아래 쿼리는 `V2_FN`의 ID 순서로 10, 20, 20, 50, NULL을 읽습니다.

```sql
SELECT APPROX_P90(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**이 입력의 결과 타입**  `DOUBLE`

**예상 결과**  `41`

함께 보기 · [APPROX_PERCENTILE](/kr/dbms-v2/sql/functions/approx-percentile/) · [APPROX_MEDIAN](/kr/dbms-v2/sql/functions/approx-median/) · [APPROX_P05](/kr/dbms-v2/sql/functions/approx-p05/) · [APPROX_P10](/kr/dbms-v2/sql/functions/approx-p10/) · [APPROX_P95](/kr/dbms-v2/sql/functions/approx-p95/)

## 인자와 제약

같은 계열의 [APPROX_PERCENTILE](/kr/dbms-v2/sql/functions/approx-percentile/) 문서에서 인자 범위, 반환값과 관련 예제를 비교하세요.
