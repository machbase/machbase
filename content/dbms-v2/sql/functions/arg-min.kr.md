---
type: dbms-v2
title: ARG_MIN
weight: 210
toc: true
hiddenNav: true
funcgroup: 집계
description: 가장 작은 키에 대응하는 다른 열의 값을 반환합니다. 최소 온도를 기록한 행 번호를 구해 보세요.
original: /kr/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard 실행 예제**

[처음 한 번만 측정값 다섯 건 준비](/assets/dbms-v2/functions/setup.sql) · [입력값과 예상 결과 확인](/kr/dbms-v2/sql/functions/sample-data/)

아래 쿼리는 `V2_FN`의 ID 순서로 10, 20, 20, 50, NULL을 읽습니다.

```sql
SELECT ARG_MIN(id, v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**이 입력의 결과 타입**  `INTEGER`

**예상 결과**  `1`

최솟값 10의 ID를 반환합니다. 두 번째 인자가 NULL인 ID 5는 비교에서 제외합니다.

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

{{< dbms_since "v9.0.0" >}}

```bnf
<arg_min_call> ::= "ARG_MIN" "(" <value> "," <key> ")"
```

NULL과 NaN이 아닌 key가 가장 작은 행의 value를 반환합니다. 동일 key이면 먼저 입력된 행을 유지합니다.

value 타입을 보존하며 DECIMAL 정밀도, 스케일과 ARRAY payload도 유지합니다.
빈 입력은 NULL입니다. 선택 행의 value가 NULL이면 그대로 반환합니다. key는 정수, 부동소수점, DECIMAL,
DATETIME, VARCHAR, IPv4/IPv6를 허용합니다. BOOL, TEXT, BINARY, JSON, VECTOR, ARRAY key는 오류입니다.

일반 GROUP, SAMPLE 집계와 지원 ROWS 프레임에서 사용합니다.
[ROWS 문법](/kr/dbms-v2/sql/syntax/window-function-over-syntax/#rows-bnf)과
[실제 데이터, NULL, 동률, 타입 예제](/kr/dbms-v2/query/aggregates/)를 참고하십시오.

예제는 [공통 실습 준비](/kr/dbms-v2/query/#실습-준비) 후 실행합니다.

```sql
SELECT ARG_MIN(V,Q) AS RESULT
FROM (SELECT * FROM TS13_AGG ORDER BY ID) S;
```

RESULT는 20입니다.
