---
type: dbms
title: "SDT · 허용 편차에 따라 점 줄이기"
weight: 60
toc: true
description: 허용 편차를 조절해 변화가 크지 않은 구간을 압축합니다. 결과 행 수는 입력 신호에 따라 달라집니다.
aliases:
  - /dbms/time-series-sql/subsample/sdt/
  - /dbms-9.0/time-series-sql/subsample/sdt/
---

{{< dbms_since "v9.0.0" >}}

{{< dbms-lab "samples" "원본 8행에서 SDT로 선택한 점" "sdt" >}}

점선은 원본, 실선은 선택된 관측의 연결입니다. 위 그래프와 [예제 1](#example-1)은
[공통 실습 자료](/kr/dbms/query/#실습-준비)의 `TS13_SUB`를 사용합니다.
온도 예제는 `TS13_SDT`, 직선 예제는 `TS13_LINE`을 사용합니다. 세 테이블은 모두 `setup.sql`에 있습니다.

SDT(Swinging Door Trending)는 값이 완만하게 변하는 구간에서 중간 관측을 줄입니다. `compdev`로 압축할 때의 허용 편차를 지정합니다. 남는 행 수는
신호에 따라 달라집니다.

| 위 그래프의 허용 편차 | 남는 ID | 행 수 |
|---:|---|---:|
| 0 | 0~7 전체 | 8 |
| 3 | 0, 3, 4, 5, 7 | 5 |
| 4 | 0, 3, 4, 7 | 4 |
| 5 | 0, 7 | 2 |

편차 5에서는 최고점과 최저점도 빠집니다. 경보가 발생한 정확한 값과 시각을 확인할 때는
선택하기 전의 원본을 함께 살펴보세요.

**양의 편차를 사용하면 보존한 두 점을 직선으로 이었을 때 원래 관측 시각에서의 복원 오차는 최대 `2 × compdev`입니다.** 예를 들어 온도를 0.5°C 이내의 오차로
복원하려면 `compdev`를 0.25 이하로 설정합니다.

## 허용 편차 compdev

`compdev`는 **값과 같은 단위**로 쓰는 허용 편차입니다.
온도를 섭씨로 저장했다면 `0.5`는 0.5도를 뜻합니다. 비율이 아닙니다.

- `compdev`를 늘리면 더 많은 행을 생략할 수 있지만 복원 오차의 상한도 커집니다.
- `0`으로 두면 직선 위에 정확히 놓인 관측만 버립니다(예제 3).
  관측마다 기울기가 바뀌는 신호에서는 모든 행이 남을 수 있습니다([예제 1](#example-1), [예제 6](#example-6)).

`compdev`는 상수여야 하며 바인드 파라미터를 받지 않습니다.

### 복원 오차 직접 계산하기 {#linear-error}

1초 간격의 세 점에 `compdev=1`을 적용합니다. 별도 실습 테이블을 사용하므로 같은 이름이 있으면 예제 전체에서 이름을 바꾸세요.

```sql
CREATE LOG TABLE DOC_SDT (id INTEGER, tm DATETIME, v DOUBLE);
INSERT INTO DOC_SDT VALUES (0, FROM_TIMESTAMP(0), 0);
INSERT INTO DOC_SDT VALUES (1, FROM_TIMESTAMP(1000000000), 0);
INSERT INTO DOC_SDT VALUES (2, FROM_TIMESTAMP(2000000000), 2.5);
SELECT id, tm, v FROM DOC_SDT TIMESTAMP(tm) SUBSAMPLE SDT(v, 1) ORDER BY tm;
```

| ID | 원본 | 보존 | 직선 복원값 | 절대 오차 |
|---|---:|:---:|---:|---:|
| 0 | 0 | ✓ | 0 | 0 |
| 1 | 0 | — | 1.25 | 1.25 |
| 2 | 2.5 | ✓ | 2.5 | 0 |

조회에는 ID 0과 2만 남습니다. 압축할 때는 각 관측의 허용 범위를 통과하는 기울기가 있는지 확인합니다.
복원할 때는 남은 두 점을 잇습니다. 중간값은 `(0 + 2.5) ÷ 2 = 1.25`이므로
오차 1.25가 지정한 편차 1보다 크지만 상한 2 이내입니다.
확인이 끝나면 이번 예제에서 만든 테이블만 정리합니다.

```sql
DROP TABLE DOC_SDT;
```

## NULL 처리

센서가 잠시 응답하지 않아 값이 없는 지점이 있다면 그 구간을 선으로 이어도 되는지 먼저 판단하세요.
구간을 끊어 그려야 할 때는 기본값을 유지하고, 차트에서도 해당 지점을 결측으로 표시합니다.

| 지정 | 동작 |
|---|---|
| `RESPECT NULLS` (기본) | 무효 입력을 구간 경계로 남깁니다. 끊긴 지점이 결과에 드러납니다. |
| `IGNORE NULLS` | 무효 입력을 건너뛰고 앞뒤를 하나의 구간으로 잇습니다. |

## 인자와 제약

| 항목 | 내용 |
|---|---|
| `value` | 크기를 비교할 수치 식입니다. DECIMAL 인자는 지원하지 않습니다. |
| `compdev` | 유한한 0 이상의 수치 상수입니다. |
| 유지 대상 | 선택된 행의 DECIMAL, ARRAY, 문자열 payload 컬럼은 그대로 유지합니다. |

같은 수준의 JOIN, GROUP BY, SAMPLE BY, DISTINCT와 함께 쓰려면
입력을 파생 조회로 먼저 구성하십시오.
작성 순서와 인자 제약의 전체 정의는
[SUBSAMPLE 절과 윈도 형태 전체 BNF](/kr/dbms/sql/syntax/subsample-syntax/)에 있습니다.

절 형태를 쓸 때는 지정한 시각 컬럼을 SELECT 목록에 직접 포함해야 합니다(예제 5).
아래 SQL의 TIME_NS는 표시 시간대에 영향받지 않는 원본 시각을 확인하려고 넣은 컬럼입니다.

![원본 신호와 SDT 선택점 비교](/assets/dbms-9.0/time-series-sql/plots/sdt.svg)

회색 선은 원본, 색 점은 선택 관측입니다. SDT 그림은 편차 0의 굴곡 신호입니다.

[공통 준비와 정리](/kr/dbms/query/#실습-준비)를 먼저 확인합니다. 아래 SQL은 setup.sql 이후 실행합니다.

## 예제 선택

| 번호 | 목적 | 실행 |
| --- | --- | --- |
| 1 | [굴곡 신호의 편차 0](#example-1) | 정상 |
| 2 | [온도 허용 편차 0.5](#example-2) | 정상 |
| 3 | [편차 0이어도 직선은 양끝만 보존](#example-3) | 정상 |
| 4 | [유효하지 않은 알고리즘 인자](#example-4) | 오류 확인 |
| 5 | [선택 시각을 출력하지 않은 절 형태](#example-5) | 오류 확인 |
| 6 | [같은 온도 입력의 허용 편차 0](#example-6) | 정상 |

## 1. 굴곡 신호의 편차 0 {#example-1}

값이 0, 4, 2, 7, -1, 5, 1, 3으로 매 지점 방향이 바뀌는 지그재그 신호입니다.
허용 편차가 0이면 직선으로 대신할 수 있는 관측이 하나도 없어 8행이 모두 남습니다.
SDT는 변동이 심한 신호에서는 거의 줄여 주지 않습니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/subsample/sdt/01.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/subsample/sdt/01.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE sdt(V,0) ORDER BY TIME;
```

결과 **8행**입니다.

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 1 | 2027-01-01 00:00:01 | 4 | 1798729201000000000 |
| 2 | 2027-01-01 00:00:02 | 2 | 1798729202000000000 |
| 3 | 2027-01-01 00:00:03 | 7 | 1798729203000000000 |
| 4 | 2027-01-01 00:00:04 | -1 | 1798729204000000000 |
| 5 | 2027-01-01 00:00:05 | 5 | 1798729205000000000 |
| 6 | 2027-01-01 00:00:06 | 1 | 1798729206000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |


## 2. 온도 허용 편차 0.5 {#example-2}

온도 20, 21, 22.25, 23, 24, 30 중 3행만 남았습니다.
20에서 24까지는 거의 일정한 기울기로 오르므로, 중간 관측 세 개(21, 22.25, 23)는
0과 4를 이은 직선으로 0.5도 이내에서 되살릴 수 있어 버려집니다.
반면 24에서 30으로 뛰는 변화는 0.5도로 설명할 수 없어 ID 5가 남습니다.
완만한 상승은 압축하고 급상승은 보존하는 것이 SDT의 목적입니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/subsample/sdt/02.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/subsample/sdt/02.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SDT TIMESTAMP(TIME) SUBSAMPLE sdt(V,0.5) ORDER BY TIME;
```

결과 **3행**입니다.

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 20 | 1798729200000000000 |
| 4 | 2027-01-01 00:00:04 | 24 | 1798729204000000000 |
| 5 | 2027-01-01 00:00:05 | 30 | 1798729205000000000 |


## 3. 편차 0이어도 직선은 양끝만 보존 {#example-3}

값이 20, 21, 22, 23, 24, 25로 정확히 1씩 오르는 완전한 직선입니다.
중간 관측이 모두 양끝을 이은 직선 위에 정확히 놓이므로,
허용 편차가 0이어도 양끝 2행만 남습니다.
예제 1과 비교하면 같은 편차 0에서도 데이터 모양에 따라 결과가 전혀 달라집니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/subsample/sdt/03.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/subsample/sdt/03.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_LINE TIMESTAMP(TIME) SUBSAMPLE sdt(V,0) ORDER BY TIME;
```

결과 **2행**입니다.

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 20 | 1798729200000000000 |
| 5 | 2027-01-01 00:00:05 | 25 | 1798729205000000000 |


## 4. 유효하지 않은 알고리즘 인자 {#example-4}

허용 편차는 0 이상이어야 합니다. 음수 편차는 뜻을 정의할 수 없어 거부합니다.
무한대나 NaN도 쓸 수 없습니다.
알고리즘별 하한은 SDT의 편차가 유한한 0 이상,
LTTB와 MINMAX, M4, UNIFORM의 `target`이 2, CADENCE의 `stride`가 1입니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/subsample/sdt/04.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/subsample/sdt/04.json)

```sql
SELECT ID,TIME,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE sdt(V,-1);
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2010 - Syntax error: near token (E_SUBSAMPLE_COMPDEV).
```


## 5. 선택 시각을 출력하지 않은 절 형태 {#example-5}

`TIMESTAMP()`로 지정한 시각 컬럼이 SELECT 목록에 없어 거부됩니다.
어떤 시점이 선택됐는지 결과에서 확인할 수 없기 때문입니다.
예제 2처럼 `TIME`을 SELECT에 포함하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/subsample/sdt/05.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/subsample/sdt/05.json)

```sql
SELECT ID,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE sdt(V,0.5);
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```


## 6. 같은 온도 입력의 허용 편차 0 {#example-6}

예제 2와 같은 온도 입력에 편차만 0으로 바꾸면 6행이 모두 남습니다.
22.25가 20과 23을 이은 직선에서 조금 벗어나 있어, 편차 0에서는 버릴 수 없기 때문입니다.
같은 데이터가 편차 0.5에서는 3행, 편차 0에서는 6행이 됩니다.
`compdev`를 정할 때는 이렇게 두 값을 비교해 실제 압축률을 확인하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/subsample/sdt/06.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/subsample/sdt/06.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SDT TIMESTAMP(TIME) SUBSAMPLE sdt(V,0) ORDER BY TIME;
```

결과 **6행**입니다.

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 20 | 1798729200000000000 |
| 1 | 2027-01-01 00:00:01 | 21 | 1798729201000000000 |
| 2 | 2027-01-01 00:00:02 | 22.25 | 1798729202000000000 |
| 3 | 2027-01-01 00:00:03 | 23 | 1798729203000000000 |
| 4 | 2027-01-01 00:00:04 | 24 | 1798729204000000000 |
| 5 | 2027-01-01 00:00:05 | 30 | 1798729205000000000 |
