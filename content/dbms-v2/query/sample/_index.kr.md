---
type: dbms-v2
title: SAMPLE BY와 FILL
weight: 30
toc: true
original: /kr/dbms/time-series-sql/sample/
description: 관측을 시간 구간으로 나누어 건수와 평균을 계산합니다. 입력이 없는 구간에 무엇을 표시할지도 정합니다.
---

{{< dbms_since "v9.0.0" >}}

{{< v2-lab "buckets" "같은 18건의 관측을 다른 시간 간격으로 집계" >}}

시간 간격을 바꾸면 구간의 수와 평균이 달라집니다. 관측이 없는 시간을 0으로 기록할지, NULL로 둘지, [빈 구간을 채울지](/kr/dbms-v2/query/sample/fill/)는 측정 의미에 따라 정합니다.

1초에 한 번 쌓인 값을 1년치 그대로 조회하면 수천만 행이 됩니다.
SAMPLE BY는 시간축을 일정한 구간으로 묶어 "분당 평균", "시간당 최대"처럼 줄입니다.

여기에 두 가지 문제가 따라옵니다.
측정이 끊긴 구간은 결과에서 **행째로 빠져** 데이터가 없었다는 사실조차 보이지 않고,
"하루"의 시작이 어느 시간대 자정인지에 따라 집계 결과가 달라집니다.
FILL이 첫 번째를, ALIGN TO가 두 번째를 다룹니다.

먼저 14.3.1에서 집계 결과를 확인한 다음, 결측 정책과 입력 범위, 버킷 원점을 차례로 조정하십시오.

| 절 | 주제 |
|---|---|
| [시간 구간별 집계](/kr/dbms-v2/query/sample/basic/) | 간격, 집계, 시리즈 |
| [FILL 정책 비교](/kr/dbms-v2/query/sample/fill/) | 이전값, 선형, 상수, NULL 비교 |
| [LINEAR와 MAX GAP](/kr/dbms-v2/query/sample/linear-gap/) | 보간 한계와 실측 NULL |
| [입력 범위와 출력 범위](/kr/dbms-v2/query/sample/bounds/) | 원본 WHERE와 출력 FROM/TO |
| [ALIGN TO와 시간대](/kr/dbms-v2/query/sample/alignment/) | 정렬, 시간대, DST |
| [태그 집합의 특정 시각 조회](/kr/dbms-v2/query/sample/tag-targets/) | 메타데이터 태그 집합의 목표 시각 |


## 공통 데이터와 처리 순서

[공통 실습 준비](/kr/dbms-v2/query/#실습-준비)를 실행합니다. TS13_FILL의 관측은 다음과 같습니다.

| NAME | 지난 초 | VALUE |
|---|---|---|
| A | 0 | 20 |
| A | 2 | 24 |
| A | 5 | 30 |
| B | 1 | 10 |
| B | 4 | 16 |

결과는 **입력 WHERE → 시리즈별 버킷 집계 → FILL → 윈도 계산 → 최종 정렬** 순서로 읽습니다.
이 순서가 중요한 이유는, WHERE가 걸러낸 관측은 FILL이 다시 읽지 못하기 때문입니다([14.3.4](/kr/dbms-v2/query/sample/bounds/)).
PREV와 LINEAR의 기간은 각 FILL 정책 안에 명시하며 별도의 기능 활성화 설정은 필요하지 않습니다.

## 레퍼런스

작성 순서와 인자 제약의 전체 정의는
[SAMPLE, FILL, ALIGN, EXPECT KEYS 전체 BNF](/kr/dbms-v2/sql/syntax/sample-fill-syntax/)에 있습니다.
