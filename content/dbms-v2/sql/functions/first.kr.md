---
type: dbms-v2
title: FIRST
weight: 240
toc: true
hiddenNav: true
funcgroup: 집계
description: 정렬 기준이 가장 이른 행에서 지정한 다른 열을 선택합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard 실행 예제**

[처음 한 번만 측정값 다섯 건 준비](/assets/dbms-v2/functions/setup.sql) · [입력값과 예상 결과 확인](/kr/dbms-v2/sql/functions/sample-data/)

아래 쿼리는 `V2_FN`의 ID 순서로 10, 20, 20, 50, NULL을 읽습니다.

```sql
SELECT FIRST(id, v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**이 입력의 결과 타입**  `DOUBLE`

**예상 결과**  `10`

함께 보기 · [LAST](/kr/dbms-v2/sql/functions/last/)

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

각 그룹에서 '기준 값'으로 정렬한 순서 기준으로 가장 앞(또는 마지막) 레코드의 특정 값을 반환하는 집계 함수입니다.

* FIRST: 정렬 순서에서 가장 앞 레코드의 값을 반환합니다.
* LAST: 정렬 순서에서 마지막 레코드의 값을 반환합니다.

```sql
FIRST(sort_expr, return_expr)
LAST(sort_expr, return_expr)
```

### 복합 정렬 키

> {{< dbms_since "v8.5.13" >}} {{< dbms_since "v8.7.3" >}} 복합 키 FIRST/LAST와 정렬 EXTENSION ROLLUP은 8.5 계열에서는 8.5.13부터, 8.7 계열에서는 8.7.3부터 지원합니다. 아래의 에디션별 제약을 확인하세요.

```text
FIRST((key1 [ASC | DESC], key2 [ASC | DESC], ...), return_expr)
LAST ((key1 [ASC | DESC], key2 [ASC | DESC], ...), return_expr)
```

첫 번째 인자에 괄호로 묶은 2개 이상의 키를 지정합니다. 키를 왼쪽부터 비교하고,
같은 값이면 다음 키를 비교합니다. 방향 생략은 ASC이며 FIRST는 지정한 순서의 첫 행,
LAST는 마지막 행의 반환식을 반환합니다. 키 개수를 3개로 제한하는 문법은 아닙니다.

- 첫 키가 NULL인 행은 후보에서 제외합니다. 보조 키의 NULL 비교는 해당 타입의 ORDER BY 규칙을 따릅니다.
- 선택된 행의 반환값이 NULL이면 그대로 NULL을 반환합니다.
- 모든 키가 같으면 특정 행 선택을 보장하지 않습니다. 결정적인 결과에는 고유한 업무 키가 필요합니다.
- 정수형, FLOAT/DOUBLE, DECIMAL, DATETIME, VARCHAR, IPV4/IPV6 정렬 키를 지원합니다.
  BINARY 키와 복합 키 형태의 DISTINCT는 지원하지 않습니다.
- 일반 SELECT의 키는 BASETIME으로 제한되지 않으며 `seq + 1` 같은 비교 가능한 표현식도 사용할 수 있습니다.
  정렬 EXTENSION ROLLUP 정의와 ROLLUP 조회에는 원본 컬럼만 사용합니다.
- 외부 ORDER BY는 출력 행을 정렬하며 함수 내부의 선택 기준을 대신하지 않습니다.
- 추가 키의 읽기, 비교, 복사, 상태 유지 비용이 있으므로 성능 무저하를 보장하지 않습니다.

시간과 seq가 같은 행은 event_id로 구분합니다. time은 ASC로 유지하고 event_id만 DESC로 바꿀 수도 있습니다.

[설비·이벤트 표본 준비](/assets/dbms-v2/functions/sensors.sql) · [실습 범위와 정리](/kr/dbms-v2/sql/functions/sample-data/#sensors)

```sql
SELECT code,
       FIRST((time, seq, event_id), price) AS first_price,
       LAST((time ASC, seq ASC, event_id DESC), price) AS last_price
  FROM V2F_RAW_TAB
 GROUP BY code;
```

SELECT와 ORDER BY에서 다른 키 방향을 지정하면 각각 별도 후보를 선택합니다. 출력한 집계값으로 정렬할 때는 해당 별칭을 사용합니다.

```sql
SELECT code, FIRST((time, seq, event_id), price) AS first_price
  FROM V2F_RAW_TAB
 GROUP BY code
 ORDER BY FIRST((time, seq, event_id DESC), price);
```

8.7.3 Standard에서는 `FIRST((time, ROWID), price)`처럼 공개 ROWID를 두 번째 이후의
명시적 보조 키로 사용할 수 있습니다. 원본 저장 행을 식별하며 업무 순서나 입력 순서를
뜻하지 않습니다. Cluster에서는 공개 ROWID 키를 지원하지 않습니다.
[ROWID 예제와 제약](/kr/dbms-v2/tables/rollup/extension-rollup/#standard-rowid-key)을 확인하십시오.

[전체 데이터와 정렬 ROLLUP 예제](/kr/dbms-v2/tables/rollup/extension-rollup/#composite-first-last).


### 단일 키 예제

```sql
Mach> create table firstlast_table (id integer, name varchar(20), group_no integer);
Created successfully.
Mach> insert into firstlast_table values (1, 'John', 0);
1 row(s) inserted.
Mach> insert into firstlast_table values (2, 'Grey', 1);
1 row(s) inserted.
Mach> insert into firstlast_table values (5, 'Ryan', 0);
1 row(s) inserted.
Mach> insert into firstlast_table values (4, 'Andrew', 0);
1 row(s) inserted.
Mach> insert into firstlast_table values (7, 'Kyle', 1);
1 row(s) inserted.
Mach> insert into firstlast_table values (6, 'Ross', 1);
1 row(s) inserted.

Mach> select group_no, first(id, name) from firstlast_table group by group_no;
group_no    first(id, name)
-------------------------------------
1           Grey
0           John
[2] row(s) selected.


Mach> select group_no, last(id, name) from firstlast_table group by group_no;
group_no    last(id, name)
-------------------------------------
1           Kyle
0           Ryan
```
