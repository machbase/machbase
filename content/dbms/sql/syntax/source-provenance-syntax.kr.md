---
type: dbms
title: "TIMESTAMP · WITH SOURCE · WITH PROVENANCE"
weight: 85
toc: true
description: "선택한 실측과 보간·채움에 사용한 원본을 추적합니다. 값이 NULL일 때 원래 NULL이었는지 관측을 찾지 못했는지도 확인합니다."
aliases:
  - /dbms/reference/sql/syntax/source-provenance-syntax/
  - /dbms-9.0/reference/sql/syntax/source-provenance-syntax/
---

{{< dbms_since "v9.0.0" >}}

Standard Edition에서 입력의 시간축과 원본 식별자를 선언하고 최종 결과에 출처 정보를
포함합니다. BNF의 `ε`는 생략을 뜻합니다.

| 구문 | 작성 위치 | 역할 |
|---|---|---|
| `TIMESTAMP(ts)` | 입력 또는 입력 별칭 뒤 | 비교할 DATETIME 시간축 선택 |
| `WITH SOURCE(ID(...))` | 해당 입력의 시간축 뒤 | 원본 행과 시계 정보 지정 |
| `WITH PROVENANCE AS P` | 최종 ORDER BY와 LIMIT 앞 | 추적 내용을 JSON 결과 열 P에 표시 |

## BNF

{{< sql_syntax name="source" >}}

{{< sql_syntax name="provenance" >}}

```bnf
<annotated_source> ::= <source> <alias_opt> <timestamp_opt> <source_opt>
<alias_opt> ::= ε | <alias> | "AS" <alias>
<timestamp_opt> ::= ε | "TIMESTAMP" "(" <column> ")"
<source_opt> ::= ε | "WITH" "SOURCE" "(" <source_items> ")"
<source_items> ::= <source_item> | <source_items> "," <source_item>
<source_item> ::= "ID" "(" <expression_list> ")"
                | "CLOCK_DOMAIN" "(" <expression> ")"
                | "CLOCK_SESSION" "(" <expression> ")"
                | "ORIGINAL_TIME" "(" <expression> ")"
                | "RECEIVED_TIME" "(" <expression> ")"
                | "CLOCK_VERSION" "(" <expression> ")"
                | "CLOCK_ERROR" "(" <expression> ")"
<expression_list> ::= <expression> | <expression_list> "," <expression>
<provenance_opt> ::= ε | "WITH" "PROVENANCE" <alias_clause_opt>
<alias_clause_opt> ::= ε | "AS" <alias>
```

## 선언 항목

| 항목 | 타입과 규칙 |
|---|---|
| TIMESTAMP | 비교 DATETIME 컬럼. TAG는 생략 시 BASETIME |
| ID | 원본 행을 구별하는 NULL 없는 단일 값 또는 값의 조합 |
| CLOCK_DOMAIN | 시계의 이름을 나타내는 문자열. 새 원본 입력의 기본값은 utc |
| CLOCK_SESSION | UTC가 아닌 시계에 필요한 세션 식별자. NULL 불가 |
| ORIGINAL_TIME과 RECEIVED_TIME | 원본과 수신 DATETIME. 미제공 시 NULL |
| CLOCK_VERSION | 외부 보정 버전 scalar |
| CLOCK_ERROR | 비음수 정수 나노초. 생략과 NULL은 unknown |

SOURCE는 해당 입력의 공개 컬럼과 허용 scalar 식을 사용합니다. ID에는 집계, 윈도,
서브쿼리, ARRAY, JSON, VECTOR를 사용하지 않습니다. 서로 다른 원본 행에 같은 ID를 주지
않습니다. domain/session이 다르면 결합 오류이며 CLOCK_ERROR는 허용차에 자동 가산하지
않습니다. domain 지정만으로 시각을 변환하지 않습니다. 파생 SAMPLE의 clock은 상속하며
실측이 없는 버킷은 unknown으로 남을 수 있습니다.

WITH PROVENANCE는 SUBSAMPLE 뒤, 최종 ORDER BY/LIMIT 앞에 작성합니다. JSON 열의 기본
이름은 _provenance이며 기존 열 이름과 충돌하면 오류입니다. 데이터 행 수와 값을 유지합니다.
sources와 columns의 ordinal은 1부터, JSON 배열 위치는 0부터입니다. 시각, 기간, delta는
정확한 10진 나노초 문자열입니다. delta_ns는 선택 시각−기준 시각입니다. selected, left, right,
status, observed, reason으로 실제 NULL, 미매칭, 보간 양끝과 채움을 구분합니다.

### UNION ALL과 출처 추적 {#union-provenance}

`WITH PROVENANCE`를 붙인 SELECT끼리 `UNION ALL`로 합치면 `ERR-02010` (`E_PROVENANCE_UNION_ALL`)이 발생합니다. 하위 쿼리나 VIEW로 감싸도 같습니다.
출처가 필요하면 각각 조회하세요. 한쪽에만 붙이면 JSON 열이 추가되어 양쪽 열 수가 달라질 수 있습니다.

## 실행 예제

[공통 실습 준비](/kr/dbms/query/#실습-준비) 후 실행합니다.

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
ASOF JOIN TS13_MOTOR m WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
ON e.NAME=m.NAME TOLERANCE 5s WHERE e.ID=2
WITH PROVENANCE AS P;
```

결과에는 이벤트 ID 2, 측정값 324와 출처 열 `P`가 표시됩니다. 경보는 21초에 발생했고
측정값은 18초의 기록이므로 `delta_ns`는 `-3000000000`입니다. 허용차가 5초라서 이 관측은
후보에 포함됩니다. [전체 JSON과 필드의 의미](/kr/dbms/query/provenance/)도 확인하세요.
