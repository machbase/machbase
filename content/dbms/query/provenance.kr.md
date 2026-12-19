---
type: dbms
title: WITH SOURCE와 WITH PROVENANCE · 결과의 출처
weight: 90
toc: true
description: 미매칭, 실제 NULL과 보간으로 계산한 값을 원본 행까지 거슬러 구분합니다.
aliases:
  - /dbms/time-series-sql/provenance/
  - /dbms-9.0/time-series-sql/provenance/
---

[이벤트 21초](/kr/dbms/cookbook/interpolation/)의 결과 444는 원본에 없습니다. 원인 보고서에는 계산한 값과 함께 18초·22초 양쪽의 실측을 표시합니다. 아래 예제에서 입력 ID와 시간, 선택 방식이 어떻게 남는지 확인하세요.

{{< dbms_since "v9.0.0" >}}

경보 화면에 값이 있으면 **언제 측정한 값인지, 두 점 사이를 추정한 값인지** 확인합니다.
값이 NULL이라면 측정은 있었는지부터 확인합니다.

- `WITH SOURCE`는 입력마다 **원본 ID와 시계 정보**를 선언합니다.
- `WITH PROVENANCE`는 결과 마지막에 **출처를 담은 JSON 열**을 추가합니다.

같은 유효한 입력과 쿼리에 `WITH PROVENANCE`를 붙여도 데이터 값과 행 수는 유지됩니다.
필요한 숫자만 화면에 표시하고 상세 보고서에서 원본 ID, 시각, 선택 방식을 함께 볼 수 있습니다.

## 원본 선언

`WITH SOURCE`는 입력 별칭과 `TIMESTAMP` 뒤에 둡니다. `ID(ID)`의 바깥 ID는
원본을 식별하겠다는 선언이고 괄호 안 ID는 테이블의 열 이름입니다.
재적재해도 변하지 않는 고유한 키를 사용하세요. 복합 키도 사용할 수 있지만 키 값에 NULL이 있으면 안 됩니다.

`CLOCK_DOMAIN` 기본값은 `utc`입니다. UTC가 아닌 장비 시계는 `CLOCK_SESSION`도 지정하고,
비교할 양쪽의 도메인과 세션이 같은지 확인합니다. 이름을 utc로 바꿔도 시각은 변환되지 않습니다.
`ORIGINAL_TIME`과 `RECEIVED_TIME`은 추적용 정보입니다. 조인 시각은 입력의 시간축으로 정합니다.
`CLOCK_ERROR`를 지정해도 그 값이 조인 허용차에 자동으로 더해지지는 않습니다.

| SOURCE 항목 | 의미 |
|---|---|
| ID(expr, ...) | 원본 관측을 식별하는 하나 이상의 값. NULL은 사용할 수 없음 |
| CLOCK_DOMAIN(expr) | 관측 시계의 이름. 기본 utc |
| CLOCK_SESSION(expr) | 비UTC 실행 세션 식별자. 비UTC에서는 필수 |
| ORIGINAL_TIME(expr) | 원본 DATETIME. 미제공 시 NULL |
| RECEIVED_TIME(expr) | 수신 DATETIME. 미제공 시 NULL |
| CLOCK_VERSION(expr) | 외부 시간 보정 버전 |
| CLOCK_ERROR(expr) | 비음수 정수 나노초 오차. 미제공과 NULL은 unknown |

파생 SAMPLE 시간축은 보존된 clock domain/session을 상속합니다. 관측이 전혀 없는 버킷의
clock은 unknown으로 남으며 SOURCE를 생략했다고 UTC 관측으로 바뀌지 않습니다.
서로 다른 clock의 시각을 결합하려면 입력에서 실제 변환과 보정을 먼저 수행합니다.

### 보간과 UTC 시계 검증 {#interpolate-clock}

같은 장비에 관측이 몰려 있어도 오른쪽 입력 전체가 UTC임을 실행 전에 확인할 수 있고 왼쪽 관측도 UTC이면, 일반 메모리 탐색에서 후보마다 시계 검사를 반복하는 비용을 줄일
수 있습니다. 기본 UTC와 상수 `CLOCK_DOMAIN('utc')`가 대표적인 경우입니다.

행마다 달라지거나 상속된 시계에는 같은 처리를 가정하지 마세요. 비UTC라면 실제 `CLOCK_DOMAIN`과 `CLOCK_SESSION`을 유지합니다. 도메인 이름을 UTC로
바꿔도 시각은 변환되지 않습니다.

같은 키의 관측이면 `MAX GAP` 밖에서도 `E_CLOCK_DOMAIN`이 발생할 수 있습니다. 시계 오류가 나면 간격을 조정하기 전에 양쪽 입력의 도메인과 세션을 확인하세요.
[정수 복합 키 보간](/kr/dbms/query/joins/interpolate/#factory-device)

## 출처 JSON 읽기

JSON의 구조는 다음과 같습니다.

| 항목 | 내용 |
|---|---|
| `sources` | SQL에 적은 **입력 순서** 배열입니다. |
| `columns` | 데이터 **출력 순서** 배열입니다. |
| `selected` | 한 행을 고른 JOIN에서 선택된 관측입니다. |
| `left` / `right` | 보간에 쓴 양 끝점입니다. |
| `status`, `observed`, `value_null`, `reason` | 값이 왜 그렇게 됐는지 구분하는 항목입니다. |

배열 위치는 0부터 세고 각 원소의 `ordinal`은 1부터 셉니다.
예제 1~6의 `P`에서 `sources[1]`은 오른쪽 모터 입력이고 `columns[1]`은 출력한 두 번째 값인 `VALUE`입니다.

| 확인할 값 | 실측 선택 [예제 1](#example-1) | 짝이 없음 [예제 3](#example-3) | 보간 [예제 5](#example-5) |
|---|---|---|---|
| 측정값 열 | 324 | NULL | 444 |
| `sources[1].matched` | true | false | true |
| `columns[1].status` | observed | unmatched | linear |
| `columns[1].observed` | true | false | false |
| `columns[1].value_null` | false | true | false |
| 원본 ID | `selected`의 107 | 없음 | `left` 107과 `right` 108 |

[예제 1의 결과 JSON](/assets/dbms-9.0/time-series-sql/provenance/01.json)을 열면
`rows`의 첫 행 세 번째 값이 문자열로 저장된 `P`입니다. 이 문자열을 JSON으로 한 번 더 해석하고
`columns[1].selected.id[0].value`를 확인하면 `"107"`입니다.
`query.now_ns`는 실행할 때의 시각이라 매번 달라질 수 있습니다.

`status`와 `value_null`을 함께 보면 세 경우를 구분할 수 있습니다.
실제로 NULL이 측정된 경우, 관측 자체가 없는 빈 버킷, 후보가 없어 미매칭된 경우입니다.
값만 보면 모두 NULL이라 구분할 수 없습니다(예제 3).

시각과 기간은 정확한 10진 나노초 **문자열**로 반환합니다.
큰 정수와 DECIMAL을 JSON 부동소수점 숫자로 바꾸면 자리수가 깎이기 때문입니다.
JSON을 파싱할 때 숫자 타입으로 바로 읽지 말고 문자열로 받으십시오.

`delta_ns`는 `선택 관측 시각 − 기준 시각`입니다.
과거를 골랐으면 **음수**, 미래를 골랐으면 **양수**입니다(예제 1과 2).
이 값의 절댓값이 크면 한참 떨어진 관측을 끌어왔다는 뜻이므로 품질 지표로 쓸 수 있습니다.

`contributors`는 최종 값에 실제로 기여한 근거이며, 입력 관측 목록 전체와 다를 수 있습니다.

아래 표의 P 열은 JSON이 길어 생략했습니다.
각 예제의 **전체 결과 JSON** 링크에서 원본 ID, 시각, 부호 있는 delta,
보간 양 끝점을 직접 확인하십시오.

작성 순서와 인자 제약의 전체 정의는
[WITH SOURCE 및 WITH PROVENANCE 전체 BNF](/kr/dbms/sql/syntax/source-provenance-syntax/)에 있습니다.

[공통 준비와 정리](/kr/dbms/query/#실습-준비)를 먼저 확인합니다. 아래 SQL은 setup.sql 이후 실행합니다.

## 예제 선택

| 번호 | 목적 | 실행 |
| --- | --- | --- |
| 1 | [과거 관측의 원본과 음수 시간차](#example-1) | 정상 |
| 2 | [미래 선택의 양수 시간차](#example-2) | 정상 |
| 3 | [미매칭과 실제 NULL의 구분](#example-3) | 정상 |
| 4 | [동일 시각을 제외한 원본](#example-4) | 정상 |
| 5 | [보간 양끝의 원본 ID와 시각](#example-5) | 정상 |
| 6 | [같은 비UTC clock session의 결합](#example-6) | 정상 |
| 7 | [다른 clock domain의 결합 거부](#example-7) | 오류 확인 |
| 8 | [명시 원본 ID의 NULL 거부](#example-8) | 오류 확인 |

윈도 집계에서 `WITH PROVENANCE`로 행마다 근거를 요청하면 출처를 구하기 위해 프레임을 다시 읽을 수 있습니다. 처리 시간을 비교할 때는 출처 요청 조건을 동일하게
맞추세요. [전체 개수와 누적 합계](/kr/dbms/sql/syntax/window-function-over-syntax/#window-aggregate)

## 1. 과거 관측의 원본과 음수 시간차 {#example-1}

21초 이벤트의 ASOF 결과 324는 18초 관측에서 왔습니다.
출처 JSON의 `delta_ns`는 `18초 − 21초`이므로 **음수**인 -3초입니다.
값 324만 보면 몇 초 전 관측인지 알 수 없지만, 출처를 보면 3초 전임이 드러납니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/provenance/01.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/provenance/01.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
ASOF JOIN TS13_MOTOR m WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
ON e.NAME=m.NAME TOLERANCE 5s WHERE e.ID=2
WITH PROVENANCE AS P;
```

결과 **1행**입니다.

| ID | VALUE | P |
| --- | --- | --- |
| 2 | 324 | 출처 JSON: 전체 결과 참조 |


## 2. 미래 선택의 양수 시간차 {#example-2}

같은 21초 이벤트를 NEAREST로 조회하면 미래인 22초의 484가 선택됩니다.
이때 `delta_ns`는 **양수**인 +1초입니다.
부호만 보고도 과거를 썼는지 미래를 썼는지 알 수 있으므로,
사후 분석 결과를 실시간 판정에 재사용할 때 이 부호를 검사하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/provenance/02.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/provenance/02.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
NEAREST JOIN TS13_MOTOR m WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
ON e.NAME=m.NAME TOLERANCE 5s WHERE e.ID=2
WITH PROVENANCE AS P;
```

결과 **1행**입니다.

| ID | VALUE | P |
| --- | --- | --- |
| 2 | 484 | 출처 JSON: 전체 결과 참조 |


## 3. 미매칭과 실제 NULL의 구분 {#example-3}

60초 이벤트는 허용차 안에 후보가 없어 VALUE가 NULL입니다.
이 행은 `sources[1].matched=false`이고 `columns[1].status`가 `unmatched`입니다.
실제 관측의 값만 비었을 때는 선택한 원본을 추적할 수 있습니다.
`value_null` 하나만 보고 두 경우를 같은 것으로 처리하지 마세요.
값만 집계하면 둘이 똑같이 보이므로, 결측률을 계산할 때는 출처를 함께 보십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/provenance/03.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/provenance/03.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
ASOF JOIN TS13_MOTOR m WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
ON e.NAME=m.NAME TOLERANCE 5s WHERE e.ID=6
WITH PROVENANCE AS P;
```

결과 **1행**입니다.

| ID | VALUE | P |
| --- | --- | --- |
| 6 | NULL | 출처 JSON: 전체 결과 참조 |


## 4. 동일 시각을 제외한 원본 {#example-4}

10초 이벤트를 LT로 조회해 8초의 64가 선택됐습니다.
같은 10초에도 관측이 있었지만 LT는 엄격히 이전만 보기 때문입니다.
출처의 원본 ID를 보면 어느 행이 쓰였는지 확인할 수 있어,
ASOF와 LT 중 어느 쪽을 썼는지 결과만으로 되짚을 수 있습니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/provenance/04.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/provenance/04.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
LT JOIN TS13_MOTOR m WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
ON e.NAME=m.NAME TOLERANCE 5s WHERE e.ID=1
WITH PROVENANCE AS P;
```

결과 **1행**입니다.

| ID | VALUE | P |
| --- | --- | --- |
| 1 | 64 | 출처 JSON: 전체 결과 참조 |


## 5. 보간 양끝의 원본 ID와 시각 {#example-5}

보간값 444는 저장된 관측이 아니라 18초(324)와 22초(484)로 계산한 값입니다.
그래서 출처에는 `selected` 대신 `left`와 `right` 두 끝점이 들어갑니다.
`selected`가 NULL인 것만으로는 [미매칭](#example-3)과 구분할 수 없습니다.
`columns[1].status`가 `linear`이고 두 끝점 ID가 107과 108인지 함께 확인합니다.
`span_ns`는 4,000,000,000이고 `position_ns`는 3,000,000,000입니다.
앞의 324에서 뒤의 484까지 4초 중 3초 지점이므로 `324 + (484 − 324) × 3/4 = 444`가 됩니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/provenance/05.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/provenance/05.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(ID)) INTERPOLATE JOIN TS13_MOTOR m WITH SOURCE(ID(ID)) ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 4s WHERE e.ID=2 WITH PROVENANCE AS P;
```

결과 **1행**입니다.

| ID | VALUE | P |
| --- | --- | --- |
| 2 | 444 | 출처 JSON: 전체 결과 참조 |

오른쪽 입력에서 시각을 미리 제한하면 제외된 원본은 출처에도 나타나지 않습니다. 보간값을 비교할 때 `left`와 `right`의 시각 및 ID도 함께 확인하세요.
[보간 경계 보존하기](/kr/dbms/query/joins/interpolate/#prefilter)

### 시간 필터로 빠진 관측 확인하기 {#gap-sources}

[센서 A 실습](/kr/dbms/query/joins/interpolate/#tag-interpolation)의 `01-setup.sql`을 실행한 뒤 다음 SQL로 양끝의 순번을 확인합니다.
`WITH SOURCE(ID(seq))`가 오른쪽 관측의 `seq`를 원본 ID로 지정합니다.

```sql
SELECT c.ts, s.v
FROM (SELECT ts, 'A' AS ka FROM DOC_GAP_CLOCK) c TIMESTAMP(ts) WITH SOURCE(ID(ts))
INTERPOLATE JOIN DOC_GAP_SENSOR s TIMESTAMP(ts) WITH SOURCE(ID(seq))
ON c.ka = s.name
COLUMNS(s.v) MAX GAP 2s TIE LAST BY s.seq
WHERE s.ts BETWEEN '2026-12-16 09:59:58' AND '2026-12-16 10:05:02'
WITH PROVENANCE AS evidence
ORDER BY c.ts;
```

`evidence`에서 센서 입력 `s`의 `left`와 `right`를 확인합니다. `04-prefilter.sql`의 마지막 두 문장은 시간 범위만 바꿉니다.

| 범위 | 기준 시각 | left ID | right ID | 보간값 |
|---|---|---:|---:|---:|
| 09:59:58–10:05:02 | 10:00:00 | 1 | 2 | 12 |
| 09:59:58–10:05:02 | 10:05:00 | 3 | 4 | 23 |
| 10:00:00–10:05:00 | 10:00:00 | — | 2 | NULL |
| 10:00:00–10:05:00 | 10:05:00 | 3 | — | NULL |

[04-prefilter.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/04-prefilter.sql)

### SPLICE의 사건 시각과 원본 시각 {#splice-sources}

[SPLICE 실습 파일](/assets/dbms-9.0/time-series-sql/splice-key/samples.zip) ·
[03-source.sql](/assets/dbms-9.0/time-series-sql/splice-key/03-source.sql)

`03-source.sql`은 예제용 두 테이블을 만들고 다음 쿼리를 실행한 뒤 삭제합니다. `WITH SOURCE(ID(ID))`는 각 입력의 `ID` 열로 관측을 식별합니다.
왼쪽 관측은 10ns와 30ns, 오른쪽 관측은 20ns와 40ns에 발생합니다.

```sql
SELECT L.ID AS LI, R.ID AS RI,
       TO_TIMESTAMP(L.TM) AS LT, TO_TIMESTAMP(R.TM) AS RT,
       L.V AS LV, R.V AS RV
FROM T4373_SPI_L L TIMESTAMP(TM) WITH SOURCE(ID(ID))
SPLICE JOIN T4373_SPI_R R TIMESTAMP(TM) WITH SOURCE(ID(ID))
ON L.K=R.K;
```

| LI | RI | LT | RT | LV | RV |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | NULL | 10 | NULL | 11 | NULL |
| 1 | 101 | 10 | 20 | 11 | 101 |
| 2 | 101 | 30 | 20 | 12 | 101 |
| 2 | 102 | 30 | 40 | 12 | 102 |

설명을 위해 사건 시각 순으로 나열했습니다. `LT`와 `RT`는 원래 측정 시각입니다. 오른쪽 ID 101이 들어온 20ns 행에서 왼쪽 ID 1의 시각은 10ns로 유지됩니다.
순서를 지정하려면 최종 `ORDER BY`를 사용하세요.

`WITH PROVENANCE`를 추가하면 현재 사건의 출처와 이전부터 이어진 값의 출처를 구분할 수 있습니다. 시간축을 생략한 SAMPLE은 결합한 사건 시각을 사용합니다. 파생
조회에서 `TIMESTAMP(LT)`를 쓸 때는 LT가 DATETIME으로 공개되어야 합니다. 위 예제의 `LT`는 나노초로 변환한 숫자입니다.
[SPLICE의 키와 조건](/kr/dbms/query/joins/splice/#key-cost)

## 6. 같은 비UTC clock session의 결합 {#example-6}

양쪽을 모두 `CLOCK_DOMAIN('simulation')`, `CLOCK_SESSION('run1')`으로 선언했습니다.
같은 시계를 쓰는 입력끼리이므로 비교가 허용되어 324가 나옵니다.

clock 선언은 **이름표일 뿐 시각을 변환하지 않습니다**.
`utc`라고 적어도 값이 UTC로 바뀌지는 않으므로,
실제 변환과 보정은 입력 단계에서 미리 수행하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/provenance/06.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/provenance/06.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(ID),CLOCK_DOMAIN('simulation'),CLOCK_SESSION('run1')) ASOF JOIN TS13_MOTOR m WITH SOURCE(ID(ID),CLOCK_DOMAIN('simulation'),CLOCK_SESSION('run1')) ON e.NAME=m.NAME TOLERANCE 5s WHERE e.ID=2 WITH PROVENANCE AS P;
```

결과 **1행**입니다.

| ID | VALUE | P |
| --- | --- | --- |
| 2 | 324 | 출처 JSON: 전체 결과 참조 |


## 7. 다른 clock domain의 결합 거부 {#example-7}

왼쪽은 `simulation`, 오른쪽은 `utc`로 서로 다른 시계를 선언해 거부됩니다.
기준이 다른 두 시각을 비교하면 결과가 의미를 잃기 때문입니다.
이 예제에는 `WITH PROVENANCE`가 없는데도 거부됩니다.
clock 비교 규칙은 출처 JSON 출력과 무관하게 `WITH SOURCE` 선언만으로 적용됩니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/provenance/07.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/provenance/07.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(ID),CLOCK_DOMAIN('simulation'),CLOCK_SESSION('run1')) ASOF JOIN TS13_MOTOR m WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc')) ON e.NAME=m.NAME WHERE e.ID=2;
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
Syntax error: near token (E_CLOCK_DOMAIN).
```


## 8. 명시 원본 ID의 NULL 거부 {#example-8}

`ID(CAST(NULL AS LONG))`처럼 항상 NULL인 식은 ID로 쓸 수 없습니다.
ID는 원본 행을 구분하는 키인데 NULL은 어느 행도 식별하지 못합니다.
비어 있지 않고 행마다 고유한 값을 ID로 지정하십시오.
물리 행 위치처럼 재적재 시 달라지는 값은 쓰지 마십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/provenance/08.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/provenance/08.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(CAST(NULL AS LONG))) ASOF JOIN TS13_MOTOR m WITH SOURCE(ID(ID)) ON e.NAME=m.NAME WHERE e.ID=2 WITH PROVENANCE AS P;
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2010 - Syntax error: near token (E_PROVENANCE_SOURCE_ID).
```

## READ와 저장 테이블의 출처

선택된 READ 행의 source, target, mapping, locator는 `read_origin`에 있습니다.
strong snapshot의 `read_origin.replay.example_sql`은 revision과 mapping을 고정합니다.
원본 교체나 같은 실행의 재스캔 중 구성 파일 교체는 `SOURCE_CHANGED`로 진단합니다.
고정한 revision을 다시 읽으려면 해당 원본이 필요합니다.

| 저장 원본 | `storage_origin`의 읽기 범위 | 일관성 |
|---|---|---|
| LOG | `log_rid_view` | best_effort |
| TAG | `tag_partition_views` | best_effort |

위 저장 범위의 `snapshot`은 NULL입니다. 혼합 질의 전체의 일관성은 각 원본의 범위와 구분합니다.
`query.sql`과 `query.binds`는 실행문과 바인딩을 제공합니다. `query.views`는 확장된
VIEW의 카탈로그 ID, 테이블 ID, 정의 SHA-256을 기록합니다. 이름과 정의의 공개 범위는
`M$SYS_VIEWS` 접근 권한을 따릅니다.
[SQL 셀의 원본 위치](/kr/dbms/files/read/sql-source/#sql-셀의-출처-위치)도 확인할 수 있습니다.

### 원격 주소와 revision

원격 파일을 `source.consistency=strong`으로 읽으면 전체 전송을 마친 바이트로
SHA-256 revision을 계산합니다. `source.expected_revision`으로 같은 원본인지 확인할
수 있습니다. 기본 best_effort에는 공개 SHA-256 revision이 없습니다.

URL의 query 값은 출처와 진단에서 마스킹합니다. query 원문이 필요한 재조회 SQL이나
토큰은 발급하지 않습니다. 사전 서명 URL을 다시 읽을 때는 발급받은 유효한 주소를
새 READ에 전달합니다. 서버 자격증명과 인증 헤더는 결과에 포함하지 않습니다.
[원격 전송과 원본 확인](/kr/dbms/files/read/operations/#remote-read-spool)을 참고하십시오.
