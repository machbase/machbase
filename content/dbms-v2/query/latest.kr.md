---
type: dbms-v2
title: LATEST ON · 그룹별 최신 상태
weight: 20
toc: true
original: /kr/dbms/time-series-sql/latest/
description: 현재 상태판에서 수집 주기가 서로 다른 여러 장비의 마지막 유효 시각을 함께 봅니다.
---

[모터 두 대 실습](/kr/dbms-v2/cookbook/latest/)에서 M1은 20초, M2는 14초가 최신입니다. 두 모터 모두 10초 간격으로 측정하지만 시점이 다릅니다. M2의 최신 측정은 M1보다 6초 전입니다.
마지막으로 측정한 시각과 그때의 값이 NULL인지는 따로 확인합니다. [동률](/kr/dbms-v2/troubleshooting/tie-conflict/) 또는 결측을 구분해 표시하세요.

{{< dbms_since "v9.0.0" >}}

"지금 각 설비의 상태는?"처럼 대시보드 첫 화면에 쓰는 조회입니다.
태그마다 가장 최근 한 행만 필요한데, 일반 SQL로 쓰면 그룹별 MAX(TIME)을 구한 뒤
원본과 다시 JOIN해야 합니다. LATEST ON은 이 과정을 한 번에 처리해
태그나 그룹마다 최신 관측 한 행을 반환합니다. `LATEST ON TIME PARTITION BY NAME`에서 TIME은 비교할 DATETIME 컬럼이며 PARTITION BY는 그룹 키입니다. TAG는 기본 시간축을 사용할 수 있고 다른 입력은 TIMESTAMP로 시간축을 지정합니다.

WHERE를 통과한 입력에서 최신값을 선택합니다. 시간 범위를 제한하면 전체 데이터의 최신값이 아니라 그 범위 안의 최신값을 반환합니다. 값 조건도 먼저 적용하므로 최신 관측이 그 조건을 만족하지 않으면 이전의 적격 관측이 선택될 수 있습니다. 입력이 없는 그룹의 행을 자동으로 만들지 않습니다.

## 키와 순서

결과 출력 순서는 바깥 ORDER BY로 정합니다. 최신 시각에 후보가 겹치면 논리 순서가 필요하며 기본 중복 정책은 오류입니다. LATEST에 지정한 컬럼은 지정 시간축과 일치해야 합니다.

복합 PARTITION BY에서 VARCHAR가 마지막이 아닌 구성은 동일 그룹의 최신 한 행으로 축약되지 않을 수 있습니다. 복합 키 예제는 **고정 길이 수치 키 K, 마지막 VARCHAR 키 REGION** 순서를 사용합니다. 문자열 키 여러 개를 조합하는 구성에는 이 예제의 동작을 일반화하지 않습니다.

아래 예제는 TS13_STATUS를 사용합니다. alpha는 0초와 10초에 1과 5,
beta는 3초와 12초에 30과 42, gamma는 8초에 18을 관측했습니다.
alpha와 gamma의 REGION은 N, beta는 S입니다.

작성 순서와 인자 제약의 전체 정의는
[LATEST ON 전체 BNF](/kr/dbms-v2/sql/syntax/latest-on-syntax/)에 있습니다.

[공통 준비와 정리](/kr/dbms-v2/query/#실습-준비)를 먼저 확인합니다. 아래 SQL은 setup.sql 이후 실행합니다.

## 예제 선택

| 번호 | 목적 | 실행 |
| --- | --- | --- |
| 1 | [모든 장치의 최신 행](#example-1) | 정상 |
| 2 | [지정 시간 범위 안의 최신 행](#example-2) | 정상 |
| 3 | [특정 장치 집합](#example-3) | 정상 |
| 4 | [WHERE로 입력 지역 제한](#example-4) | 정상 |
| 5 | [최신 선택 전 값 필터](#example-5) | 정상 |
| 6 | [입력이 없는 장치](#example-6) | 정상 |
| 7 | [복합 partition 키](#example-7) | 정상 |
| 8 | [DATETIME이 아닌 LATEST 축 거부](#example-8) | 오류 확인 |
| 9 | [최신 시각의 중복은 기본 오류](#example-9) | 오류 확인 |

## 1. 모든 장치의 최신 행 {#example-1}

태그마다 가장 늦은 시각의 행 하나씩, 모두 3행이 나옵니다.
alpha는 10초의 5, beta는 12초의 42, gamma는 관측이 하나뿐이라 8초의 18입니다.
값의 크기가 아니라 **시각**으로 고르므로, beta의 42가 가장 큰 값이라서 선택된 것이 아닙니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/latest/01.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/latest/01.json)

```sql
SELECT NAME,VALUE FROM TS13_STATUS  LATEST ON TIME PARTITION BY NAME ORDER BY NAME;
```

결과 **3행**입니다.

| NAME | VALUE |
| --- | --- |
| alpha | 5 |
| beta | 42 |
| gamma | 18 |


## 2. 지정 시간 범위 안의 최신 행 {#example-2}

`TIME<10초` 조건을 걸면 alpha의 10초 행과 beta의 12초 행이 입력에서 빠집니다.
그래서 alpha는 0초의 1, beta는 3초의 30이 최신으로 선택됩니다.
LATEST ON은 WHERE를 통과한 입력에서 계산하므로, 범위를 좁히면
전체 데이터의 최신값이 아니라 **그 범위 안의 최신값**이 나옵니다.
"특정 시점에 각 설비가 어떤 상태였는지" 조회할 때 이 성질을 사용합니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/latest/02.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/latest/02.json)

```sql
SELECT NAME,VALUE FROM TS13_STATUS WHERE TIME<FROM_TIMESTAMP(1798729210000000000) LATEST ON TIME PARTITION BY NAME ORDER BY NAME;
```

결과 **3행**입니다.

| NAME | VALUE |
| --- | --- |
| alpha | 1 |
| beta | 30 |
| gamma | 18 |


## 3. 특정 장치 집합 {#example-3}

`NAME IN (...)`으로 대상 태그만 골라도 각 태그의 최신값은 예제 1과 같습니다.
키 조건은 그룹을 덜어낼 뿐 선택 기준을 바꾸지 않기 때문입니다.
대시보드에서 화면에 보이는 설비만 조회할 때 쓰는 형태입니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/latest/03.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/latest/03.json)

```sql
SELECT NAME,VALUE FROM TS13_STATUS WHERE NAME IN ('alpha','gamma') LATEST ON TIME PARTITION BY NAME ORDER BY NAME;
```

결과 **2행**입니다.

| NAME | VALUE |
| --- | --- |
| alpha | 5 |
| gamma | 18 |


## 4. WHERE로 입력 지역 제한 {#example-4}

`REGION='N'`은 alpha와 gamma만 남깁니다. beta는 REGION이 S여서 그룹째 사라집니다.
시각이 아닌 속성 컬럼으로도 입력을 좁힐 수 있고, 남은 그룹의 최신값은 그대로입니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/latest/04.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/latest/04.json)

```sql
SELECT NAME,VALUE FROM TS13_STATUS WHERE REGION='N' LATEST ON TIME PARTITION BY NAME ORDER BY NAME;
```

결과 **2행**입니다.

| NAME | VALUE |
| --- | --- |
| alpha | 5 |
| gamma | 18 |


## 5. 최신 선택 전 값 필터 {#example-5}

`VALUE<10`은 최신값을 고른 뒤가 아니라 **고르기 전에** 적용됩니다.
조건을 만족하는 행은 alpha의 1과 5뿐이고, 그중 최신인 5가 반환됩니다.
beta(30, 42)와 gamma(18)는 조건을 만족하는 행이 하나도 없어 결과에서 빠집니다.
따라서 어떤 태그의 가장 최근 관측이 조건에 걸리면, 결과에는 그 태그의
조건을 만족하는 더 **오래된** 관측이 최신값처럼 나타날 수 있습니다.
"현재 상태가 비정상인 설비"를 찾는 용도로 이 형태를 쓰지 마십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/latest/05.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/latest/05.json)

```sql
SELECT NAME,VALUE FROM TS13_STATUS WHERE VALUE<10 LATEST ON TIME PARTITION BY NAME ORDER BY NAME;
```

결과 **1행**입니다.

| NAME | VALUE |
| --- | --- |
| alpha | 5 |


## 6. 입력이 없는 장치 {#example-6}

존재하지 않는 태그를 지정하면 0행입니다.
LATEST ON은 입력이 없는 그룹의 행을 만들어 주지 않습니다.
화면에 설비 목록을 고정해 보여 주려면 설비 목록을 담은 테이블을 왼쪽에 두고
JOIN해야 합니다. 결과가 0행인 것과 값이 NULL인 것은 다릅니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/latest/06.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/latest/06.json)

```sql
SELECT NAME,VALUE FROM TS13_STATUS WHERE NAME='missing' LATEST ON TIME PARTITION BY NAME ORDER BY NAME;
```

결과 **0행**입니다.

| NAME | VALUE |
| --- | --- |


## 7. 복합 partition 키 {#example-7}

`PARTITION BY K,REGION`은 두 컬럼의 조합을 그룹으로 봅니다.
(1,N), (2,S), (3,N) 세 그룹에서 각각 최신 행이 나와 3행입니다.
수치 키 K를 앞에, 가변 길이 문자열 키 REGION을 마지막에 두었습니다.
이 순서를 지키지 않으면 같은 그룹이 한 행으로 합쳐지지 않을 수 있습니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/latest/07.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/latest/07.json)

```sql
SELECT K,REGION,VALUE FROM TS13_KEYS TIMESTAMP(TIME) LATEST ON TIME PARTITION BY K,REGION ORDER BY K,REGION;
```

결과 **3행**입니다.

| K | REGION | VALUE |
| --- | --- | --- |
| 1 | N | 5 |
| 2 | S | 42 |
| 3 | N | 18 |


## 8. DATETIME이 아닌 LATEST 축 거부 {#example-8}

`LATEST ON ID`의 ID는 INTEGER이고, `TIMESTAMP(TIME)`으로 선언한 시간축은 TIME입니다.
두 컬럼이 달라서 거부됩니다. 증가하는 정수 컬럼을 시각 대신 쓸 수는 없습니다.
LATEST에 지정하는 컬럼은 선언한 DATETIME 시간축과 같아야 합니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/latest/08.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/latest/08.json)

```sql
SELECT ID FROM TS13_TIES TIMESTAMP(TIME) LATEST ON ID PARTITION BY K;
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2010 - Syntax error: near token (E_TS_TYPE).
```


## 9. 최신 시각의 중복은 기본 오류 {#example-9}

`TS13_TIES`에는 같은 K에 18초 행이 두 개 있습니다.
최신 시각에 후보가 둘이면 어느 쪽이 "마지막"인지 알 수 없으므로,
임의로 하나를 고르지 않고 오류로 알립니다.
[ASOF JOIN의 TIE 예제](/kr/dbms-v2/query/joins/asof/#example-7)처럼 비어 있지 않고 고유한 순서 키로 FIRST 또는 LAST를 지정해 해결하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/latest/09.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/latest/09.json)

```sql
SELECT l.ID FROM TS13_TIES l TIMESTAMP(TIME) WHERE l.TIME<FROM_TIMESTAMP(1798729220000000000) LATEST ON TIME PARTITION BY K;
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

{{< dbms_version_status "changed" "v9.0.0" >}}

```text
[ERR-02391: E_TIE_CONFLICT: LATEST ON found multiple rows with the same key and timestamp. Specify TIE FIRST BY or TIE LAST BY with a unique ordering key.]
```

최신 시각에 여러 행이 있으면 `TIE LAST BY l.SEQ`처럼 순번으로 선택합니다.
[동률 해결 방법](/kr/dbms-v2/troubleshooting/tie-conflict/#resolve)

<details>
<summary>이전 진단 · ERR-02010 / SQLSTATE 42601</summary>

```text
2010 - Syntax error: near token (E_TIE_CONFLICT).
```

[이전 서버와의 호환성](/kr/dbms-v2/troubleshooting/tie-conflict/#compatibility)

</details>
