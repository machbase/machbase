---
type: dbms-v2
title: SUBSAMPLE · 원본에서 표본 선택
weight: 40
toc: true
original: /kr/dbms/time-series-sql/subsample/
description: 목표 행 수를 바꾸며 같은 신호에서 어떤 실측이 남는지 비교합니다. 집계와 달리 선택된 점은 원본 데이터입니다.
---

{{< dbms_since "v9.0.0" >}}

{{< v2-lab "samples" "LTTB · MINMAX · M4 · UNIFORM · CADENCE · SDT 비교" >}}

원본의 ID 3이 최댓값 7이고 ID 4는 최솟값 −1입니다. 네 점만 선택할 때 두 극값과 마지막 점이 남는지 살펴보세요. 선택 기준에 따라 목표 수보다 적은 행이 나올 수 있습니다.

차트 한 장에 찍을 수 있는 점은 화면 가로 픽셀 수만큼입니다.
수십만 행을 그대로 보내면 네트워크와 브라우저만 느려지고 그림은 같습니다.
SUBSAMPLE은 그중 **남길 관측을 골라** 출력 행 수를 줄입니다.

[SAMPLE BY](/kr/dbms-v2/query/sample/)와의 차이가 중요합니다.
SAMPLE BY는 구간의 값을 **평균해 새 값을 만들고**, SUBSAMPLE은 **원래 관측을 그대로 고릅니다**.
그래서 결과의 시각과 값은 테이블에 저장된 값과 같고, 보간값이 섞이지 않습니다.
이상값의 원본 행을 되짚어야 하는 탐색에는 SUBSAMPLE이 맞습니다.

[공통 실습 준비](/kr/dbms-v2/query/#실습-준비)의 TS13_SUB는 1초 간격 8행입니다.

| ID / 지난 초 | V |
| --- | --- |
| 0 | 0 |
| 1 | 4 |
| 2 | 2 |
| 3 | 7 |
| 4 | -1 |
| 5 | 5 |
| 6 | 1 |
| 7 | 3 |


| 절 | 무엇을 남기는가 | 값을 보는가 |
|---|---|---|
| [LTTB](/kr/dbms-v2/query/subsample/lttb/) | 선이 크게 꺾이는 지점을 골라 곡선의 모양을 유지합니다 | O |
| [MINMAX](/kr/dbms-v2/query/subsample/minmax/) | 구간마다 최솟값과 최댓값만 남겨 위아래 폭을 유지합니다 | O |
| [M4](/kr/dbms-v2/query/subsample/m4/) | 구간의 첫·끝·최소·최대를 후보로 고르고 목표 개수까지 반환합니다 | O |
| [UNIFORM](/kr/dbms-v2/query/subsample/uniform/) | 값과 무관하게 행 위치를 고르게 골라 지정한 개수만 남깁니다 | X |
| [CADENCE](/kr/dbms-v2/query/subsample/cadence/) | n행마다 한 행씩 고정 간격으로 솎아냅니다 | X |
| [SDT](/kr/dbms-v2/query/subsample/sdt/) | 기울기의 허용 범위로 압축합니다. 직선 복원 오차는 최대 `2 × compdev`입니다 | O |

## 어느 것을 고를까

| 상황 | 선택 |
|---|---|
| 차트 선의 모양을 최대한 살려야 함 | [LTTB](/kr/dbms-v2/query/subsample/lttb/) |
| 구간의 양끝과 극값을 후보로 사용 | [M4](/kr/dbms-v2/query/subsample/m4/#target-cap) |
| 진동 신호의 위아래 폭만 필요함 | [MINMAX](/kr/dbms-v2/query/subsample/minmax/) |
| 반환 행 수를 정확히 정해야 함 | [UNIFORM](/kr/dbms-v2/query/subsample/uniform/) |
| 원본을 일정 비율로 표본 추출 | [CADENCE](/kr/dbms-v2/query/subsample/cadence/) |
| 직선 복원 오차 상한으로 압축 설정 | [SDT](/kr/dbms-v2/query/subsample/sdt/#linear-error) |

값을 보는 알고리즘은 NULL과 NaN 값 행을 후보에서 제외하고,
값을 보지 않는 UNIFORM과 CADENCE는 값과 무관하게 행을 셉니다.


## 선택과 출력 순서

절 형태는 WHERE, GROUP/SAMPLE/FILL, 윈도 계산 뒤, 최종 ORDER BY/LIMIT 전에 적용합니다.
SAMPLE 뒤의 기준 시각은 완성된 버킷 시각입니다. 선택 시각 컬럼을 SELECT에 직접 포함합니다.
추가 조건으로 선택 여부를 필터링하려면 [윈도 형태](/kr/dbms-v2/query/sampling-advanced/)를 사용합니다.

## 레퍼런스

작성 순서와 인자 제약의 전체 정의는
[SUBSAMPLE 절과 윈도 형태 전체 BNF](/kr/dbms-v2/sql/syntax/subsample-syntax/)에 있습니다.
