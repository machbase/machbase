---
type: dbms-v2
title: FIRST_NOT_NULL
weight: 241
toc: true
hiddenNav: true
funcgroup: 집계
description: 정렬한 측정값에서 첫 유효 관측을 선택합니다. 첫 행이 NULL일 때 유용합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard 실행 예제**

[처음 한 번만 측정값 다섯 건 준비](/assets/dbms-v2/functions/setup.sql) · [입력값과 예상 결과 확인](/kr/dbms-v2/sql/functions/sample-data/)

아래 쿼리는 `V2_FN`의 ID 순서로 10, 20, 20, 50, NULL을 읽습니다.

```sql
SELECT FIRST_NOT_NULL(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**이 입력의 결과 타입**  `DOUBLE`

**예상 결과**  `10`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

{{< dbms_since "v9.0.0" >}}

```bnf
<first_not_null_call> ::= "FIRST_NOT_NULL" "(" <value> ")"
```

입력 순서에서 처음인 NULL 아닌 value를 반환합니다. 입력을 자동으로 시각순 정렬하지 않습니다.

value 타입을 보존하며 DECIMAL 정밀도, 스케일과 ARRAY payload도 유지합니다.
빈 입력은 NULL입니다. 모든 value가 NULL이면 NULL입니다. FLOAT/DOUBLE의 NaN 및 Inf value는 SQL NULL과 구분합니다.

일반 GROUP, SAMPLE 집계와 지원 ROWS 프레임에서 사용합니다.
[ROWS 문법](/kr/dbms-v2/sql/syntax/window-function-over-syntax/#rows-bnf)과
[실제 데이터, NULL, 동률, 타입 예제](/kr/dbms-v2/query/aggregates/)를 참고하십시오.

예제는 [공통 실습 준비](/kr/dbms-v2/query/#실습-준비) 후 실행합니다.

```sql
SELECT FIRST_NOT_NULL(V) AS RESULT
FROM (SELECT * FROM TS13_AGG ORDER BY ID) S;
```

RESULT는 20입니다.
