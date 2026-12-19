---
type: dbms
title: 선택 윈도 함수와 SUBSAMPLE 절
weight: 25
toc: true
description: 원본을 모두 표시하면서 대표점만 강조할지, 선택된 행만 반환할지 결정합니다.
aliases:
  - /dbms/reference/sql/functions/subsample/
  - /dbms-9.0/reference/sql/functions/subsample/
---

[여섯 가지 선택 방식](/kr/dbms/query/subsample/)에서 같은 신호의 반환점을 비교할 수 있습니다. 선택 여부가 필요한 앱은 BOOL을, 전송할 행 수를 줄여야 하는 차트는 SUBSAMPLE 절을 검토하세요.

{{< dbms_since "v9.0.0" >}}

선택 여부 BOOL을 각 원본 행에 반환하는 윈도 함수입니다. 절 형태의 SUBSAMPLE은
시각 인자를 생략하며 선택된 행만 반환합니다. 아래 문법은 윈도 함수 호출 형식입니다.

## 같은 여덟 행에서 선택 결과 비교

[시계열 공통 데이터](/kr/dbms/query/#실습-준비)의 `TS13_SUB`를 사용합니다.
아래 첫 쿼리는 선택 여부를 붙여 **여덟 행 전부**를 반환합니다.
두 번째 쿼리는 같은 기준으로 선택된 **네 행만** 반환합니다.

```sql
SELECT id, v, LTTB(time, v, 4) OVER (ORDER BY time) AS keep
FROM TS13_SUB ORDER BY time;

SELECT id, time, v FROM TS13_SUB TIMESTAMP(time)
SUBSAMPLE LTTB(v, 4) ORDER BY time;
```

| 확인할 값 | 결과 |
|---|---|
| `keep`이 참인 ID | 0, 3, 4, 7 |
| `keep`이 거짓인 ID | 1, 2, 5, 6 |
| `SUBSAMPLE`이 반환한 ID | 0, 3, 4, 7 |

원본 위에 선택점을 강조할 때는 첫 쿼리가 편리합니다. 차트로 보낼 행만 원할 때는 두 번째 쿼리를 사용합니다.
정렬 키가 같거나 입력을 여러 구간으로 나누면 선택 기준과 개수가 달라질 수 있으므로
[공통 규칙](#subsample-function-rules)을 함께 확인하세요.

{{< dbms-lab "samples" "같은 데이터에서 선택 기준 바꾸기" >}}

## LTTB {#lttb}

```bnf
<lttb_call> ::= "LTTB" "(" <timestamp> "," <value> "," <target> ")"
                | "LTTB" "(" <timestamp> "," <value> "," <target> "," <gap> ")"
```

입력이 많으면 MinMax로 선별한 후보에서 최대 면적을 구합니다. [LTTB](/kr/dbms/query/subsample/lttb/#preselection)

삼각형 면적으로 굴곡을 선택합니다. gap으로 나눈 구간의 양끝을 보존하면 target을 넘을 수 있습니다.
호출 뒤에 OVER (ORDER BY ...)를 지정합니다. 반환형은 BOOL입니다. 인자 범위와
NULL과 정렬 제약은 [공통 규칙](#subsample-function-rules)을 따릅니다.

[공통 실습 준비](/kr/dbms/query/#실습-준비) 후 실행합니다.

```sql
SELECT ID FROM (
    SELECT ID,LTTB(TIME,V,4) OVER(ORDER BY TIME) AS KEEP FROM TS13_SUB
) Q WHERE KEEP ORDER BY ID;
```

선택 ID는 0, 3, 4, 7입니다.

## MINMAX {#minmax}

```bnf
<minmax_call> ::= "MINMAX" "(" <timestamp> "," <value> "," <target> ")"
```

시간 구간별 최소와 최대 원본 행을 선택합니다. 끝 관측을 반드시 보존하지 않습니다.
호출 뒤에 OVER (ORDER BY ...)를 지정합니다. 반환형은 BOOL입니다. 인자 범위와
NULL과 정렬 제약은 [공통 규칙](#subsample-function-rules)을 따릅니다.

[공통 실습 준비](/kr/dbms/query/#실습-준비) 후 실행합니다.

```sql
SELECT ID FROM (
    SELECT ID,MINMAX(TIME,V,4) OVER(ORDER BY TIME) AS KEEP FROM TS13_SUB
) Q WHERE KEEP ORDER BY ID;
```

선택 ID는 0, 3, 4, 5입니다.

## M4 {#m4}

```bnf
<m4_call> ::= "M4" "(" <timestamp> "," <value> "," <target> ")"
```

중복 제거 후 시간순으로 `target`개까지만 반환하므로 마지막 행이 빠질 수 있습니다. [M4](/kr/dbms/query/subsample/m4/#target-cap)

구간별 시작, 종료, 최소, 최대 행을 선택하고 같은 행은 한 번만 남깁니다.
호출 뒤에 OVER (ORDER BY ...)를 지정합니다. 반환형은 BOOL입니다. 인자 범위와
NULL과 정렬 제약은 [공통 규칙](#subsample-function-rules)을 따릅니다.

[공통 실습 준비](/kr/dbms/query/#실습-준비) 후 실행합니다.

```sql
SELECT ID FROM (
    SELECT ID,M4(TIME,V,4) OVER(ORDER BY TIME) AS KEEP FROM TS13_SUB
) Q WHERE KEEP ORDER BY ID;
```

선택 ID는 0, 3, 4, 7입니다.

## UNIFORM {#uniform}

```bnf
<uniform_call> ::= "UNIFORM" "(" <target> ")"
```

값과 관계없이 행 위치를 고르게 선택합니다. target 이하 입력은 모두 보존하며 양끝을 포함합니다.
호출 뒤에 OVER (ORDER BY ...)를 지정합니다. 반환형은 BOOL입니다. 인자 범위와
NULL과 정렬 제약은 [공통 규칙](#subsample-function-rules)을 따릅니다.

[공통 실습 준비](/kr/dbms/query/#실습-준비) 후 실행합니다.

```sql
SELECT ID FROM (
    SELECT ID,UNIFORM(4) OVER(ORDER BY TIME) AS KEEP FROM TS13_SUB
) Q WHERE KEEP ORDER BY ID;
```

선택 ID는 0, 2, 5, 7입니다.

전체에서 고른 다음 조건을 적용하려면 바깥 SELECT에 `WHERE KEEP AND ID < 5`를 씁니다. [조건 위치별 결과](/kr/dbms/query/sampling-advanced/#keep-filter)

## CADENCE {#cadence}

```bnf
<cadence_call> ::= "CADENCE" "(" <stride> ")"
                | "CADENCE" "(" <stride> "," <seed> ")"
```

행 간격으로 선택합니다. 생략 seed의 offset은 0이며 마지막 행도 보존합니다. stride가 입력 수보다 크면 첫 행만 선택합니다.
호출 뒤에 OVER (ORDER BY ...)를 지정합니다. 반환형은 BOOL입니다. 인자 범위와
NULL과 정렬 제약은 [공통 규칙](#subsample-function-rules)을 따릅니다.

[공통 실습 준비](/kr/dbms/query/#실습-준비) 후 실행합니다.

```sql
SELECT ID FROM (
    SELECT ID,CADENCE(3) OVER(ORDER BY TIME) AS KEEP FROM TS13_SUB
) Q WHERE KEEP ORDER BY ID;
```

선택 ID는 0, 3, 6, 7입니다.

## SDT {#sdt}

```bnf
<sdt_call> ::= "SDT" "(" <timestamp> "," <value> "," <compdev> ")"
```

양수 `compdev`로 보존한 점 사이의 직선 복원 오차 상한은 `2 × compdev`입니다. [SDT](/kr/dbms/query/subsample/sdt/#linear-error)

값 단위의 허용 편차로 직선 구간의 관측을 줄입니다. 기본 RESPECT NULLS이며 IGNORE NULLS도 지정할 수 있습니다.
호출 뒤에 OVER (ORDER BY ...)를 지정합니다. 반환형은 BOOL입니다. 인자 범위와
NULL과 정렬 제약은 [공통 규칙](#subsample-function-rules)을 따릅니다.

[공통 실습 준비](/kr/dbms/query/#실습-준비) 후 실행합니다.

```sql
SELECT ID FROM (
    SELECT ID,SDT(TIME,V,0) OVER(ORDER BY TIME) AS KEEP FROM TS13_SUB
) Q WHERE KEEP ORDER BY ID;
```

선택 ID는 0–7 전체입니다.

## 공통 규칙 {#subsample-function-rules}

target은 2–2147483647, stride는 1–2147483647의 정수 문장 상수 또는 지원 bind입니다.
gap은 '2s'처럼 양수 정수와 s/m/h/d 단위 문자열입니다. compdev는 유한한 0 이상 상수이며
bind는 거부합니다. seed는 정수이고 NULL 리터럴은 실행별 선택, NULL bind는 오류입니다.
LTTB, MINMAX, M4, SDT의 timestamp는 명시 시각 인자이며 정렬은 모두 ASC입니다.
PARTITION BY와 RESPECT/IGNORE NULLS는 SDT에 사용합니다. 별도 ROWS/RANGE 프레임은
지원하지 않습니다. value 기반 알고리즘은 DECIMAL 입력을 지원하지 않으며 LTTB, MINMAX,
M4는 NULL 시각, NULL, NaN, Inf 값을 후보에서 제외합니다. UNIFORM 및 CADENCE는 값과 관계없이
행을 셉니다. 선택 결과를 거르는 WHERE는 바깥 SELECT에 작성합니다.

[SUBSAMPLE 절과 윈도 형태의 전체 BNF](/kr/dbms/sql/syntax/subsample-syntax/)를 참고하십시오.

## 실행 예제

[공통 실습 준비](/kr/dbms/query/#실습-준비) 후 실행합니다.

```sql
SELECT ID,V FROM (SELECT ID,TIME,V,lttb(TIME,V,4) OVER(ORDER BY TIME) AS KEEP FROM TS13_SUB) s WHERE KEEP ORDER BY TIME;
```
