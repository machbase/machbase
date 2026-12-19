---
type: dbms
title: LOG를 사용할 때와 다른 테이블의 차이
weight: 10
toc: true
description: 재접속, 경보, 수신 이력처럼 사건마다 한 행을 남기는 LOG의 사용 기준을 살펴봅니다.
nextstep: tables/log/table-structure-schema
aliases:
  - /dbms/log-table-usage/overview-use-criteria/
  - /dbms-9.0/log-table-usage/overview-use-criteria/
---

{{< dbms_since "v8.5.0" >}}

장치에서 “연결 끊김”과 “재접속”을 차례로 보냈습니다. 지난밤에 몇 번이나 끊겼는지 알려면
두 기록을 모두 남겨야 합니다. LOG에서는 **한 사건을 한 행**으로 추가해 나중에 시간과 메시지로 찾습니다.

현재 접속 상태 한 건만 계속 바꾸려면 [VOLATILE](/kr/dbms/tables/volatile/)이나 [LOOKUP](/kr/dbms/tables/lookup/)을,
장치별 온도 이력과 구간 통계가 중심이면 [TAG](/kr/dbms/tables/tag/)를 함께 검토하세요.

<a id="overview-log-characteristics"></a>

<a id="log의-한-행은-발생한-사건-하나입니다"></a>

## LOG 테이블의 특성

애플리케이션 오류, 보안 장비의 차단 기록, 작업 시작과 종료 이력처럼 사건을 하나씩 추가하는
데이터에 LOG가 적합합니다. 사용자 컬럼 외에 `_arrival_time`이 자동으로 생기며,
시간 범위 조건과 메시지 검색을 함께 사용할 수 있습니다.

다음 예제로 이벤트 발생 시각과 입력 시각의 차이를 확인해 보겠습니다.

```sql
CREATE LOG TABLE ch7_overview (
    event_time DATETIME,
    device     VARCHAR(32),
    message    VARCHAR(128)
);

INSERT INTO ch7_overview VALUES (
    TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'),
    'DEV-01', 'connection restored'
);

SELECT _arrival_time, event_time, device, message FROM ch7_overview;

DROP TABLE ch7_overview;
```

빈 실습 테이블에 위 입력을 한 번 실행하면 `DEV-01`의 `connection restored` 한 행이 보입니다.
`event_time`은 2026년 1월 1일 10시로 고정되어 있고 `_arrival_time`은 실행한 서버의 시각에 따라 달라집니다.
도착 시각을 직접 지정하는 방법과 역전 보정 규칙은 [시간 모델](/kr/dbms/tables/log/arrival-time-model/)에서 확인하세요.

<a id="overview-log-use-criteria"></a>

<a id="원본을-쌓고-나중에-찾는-일이-중심이라면"></a>

## 사용 기준

“지난 한 시간의 오류”, “이 IP 주소가 보낸 요청”, “timeout이 들어간 메시지”를 자주 찾고,
저장한 행을 수정할 필요가 없다면 LOG부터 검토하세요.
지속 입력에는 Append API를, 초기 데이터나 파일 묶음에는 적재 도구를 사용할 수 있습니다.

입력 후 수정할 수 없다는 이유만으로 감사 데이터의 위변조 방지가 보장되지는 않습니다.
삭제 권한, 접근 통제, 보존 정책과 백업은 별도로 설계해야 합니다.

실수하기 쉬운 부분은 재전송입니다. 같은 이벤트를 다시 보내면 또 다른 행으로 저장될 수
있습니다. LOG에는 PRIMARY KEY와 UNIQUE 제약이 없으므로 자동 중복 제거를 기대하면 안 됩니다.
원본 이벤트 ID를 보관하고 수집 단계에서 재시도와 중복 처리 정책을 정하세요.

<a id="overview-log-not-use"></a>

<a id="다른-모델이-더-단순한-경우도-있습니다"></a>

## 다른 테이블과의 비교

| 중심 업무 | 먼저 검토할 테이블 | 판단 기준 |
|---|---|---|
| 센서 이름별 측정값과 시계열 집계 | TAG | 이름 및 시간축 조회와 ROLLUP이 중심 |
| 장비 이름과 설치 위치 같은 현재 기준 정보 | LOOKUP | 작은 참조 데이터를 조회와 변경 |
| 주문 상태 변경, 행 삭제, 트랜잭션 처리 | TRANSACTION | 행을 수정하고 거래 단위로 처리 |
| 재시작 후 사라져도 되는 메모리 상태 | VOLATILE | 영구 보관할 원본 로그와 분리 |

LOG는 일반 `UPDATE`와 임의 조건 `DELETE WHERE`를 지원하지 않습니다.
정정 이벤트를 새로 추가하는 설계는 가능하지만, 원본 ID와 정정 사유를 저장하고
조회 시 어떤 정정을 반영할지 애플리케이션에서 정해야 합니다.
수정이 일상적인 업무라면 처음부터 다른 테이블을 사용하는 편이 명확합니다.

<a id="overview-log-design-flow"></a>

<a id="테이블을-만들기-전에-조회할-질문을-정하세요"></a>

## 설계 기준

분석에 필요한 시간이 발생 시각인지 수집 시각인지 먼저 구분합니다.
이어서 장치, 등급, IP처럼 자주 사용하는 조건을 정하세요. 이런 값은 원문에서 매번
잘라내기보다 별도 컬럼으로 두어야 쿼리를 이해하고 관리하기 좋습니다.
보관 기간도 이때 정해 두세요. 입력 경로만 준비하고 삭제를 미루면 디스크 사용량은
계속 증가합니다.

다음 [스키마 설계](/kr/dbms/tables/log/table-structure-schema/)에서는 이 질문을 실제 컬럼으로 옮겨 봅니다.
선택이 애매할 때는 대표 이벤트 몇 건과 자주 사용할 쿼리를 나란히 놓고 비교해 보세요.
