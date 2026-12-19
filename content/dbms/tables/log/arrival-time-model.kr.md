---
type: dbms
title: LOG 발생 시각과 _arrival_time
weight: 100
toc: true
description: 어제의 사건이 오늘 도착한 경우를 조회하고 시간을 거꾸로 입력했을 때 거부되거나 보정되는 조건을 확인합니다.
nextstep: tables/log/query-analysis
aliases:
  - /dbms/log-table-usage/arrival-time-model/
  - /dbms-9.0/log-table-usage/arrival-time-model/
---

{{< dbms_since "v8.5.0" >}}

1월 1일 밤 11시의 경보가 통신 회복 후 1월 2일 오전 10시 1분에 도착했습니다.
어느 날짜의 로그로 조회해야 할까요? 장애 발생 보고에는 **1월 1일**, 수집 확인에는 **1월 2일**을 사용합니다.

| 확인 목적 | 예제에서 사용할 값 |
|---|---|
| 현장에서 1일에 발생한 사건 | 사용자 컬럼 `event_time`을 기준으로 1일 0시 이상, 2일 0시 미만 |
| 2일 오전 10시부터 10시 1분까지 수집한 로그 | `DURATION`으로 `_arrival_time`의 양 끝 시각을 포함 |
| 정리 작업이 적용되는 범위 | [보관 정책](/kr/dbms/tables/log/operations-lifecycle/)과 `_arrival_time` 확인 |

<a id="time-model-arrival-time"></a>

<a id="두-시각은-서로-다른-질문에-답합니다"></a>

## 발생 시각과 도착 시각

`event_time` 같은 사용자 DATETIME 컬럼은 “사건이 언제 발생했는가?”에 답합니다.
자동 생성되는 `_arrival_time`은 LOG의 시간 범위 접근과 보존형 삭제 기준입니다.
값을 생략하면 서버 시각을 사용하지만, 명시 입력과 역전 보정도 있으므로
항상 실제 네트워크 수신 시각이라고 단정해서는 안 됩니다.

DATETIME은 나노초 단위 값을 표현합니다. 이는 서버 시계가 매번 나노초 정밀도로 시간을
측정한다는 뜻이 아닙니다. 저장 후 LOG의 UPDATE로 시각을 고칠 수도 없습니다.

<a id="늦게-도착한-이벤트를-확인해-봅니다"></a>

## 지연 이벤트 조회

<figure class="dbms-figure">
<figcaption>같은 도착 구간에 서로 다른 날짜의 경보가 있는 경우</figcaption>
<div class="flow-frame">
<svg role="img" aria-label="2번은 1일 밤 11시에 발생해 2일 오전 10시 1분에 도착하고, 1번은 2일 오전 9시 59분에 발생해 10시에 도착합니다." viewBox="0 0 760 245" xmlns="http://www.w3.org/2000/svg">
<title>같은 도착 구간에 서로 다른 날짜의 경보가 있는 경우</title>
<text x="112" y="31" class="flow-label">기록</text>
<text x="263" y="31" class="flow-label">1월 1일</text>
<text x="545" y="31" class="flow-label">1월 2일</text>
<rect x="169" y="48" width="188" height="156" rx="8" fill="var(--sand)"/>
<rect x="366" y="48" width="367" height="156" rx="8" fill="var(--mist)"/>
<path d="M361 45 V206" fill="none" stroke="var(--dim)" stroke-width="1" stroke-dasharray="3 4"/>
<text x="93" y="100">이벤트 1</text>
<text x="93" y="170">이벤트 2</text>
<path d="M435 95 H589 m-8 -6 8 6 -8 6" fill="none" stroke="var(--b)" stroke-width="2"/>
<path d="M252 163 H673 m-8 -6 8 6 -8 6" fill="none" stroke="var(--a)" stroke-width="2"/>
<circle cx="435" cy="95" r="6" fill="var(--b)"/>
<circle cx="252" cy="163" r="6" fill="var(--a)"/>
<text x="435" y="79">09:59 발생</text>
<text x="593" y="79">10:00 도착</text>
<text x="252" y="147">23:00 발생</text>
<text x="675" y="147">10:01 도착</text>
<text x="470" y="187" class="flow-detail">자정 이후에 도착한 전날 경보</text>
<text x="265" y="226" class="flow-label">1일 발생 기준 · 2번</text>
<text x="550" y="226" class="flow-label">2일 도착 기준 · 1번과 2번</text>
</svg>
</div>
<div class="flow-compact">
<div><strong>이벤트 1</strong><br>1월 2일 09시 59분 발생 → 1월 2일 10시 도착</div>
<div><strong>이벤트 2</strong><br>1월 1일 23시 발생 → 1월 2일 10시 1분 도착</div>
<div><strong>결과 비교</strong><br>1일 발생 기준은 2번, 2일 도착 구간에는 1번과 2번</div>
</div>
<p>가로 위치는 사건 순서를 보여 줍니다. 실습에서는 두 값의 차이를 확인하기 위해 도착 시각도 직접 지정합니다.</p>
</figure>

아래는 빈 실습 테이블에 도착 시각을 오름차순으로 지정한 예제입니다.

```sql
CREATE LOG TABLE ch7_time (
    event_id   INTEGER,
    event_time DATETIME,
    message    VARCHAR(64)
);

INSERT INTO ch7_time(_arrival_time, event_id, event_time, message)
VALUES (TO_DATE('2026-01-02 10:00:00', 'YYYY-MM-DD HH24:MI:SS'), 1,
        TO_DATE('2026-01-02 09:59:00', 'YYYY-MM-DD HH24:MI:SS'), 'normal arrival');
INSERT INTO ch7_time(_arrival_time, event_id, event_time, message)
VALUES (TO_DATE('2026-01-02 10:01:00', 'YYYY-MM-DD HH24:MI:SS'), 2,
        TO_DATE('2026-01-01 23:00:00', 'YYYY-MM-DD HH24:MI:SS'), 'delayed arrival');

SELECT event_id
  FROM ch7_time
 WHERE event_time >= TO_DATE('2026-01-01', 'YYYY-MM-DD')
   AND event_time <  TO_DATE('2026-01-02', 'YYYY-MM-DD')
 ORDER BY event_id;

SELECT event_id
  FROM ch7_time
 DURATION FROM TO_DATE('2026-01-02 10:00:00', 'YYYY-MM-DD HH24:MI:SS')
            TO TO_DATE('2026-01-02 10:01:00', 'YYYY-MM-DD HH24:MI:SS');
```

발생 시각 조회는 2번만, 도착 시각 조회는 1과 2번 모두를 선택합니다.
늦게 들어온 이벤트의 발생 시각을 억지로 바꿀 필요는 없습니다.

<a id="역전-입력은-그대로-저장되지-않을-수-있습니다"></a>

## 시각 역전과 보정

`DISK_COLUMNAR_TABLE_TIME_INVERSION_MODE`는 직전 도착 시각보다 작은 값이 들어올 때의
처리를 정합니다. Standard Edition의 설정별 동작을 비교하세요.

| 값 | 역전 입력 처리 |
|---|---|
| 1, 기본값 (`TRUE`) | 직전 저장 `_arrival_time`보다 1ns 큰 값으로 보정 |
| 0 (`FALSE`) | 시각 역전 오류로 입력 거부 |

같은 시각은 역전이 아니므로 이 규칙만으로 행마다 고유한 시간이 보장되지는 않습니다.
시간이 같을 때도 순서를 고정해야 하면 이벤트 번호 등 추가 기준을 ORDER BY에 넣으세요.

다음은 앞의 실습 테이블을 그대로 사용하는 선택 실습입니다.
먼저 설정을 조회하고, 값이 `TRUE` 또는 1인 실습 환경에서만 실행하세요.
이 예제를 위해 운영 서버 설정을 변경하지는 마세요.

```sql
SELECT NAME, VALUE FROM V$PROPERTY
 WHERE NAME = 'DISK_COLUMNAR_TABLE_TIME_INVERSION_MODE';
```

`V$PROPERTY`에서 `TRUE`로 표시되면 아래 주석의 설정값 1에 해당합니다. `FALSE`이면 다음 입력을 건너뛰세요.

```sql
-- 설정값 1에서 실행합니다. 값이 0이면 입력 오류가 예상됩니다.
INSERT INTO ch7_time(_arrival_time, event_id, event_time, message)
VALUES (TO_DATE('2026-01-02 09:00:00', 'YYYY-MM-DD HH24:MI:SS'), 3,
        TO_DATE('2026-01-02 08:59:00', 'YYYY-MM-DD HH24:MI:SS'), 'inverted arrival');

SELECT event_id,
       TO_CHAR(_arrival_time, 'YYYY-MM-DD HH24:MI:SS mmm:uuu:nnn') AS stored_time
  FROM ch7_time
 ORDER BY event_id;
```

설정값 1에서는 3번의 저장 시각이 입력한 09:00이 아니라
`2026-01-02 10:01:00 000:000:001`이 됩니다. 발생 시각은 입력한 값 그대로입니다.
따라서 시각 역전 “허용”을 과거 시각의 무조건 보존으로 해석하면 안 됩니다.

<a id="이관에서는-정렬과-대상-상태를-함께-확인하세요"></a>

## 데이터 이관 주의사항

원본 `_arrival_time`을 보존하려면 빈 대상에 오름차순으로 입력하는 것이 기본입니다.
정렬했더라도 대상에 더 최신 시각의 행이 있거나 다른 입력이 끼어들면 보정과 오류가
발생할 수 있습니다. 이관과 일반 실시간 수집을 같은 테이블에서 섞지 마세요.

`DURATION`은 `event_time`이 아닌 `_arrival_time`을 사용합니다.
시간대와 날짜 형식까지 맞췄는데 범위가 다르다면 어떤 시간 컬럼을 조회하고 있는지
다시 확인해 보세요. 경계와 출력 방향은 [조회 실습](/kr/dbms/tables/log/query-analysis/)에서 이어집니다.

```sql
DROP TABLE ch7_time;
```

시간 문제를 문의할 때는 원본 시각, 저장된 시각, 해당 설정값을 함께 준비하면 좋습니다.
세 값을 나란히 놓으면 변환과 보정 중 어느 단계인지 구분하기 쉬워집니다.
