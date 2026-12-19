---
type: dbms
title: "시계열 JOIN · 시간축과 관측 선택"
weight: 81
toc: true
description: "같은 설비에서 발생한 이벤트와 센서 값이 서로 다른 시각에 기록될 때, 실측 한 건·보간값·구간 집계 중 필요한 결과를 먼저 정합니다."
aliases:
  - /dbms/reference/sql/syntax/time-series-join-syntax/
  - /dbms-9.0/reference/sql/syntax/time-series-join-syntax/
---

{{< dbms_since "v9.0.0" >}}

Standard Edition의 [공통 예제](/kr/dbms/query/joins/)에서는 경보가 21초에 발생하고,
같은 모터의 직전 실측은 18초의 324, 다음 실측은 22초의 484입니다. 시간 조건을 바꾸면
같은 입력에서 서로 다른 질문에 답할 수 있습니다.

| 필요한 결과 | 구문 선택 | 예제에서 확인할 점 |
|---|---|---|
| 이벤트 당시의 마지막 관측 | [ASOF / LT](#asof--lt--nearest) | ASOF는 같은 시각 포함, LT는 같은 시각 제외 |
| 전후에서 가장 가까운 실측 | [NEAREST](#asof--lt--nearest) | 21초의 미래 관측인 22초 값 484도 선택 가능 |
| 21초의 추정값 | [INTERPOLATE](#interpolate) | 양쪽 값 사이의 선형 보간 결과 444 |
| 이벤트 전후 여러 건의 평균 | [WINDOW](#window) | 실측 건수와 NULL이 아닌 값의 건수 대조 |
| 이벤트 1초 전·현재·1초 뒤의 상태 | [HORIZON](#horizon) | 오프셋마다 해당 시각까지의 최신 실측 선택 |
| 어느 쪽이 바뀌어도 기록 | [SPLICE](#splice) | 바뀌지 않은 쪽의 직전 상태가 이어질 수 있음 |

BNF에서 `source`는 테이블이나 파생 조회, `alias`는 별칭입니다. `ε`는 생략을 뜻합니다.

## 입력 시간축과 키

{{< sql_syntax name="timestamp" >}}

{{< sql_syntax name="tie" >}}

```bnf
<time_source> ::= <source> <alias_opt> <timestamp_opt>
<alias_opt> ::= ε | <alias> | "AS" <alias>
<timestamp_opt> ::= ε | "TIMESTAMP" "(" <column> ")"
<key_condition> ::= <left_key> "=" <right_key>
                  | <key_condition> "AND" <left_key> "=" <right_key>
<column_list> ::= <column> | <column_list> "," <column>
```

`TIMESTAMP(열)`은 이 입력에서 시각을 비교할 **DATETIME 열**을 정합니다.
TAG는 생략하면 BASETIME을 사용합니다. 자동 시간축이 없는 입력은 시간 열을 지정합니다.
[시간대 없는 일시 타입](/kr/dbms/sql/types/local-timestamp/)의 선언과 구분합니다.
계산 시각은 파생 SELECT에 컬럼으로 공개한 뒤 지정합니다. ON에는 양측 동등 비교를
AND로 연결합니다. NULL 키는 동등 매칭되지 않습니다. 입력 WHERE는 후보를 제한하고
최종 WHERE는 선택 결과를 거릅니다. 최종 WHERE가 행을 제거해도 다음 후보를 다시 찾지 않습니다.
WITH SOURCE는 시간축 뒤에 둡니다. [출처 선언](/kr/dbms/sql/syntax/source-provenance-syntax/)을 참고하십시오.

한 시각에 대표 관측을 정할 수 없으면 `ERR-02391`이 발생합니다. `TIE ERROR`로 중복을 검출하거나 `TIE FIRST BY` 또는 `TIE LAST BY`에
NULL이 없는 고유한 순서 키를 지정하세요. 순번까지 중복되면 ID를 보조 키로 추가합니다.
[동률 해결 방법](/kr/dbms/troubleshooting/tie-conflict/#tie-policies)

## ASOF / LT / NEAREST

{{< sql_syntax name="asof" >}}

{{< sql_syntax name="lt" >}}

{{< sql_syntax name="nearest" >}}

```bnf
<single_time_join> ::= <time_source> <selection> "JOIN" <time_source>
                      "ON" <key_condition> <tolerance_opt> <tie_opt>
<selection> ::= "ASOF" | "LT" | "NEAREST"
<tolerance_opt> ::= ε | "TOLERANCE" <duration_value>
<duration_value> ::= <fixed_duration_literal> | "(" <integer_ns_expression> ")"
<tie_opt> ::= ε | "TIE" "ERROR"
            | "TIE" "FIRST" "BY" <tie_keys>
            | "TIE" "LAST" "BY" <tie_keys>
<tie_keys> ::= <column> | "(" <column_list> ")"
```

| 방식 | 선택할 오른쪽 관측 |
|---|---|
| ASOF | 왼쪽 시각 이하의 최신 행 |
| LT | 왼쪽 시각보다 엄격히 이전인 최신 행 |
| NEAREST | 전후 절대 시간차가 최소인 행. 등거리면 과거 |

왼쪽을 유지하며 미매칭은 오른쪽 NULL입니다. TOLERANCE 경계를 포함하며 생략하면 제한이
없습니다. 리터럴은 `5s`, `200ms`, `1h30m` 같은 고정 기간이며 괄호 식은 정수 나노초입니다.
21초 이벤트에 `TOLERANCE 2s`를 적용하면 3초 전의 18초 관측은 ASOF 후보에서 제외되고,
NEAREST는 1초 뒤의 22초를 선택할 수 있습니다.
0은 정확 일치만 허용하므로 LT의 0은 미매칭입니다. 기본 TIE는 ERROR이며 FIRST/LAST는
동일 시각 후보를 비NULL과 고유하게 구분하는 BY 키를 요구합니다.
연속 시간 JOIN의 기준은 최초 왼쪽 시각입니다.

## INTERPOLATE

{{< sql_syntax name="interpolate" >}}

```bnf
<interpolate_join> ::= <time_source> "INTERPOLATE" "JOIN" <time_source>
                      "ON" <key_condition>
                      "COLUMNS" "(" <column_list> ")"
                      "MAX" "GAP" <duration_value> <tie_opt>
```

`COLUMNS`에 보간할 오른쪽 수치 열 또는 수치 ARRAY 열을 지정합니다.
예를 들어 18초의 값 324와 22초의 값 484로 21초를 구하면
`324 + (484 - 324) × 3/4 = 444`입니다. `MAX GAP 4s`는 허용하지만 `MAX GAP 3s`이면
두 실측의 간격이 4초라서 보간값은 NULL입니다. 임의 식은 먼저 파생 입력의
컬럼으로 공개합니다. 목록 밖의 오른쪽 출력은 지원하는 직접 동등 키만 조회합니다.
`MAX GAP`은 양수이며 두 실측 사이의 전체 간격에 적용합니다. 정확히 일치하는 실측이 있으면
그 값을 사용합니다. 없으면 양쪽 끝점이 있고 간격이 한계 이내일 때만 선형 보간합니다. 한쪽이
없거나 NULL이면 NULL이며 외삽하지 않습니다. 부분 NULL은 해당 원소에 유지합니다.
정수와 부동소수점은 DOUBLE, 수치 ARRAY는 같은 길이의 DOUBLE ARRAY로 승격합니다.
DECIMAL은 정수 자리수를 보존해 정밀도를 확장합니다. 실제 배열 길이가 다르면 오류입니다.

왼쪽 입력에서 `SELECT ts, 'A' AS ka`처럼 만든 키를 오른쪽 TAG 이름과 `ON c.ka = s.name`으로 연결할 수 있습니다. `MAX GAP`은
필수입니다. 실제로 읽는 행 수는 실행 계획과 데이터 분포에 따라 달라집니다.
[TAG 테이블에서 특정 센서의 값 보간하기](/kr/dbms/query/joins/interpolate/#tag-interpolation)

일반 메모리 탐색에서 `ON L.factory_id = R.factory_id AND L.device_id = R.device_id`처럼 정수 컬럼을 직접 비교하면 자료형이 달라도
복합 키를 활용할 수 있습니다. 파생 입력의 정수 결과 컬럼도 가능합니다. ON 안에서 직접 계산하거나 실수와 DECIMAL을 혼합한 경우 같은 최적화를 보장하지 않습니다.
[서로 다른 정수 타입으로 보간하기](/kr/dbms/query/joins/interpolate/#integer-keys)

## WINDOW

{{< sql_syntax name="window" >}}

```bnf
<window_join> ::= <time_source> "WINDOW" "JOIN" <time_source>
                 "ON" <key_condition>
                 "RANGE" "BETWEEN" <window_bound> "AND" <window_bound>
                 <prevailing_opt> <tie_opt>
<window_bound> ::= "CURRENT" "ROW"
                 | <integer_expression> <window_unit> <direction>
                 | <fixed_duration_literal> <direction>
<direction> ::= "PRECEDING" | "FOLLOWING"
<window_unit> ::= "nanoseconds" | "microseconds" | "milliseconds"
                | "seconds" | "minutes" | "hours" | "days"
<prevailing_opt> ::= ε | "INCLUDE" "PREVAILING" | "EXCLUDE" "PREVAILING"
```

단위는 단수 표기도 허용합니다. 창은 양끝을 포함하고 왼쪽의 정수식으로 폭을 지정할 수
있습니다. 음수 폭은 0으로, NULL 경계는 빈 창으로 처리합니다. 역순 창과 UNBOUNDED는
오류입니다. 오른쪽은 집계로 반환하며 빈 창의 COUNT(*)와 COUNT(expr)는 0입니다.
기본 EXCLUDE PREVAILING입니다. INCLUDE는 하한에 적격 관측이 없을 때 하한 직전
상태 한 행을 추가합니다. TIE는 이 추가 대표의 중복을 처리합니다. 창 안의 행은
동일 시각도 모두 집계합니다. 창이 비면 두 COUNT 모두 0이지만, 실제 행은 있고
측정값만 NULL이면 `COUNT(*)`는 행을 세고 `COUNT(측정값)`은 세지 않습니다.
[창 직전의 상태를 포함하는 예제](/kr/dbms/query/joins/window/#example-5)에서 차이를 확인하세요.

## HORIZON

{{< sql_syntax name="horizon" >}}

```bnf
<horizon_chain> ::= <time_source> <horizon_joins> <horizon_offsets>
<horizon_joins> ::= <horizon_join> | <horizon_joins> <horizon_join>
<horizon_join> ::= "HORIZON" "JOIN" <time_source>
                  "ON" <key_condition> <tolerance_opt> <tie_opt>
<horizon_offsets> ::= "LIST" "(" <offset_list> ")" "AS" <alias>
                    | "RANGE" "FROM" <offset> "TO" <offset>
                      "STEP" <offset> "AS" <alias>
<offset_list> ::= <offset> | <offset_list> "," <offset>
<offset> ::= "0" | <signed_integer_with_horizon_unit>
```

구문도는 `LIST` 형태입니다. 예를 들어 21초 이벤트에 `LIST(-1s, 0, 1s) AS h`를 적용하면
20·21·22초의 상태가 조회 대상입니다. [RANGE 형태](/kr/dbms/query/joins/horizon/)와 달리
조회할 오프셋을 직접 선택할 수 있습니다.

offset 단위는 ns/us/ms/s/m/h/d입니다. 단위 없는 값은 0만 허용하며 계산식, bind, NULL과
복합 기간은 거부합니다. LIST는 중복 없이 증가해야 합니다. RANGE의 STEP은 양수이며
FROM은 TO 이하입니다. TO 이하까지 생성합니다. 각 기준 시각에 offset을 더해 ASOF로
선택하고 미매칭도 행을 유지합니다. alias.offset은 LONG 나노초, alias.timestamp는
조회 DATETIME입니다. 여러 HORIZON 뒤에 LIST/RANGE를 한 번 두면 같은 offset을 공유합니다.

## SPLICE

{{< sql_syntax name="splice" >}}

```bnf
<splice_join> ::= <time_source> "SPLICE" "JOIN" <time_source>
                 "ON" <key_condition> <splice_ties_opt>
<splice_ties_opt> ::= ε | <splice_tie> | <splice_tie> <splice_tie>
<splice_tie> ::= "TIE" <side> "ERROR"
               | "TIE" <side> "FIRST" "BY" <tie_keys>
               | "TIE" <side> "LAST" "BY" <tie_keys>
<side> ::= "LEFT" | "RIGHT"
```

예를 들어 [21초에 발생한 이벤트](/kr/dbms/query/joins/splice/#example-3)는
모터의 다음 측정 22초, 24초, 28초에도 이어져 같은 이벤트 ID가 네 번 나옵니다.
사건 발생 건수가 필요하면 이벤트 원본에서 집계합니다.

각 측의 TIE는 한 번씩 지정합니다. 양쪽 사건 시각에서 최신 상태를 결합하고 원본 시각은
유지합니다. 같은 시각의 peer는 논리 순서로 짝지으며 이어갈 대표는 측별 FIRST/LAST로
선택합니다. 기본 ERROR는 대표가 실제 모호할 때 진단합니다. NULL 키와 시각의 원본 행은
반대쪽 NULL과 함께 보존합니다.

### SPLICE 키와 동률 처리 {#splice-key}

`ON`에는 양쪽 입력의 동등 조건을 사용합니다. 복합 키는 `AND`로 연결합니다. 한쪽 입력의 값만 사용하는 결정적 스칼라 식을 쓸 수 있으며 `RAND`처럼 결과가 바뀌는
식은 허용하지 않습니다. 같은 타입의 열 한 쌍을 직접 비교하면 [단일 키 최적화](/kr/dbms/query/joins/splice/#key-cost)를
사용할 수 있습니다.

`TIE LEFT`와 `TIE RIGHT`는 각 측에서 남은 사건에 붙이거나 다음 시각까지 유지할 대표를 정합니다. `FIRST`와 `LAST`는 해당 측의 `BY` 키 순서에서
첫 행과 마지막 행을 뜻합니다. [중복 관측 예제](/kr/dbms/query/joins/splice/#splice-tie)

## 실행 예제

[공통 실습 데이터 준비](/kr/dbms/query/#실습-준비) 후 실행합니다.

```sql
SELECT e.ID AS EVENT_ID,CAST((TO_TIMESTAMP(e.TIME)-1798729200000000000)/1000000000 AS LONG) AS EVENT_S,
 m.ID AS MOTOR_ID,CAST((TO_TIMESTAMP(m.TIME)-1798729200000000000)/1000000000 AS LONG) AS MOTOR_S,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e ASOF JOIN TS13_MOTOR m ON e.NAME=m.NAME
TOLERANCE 5s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

| 이벤트 시각(초) | 선택한 시각(초) | 값 | 이유 |
|---:|---:|---:|---|
| 10 | 10 | 100 | 같은 시각의 실측 |
| 21 | 18 | 324 | 3초 전의 가장 최근 실측 |
| 60 | NULL | NULL | 마지막 실측 50초가 허용차 5초 밖에 있음 |

6행 중 세 행을 발췌했습니다. [전체 결과와 허용 경계](/kr/dbms/query/joins/asof/#example-1)를 확인하세요.
