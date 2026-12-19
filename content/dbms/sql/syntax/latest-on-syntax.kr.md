---
type: dbms
title: "LATEST ON · 키별 최신 관측"
weight: 82
toc: true
description: "센서별 마지막 관측 시각과 그 행의 측정값을 한 번에 선택합니다. 마지막 측정값과 가장 큰 측정값은 다를 수 있습니다."
aliases:
  - /dbms/reference/sql/syntax/latest-on-syntax/
  - /dbms-9.0/reference/sql/syntax/latest-on-syntax/
---

{{< dbms_since "v9.0.0" >}}

Standard Edition에서 입력을 시간순으로 비교해 그룹마다 최신 행을 가져옵니다.
예를 들어 온도가 30에서 20으로 떨어졌다면 가장 최근 값은 20, 최댓값은 30입니다.
키를 태그 이름으로 지정하면 장비별 최신 상태를 한 행씩 반환합니다.

{{< dbms-path "최신 관측 선택" "WHERE로 후보 제한" "PARTITION BY로 그룹 구분" "LATEST ON으로 최신 시각 선택" "동률 해소" "ORDER BY로 표시" >}}

BNF에서 `ε`는 생략을 뜻합니다.

## BNF

{{< sql_syntax name="latest" >}}

```bnf
<latest_opt> ::= ε | "LATEST" "ON" <column> "PARTITION" "BY"
                    <column_list> <tie_opt>
<column_list> ::= <column> | <column_list> "," <column>
<tie_opt> ::= ε | "TIE" "ERROR"
            | "TIE" "FIRST" "BY" <tie_keys>
            | "TIE" "LAST" "BY" <tie_keys>
<tie_keys> ::= <column> | "(" <column_list> ")"
```

`WHERE` 뒤, `SAMPLE BY`와 `GROUP BY` 앞에 둡니다. `LATEST ON`의 DATETIME 열은
입력에 지정한 시간축과 같아야 합니다. `WHERE`에서 조건을 만족하는 행이 하나도 없는 키는
결과에 나오지 않습니다. 마지막 `ORDER BY`는 이미 선택된 행의 표시 순서만 바꿉니다.

| 질문 | 조건을 둘 위치 |
|---|---|
| 경보가 발생한 행 가운데 마지막 기록은? | `LATEST ON` 앞의 `WHERE`에서 경보 조건 적용 |
| 마지막으로 기록된 상태가 경보인 장비는? | 내부 SELECT에서 최신 행을 고른 뒤 바깥 `WHERE`에서 상태 확인 |

복합 키에서 VARCHAR가 마지막이 아닌 구성은 같은 그룹을 최신 한 행으로 줄이지 못할 수
있습니다. 검증된 수치 키와 마지막 VARCHAR 순서 및 경계 사례는
[LATEST ON](/kr/dbms/query/latest/)을 참고하십시오.

한 시각에 대표 관측을 정할 수 없으면 `ERR-02391`이 발생합니다. `TIE ERROR`로 중복을 검출하거나 `TIE FIRST BY` 또는 `TIE LAST BY`에
NULL이 없는 고유한 순서 키를 지정하세요. 순번까지 중복되면 ID를 보조 키로 추가합니다.
[동률 해결 방법](/kr/dbms/troubleshooting/tie-conflict/#tie-policies)

## 실행 예제

[공통 실습 준비](/kr/dbms/query/#실습-준비) 후 실행합니다.

```sql
SELECT NAME,VALUE FROM TS13_STATUS  LATEST ON TIME PARTITION BY NAME ORDER BY NAME;
```

실습의 결과는 `alpha` 5, `beta` 42, `gamma` 18입니다.
[조회 기간을 바꾼 경우](/kr/dbms/query/latest/#example-2)와
[같은 최신 시각에 후보가 여럿인 경우](/kr/dbms/query/latest/#example-9)를 비교하세요.
