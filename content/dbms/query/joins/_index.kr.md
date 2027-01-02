---
type: dbms
title: 시계열 JOIN 선택
weight: 10
toc: true
description: 같은 21초 경보도 직전 실측, 가장 가까운 실측, 보간값의 결과가 각각 다릅니다.
aliases:
  - /dbms/time-series-sql/joins/
  - /dbms-9.0/time-series-sql/joins/
---

{{< dbms_since "v9.0.0" >}}

**시계열 JOIN**은 두 데이터 집합에서 시각의 관계를 기준으로 행을 연결합니다. 경보 시각과 센서의 측정 시각은
정확히 일치하지 않을 수 있습니다. 이때 경보 직전의 실측값이 필요한지, 앞뒤에서 가장 가까운 값이 필요한지, 그 순간의
추정값이 필요한지에 따라 연결 규칙을 선택합니다.

{{< dbms-lab "join" "하나의 이벤트로 일곱 가지 JOIN 비교" >}}

경보 2번이 발생한 **21초**를 선택하고 조인 방식을 바꿔 보세요.
관측은 직전 18초에 324, 직후 22초에 484입니다. 무엇을 확인하려는지에 따라
다음처럼 다른 결과가 모두 맞을 수 있습니다.

| 21초에 묻는 질문 | 방식 | 이 실습의 결과 |
|---|---|---|
| 이 시각까지의 마지막 실측은? | [ASOF](/kr/dbms/query/joins/asof/) | 18초의 324 |
| 같은 시각의 기록을 빼면? | [LT](/kr/dbms/query/joins/lt/) | 18초의 324. 10초에서 비교하면 ASOF와 달라짐 |
| 시간차가 가장 작은 실측은? | [NEAREST](/kr/dbms/query/joins/nearest/) | 1초 뒤인 22초의 484 |
| 두 값 사이를 직선으로 이으면? | [INTERPOLATE](/kr/dbms/query/joins/interpolate/) | 18~22초 사이의 추정값 444 |
| 직전 60초의 평균은? | [WINDOW](/kr/dbms/query/joins/window/) | 7건, 약 129.143 |
| 1분 전, 현재, 1분 후의 상태는? | [HORIZON](/kr/dbms/query/joins/horizon/) | 각 시각까지 확인되는 마지막 값 NULL, 324, 2500 |
| 다음 경보까지 어떤 측정이 있었나? | [SPLICE](/kr/dbms/query/joins/splice/) | 시작 상태 324와 새 관측 484, 576, 784 |
| 시각이 정확히 일치하는 모든 쌍은? | [일반 JOIN](/kr/dbms/query/joins/ordinary/) | 이름과 시각이 같은 행만 연결하면 21초에는 짝이 없음 |

조인을 바꾸기 전에 **시간축의 의미**를 맞추세요. 한쪽은 장비의 측정 시각, 다른 쪽은
서버 도착 시각이라면 통신 지연만큼 간격이 달라집니다. 합치기 전에 단위, 시간대와
장비 시계가 같은 기준을 쓰는지 확인합니다.

## 공통 실습 데이터

[공통 실습 준비](/kr/dbms/query/#실습-준비)의 setup.sql을 먼저 실행합니다.
`TS13_EVENT`와 `TS13_MOTOR`의 `NAME`은 모두 `edu27_main`입니다.
두 표의 초는 2027년 1월 1일 00시 00분 00초(+09:00)부터 센 값입니다.
EVENT의 VALUE는 발생 순서 1~6, MOTOR의 VALUE는 지난 초의 제곱으로 만든 연습용 수치입니다.
원본 ID와 시각은 다릅니다. 예를 들어 2번 경보는 21초, 모터 107번은 18초입니다.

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

TAG는 BASETIME을 기본으로 사용합니다. LOG와 파생 SELECT는 별칭 뒤에
`TIMESTAMP(시각열)`을 선언합니다. 예를 들어 `TS13_TIES r TIMESTAMP(TIME)`에서
`r`은 입력 별칭, `TIME`은 DATETIME 열입니다. 이름이 TIME인 문자열이나 정수 컬럼을 자동으로 시간축으로 취급하지 않습니다.
원본 관측 ID와 시간 보정 정보를 명시하려면 [SOURCE와 PROVENANCE](/kr/dbms/query/provenance/)를 사용합니다.

## 방식 선택

| 목적 | 방식 | 기준 이벤트당 결과 |
|---|---|---|
| 현재까지 알려진 상태 | ASOF | 오른쪽 한 행 또는 NULL |
| 정확히 같은 시각 제외 | LT | 오른쪽 한 행 또는 NULL |
| 전후 가장 가까운 실측 | NEAREST | 오른쪽 한 행 또는 NULL |
| 실측 사이 추정값 | INTERPOLATE | 같은 시각의 실측, 보간값 또는 NULL |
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

[같은 데이터에서 두 방식 비교](/kr/dbms/query/joins/interpolate/#nearest-or-interpolate)

INTERPOLATE JOIN에서 오른쪽 TAG의 시간 조건으로 보간 후보를 제한하는 경우는 [시간 범위 예제](/kr/dbms/query/joins/interpolate/#prefilter)를 확인하세요.

ASOF, NEAREST, INTERPOLATE는 왼쪽 기준 시각마다 직전 또는 일치하는 실측, 가장 가까운 실측, 보간값 또는 일치하는 실측을 각각 구합니다.
[SPLICE](/kr/dbms/query/joins/splice/#single-key)는 오른쪽에서만 관측이 발생한 시각도 포함하고 각 측의 실측값과 원래 시각을 유지합니다.

공장마다 장비 번호가 반복되면 공장과 장비를 모두 키로 사용합니다. INTERPOLATE JOIN에서는 서로 다른 폭이나 부호의 정수 컬럼도 직접 비교할 수 있습니다.
[공장과 장비를 함께 구분하기](/kr/dbms/query/joins/interpolate/#factory-device)

`ASOF`, `LT`, `NEAREST`처럼 선택한 시각에서 한 행을 정해야 하는데 후보가 여럿이라면
`ERR-02391`이 발생할 수 있습니다. `TIE ERROR`로 중복을 검출하거나
`TIE FIRST BY` 또는 `TIE LAST BY`에 NULL 없는 고유한 순서 키를 지정합니다.
순번이 중복되면 ID를 보조 키로 추가하세요.

[WINDOW의 창 안](/kr/dbms/query/joins/window/)에서는 같은 시각의 여러 관측도 모두 집계합니다.
[SPLICE의 동률 정책](/kr/dbms/query/joins/splice/#splice-tie)은 양쪽에 따로 지정합니다.
[동률 해결 방법](/kr/dbms/troubleshooting/tie-conflict/#tie-policies)

## READ 입력과 저장 테이블 결합

READ의 DATETIME 컬럼을 `TIMESTAMP(컬럼)`으로 지정하고 장치와 세션 키를 ON에 넣습니다.
동일 시각의 후보에는 논리 순서 키로 TIE 정책을 지정합니다.
[파일 관측과 저장 테이블 JOIN 실습](/kr/dbms/files/read/analysis-load/#read-storage-join)을 참고하십시오.

## 레퍼런스

작성 순서와 인자 제약의 전체 정의는
[시계열 JOIN, TIMESTAMP, TIE 전체 BNF](/kr/dbms/sql/syntax/time-series-join-syntax/)에 있습니다.
