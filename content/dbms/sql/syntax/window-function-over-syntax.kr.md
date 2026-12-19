---
type: dbms
title: 윈도 함수 · OVER, ROWS, RANGE
weight: 80
toc: true
description: 각 측정 행을 유지하며 직전 값, 장비별 순위와 누적합을 구합니다. 동률과 누락된 측정값에 따라 달라지는 결과도 비교합니다.
aliases:
  - /dbms/reference/sql/syntax/window-function-over-syntax/
  - /dbms-9.0/reference/sql/syntax/window-function-over-syntax/
---

{{< dbms_since >}}

각 측정값을 그대로 두고 직전 값과의 차이나 장치별 합계를 같은 행에 표시하려면
`OVER`를 사용합니다. 아래 실습은 Standard Edition을 기준으로 합니다.

| 보고 싶은 값 | 어떻게 계산하나요 |
|---|---|
| 직전 측정값과 차이 | [LAG를 빼서 변화량 계산](#window-expressions) |
| MQTT 토픽별 직전 온도 | [TEXT로 장치를 구분](#text-partition)한 뒤 [온도차 비교](#mqtt-lag) |
| 공동 순위 다음 번호 | [RANK와 DENSE_RANK 비교](#topic-ranks) |
| 현재 행과 직전 두 행의 평균 | [ROWS 2 PRECEDING](#rows-bnf) |
| 측정이 없었던 행까지 포함한 건수 | [COUNT(*)와 COUNT(값) 비교](#sensor-counts) |
| 같은 시각의 두 행을 함께 누적 | [RANGE와 ROWS 차이](#peers90) |

## 문법

{{< sql_syntax name="over" >}}

{{< sql_syntax name="rows" >}}

```text
LAG(value_expression [, offset]) OVER (
    [PARTITION BY partition_expression [, ...]]
    [ORDER BY sort_key [, ...]]
)

LEAD(value_expression [, offset]) OVER (
    [PARTITION BY partition_expression [, ...]]
    [ORDER BY sort_key [, ...]]
)
```

| 요소 | 설명 |
|------|------|
| `value_expression` | 이전 또는 다음 행에서 가져올 값 |
| `offset` | 현재 행에서 떨어진 행 수. 9.0에서는 생략하면 1, 지정할 때는 1 이상의 정수 |
| `PARTITION BY` | 비교할 행을 그룹으로 나누는 식 목록. 생략하면 전체 결과를 한 그룹으로 처리 |
| `ORDER BY` | 그룹 안에서 비교 순서를 정하는 식 목록 |

`OVER`는 필수이며, 괄호 안의 `PARTITION BY`와 `ORDER BY`는 생략할 수 있습니다.
시간순 비교에는 `ORDER BY time`처럼 기준을 명시하십시오. 정렬 기준 값이 같은 행 사이의
순서는 이 식만으로 구분할 수 없습니다. 최종 결과의 출력 순서가 필요하면 SELECT 문 끝에도
`ORDER BY`를 지정합니다.

### 세 번의 측정으로 변화량 확인

{{< dbms_since "v9.0.0" >}}

빈 실습용 DB에서 다음 세 행을 입력합니다. `LAG(val)`과 `LAG(val,1)` 모두
한 행 앞의 값을 반환하므로, 같은 문장에서 이전 값을 표시하고 변화량도 계산할 수 있습니다.

```sql
CREATE LOG TABLE V2QRC_W(id INTEGER, val DOUBLE);
INSERT INTO V2QRC_W VALUES (1, 10);
INSERT INTO V2QRC_W VALUES (2, 12);
INSERT INTO V2QRC_W VALUES (3, 11);

SELECT id, val,
       LAG(val,1) OVER (ORDER BY id) AS prev_val,
       val - LAG(val,1) OVER (ORDER BY id) AS delta
FROM V2QRC_W ORDER BY id;
```

| ID | VAL | PREV_VAL | DELTA |
|---:|---:|---:|---:|
| 1 | 10 | NULL | NULL |
| 2 | 12 | 10 | 2 |
| 3 | 11 | 12 | −1 |

직전 행이 없는 첫 번째 행에는 NULL이 표시됩니다. 두 번째와 세 번째 행의 부호를 보면
값이 올랐는지 내렸는지 알 수 있습니다. `LAG(val,0)`이나 세 번째 인자로 기본값을 주는
`LAG(val,1,0)`은 `ERR-02036`으로 거부됩니다. 확인을 마친 뒤 이 실습에서만 사용한
`V2QRC_W`를 정리합니다. 후속 예제에는 이 테이블이 필요하지 않습니다.

<a id="다른-dbms의-윈도우-문법과-구분"></a>

### TEXT로 파티션 나누기 {#text-partition}

{{< dbms_since "v9.0.0" >}}

Machbase 9.0 Standard Edition에서는 `PARTITION BY`에 TEXT 컬럼이나 TEXT를 반환하는 식을 직접 지정할 수 있습니다. 값의 길이와 전체
바이트를 비교하므로 끝 한 글자만 다른 토픽도 구분합니다. Cluster Edition은 `OVER`를 지원하지 않습니다.

[전체 실습 파일](/assets/dbms-9.0/time-series-sql/text-partition/samples.zip) ·
[01-basic.sql](/assets/dbms-9.0/time-series-sql/text-partition/01-basic.sql) ·
[02-cast-comparison.sql](/assets/dbms-9.0/time-series-sql/text-partition/02-cast-comparison.sql)

#### 같은 토픽의 이전 행 찾기

두 토픽의 측정값을 번갈아 기록했습니다. 다음 예제에서는 사용하지 않는 테이블 이름을 선택하고, 비교를 마칠 때까지 테이블을 유지하세요.

```sql
CREATE LOG TABLE DOC_TOPIC (id INTEGER, topic TEXT);
INSERT INTO DOC_TOPIC VALUES (1, 'abcdA');
INSERT INTO DOC_TOPIC VALUES (2, 'abcdB');
INSERT INTO DOC_TOPIC VALUES (3, 'abcdA');
INSERT INTO DOC_TOPIC VALUES (4, 'abcdB');

SELECT id, topic,
       LAG(id, 1) OVER (PARTITION BY topic ORDER BY id) AS prev_id
FROM DOC_TOPIC
ORDER BY id;
```

| id | topic | prev_id |
|---:|---|---:|
| 1 | abcdA | NULL |
| 2 | abcdB | NULL |
| 3 | abcdA | 1 |
| 4 | abcdB | 2 |

`abcdA`의 ID는 1, 3이고 `abcdB`의 ID는 2, 4입니다. 각 토픽의 첫 행에는 이전 행이 없어 NULL이 반환됩니다. 3번 행은 같은 토픽의 1번 행을 참조합니다.

#### 파티션과 정렬 순서 구분하기

| 지정 위치 | TEXT | 역할 |
|---|---|---|
| `PARTITION BY topic` | O | 같은 토픽의 행을 묶습니다. |
| `OVER (ORDER BY topic)` | X | 윈도 안에서 TEXT로 정렬하면 `ERR-02353`이 발생합니다. |
| `ORDER BY topic, id` | O | SELECT 끝에서 결과를 표시할 순서를 정합니다. |

```sql
SELECT id, topic,
       LAG(id, 1) OVER (PARTITION BY topic ORDER BY id) AS prev_id
FROM DOC_TOPIC
ORDER BY topic, id;
```

윈도 안의 `ORDER BY id`가 이전 행을 결정합니다. 바깥 정렬로 표시 순서가 1, 3, 2, 4로 바뀌어도 각 ID의 `prev_id`는 그대로입니다.

#### VARCHAR 변환과 구버전 호환성

```sql
SELECT id, topic,
       LAG(id, 1) OVER (PARTITION BY CAST(topic AS VARCHAR(4)) ORDER BY id) AS prev_id
FROM DOC_TOPIC
ORDER BY id;

SELECT id, topic,
       LAG(id, 1) OVER (PARTITION BY CAST(topic AS VARCHAR(5)) ORDER BY id) AS prev_id
FROM DOC_TOPIC
ORDER BY id;
```

| id | topic | TEXT | VARCHAR(4) | VARCHAR(5) |
|---:|---|---:|---:|---:|
| 1 | abcdA | NULL | NULL | NULL |
| 2 | abcdB | NULL | 1 | NULL |
| 3 | abcdA | 1 | 2 | 1 |
| 4 | abcdB | 2 | 3 | 2 |

표의 마지막 세 열은 각각의 `prev_id`입니다. `VARCHAR(4)`로 변환하면 두 값 모두 `abcd`가 됩니다. SQL은 성공하더라도 2번 행이 다른 토픽의 1번 행을
참조합니다.

TEXT 키가 지원되지 않는 구버전에서는 토픽별 고유 ID를 사용하세요. VARCHAR로 변환해야 한다면 한글 등 다중 바이트 문자까지 포함해 모든 키가 지정한 **바이트 길이**
안에 들어가는지 먼저 확인하세요.

```sql
DROP TABLE DOC_TOPIC;
```

<details>
<summary>구버전 예제 · 토픽이 모두 80바이트 이내인 경우</summary>

```sql
CREATE LOG TABLE DOC_TOPIC (id INTEGER, topic TEXT);
INSERT INTO DOC_TOPIC VALUES (1, 'a');
INSERT INTO DOC_TOPIC VALUES (2, 'b');
INSERT INTO DOC_TOPIC VALUES (3, 'a');
INSERT INTO DOC_TOPIC VALUES (4, 'b');
SELECT id, LAG(id, 1) OVER (
    PARTITION BY CAST(topic AS VARCHAR(80)) ORDER BY id
) AS prev_id
FROM DOC_TOPIC ORDER BY id;
DROP TABLE DOC_TOPIC;
```

</details>

#### 장비와 토픽을 함께 구분하기

복합 키는 모든 키가 같은 행을 묶습니다. TEXT는 첫 번째 키와 마지막 키 모두에 사용할 수 있습니다. 다음 예제에서 3번 행의 토픽 양쪽에는 공백이 있고, 5번과 9번 행은
공백 한 칸입니다.

```sql
CREATE LOG TABLE DOC_DEVICE (seq INTEGER, device_id INTEGER, topic TEXT);
INSERT INTO DOC_DEVICE VALUES (1, 1, 'temp');
INSERT INTO DOC_DEVICE VALUES (2, 2, 'temp');
INSERT INTO DOC_DEVICE VALUES (3, 1, ' temp ');
INSERT INTO DOC_DEVICE VALUES (4, 1, NULL);
INSERT INTO DOC_DEVICE VALUES (5, 1, ' ');
INSERT INTO DOC_DEVICE VALUES (6, 1, 'temp');
INSERT INTO DOC_DEVICE VALUES (7, 2, 'temp');
INSERT INTO DOC_DEVICE VALUES (8, 1, NULL);
INSERT INTO DOC_DEVICE VALUES (9, 1, ' ');

SELECT seq, device_id, topic,
       LAG(seq, 1) OVER (PARTITION BY device_id, topic ORDER BY seq) AS p
FROM DOC_DEVICE
ORDER BY seq;

SELECT seq, device_id, topic,
       LAG(seq, 1) OVER (PARTITION BY device_id, TRIM(topic) ORDER BY seq) AS p
FROM DOC_DEVICE
ORDER BY seq;
```

| seq | device_id | topic | topic 그대로 | TRIM(topic) |
|---:|---:|---|---:|---:|
| 1 | 1 | `'temp'` | NULL | NULL |
| 2 | 2 | `'temp'` | NULL | NULL |
| 3 | 1 | `' temp '` | NULL | 1 |
| 4 | 1 | NULL | NULL | NULL |
| 5 | 1 | `' '` | NULL | NULL |
| 6 | 1 | `'temp'` | 1 | 3 |
| 7 | 2 | `'temp'` | 2 | 2 |
| 8 | 1 | NULL | 4 | 4 |
| 9 | 1 | `' '` | 5 | 5 |

마지막 두 열은 각 쿼리의 `p`입니다. `PARTITION BY topic, device_id`로 키 순서를 바꿔도 같은 그룹이 됩니다. `TRIM(topic)`을 사용하면 3번
행이 1번 행과 같은 그룹에 들어갑니다.

장비 ID가 같으면 NULL 토픽끼리 묶입니다. 공백을 제거한 빈 문자열은 NULL과 구분됩니다. 문자열 내부에 NUL 바이트가 있어도 그 뒤의 바이트까지 비교합니다.

```sql
DROP TABLE DOC_DEVICE;
```

[04-composite.sql](/assets/dbms-9.0/time-series-sql/text-partition/04-composite.sql) ·
[08-errors.sql](/assets/dbms-9.0/time-series-sql/text-partition/08-errors.sql)

#### 지원하지 않는 키 확인하기

`08-errors.sql`은 별도로 한 문장씩 실행합니다. 윈도 내부의 정렬 키 목록에는 어느 위치에도 TEXT를 사용할 수 없습니다. BINARY와 JSON은 파티션 키로
사용할 수 없습니다. 다음 네 SELECT는 각각 `ERR-02353`을 반환합니다.

```sql
CREATE LOG TABLE DOC_BAD_KEY (id INTEGER, topic TEXT, b BINARY, j JSON);
INSERT INTO DOC_BAD_KEY VALUES (1, 'abcdA', NULL, NULL);

SELECT LAG(id, 1) OVER (ORDER BY topic)
FROM DOC_BAD_KEY;

SELECT LAG(id, 1) OVER (PARTITION BY topic ORDER BY id, topic)
FROM DOC_BAD_KEY;

SELECT LAG(id, 1) OVER (PARTITION BY b ORDER BY id)
FROM DOC_BAD_KEY;

SELECT LAG(id, 1) OVER (PARTITION BY topic, j ORDER BY id)
FROM DOC_BAD_KEY;

DROP TABLE DOC_BAD_KEY;
```

## 지원 윈도 함수

<a id="이동-참조-함수"></a>

| 함수 | 설명 |
|------|------|
| `LAG(value [, n])` | 같은 그룹에서 현재 행보다 n행 앞의 값 |
| `LEAD(value [, n])` | 같은 그룹에서 현재 행보다 n행 뒤의 값 |

참조할 행이 없으면 NULL을 반환합니다. `offset`은 시간 간격이 아니라 행 수입니다.
측정 간격이 불규칙하면 직전 행이 반드시 1초 전이나 1분 전 측정값인 것은 아닙니다.

<a id="순위-함수"></a>

### 토픽별 순번과 순위 {#topic-ranks}

`id` 순으로 앞뒤 행과 순번을 구하고, `reading` 순으로 측정값의 순위를 구합니다. 토픽이 바뀌면 각 토픽에서 순위를 따로 계산합니다.

```sql
CREATE LOG TABLE DOC_RANK (id INTEGER, topic TEXT, reading INTEGER);
INSERT INTO DOC_RANK VALUES (1, 'A', 10);
INSERT INTO DOC_RANK VALUES (2, 'B', 5);
INSERT INTO DOC_RANK VALUES (3, 'A', 10);
INSERT INTO DOC_RANK VALUES (4, 'B', 7);
INSERT INTO DOC_RANK VALUES (5, 'A', 20);

SELECT id, topic, reading,
       LAG(id, 1) OVER (PARTITION BY topic ORDER BY id) AS prev_id,
       LEAD(id, 1) OVER (PARTITION BY topic ORDER BY id) AS next_id,
       ROW_NUMBER() OVER (PARTITION BY topic ORDER BY id) AS rn,
       RANK() OVER (PARTITION BY topic ORDER BY reading) AS rnk,
       DENSE_RANK() OVER (PARTITION BY topic ORDER BY reading) AS dense_rnk
FROM DOC_RANK
ORDER BY id;
```

| id | topic | reading | prev_id | next_id | rn | rnk | dense_rnk |
|---:|---|---:|---:|---:|---:|---:|---:|
| 1 | A | 10 | NULL | 3 | 1 | 1 | 1 |
| 2 | B | 5 | NULL | 4 | 1 | 1 | 1 |
| 3 | A | 10 | 1 | 5 | 2 | 1 | 1 |
| 4 | B | 7 | 2 | NULL | 2 | 2 | 2 |
| 5 | A | 20 | 3 | NULL | 3 | 3 | 2 |

토픽 A에서 두 행이 공동 1위입니다. 그다음 행은 `RANK`에서 3위, `DENSE_RANK`에서 2위입니다.

```sql
DROP TABLE DOC_RANK;
```

[05-window-functions.sql](/assets/dbms-9.0/time-series-sql/text-partition/05-window-functions.sql)

<a id="집계-윈도우-함수"></a>

### OVER와 ROWS 전체 BNF {#rows-bnf}

{{< dbms_since "v9.0.0" >}}

Standard Edition에서 지원 집계 함수의 호출 뒤에 OVER를 붙입니다. 아래 ε는 생략입니다.
expression과 aggregate_call은 기존 식과 지원 집계 호출이며 COUNT(*)도 포함합니다.

```bnf
<window_aggregate> ::= <aggregate_call> "OVER" "("
                       <partition_opt> <order_opt> <rows_opt> ")"
<partition_opt> ::= ε | "PARTITION" "BY" <expression_list>
<order_opt> ::= ε | "ORDER" "BY" <sort_list>
<expression_list> ::= <expression> | <expression_list> "," <expression>
<sort_list> ::= <sort_item> | <sort_list> "," <sort_item>
<sort_item> ::= <expression> <direction_opt> <null_order_opt>
<direction_opt> ::= ε | "ASC" | "DESC"
<null_order_opt> ::= ε | "NULLS" "FIRST" | "NULLS" "LAST"
<rows_opt> ::= ε | "ROWS" <frame_bound>
             | "ROWS" "BETWEEN" <frame_bound> "AND" <frame_bound>
<frame_bound> ::= "UNBOUNDED" "PRECEDING"
                | <row_count> "PRECEDING"
                | "CURRENT" "ROW"
                | <row_count> "FOLLOWING"
                | "UNBOUNDED" "FOLLOWING"
<row_count> ::= <nonnegative_integer_constant_expression> | <integer_bind>
```

위는 `ROWS`의 문법입니다. 정렬값이 같은 행을 한 번에 포함하려면
[`RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`](#peers90)처럼
경계를 지정합니다. 윈도 함수의 `RANGE`에서는 `2 PRECEDING`처럼 숫자로 거리를 지정할 수 없습니다.
시간 단위로 별도 입력에서 행을 찾는 [WINDOW JOIN](/kr/dbms/query/joins/window/)과도 구분하세요.

- 양끝을 포함합니다. 폭은 0 이상의 정수 상수식이나 정수 바인드입니다. NULL, 음수, 비정수,
  행 의존 폭은 오류입니다. 파티션 경계에서 잘리며 다른 장치의 행을 포함하지 않습니다.
- 시작에 UNBOUNDED FOLLOWING, 끝에 UNBOUNDED PRECEDING을 사용할 수 없으며 역순도 오류입니다.
- ROWS 2 PRECEDING은 ROWS BETWEEN 2 PRECEDING AND CURRENT ROW와 같습니다.
- ROWS 프레임의 정렬 키 조합은 파티션 내에서 유일해야 합니다. 최종 SELECT의 정렬은 내부
  동률을 해결하지 않습니다. 같은 시각의 여러 건을 구분하려면 윈도 안에 보조 키를 둡니다.
- ROWS 생략 시 ORDER BY가 있으면 처음부터 현재까지 누적하고 없으면 전체 파티션입니다.
  ORDER BY 없이 명시한 프레임은 전체 파티션 또는 CURRENT ROW 단독만 허용합니다.
- 빈 프레임 COUNT는 0이며 SUM과 AVG 등은 각 집계의 빈 입력 규칙을 따릅니다.
  SAMPLE 결과에서는 FILL 버킷도 프레임의 논리 행입니다.
- SUM, AVG, MIN, MAX, COUNT 및 지원 선택 집계에 사용합니다. LAG, LEAD와 SUBSAMPLE KEEP의
  인자와 프레임은 함수별 지원 범위를 확인하세요.

행 순서를 결정할 수 없는 `ROWS` 집계는 `ERR-02391`을 반환합니다. 프레임을 생략한 기본 누적도 고유한 순서가 필요합니다. 단, 기본 누적에 `NULLS FIRST`
또는 `NULLS LAST`를 명시하면 정렬 키가 같은 행을 함께 처리합니다. `RANK`, `DENSE_RANK`, `RANGE`는 동률을 허용합니다.
[동률 해결 방법](/kr/dbms/troubleshooting/tie-conflict/#row-order)

[TEXT 토픽별 이동 합계와 평균](/kr/dbms/query/rows/#topic-rows)

### 집계 윈도 함수와 ROWS 프레임

{{< dbms_since "v9.0.0" >}}

Standard Edition에서는 SUM, AVG, MIN, MAX, COUNT 등의 집계에 OVER와 ROWS 프레임을
사용할 수 있습니다. `PARTITION BY`와 `ORDER BY` 모두 여러 키를 받습니다. 정렬 방향은 `ORDER BY`에만 지정합니다.
ROWS 프레임에서 ORDER BY 조합은 행을 유일하게 구분해야 하며 같은 시각에는 보조 키를 추가합니다.

```sql
SUM(value) OVER (
    PARTITION BY name ORDER BY time, id
    ROWS BETWEEN 2 PRECEDING AND CURRENT ROW
)
```

이 식은 같은 name에서 현재 행과 앞 두 행을 더합니다. 프레임은 파티션 경계에서 잘립니다.
UNBOUNDED PRECEDING, CURRENT ROW, N PRECEDING/FOLLOWING, UNBOUNDED FOLLOWING을
프레임 위치에 맞게 사용합니다. N은 0 이상의 정수입니다.
전체 데이터와 이동 및 누적 집계 결과는 [ROWS 윈도 프레임](/kr/dbms/query/rows/)을 참고하십시오.
시간 범위의 집계는 [WINDOW JOIN](/kr/dbms/query/joins/window/)에서 설명합니다.

결과 행에 번호를 붙이는 `ROWNUM()`과 연속 구간 번호를 구하는 `SERIESNUM()`은
[윈도우/시리즈 함수](/kr/dbms/sql/functions/series/)에서 설명합니다.

## 예시

### LAG / LEAD: 이전/이후 값 비교

#### SELECT 결과 식에서 윈도 함수 사용하기 {#window-expressions}

{{< dbms_since "v9.0.0" >}}

Machbase 9.0 Standard Edition에서는 일반 SELECT 목록에서 현재 값과 `LAG` 또는 `LEAD`의 결과를 한 식에 쓸 수 있습니다. 예를 들어 직전
온도를 빼면 변화량이 되고, `ABS`를 적용하면 변화의 크기를 알 수 있습니다.

사용하지 않는 테이블 이름을 선택합니다. 아래 SQL 또는 실습 파일을 한 번만 실행하세요. 01로 준비한 테이블은 02–07과 오류 확인용 09에서 함께 사용하고 10으로
삭제합니다. 08과 11은 독립 실습입니다.

[윈도 표현식 실습 파일](/assets/dbms-9.0/time-series-sql/window-expression/samples.zip) ·
[01-setup.sql](/assets/dbms-9.0/time-series-sql/window-expression/01-setup.sql) ·
[02-delta.sql](/assets/dbms-9.0/time-series-sql/window-expression/02-delta.sql) ·
[기대 결과](/assets/dbms-9.0/time-series-sql/window-expression/expected.json)

```sql
CREATE TAG TABLE DOC_LAG_SENSOR (
    name  VARCHAR(32) PRIMARY KEY,
    time  DATETIME BASETIME,
    value DOUBLE SUMMARIZED
);

INSERT INTO DOC_LAG_SENSOR VALUES ('TEMP-01', TO_DATE('2024-01-02', 'YYYY-MM-DD'), 100);
INSERT INTO DOC_LAG_SENSOR VALUES ('TEMP-01', TO_DATE('2024-01-03', 'YYYY-MM-DD'), 110);
INSERT INTO DOC_LAG_SENSOR VALUES ('TEMP-01', TO_DATE('2024-01-04', 'YYYY-MM-DD'), 120);
EXEC TABLE_FLUSH(DOC_LAG_SENSOR);
```

##### 이전 값과 다음 값으로 변화량 구하기

```sql
SELECT name, time, value,
       value - LAG(value, 1) OVER (PARTITION BY name ORDER BY time) AS delta,
       ABS(value - LAG(value, 1) OVER (PARTITION BY name ORDER BY time)) AS distance
FROM DOC_LAG_SENSOR
ORDER BY name, time;

SELECT name, time, value,
       LEAD(value, 1) OVER (PARTITION BY name ORDER BY time) - value AS next_delta
FROM DOC_LAG_SENSOR
ORDER BY name, time;
```

두 결과를 시각순으로 비교합니다. `delta`는 현재 값에서 직전 값을 뺀 값이고 `next_delta`는 다음 값에서 현재 값을 뺀 값입니다.

| name | time | value | delta | distance | next_delta |
|---|---|---:|---:|---:|---:|
| TEMP-01 | 2024-01-02 00:00:00 | 100 | NULL | NULL | 10 |
| TEMP-01 | 2024-01-03 00:00:00 | 110 | 10 | 10 | 10 |
| TEMP-01 | 2024-01-04 00:00:00 | 120 | 10 | 10 | NULL |

첫 행에는 이전 값이 없고 마지막 행에는 다음 값이 없습니다. 측정값이 110에서 105로 내려가면 `delta`는 −5, `distance`는 5입니다. 같은 시각의 측정이
여럿이면 윈도 안의 `ORDER BY`에 ID 같은 [고유 키](/kr/dbms/troubleshooting/tie-conflict/#row-order)를 더해 순서를
정합니다.

##### 스칼라 함수와 타입 변환 {#window-scalar}

```sql
SELECT name, time, value,
       ABS(LAG(value, 1) OVER (PARTITION BY name ORDER BY time)) AS prev_abs,
       ROUND(-LAG(value, 1) OVER (PARTITION BY name ORDER BY time) * 1.5, 1) AS scaled,
       CAST(LAG(value, 1) OVER (PARTITION BY name ORDER BY time) AS DOUBLE) AS prev_cast
FROM DOC_LAG_SENSOR
ORDER BY name, time;
```

둘째 행의 직전 값은 100입니다. 절댓값은 100이고 부호를 바꿔 1.5를 곱한 뒤 소수 첫째 자리까지 반올림하면 −150입니다. `CAST`로 윈도 결과의 타입을 변환할 수도
있습니다.

##### 비율과 변화율 {#window-ratio}

```sql
SELECT name, time, value,
       value / LAG(value, 1) OVER (PARTITION BY name ORDER BY time) AS ratio,
       ROUND((value - LAG(value, 1) OVER (PARTITION BY name ORDER BY time))
             / LAG(value, 1) OVER (PARTITION BY name ORDER BY time) * 100, 2) AS change_pct
FROM DOC_LAG_SENSOR
ORDER BY name, time;
```

| value | ratio | change_pct |
|---:|---:|---:|
| 100 | NULL | NULL |
| 110 | 1.1 | 10 |
| 120 | ≈ 1.090909 | 9.09 |

비율은 현재 값 ÷ 이전 값입니다. 변화율은 차이를 이전 값으로 나누고 100을 곱합니다. 이전 값이 0이면 두 계산 모두 `ERR-02061`이 발생할 수 있습니다. 다음 예제는
이전 값이 0이거나 NULL인 경우 변화율을 NULL로 표시합니다.

```sql
SELECT name, time, value,
       CASE WHEN prev_value IS NULL OR prev_value = 0 THEN NULL
            ELSE ROUND((value - prev_value) / prev_value * 100, 2)
       END AS change_pct
FROM (
    SELECT name, time, value,
           LAG(value, 1) OVER (PARTITION BY name ORDER BY time) AS prev_value
    FROM DOC_LAG_SENSOR
) q
ORDER BY name, time;
```

##### 여러 윈도 결과를 한 식에서 사용하기 {#window-combine}

```sql
SELECT name, time, value,
       LAG(value, 1) OVER (PARTITION BY name ORDER BY time)
       + LEAD(value, 1) OVER (PARTITION BY name ORDER BY time) AS neighbor_sum
FROM DOC_LAG_SENSOR
ORDER BY name, time;
```

이전 값과 다음 값이 모두 있는 둘째 행에서만 `100 + 120 = 220`입니다. 나머지 행은 둘 중 한 값이 NULL이므로 합도 NULL입니다.

[03-scalar.sql](/assets/dbms-9.0/time-series-sql/window-expression/03-scalar.sql) ·
[04-ratio.sql](/assets/dbms-9.0/time-series-sql/window-expression/04-ratio.sql) ·
[05-multiple.sql](/assets/dbms-9.0/time-series-sql/window-expression/05-multiple.sql)

#### 윈도 함수 사용 위치 {#window-expression-scope}

단독으로 지원되는 `LAG`, `LEAD`, `ROW_NUMBER`, `RANK`, `DENSE_RANK`, `NTILE`, `FIRST_VALUE`, `LAST_VALUE`와
집계 윈도의 결과를 사칙연산, 단항 부호, `CAST`와 스칼라 함수에 사용합니다. 함수별 인자와 프레임 규칙은 유지됩니다.

```sql
SELECT name, time, value,
       ROW_NUMBER() OVER (PARTITION BY name ORDER BY time) - 1 AS row_index,
       value - FIRST_VALUE(value) OVER (PARTITION BY name ORDER BY time) AS since_first
FROM DOC_LAG_SENSOR
ORDER BY name, time;
```

`row_index`는 0, 1, 2이고 첫 측정값과의 차이 `since_first`는 0, 10, 20입니다.
[이동 평균과의 차이](/kr/dbms/query/rows/#window-deviation)도 계산할 수 있습니다.

| 사용 위치 | 사용 방법 |
|---|---|
| `SELECT` | 독립적인 윈도 결과를 함께 계산할 수 있습니다. |
| `WHERE`, `JOIN ON`, `GROUP BY`, `HAVING` | 윈도를 직접 호출할 수 없습니다. 먼저 하위 쿼리에서 계산합니다. |
| 최종 `ORDER BY` | 별칭이나 출력 순번을 사용합니다. 윈도를 직접 호출하면 `ERR-02351`입니다. |
| 윈도 인자와 분할·정렬 키 | 다른 윈도를 중첩할 수 없습니다. |
| 일반 집계 인자 | `SUM(LAG(...) OVER (...))`는 `ERR-02239`입니다. 바깥 SELECT에서 집계합니다. |

[09-errors.sql](/assets/dbms-9.0/time-series-sql/window-expression/09-errors.sql)

#### 계산할 행과 표시할 행 {#window-output}

[06-filter.sql](/assets/dbms-9.0/time-series-sql/window-expression/06-filter.sql)

1월 3일부터 표시할 때 같은 쿼리의 `WHERE`에서 2일을 제외하면 3일의 변화량이 NULL입니다. 2일까지 포함해 계산한 뒤 바깥에서 기간을 제한하면 변화량이 10입니다.

```sql
SELECT name, time, value,
       value - LAG(value, 1) OVER (PARTITION BY name ORDER BY time) AS delta
FROM DOC_LAG_SENSOR
WHERE time >= TO_DATE('2024-01-03', 'YYYY-MM-DD')
ORDER BY name, time;

SELECT name, time, value, delta
FROM (
    SELECT name, time, value,
           value - LAG(value, 1) OVER (PARTITION BY name ORDER BY time) AS delta
    FROM DOC_LAG_SENSOR
) q
WHERE time >= TO_DATE('2024-01-03', 'YYYY-MM-DD')
ORDER BY name, time;
```

변화량이 큰 순서로 보려면 첫 번째 변화량 예제의 마지막 절을 `ORDER BY delta DESC NULLS LAST, name, time`으로 바꿉니다. 창 안의
`ORDER BY time`은 그대로 두어 시간순으로 이전 값을 결정합니다.
[집계 범위와 표시 범위](/kr/dbms/query/rows/#filter-scope)

#### 이전 버전에서 같은 결과 얻기 {#window-compatible}

윈도 함수의 결과를 식에 직접 쓸 수 없는 이전 버전에서는 `ERR-02351`이 발생할 수 있습니다.
이때 `LAG`와 `LEAD`의 결과를 산술 연산에 사용하려면 하위 쿼리에서 먼저 윈도 함수의 결과를 구한 뒤
바깥 `SELECT`에서 계산하세요. 다음 쿼리로 위와 같은 `delta`와 `distance`를 얻을 수 있습니다.

[07-compatible.sql](/assets/dbms-9.0/time-series-sql/window-expression/07-compatible.sql)

```sql
SELECT name, time, value,
       value - prev_value AS delta, ABS(value - prev_value) AS distance
FROM (
    SELECT name, time, value,
           LAG(value, 1) OVER (PARTITION BY name ORDER BY time) AS prev_value
    FROM DOC_LAG_SENSOR
) q
ORDER BY name, time;
```

이전 값과 다음 값을 함께 표시하려면 아래와 같이 두 값을 먼저 구할 수 있습니다.

하위 쿼리의 `PARTITION BY name`은 센서별로 행을 구분하고, `ORDER BY time`은 측정 순서를 정합니다.
바깥 쿼리에서는 하위 쿼리가 반환한 `prev_value`를 현재 값에서 뺍니다.

```sql
SELECT name, time, value, prev_value, next_value,
       value - prev_value AS delta
FROM (
    SELECT name, time, value,
           LAG(value, 1) OVER (PARTITION BY name ORDER BY time) AS prev_value,
           LEAD(value, 1) OVER (PARTITION BY name ORDER BY time) AS next_value
    FROM DOC_LAG_SENSOR
    WHERE name = 'TEMP-01'
      AND time >= TO_DATE('2024-01-01', 'YYYY-MM-DD')
) q
ORDER BY name, time;
```

| name | time | value | prev_value | next_value | delta |
|---|---|---:|---:|---:|---:|
| TEMP-01 | 2024-01-02 00:00:00 | 100 | NULL | 110 | NULL |
| TEMP-01 | 2024-01-03 00:00:00 | 110 | 100 | 120 | 10 |
| TEMP-01 | 2024-01-04 00:00:00 | 120 | 110 | NULL | 10 |

첫 행은 이전 값이 없어 `prev_value`와 `delta`가 모두 NULL입니다. 둘째 행의 변화량은 `110 - 100 = 10`입니다.
마지막 행은 다음 값이 없어 `next_value`가 NULL입니다.

하위 쿼리의 `WHERE`에서 제외한 행은 비교에 사용되지 않습니다. 표시할 첫 행의 변화량까지 필요하면
직전 관측을 포함하도록 하위 쿼리의 시간 범위를 넓히고, 바깥 쿼리에서 표시할 기간을 제한하십시오.

실습을 마치면 예제 테이블을 삭제합니다.

[10-cleanup.sql](/assets/dbms-9.0/time-series-sql/window-expression/10-cleanup.sql)

```sql
DROP TABLE DOC_LAG_SENSOR;
```

<a id="순위-함수-1"></a>
<a id="이동-평균"></a>
<a id="누적-합계"></a>

### MQTT 토픽별 변화량 구하기 {#mqtt-lag}

두 생산 라인의 온도 측정값이 번갈아 들어옵니다. `topic`으로 라인을 구분하고 `seq` 순으로 이전 온도를 찾습니다.

```sql
CREATE LOG TABLE DOC_MQTT (seq INTEGER, topic TEXT, reading DOUBLE);
INSERT INTO DOC_MQTT VALUES (1, 'factory/line01/motor/temperature', 25);
INSERT INTO DOC_MQTT VALUES (2, 'factory/line02/motor/temperature', 80);
INSERT INTO DOC_MQTT VALUES (3, 'factory/line01/motor/temperature', 27);
INSERT INTO DOC_MQTT VALUES (4, 'factory/line02/motor/temperature', 85);

SELECT seq, topic, reading,
       LAG(reading, 1) OVER (PARTITION BY topic ORDER BY seq) AS prev_value
FROM DOC_MQTT
ORDER BY seq;
```

[08-mqtt.sql](/assets/dbms-9.0/time-series-sql/window-expression/08-mqtt.sql)

```sql
SELECT seq, topic, reading,
       reading - LAG(reading, 1) OVER (PARTITION BY topic ORDER BY seq) AS diff
FROM DOC_MQTT
ORDER BY seq;
```

직접 계산한 `diff`는 순서대로 NULL, NULL, 2, 5입니다. 아래 하위 쿼리 예제는 이전 값도 함께 표시합니다.

```sql
SELECT seq, topic, reading, prev_value, reading - prev_value AS diff
FROM (
    SELECT seq, topic, reading,
           LAG(reading, 1) OVER (PARTITION BY topic ORDER BY seq) AS prev_value
    FROM DOC_MQTT
) Q
ORDER BY seq;
```

| seq | topic | reading | prev_value | diff |
|---:|---|---:|---:|---:|
| 1 | factory/line01/motor/temperature | 25 | NULL | NULL |
| 2 | factory/line02/motor/temperature | 80 | NULL | NULL |
| 3 | factory/line01/motor/temperature | 27 | 25 | 2 |
| 4 | factory/line02/motor/temperature | 85 | 80 | 5 |

```sql
DROP TABLE DOC_MQTT;
```

[03-mqtt.sql](/assets/dbms-9.0/time-series-sql/text-partition/03-mqtt.sql)

### 집계 결과의 이전 값 비교

태그별 시간 구간을 먼저 집계한 뒤 집계값 사이의 변화를 비교할 수 있습니다. 다음 예제는
시간 단위 ROLLUP을 조회할 수 있는 `sensor_tag` 테이블을 전제로 합니다.

```sql
SELECT name, bucket, avg_val,
       LAG(avg_val, 1) OVER (PARTITION BY name ORDER BY bucket) AS prev_avg
  FROM (
      SELECT name,
             rollup('hour', 1, time) AS bucket,
             AVG(value)              AS avg_val
        FROM sensor_tag
       WHERE time BETWEEN TO_DATE('2024-01-01', 'YYYY-MM-DD')
                      AND TO_DATE('2024-07-01', 'YYYY-MM-DD')
       GROUP BY name, bucket
  ) t
 ORDER BY name, bucket;
```

이 쿼리는 구간별 평균과 직전 구간의 평균을 비교합니다. 이동 평균이나 누적 합계를
계산하는 쿼리는 아닙니다. 데이터가 없는 구간은 자동으로 채워지지 않습니다.

<a id="성능-주의사항"></a>

## 전체 건수, 누적합과 메모리 사용량

### 전체 개수와 누적 합계 {#window-aggregate}

{{< dbms_since "v9.0.0" >}}

전체 행 수가 필요하면 `COUNT(*) OVER ()`를 사용합니다. 센서별 행 수가 필요하면
`COUNT(*) OVER (PARTITION BY sensor)`를 사용합니다. 창 안에 `ORDER BY`를 추가하고
프레임을 생략하면 현재 행까지의 누적 개수로 바뀝니다. 결과만 정렬하려면 SELECT 끝에
`ORDER BY`를 지정합니다.

| 목적 | 윈도 함수 |
|---|---|
| 센서별 전체 합계 | `SUM(v) OVER (PARTITION BY sensor)` |
| 센서별 누적 합계 | `SUM(v) OVER (PARTITION BY sensor ORDER BY tick, id)` |
| 현재 행과 직전 행의 합계 | `SUM(v) OVER (PARTITION BY sensor ORDER BY tick, id ROWS 1 PRECEDING)` |

Machbase 9.0 Standard Edition에서는 집계 함수와 프레임에 따라 다음과 같이 계산합니다.

| 집계와 프레임 | 계산 방법 |
|---|---|
| 전체 파티션의 `COUNT(*)`, `COUNT(expr)` | 파티션마다 한 번 계산합니다. `COUNT(expr)`는 NULL을 제외합니다. |
| `UNBOUNDED PRECEDING`부터 `CURRENT ROW`까지의 숫자형 `SUM` | 새로 포함된 값만 더합니다. 기본 누적 프레임에도 적용됩니다. |
| 이동 프레임과 그 밖의 일반 집계 | 출력 행마다 해당 범위를 다시 읽습니다. `ROWS 99 PRECEDING`은 현재 행을 포함해 최대 100행을 읽습니다. |

`COUNT(DISTINCT expr)`이나 `WITH PROVENANCE`를 사용하면 프레임을 다시 읽을 수 있습니다. JSON 값을 더하는 SUM에도 위의 숫자형 누적 계산이
적용되지 않습니다.

### 센서별 측정 횟수와 누적합 비교 {#sensor-counts}

[윈도 집계 실습 파일](/assets/dbms-9.0/time-series-sql/window-aggregate/samples.zip) ·
[01-setup.sql](/assets/dbms-9.0/time-series-sql/window-aggregate/01-setup.sql) ·
[04-rows-range.sql](/assets/dbms-9.0/time-series-sql/window-aggregate/04-rows-range.sql) ·
[07-cleanup.sql](/assets/dbms-9.0/time-series-sql/window-aggregate/07-cleanup.sql)

다음 예제는 전체 6행을 `TEXT` 파티션 키인 `sensor`로 나눕니다.
센서별로 행 수와 NULL이 아닌 측정값 수를 구하고, 행별 누적합과 시각별 누적합을 비교합니다.

사용하지 않는 테이블 이름을 선택합니다. 아래 SQL을 순서대로 실행하거나 실습 파일에서 01, 04, 07을 실행하세요. 02와 03은 같은 테이블에서 개수와 누적합을 따로
확인하는 예제입니다.

```sql
CREATE LOG TABLE DOC_WIN4718 (id INTEGER, sensor TEXT, tick INTEGER, v INTEGER);
INSERT INTO DOC_WIN4718 VALUES (1, 'A', 1, 5);
INSERT INTO DOC_WIN4718 VALUES (2, 'A', 2, 7);
INSERT INTO DOC_WIN4718 VALUES (3, 'A', 2, 3);
INSERT INTO DOC_WIN4718 VALUES (4, 'A', 3, NULL);
INSERT INTO DOC_WIN4718 VALUES (5, 'B', 1, NULL);
INSERT INTO DOC_WIN4718 VALUES (6, 'B', 2, 9);

SELECT id,
       COUNT(*) OVER () AS total_rows,
       COUNT(*) OVER (PARTITION BY sensor) AS n_rows,
       COUNT(v) OVER (PARTITION BY sensor) AS n_values,
       SUM(v) OVER (PARTITION BY sensor ORDER BY tick, id
                    ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS by_row,
       SUM(v) OVER (PARTITION BY sensor ORDER BY tick
                    RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS by_tick
FROM DOC_WIN4718
ORDER BY id;
```

| id | total_rows | n_rows | n_values | by_row | by_tick |
|---:|---:|---:|---:|---:|---:|
| 1 | 6 | 4 | 3 | 5 | 5 |
| 2 | 6 | 4 | 3 | 12 | 15 |
| 3 | 6 | 4 | 3 | 15 | 15 |
| 4 | 6 | 4 | 3 | 15 | 15 |
| 5 | 6 | 2 | 1 | NULL | NULL |
| 6 | 6 | 2 | 1 | 9 | 9 |

센서 A에서 2번과 3번 행은 `tick`이 같습니다. `ROWS`는 `id`로 순서를 구분하므로
2번 행에서 합이 12입니다. `RANGE`는 같은 시각의 두 행을 모두 포함하므로 두 행의 합이
각각 15입니다. 센서 B에서는 누적을 새로 시작하며, 첫 유효 값이 나올 때까지 합은 NULL입니다.

A의 네 행 중 한 행은 측정값이 NULL입니다. `n_rows`는 4이고 `n_values`는 3입니다. 4번 행에서는 새로 더할 값이 없어 누적합이 15로 유지됩니다.

```sql
DROP TABLE DOC_WIN4718;
```

[집계 범위와 표시 범위](/kr/dbms/query/rows/#filter-scope) ·
[윈도 함수 처리 시간 확인하기](/kr/dbms/operations/tuning/performance-query-tuning/#window-timing)

### 정렬과 메모리 사용량

긴 TEXT 키는 같은 값이 반복되어도 행마다 보관합니다. 파티션 수가 적어도 입력 행 수와 키 길이가 커지면 `MAX_QPX_MEM` 한도를 초과할 수 있습니다.
[메모리 사용량 줄이기](/kr/dbms/operations/tuning/performance-query-tuning/#text-window-memory)

윈도우 계산에는 그룹 구분, 정렬과 이전 및 다음 행의 값을 유지하는 작업이 필요합니다.
시간 범위와 태그 조건으로 대상 행을 줄이고, 장기 추세 비교는 집계 결과에 적용하면
처리해야 할 행 수를 줄일 수 있습니다.

`LAG`/`LEAD`는 SELECT 결과 식에서 사용합니다. `WHERE`, `HAVING`, `GROUP BY`,
`ORDER BY`, JOIN의 `ON` 조건에 직접 호출하지 마십시오. 계산한 값으로 필터링하려면
인라인 뷰의 결과 컬럼을 바깥 SELECT에서 참조합니다.

## 관련 문서

- [윈도우/시리즈 함수](/kr/dbms/sql/functions/series/) — `ROWNUM()`과 `SERIESNUM()`
- [PIVOT syntax](/kr/dbms/sql/syntax/pivot-syntax/) — 행을 열로 변환
- [SERIES BY syntax](/kr/dbms/sql/syntax/series-syntax/) — 연속 구간 추출

## NULL을 마지막에 배치하기

{{< dbms_since "v9.0.0" >}}

우선순위가 없는 행은 2번입니다. OVER 안의 정렬은 순위를 정합니다. 출력 순서를 보장하려면 바깥 SELECT에도 ORDER BY를 지정하세요.

```sql
SELECT id, ROW_NUMBER() OVER (ORDER BY priority NULLS LAST, id) AS rn
FROM (SELECT 1 AS id, 10 AS priority UNION ALL SELECT 2, CAST(NULL AS INTEGER)) s;
```

## NULL 동률과 프레임 {#peers90}

{{< dbms_since "v9.0.0" >}} Standard Edition

[정렬 실습의 테이블](/kr/dbms/sql/syntax/select-syntax/#order90)을 사용합니다. 윈도 안에서는 3, 5, 2, 1, 4 순으로 계산하고 결과를 id 순으로 표시합니다.

```sql
SELECT id, ROW_NUMBER() OVER (ORDER BY v NULLS LAST, id) AS rn
FROM MB90_Q45S ORDER BY id;
SELECT id, RANK() OVER (ORDER BY v NULLS LAST) AS r,
       DENSE_RANK() OVER (ORDER BY v NULLS LAST) AS d
FROM MB90_Q45S ORDER BY id;
```

id 1과 4는 둘 다 NULL입니다. ROW_NUMBER는 보조 키에 따라 4, 5로 구분합니다. v만 사용한 RANK와 DENSE_RANK는 두 행 모두 4입니다.

```sql
SELECT id, LAG(id) OVER (ORDER BY v NULLS LAST, id) AS p,
       LEAD(id) OVER (ORDER BY v NULLS LAST, id) AS n
FROM MB90_Q45S ORDER BY id;
SELECT id, FIRST_VALUE(id) OVER (ORDER BY v NULLS LAST, id) AS f,
       LAST_VALUE(id) OVER (ORDER BY v NULLS LAST, id) AS l
FROM MB90_Q45S ORDER BY id;
```

LAG와 LEAD는 기본적으로 한 행씩 이동합니다. id 3의 이전 행과 id 4의 다음 행은 없습니다. FIRST_VALUE는 3이고 LAST_VALUE는 현재 프레임 끝인 각
행의 id입니다.

```sql
SELECT id, SUM(id) OVER (
    ORDER BY v NULLS LAST
    RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
) AS total FROM MB90_Q45S ORDER BY id;
SELECT id, SUM(id) OVER (
    ORDER BY v NULLS LAST, id
    ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
) AS total FROM MB90_Q45S ORDER BY id;
```

| id | RANGE | ROWS |
|---|---|---|
| 1 | 15 | 11 |
| 2 | 10 | 10 |
| 3 | 3 | 3 |
| 4 | 15 | 15 |
| 5 | 8 | 8 |

RANGE는 같은 정렬 값의 행을 같이 포함합니다. ROWS는 id 1을 처리할 때 아직 id 4를 더하지 않았습니다.
