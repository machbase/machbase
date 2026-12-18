---
type: dbms-v2
title: SUBSAMPLE · 입력에서 표본 선택
weight: 40
toc: true
original: /kr/dbms/time-series-sql/subsample/
description: 차트 점 수를 줄일 때 유지할 행을 고릅니다. 원본 측정값과 집계된 결과 중 어떤 데이터를 입력으로 쓰는지도 확인하세요.
---

{{< dbms_since "v9.0.0" >}}

{{< v2-lab "samples" "LTTB · MINMAX · M4 · UNIFORM · CADENCE · SDT 비교" >}}

모터 진동 그래프에서 점을 줄일 때는 가장 큰 진동을 놓치지 않아야 하는지,
처음부터 끝까지 추세를 보면 되는지 먼저 정하세요. 그래프의 점선은 입력 8행이고
채운 점은 선택한 행입니다. ID 3의 값 7이 가장 크고 ID 4의 −1이 가장 작습니다.

### 같은 여덟 행으로 비교하기

| 그래프의 선택 방식과 설정 | 남는 원본 ID | 그래프에서 확인할 점 |
|---|---|---|
| LTTB, 목표 4 | 0, 3, 4, 7 | 이 입력에서는 양끝과 큰 굴곡이 남음 |
| MINMAX, 목표 4 | 0, 3, 4, 5 | 두 구간의 최소·최대가 남고 마지막 7번은 빠짐 |
| M4, 목표 4 | 0, 3, 4, 7 | 한 구간의 처음·끝과 두 극값을 선택 |
| UNIFORM, 목표 4 | 0, 2, 5, 7 | 행 위치를 고르게 고르므로 두 극값은 모두 빠짐 |
| CADENCE, 행 간격 3 | 0, 3, 6, 7 | 세 행 간격으로 선택하고 마지막 행도 남김 |
| SDT, 허용 편차 4 | 0, 3, 4, 7 | 값의 편차로 고름. 목표 행 수를 지정하지 않음 |

`SUBSAMPLE`은 입력에서 일부 행을 골라 시각과 값을 그대로 보여 줍니다.
[SAMPLE BY](/kr/dbms-v2/query/sample/)로 먼저 평균을 구한 뒤 적용한다면 선택 대상도
그 **평균이 담긴 행**입니다. 원본 최고점의 값과 시각이 필요하면 집계 전 실측에서 선택하세요.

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
| 입력이 충분하고 반환 행 수를 정하고 싶음 | [UNIFORM](/kr/dbms-v2/query/subsample/uniform/) |
| 일정한 행 간격으로 하나씩 선택 | [CADENCE](/kr/dbms-v2/query/subsample/cadence/) |
| 직선 복원 오차 상한으로 압축 설정 | [SDT](/kr/dbms-v2/query/subsample/sdt/#linear-error) |

LTTB, MINMAX, M4는 시각이 NULL이거나 값이 NULL·NaN·무한대인 행을 제외합니다.
UNIFORM과 CADENCE는 값과 무관하게 위치를 셉니다.
[SDT의 기본 동작](/kr/dbms-v2/query/subsample/sdt/#null-처리)은 유효하지 않은 입력을
구간 경계로 유지합니다. 데이터가 끊긴 부분을 어떻게 보여 줄지 먼저 결정하세요.


## 선택과 출력 순서

절 형태는 WHERE, GROUP/SAMPLE/FILL, 윈도 계산 뒤, 최종 ORDER BY/LIMIT 전에 적용합니다.
SAMPLE 뒤의 기준 시각은 완성된 버킷 시각입니다. 선택 시각 컬럼을 SELECT에 직접 포함합니다.
추가 조건으로 선택 여부를 필터링하려면 [윈도 형태](/kr/dbms-v2/query/sampling-advanced/)를 사용합니다.

## 레퍼런스

작성 순서와 인자 제약의 전체 정의는
[SUBSAMPLE 절과 윈도 형태 전체 BNF](/kr/dbms-v2/sql/syntax/subsample-syntax/)에 있습니다.
