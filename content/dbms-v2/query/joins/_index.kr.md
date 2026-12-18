---
type: dbms-v2
title: 시계열 JOIN 선택
weight: 10
toc: true
original: /kr/dbms/time-series-sql/joins/
description: 같은 21초 경보도 직전 실측, 가장 가까운 실측, 보간값의 결과가 각각 다릅니다.
---

{{< dbms_since "v9.0.0" >}}

{{< v2-lab "join" "하나의 이벤트로 일곱 가지 JOIN 비교" >}}

이벤트를 21초로 두고 방식을 바꾸세요. ASOF는 18초의 324, NEAREST는 22초의 484를 가져옵니다. INTERPOLATE는 값 444를 계산합니다. 실제 SQL과 의미가 다른 값을 서로 대체하지 마세요.

설비 이벤트와 센서 측정은 서로 다른 시각에 기록되므로, 시각이 정확히 일치하는 행은 거의 없습니다.
"알람이 울린 그 순간의 회전수"를 일반 JOIN으로 구하려면 그룹별 최대 시각을 구한 뒤 다시 조인해야 합니다.

시계열 JOIN은 키와 지정한 시각을 기준으로 두 관측을 바로 연결합니다.
필요한 것이 **그 시점의 상태 한 행**인지, **계산한 추정값**인지,
**구간 전체의 통계**인지에 따라 방식을 고릅니다. 아래 '방식 선택' 표에서 시작하십시오.

| 주제 |
|---|
| [ASOF JOIN: 이벤트 시점의 직전 상태](/kr/dbms-v2/query/joins/asof/) |
| [LT JOIN: 같은 시각을 제외한 직전 상태](/kr/dbms-v2/query/joins/lt/) |
| [NEAREST JOIN: 가장 가까운 관측값](/kr/dbms-v2/query/joins/nearest/) |
| [INTERPOLATE JOIN: 실측 사이의 선형 보간](/kr/dbms-v2/query/joins/interpolate/) |
| [WINDOW JOIN: 이벤트 시간창의 집계](/kr/dbms-v2/query/joins/window/) |
| [HORIZON JOIN: 여러 오프셋 시각의 조회](/kr/dbms-v2/query/joins/horizon/) |
| [일반 JOIN과 시계열 JOIN 비교](/kr/dbms-v2/query/joins/ordinary/) |
| [SPLICE JOIN: 양쪽 관측의 변화 시점](/kr/dbms-v2/query/joins/splice/) |

## 공통 실습 데이터

[공통 실습 준비](/kr/dbms-v2/query/#실습-준비)의 setup.sql을 먼저 실행합니다.
TS13_EVENT와 TS13_MOTOR의 NAME은 모두 edu27_main입니다. EVENT의 VALUE는 발생 순서 1~6,
MOTOR의 VALUE는 기준에서 지난 초의 제곱입니다.

| EVENT_S | VALUE |
| --- | --- |
| 10 | 1 |
| 21 | 2 |
| 30 | 3 |
| 41 | 4 |
| 46 | 5 |
| 60 | 6 |

| MOTOR_S | VALUE |
| --- | --- |
| 0 | 0 |
| 4 | 16 |
| 8 | 64 |
| 10 | 100 |
| 12 | 144 |
| 16 | 256 |
| 18 | 324 |
| 22 | 484 |
| 24 | 576 |
| 28 | 784 |
| 30 | 900 |
| 32 | 1024 |
| 36 | 1296 |
| 38 | 1444 |
| 42 | 1764 |
| 44 | 1936 |
| 48 | 2304 |
| 50 | 2500 |


## 입력 시간축

TAG는 BASETIME을 기본으로 사용합니다. LOG와 파생 SELECT는 alias 뒤에 TIMESTAMP(DATETIME컬럼)을
선언합니다. 이름이 TIME인 문자열이나 정수 컬럼을 자동으로 시간축으로 취급하지 않습니다.
원본 관측 ID와 시간 보정 정보를 명시하려면 [SOURCE와 PROVENANCE](/kr/dbms-v2/query/provenance/)를 사용합니다.

## 방식 선택

| 목적 | 방식 | 기준 이벤트당 결과 |
|---|---|---|
| 현재까지 알려진 상태 | ASOF | 오른쪽 한 행 또는 NULL |
| 정확히 같은 시각 제외 | LT | 오른쪽 한 행 또는 NULL |
| 전후 가장 가까운 실측 | NEAREST | 오른쪽 한 행 또는 NULL |
| 실측 사이 추정값 | INTERPOLATE | 보간값 또는 NULL |
| 전후 구간 통계 | WINDOW | 창의 집계 |
| 여러 오프셋의 상태 | HORIZON | 오프셋마다 한 행 |
| 모든 적격 조합 | 일반 JOIN | 조건에 맞는 조합 |
| 어느 쪽이든 변화할 때 상태 | SPLICE | 양쪽 사건 축의 행 |

## 키와 허용 시간

ASOF, LT, NEAREST, INTERPOLATE, WINDOW, HORIZON, SPLICE의 ON은 양쪽 키의 동등 비교를
AND로 연결합니다. 입력의 값 조건은 source 서브쿼리에서 거르고 최종 WHERE는 결과 필터로
사용합니다. NULL 키는 동등 매칭되지 않습니다. SPLICE는 NULL 키와 시각의 원본 사건을
반대쪽 NULL과 함께 보존합니다.

ASOF, LT, NEAREST의 TOLERANCE는 두 관측의 허용 시간차이며 경계를 포함합니다.
`5s`, `200ms`, `1ns` 같은 고정 기간을 사용합니다. 괄호 안의 정수식은 나노초입니다.
시간축의 기본 단위는 나노초이므로 단위 없는 정수를 초로 추측하지 않습니다.

| 시간 조건 | 비교 대상 | 한쪽 관측만 있을 때 |
|---|---|---|
| `NEAREST … TOLERANCE` | 기준 시각과 가장 가까운 관측 사이의 거리 | 허용 범위 안의 실측을 선택 |
| `INTERPOLATE … MAX GAP` | 앞뒤 두 관측 사이의 전체 시간차 | 정확히 일치하는 실측이 없으면 NULL |

[같은 데이터에서 두 방식 비교](/kr/dbms-v2/query/joins/interpolate/#nearest-or-interpolate)

INTERPOLATE JOIN에서 오른쪽 TAG의 시간 조건으로 보간 후보를 제한하는 경우는 [시간 범위 예제](/kr/dbms-v2/query/joins/interpolate/#prefilter)를 확인하세요.

ASOF, NEAREST, INTERPOLATE는 왼쪽 기준 시각마다 직전 또는 일치하는 실측, 가장 가까운 실측, 보간값 또는 일치하는 실측을 각각 구합니다.
[SPLICE](/kr/dbms-v2/query/joins/splice/#single-key)는 오른쪽에서만 관측이 발생한 시각도 포함하고 각 측의 실측값과 원래 시각을 유지합니다.

공장마다 장비 번호가 반복되면 공장과 장비를 모두 키로 사용합니다. INTERPOLATE JOIN에서는 서로 다른 폭이나 부호의 정수 컬럼도 직접 비교할 수 있습니다.
[공장과 장비를 함께 구분하기](/kr/dbms-v2/query/joins/interpolate/#factory-device)

한 시각에 대표 관측을 정할 수 없으면 `ERR-02391`이 발생합니다. `TIE ERROR`로 중복을 검출하거나 `TIE FIRST BY` 또는 `TIE LAST BY`에
NULL이 없는 고유한 순서 키를 지정하세요. 순번까지 중복되면 ID를 보조 키로 추가합니다.
[동률 해결 방법](/kr/dbms-v2/troubleshooting/tie-conflict/#tie-policies)

## READ 입력과 저장 테이블 결합

READ의 DATETIME 컬럼을 `TIMESTAMP(컬럼)`으로 지정하고 장치와 세션 키를 ON에 넣습니다.
동일 시각의 후보에는 논리 순서 키로 TIE 정책을 지정합니다.
[파일 관측과 저장 테이블 JOIN 실습](/kr/dbms-v2/files/read/analysis-load/#read-storage-join)을 참고하십시오.

## 레퍼런스

작성 순서와 인자 제약의 전체 정의는
[시계열 JOIN, TIMESTAMP, TIE 전체 BNF](/kr/dbms-v2/sql/syntax/time-series-join-syntax/)에 있습니다.
