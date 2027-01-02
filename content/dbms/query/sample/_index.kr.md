---
type: dbms
title: SAMPLE BY와 FILL
weight: 30
toc: true
description: 관측을 시간 구간으로 나누어 건수와 평균을 계산합니다. 입력이 없는 구간에 무엇을 표시할지도 정합니다.
aliases:
  - /dbms/time-series-sql/sample/
  - /dbms-9.0/time-series-sql/sample/
---

{{< dbms_since "v9.0.0" >}}

`SAMPLE BY`는 일정한 시간 간격으로 관측을 묶어 구간마다 한 번씩 집계합니다. `FILL`은 관측이 비어 있는
구간을 결과에서 어떻게 표현할지 정합니다. 예를 들어 전력량이 실제로 0인 분과 계량기가 값을 보내지 않은 분을 구분해야
한다면 빈 구간을 0으로 채우기 전에 그 의미를 확인하세요.

{{< dbms-lab "buckets" "같은 18건의 관측을 다른 시간 간격으로 집계" >}}

위 그래프는 `TS13_MOTOR`의 실측 18건을 시간 구간별로 묶습니다.
한 구간을 **버킷**이라고 합니다. 예를 들어 5초 간격의 첫 버킷은 0초 이상 5초 미만입니다.
0초의 0과 4초의 16이 들어가 평균은 8입니다.

| 그래프의 시간 간격 | 관측이 있는 구간 수 | 첫 구간에 들어간 실측 시각 | 첫 구간 평균 |
|---|---:|---|---:|
| 1초 | 18 | 0초 | 0 |
| 2초 | 18 | 0초 | 0 |
| 5초 | 11 | 0초, 4초 | 8 |
| 10초 | 6 | 0초, 4초, 8초 | 약 26.67 |

`SAMPLE BY`는 관측이 있는 구간마다 통계를 계산합니다. 빈 구간을 보이게 하려면
[FILL](/kr/dbms/query/sample/fill/)을, 어느 시각부터 구간을 나눌지 정하려면
[ALIGN TO](/kr/dbms/query/sample/alignment/)를 사용합니다.
구간의 대표 통계 대신 실제 측정한 일부 점을 그대로 남기려면 [SUBSAMPLE](/kr/dbms/query/subsample/)을 확인하세요.

| 절 | 주제 |
|---|---|
| [시간 구간별 집계](/kr/dbms/query/sample/basic/) | 간격, 집계, 시리즈 |
| [FILL 정책 비교](/kr/dbms/query/sample/fill/) | 이전값, 선형, 상수, NULL 비교 |
| [LINEAR와 MAX GAP](/kr/dbms/query/sample/linear-gap/) | 보간 한계와 실측 NULL |
| [입력 범위와 출력 범위](/kr/dbms/query/sample/bounds/) | 원본 WHERE와 출력 FROM/TO |
| [ALIGN TO와 시간대](/kr/dbms/query/sample/alignment/) | 정렬, 시간대, DST |
| [태그 집합의 특정 시각 조회](/kr/dbms/query/sample/tag-targets/) | 메타데이터 태그 집합의 목표 시각 |


## 공통 데이터와 처리 순서

[공통 실습 준비](/kr/dbms/query/#실습-준비)에서 두 테이블을 모두 만듭니다.
위 그래프는 모터 관측 18건을 사용합니다. 아래 [기본 집계](/kr/dbms/query/sample/basic/)와
빈 구간 채우기 예제는 결과를 손으로 계산하기 쉽도록 `TS13_FILL`의 다섯 행을 사용합니다.

| NAME | 지난 초 | VALUE |
|---|---|---|
| A | 0 | 20 |
| A | 2 | 24 |
| A | 5 | 30 |
| B | 1 | 10 |
| B | 4 | 16 |

{{< dbms-path "집계 결과를 읽는 순서" "WHERE로 원본 제한" "장치별 버킷 집계" "FILL로 빈 구간 처리" "윈도 계산" "최종 정렬" >}}

`WHERE`에서 미리 제외한 관측은 `FILL`의 근거로 쓸 수 없습니다.
[입력 범위와 출력 범위](/kr/dbms/query/sample/bounds/#example-3)를 따로 정하세요.
PREV와 LINEAR의 기간은 각 FILL 정책 안에 명시하며 별도의 기능 활성화 설정은 필요하지 않습니다.

## 레퍼런스

작성 순서와 인자 제약의 전체 정의는
[SAMPLE, FILL, ALIGN, EXPECT KEYS 전체 BNF](/kr/dbms/sql/syntax/sample-fill-syntax/)에 있습니다.
