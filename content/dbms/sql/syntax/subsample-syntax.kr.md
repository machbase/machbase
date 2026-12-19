---
type: dbms
title: "SUBSAMPLE · 표본 선택 함수"
weight: 84
toc: true
description: "원본의 시간과 값을 유지하면서 차트에 표시할 관측을 선택합니다. 목표 행 수, 선택 간격, 허용 편차는 서로 다른 인자입니다."
aliases:
  - /dbms/reference/sql/syntax/subsample-syntax/
  - /dbms-9.0/reference/sql/syntax/subsample-syntax/
---

{{< dbms_since "v9.0.0" >}}

Standard Edition에서 선택한 행만 보려면 `SUBSAMPLE` 절을 사용합니다.
어떤 행이 선택되는지 먼저 확인하려면 [윈도 함수 형태](#윈도-함수-형태)에서 원본과 선택 여부를 함께 봅니다.

| 원하는 결과 | 선택 기준 |
|---|---|
| 차트의 큰 변화 유지 | [LTTB](/kr/dbms/query/subsample/lttb/)의 목표 수와 선택적 간격 |
| 구간의 극값이나 시작·끝 값 | [MINMAX](/kr/dbms/query/subsample/minmax/), [M4](/kr/dbms/query/subsample/m4/) |
| 순번에 따라 원본을 고르게 선택 | [UNIFORM](/kr/dbms/query/subsample/uniform/)의 목표 수, [CADENCE](/kr/dbms/query/subsample/cadence/)의 행 간격 |
| 허용 편차에 따라 선택 | [SDT](/kr/dbms/query/subsample/sdt/)의 편차 |

BNF에서 `ε`는 생략을 뜻합니다.

## BNF

{{< sql_syntax name="subsample" >}}

```bnf
<subsample_opt> ::= ε | "SUBSAMPLE" <method> <null_mode_opt>
<method> ::= "lttb" "(" <value> "," <target> <gap_opt> ")"
            | "minmax" "(" <value> "," <target> ")"
            | "m4" "(" <value> "," <target> ")"
            | "uniform" "(" <target> ")"
            | "cadence" "(" <stride> <seed_opt> ")"
            | "sdt" "(" <value> "," <compdev> ")"
<gap_opt> ::= ε | "," <gap_string>
<seed_opt> ::= ε | "," <integer_seed> | "," "NULL"
<null_mode_opt> ::= ε | "RESPECT" "NULLS" | "IGNORE" "NULLS"
```

SELECT 문장에서 `SUBSAMPLE`은 `HAVING` 뒤, `WITH PROVENANCE`와 최종 `ORDER BY`·`LIMIT` 앞에 둡니다.
입력 필터와 집계, 윈도 계산을 거쳐 표본을 선택합니다.

절 형태는 기준 시각 컬럼을 SELECT에 직접 포함해야 합니다. SAMPLE 뒤에서는 버킷 시각이
기준입니다. 선택된 원본의 값과 NULL을 유지하며 보간값을 새로 만들지 않습니다.

| 인자 | 범위와 의미 |
|---|---|
| value | 정수, FLOAT, DOUBLE 수치 식. value 기반 알고리즘은 DECIMAL 인자를 지원하지 않음 |
| target | 2~2147483647의 정수 문장 상수 또는 지원 정수 bind |
| stride | 1~2147483647의 정수 문장 상수 또는 지원 정수 bind |
| gap_string | 양수 정수와 s/m/h/d 한 글자 단위의 문자열. 예를 들어 '2s'. ms/us/ns는 거부 |
| compdev | 유한한 0 이상의 수치 상수. bind는 거부 |
| seed | 재현 가능한 정수 seed. 생략 시 offset 0, 리터럴 NULL은 실행별 선택. bind NULL은 오류 |

RESPECT/IGNORE NULLS와 PARTITION BY는 SDT에 적용합니다. 기본은 RESPECT NULLS입니다.
SDT는 같은 수준의 JOIN, GROUP BY, SAMPLE BY, DISTINCT와 결합할 수 없으므로 파생 입력을
먼저 구성합니다. LTTB gap이 구간을 나누거나 MINMAX/M4에서 선택 행이 겹치면 반환 개수가
target과 다를 수 있습니다. LTTB, MINMAX, M4는 NULL 시각과 NULL, NaN, Inf 값을 제외합니다.
UNIFORM 및 CADENCE는 값과 무관하게 행을 셉니다. 선택된 행에 함께 있는 다른 DECIMAL 값과 ARRAY 값은 그대로 반환합니다.

## 윈도 함수 형태

```bnf
<keep_expression> ::= <window_method> <null_mode_opt> "OVER" "("
                      <partition_opt> "ORDER" "BY" <sort_list> ")"
<window_method> ::= "lttb" "(" <timestamp> "," <value> "," <target> <gap_opt> ")"
                   | "minmax" "(" <timestamp> "," <value> "," <target> ")"
                   | "m4" "(" <timestamp> "," <value> "," <target> ")"
                   | "uniform" "(" <target> ")"
                   | "cadence" "(" <stride> <seed_opt> ")"
                   | "sdt" "(" <timestamp> "," <value> "," <compdev> ")"
<partition_opt> ::= ε | "PARTITION" "BY" <expression_list>
```

원래 행마다 선택 여부 BOOL을 반환합니다. ORDER BY는 필수이며 lttb/minmax/m4/sdt의
정렬 키는 모두 ASC여야 합니다. ROWS/RANGE 프레임을 함께 지정하지 않습니다.
윈도 결과의 필터는 바깥 SELECT에서 적용합니다. partition과 정렬 목록의 표기는
[OVER 문법](/kr/dbms/sql/syntax/window-function-over-syntax/#rows-bnf)을 따릅니다.

## 실행 예제

[공통 실습 준비](/kr/dbms/query/#실습-준비) 후 실행합니다.

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE lttb(V,4) ORDER BY TIME;
```
위 쿼리는 선택된 행만 반환합니다. 아래 예제는 먼저 각 행에 대해 선택 여부를 `KEEP`으로
계산하고, 바깥 조회에서 참인 행만 남깁니다.

```sql
SELECT ID,V FROM (SELECT ID,TIME,V,lttb(TIME,V,4) OVER(ORDER BY TIME) AS KEEP FROM TS13_SUB) s WHERE KEEP ORDER BY TIME;
```

두 쿼리 모두 `(ID, V)` 기준으로 `(0, 0)`, `(3, 7)`, `(4, -1)`, `(7, 3)`을 반환합니다.
[알고리즘별 그림과 전체 결과](/kr/dbms/query/subsample/) 및
[윈도 형태의 추가 활용](/kr/dbms/query/sampling-advanced/)을 참고하십시오.
