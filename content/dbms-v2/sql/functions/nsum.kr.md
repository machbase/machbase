---
type: dbms-v2
title: NSUM
weight: 275
toc: true
hiddenNav: true
funcgroup: 집계
description: 크기 차이가 큰 측정값을 보정 합산합니다. 단순한 합계와 같은 입력을 사용해 결과를 비교합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard 실행 예제**

[처음 한 번만 측정값 다섯 건 준비](/assets/dbms-v2/functions/setup.sql) · [입력값과 예상 결과 확인](/kr/dbms-v2/sql/functions/sample-data/)

아래 쿼리는 `V2_FN`의 ID 순서로 10, 20, 20, 50, NULL을 읽습니다.

```sql
SELECT NSUM(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**이 입력의 결과 타입**  `DOUBLE`

**예상 결과**  `100`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

{{< dbms_since "v9.0.0" >}}

```bnf
<nsum_call> ::= "NSUM" "(" <value> ")"
```

Neumaier 알고리즘으로 크기가 다른 값의 누적 오차를 보정합니다.

입력 수치를 DOUBLE로 변환하며 결과도 DOUBLE입니다. NULL과 비유한 입력은 제외합니다.
유효 입력이 없거나 누적과 최종 결과가 비유한 값이면 NULL입니다. 정수와 DECIMAL도 DOUBLE
변환의 정밀도 제약을 받으며 모든 입력에서 정확한 합계를 보장하지 않습니다.

일반 GROUP, SAMPLE 집계와 지원 ROWS 프레임에서 사용합니다.
[ROWS 문법](/kr/dbms-v2/sql/syntax/window-function-over-syntax/#rows-bnf)과
[실제 데이터, NULL, 동률, 타입 예제](/kr/dbms-v2/query/aggregates/)를 참고하십시오.

예제는 [공통 실습 준비](/kr/dbms-v2/query/#실습-준비) 후 실행합니다.

```sql
SELECT NSUM(V) AS RESULT
FROM (SELECT * FROM TS13_SUM ORDER BY ID) S;
```

RESULT는 1입니다.
