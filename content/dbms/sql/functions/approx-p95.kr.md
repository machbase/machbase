---
type: dbms
title: APPROX_P95
weight: 206
toc: true
hiddenNav: true
funcgroup: 집계
description: 지연 시간 분포의 95번째 백분위수를 근사합니다.
---

**Machbase 9.0 Standard 실행 예제**

[처음 한 번만 측정값 다섯 건 준비](/assets/dbms/functions/setup.sql) · [입력값과 예상 결과 확인](/kr/dbms/sql/functions/sample-data/)

아래 쿼리는 `V2_FN`의 ID 순서로 10, 20, 20, 50, NULL을 읽습니다.

```sql
SELECT APPROX_P95(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**이 입력의 결과 타입**  `DOUBLE`

**예상 결과**  `45.5`

함께 보기 · [APPROX_PERCENTILE](/kr/dbms/sql/functions/approx-percentile/) · [APPROX_MEDIAN](/kr/dbms/sql/functions/approx-median/) · [APPROX_P05](/kr/dbms/sql/functions/approx-p05/) · [APPROX_P10](/kr/dbms/sql/functions/approx-p10/) · [APPROX_P90](/kr/dbms/sql/functions/approx-p90/)

## 인자와 제약

같은 계열의 [APPROX_PERCENTILE](/kr/dbms/sql/functions/approx-percentile/) 문서에서 인자 범위, 반환값과 관련 예제를 비교하세요.
