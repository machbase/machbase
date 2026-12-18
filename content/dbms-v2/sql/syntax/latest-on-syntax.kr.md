---
type: dbms-v2
title: LATEST ON
weight: 82
toc: true
original: /kr/dbms/reference/sql/syntax/latest-on-syntax/
---

{{< dbms_since "v9.0.0" >}}

Standard Edition에서 사용합니다. BNF의 ε는 생략입니다. expression, column, alias, source는
각각 SELECT의 식, 컬럼, 별칭, 테이블 또는 파생 조회를 뜻합니다. 타입, 범위와 조합 제한은
BNF 아래의 규칙을 함께 적용합니다.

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

WHERE 뒤, SAMPLE BY와 GROUP BY 앞에 둡니다. LATEST 컬럼은 지정 DATETIME 시간축과
같아야 합니다. WHERE를 통과한 입력의 키별 최신 한 행을 반환합니다. 입력이 없는 키는
출력하지 않습니다. 동률 기본은 ERROR이며 비NULL과 고유 BY 키로 FIRST/LAST를 지정합니다.
최종 ORDER BY는 출력 순서입니다.

복합 키에서 VARCHAR가 마지막이 아닌 구성은 같은 그룹을 최신 한 행으로 줄이지 못할 수
있습니다. 검증된 수치 키와 마지막 VARCHAR 순서 및 경계 사례는
[LATEST ON](/kr/dbms-v2/query/latest/)을 참고하십시오.

한 시각에 대표 관측을 정할 수 없으면 `ERR-02391`이 발생합니다. `TIE ERROR`로 중복을 검출하거나 `TIE FIRST BY` 또는 `TIE LAST BY`에
NULL이 없는 고유한 순서 키를 지정하세요. 순번까지 중복되면 ID를 보조 키로 추가합니다.
[동률 해결 방법](/kr/dbms-v2/troubleshooting/tie-conflict/#tie-policies)

## 실행 예제

[공통 실습 준비](/kr/dbms-v2/query/#실습-준비) 후 실행합니다.

```sql
SELECT NAME,VALUE FROM TS13_STATUS  LATEST ON TIME PARTITION BY NAME ORDER BY NAME;
```
