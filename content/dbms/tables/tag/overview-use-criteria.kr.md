---
type: dbms
title: TAG 테이블과 관측 단위
weight: 10
toc: true
description: 센서명 한 개가 여러 측정 행을 갖는 이유와 BASETIME, BASEDISTANCE 선택 기준을 살펴봅니다.
nextstep: tables/tag/table-structure-schema
aliases:
  - /dbms/tag-table-usage/overview-use-criteria/
  - /dbms-9.0/tag-table-usage/overview-use-criteria/
---

{{< dbms_since "v8.5.0" >}}

한 센서의 하루 추세를 볼 때는 시간, 한 배관의 두께가 얇아진 지점을 찾을 때는 거리가 기준입니다.
TAG는 반복해서 관측하는 대상을 이름으로 묶습니다. 같은 이름으로 여러 행을 입력할 수 있으며
이름이 같다는 이유만으로 중복이 제거되지는 않습니다.

| 질문 | 태그 이름의 범위 | 축 |
|---|---|---|
| 언제 온도가 올랐나? | 온도 센서 한 대 | `BASETIME`으로 측정 시각 지정 |
| 어느 지점이 얇아졌나? | 배관 한 개의 검사 한 회 | `BASEDISTANCE`로 기준점에서의 거리 지정 |

배관을 다음 달에 다시 검사하면 같은 위치에서도 다른 값이 나올 수 있습니다.
이전 검사와 구별하도록 회차를 이름에 포함하는 방법은 [거리축 설계](/kr/dbms/tables/tag/table-structure-schema/#distance-axis-design-tag)를 참고하세요.

<figure class="dbms-figure">
<figcaption>센서 한 대가 두 번 측정했을 때</figcaption>
<div class="flow-frame">
<svg role="img" aria-label="TEMP_001의 25.5와 25.7은 서로 다른 DATA 행이고 현재 위치는 METADATA 한 행에 저장합니다." viewBox="0 0 760 207" xmlns="http://www.w3.org/2000/svg">
<title>센서 한 대가 두 번 측정했을 때</title>
<text x="119" y="29" class="flow-label">태그 이름</text>
<text x="372" y="29" class="flow-label">DATA · 측정 이력</text>
<text x="636" y="29" class="flow-label">METADATA · 현재 속성</text>
<rect x="22" y="71" width="194" height="70" rx="8" fill="var(--mist)"/>
<text x="119" y="104">TEMP_001</text>
<text x="119" y="124" class="flow-detail">센서 한 대</text>
<rect x="274" y="46" width="196" height="54" rx="8" fill="var(--wash)" stroke="var(--line)"/>
<text x="372" y="71">10시 00분 · 25.5</text>
<text x="372" y="91" class="flow-detail">첫 측정</text>
<rect x="274" y="112" width="196" height="54" rx="8" fill="var(--wash)" stroke="var(--line)"/>
<text x="372" y="137">10시 01분 · 25.7</text>
<text x="372" y="157" class="flow-detail">두 번째 측정</text>
<rect x="537" y="71" width="198" height="70" rx="8" fill="var(--tint)"/>
<text x="636" y="104">설치 위치 · 1층</text>
<text x="636" y="124" class="flow-detail">현재 등록 정보 한 행</text>
<path d="M216 106 H245 V73 H273 m-8 -6 8 6 -8 6 M245 106 V139 H273 m-8 -6 8 6 -8 6" fill="none" stroke="var(--b)" stroke-width="2"/>
<path d="M537 106 H505 V73 H471 m8 -6 -8 6 8 6 M505 106 V139 H471 m8 -6 -8 6 8 6" fill="none" stroke="var(--a)" stroke-width="2"/>
<text x="119" y="191" class="flow-detail">이름 한 개</text>
<text x="372" y="191" class="flow-detail">서로 다른 관측 두 건</text>
<text x="636" y="191" class="flow-detail">두 시점 모두 같은 위치로 표시</text>
</svg>
</div>
<div class="flow-compact">
<div><strong>태그 이름 한 개</strong><br>TEMP_001 온도계</div>
<div><strong>DATA 두 행</strong><br>10시 00분에 25.5, 10시 01분에 25.7</div>
<div><strong>METADATA 한 행</strong><br>현재 위치 1층을 두 관측과 함께 조회</div>
</div>
<p>위치는 측정값마다 복사하지 않습니다. 어제의 위치를 보존하려면 측정 당시의 위치를 별도로 기록하세요.</p>
</figure>

<a id="overview-tag-characteristics"></a>

## TAG 테이블의 특성

`PRIMARY KEY`는 태그 이름을 지정합니다. 관계형 테이블의 행별 고유 키와 역할이 다릅니다.
한 테이블에는 시간축 또는 거리축 하나를 지정합니다.

```sql
-- 시간에 따라 발생한 관측값을 저장하는 시간축 TAG입니다.
CREATE TAG TABLE ch5_overview_time (
    name VARCHAR(64) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE SUMMARIZED
);

-- 거리나 위치 구간을 기준으로 관측값을 저장하는 거리축 TAG입니다.
-- 거리축 TAG에는 ROLLUP을 사용할 수 없습니다.
CREATE TAG TABLE ch5_overview_distance (
    name     VARCHAR(64) PRIMARY KEY,
    distance DOUBLE BASEDISTANCE,
    value    DOUBLE
);
```

두 예제 모두 이름은 첫 번째 컬럼, 축은 두 번째 컬럼입니다. 시간축은 `DATETIME BASETIME`,
거리축은 `DOUBLE`, `LONG`, `ULONG` 중 하나와 `BASEDISTANCE`를 사용합니다.
`SUMMARIZED`를 사용하면 세 번째 컬럼에 지정합니다. 컬럼 순서와 지정 가능한 타입은
[생성, 변경, 삭제](/kr/dbms/tables/tag/create-alter-drop/), 모델별 설계 판단은
[테이블 구조와 스키마](/kr/dbms/tables/tag/table-structure-schema/)를 참고하십시오.

`SUMMARIZED`는 대표 통계와 집계 관련 컬럼을 지정하는 속성이며, ROLLUP 객체를 자동으로
만들지는 않습니다.

다음 표는 예제 테이블의 컬럼 목록이 아니라, TAG 테이블을 사용할 때 구분해야 하는 데이터
범위입니다. DATA는 사용자가 입력하는 관측 행이고, METADATA와 STAT는 태그별 속성 및 통계를
확인할 때 사용하는 별도 범위입니다.

| 데이터 범위 | 의미 |
|---|---|
| 태그 이름 | 센서나 반복 관측 대상을 식별하는 첫 번째 컬럼 |
| DATA | 사용자가 입력하는 관측 행: 축 값과 여러 데이터 컬럼 |
| METADATA | 태그별 위치, 단위, 설정 등 현재 속성. 일반 DATA 컬럼과 구분 |
| STAT | `V$<TABLE>_STAT`에서 확인하는 태그별 입력 통계. 예제 테이블의 직접 컬럼이 아님 |

<a id="overview-tag-use-criteria"></a>

## TAG가 적합한 경우

- 같은 스키마로 여러 대상의 이력을 계속 추가합니다.
- 특정 태그의 시간과 거리 범위를 자주 조회합니다.
- 현재 속성을 조건으로 태그를 고르고 해당 이력을 분석합니다.
- 시간축 TAG에서 반복 구간 통계를 저장하고 조회해야 합니다. 이 경우 ROLLUP 설계는
  [TAG ROLLUP](/kr/dbms/tables/rollup/)에서 별도로 확인합니다.

단일 값 모델은 측정 항목별로 태그를 나누고, 다중 값 모델은 같은 관측에서 함께 나온
온도와 압력 등을 한 행에 모읍니다. 측정 시각이 다른 값을 억지로 같은 행에 넣지 말고
결측과 품질 정책을 정합니다. 시계열의 같은 시각 데이터도 중복 수집일 수 있으므로
이름, 시각, 값의 중복 처리 정책을 별도로 확인합니다.

<a id="overview-tag-not-use"></a>

## 다른 테이블을 검토할 경우

| 요구사항 | 검토할 대안 |
|---|---|
| 관측 대상보다 사건 자체가 중요한 이벤트 검색 | LOG |
| 영속 기준 정보의 일반 조건 조회와 변경 | LOOKUP |
| 여러 DML의 명시적 트랜잭션과 관계형 변경 | TRANSACTION(Standard Edition 전용) |
| 원본에서 재구성할 수 있는 공유 상태 캐시 | VOLATILE |

TAG에서도 JOIN과 제한된 값 보정을 사용할 수 있습니다. “JOIN이 필요하면 TAG를 쓸 수 없다”
또는 “계측값은 반드시 TAG여야 한다”는 식으로 판단하지 않습니다.

다만 DATA의 UPDATE는 Standard Edition 전용입니다. Cluster Edition에서는 METADATA
UPDATE만 사용할 수 있으므로, 값 보정이 필요하면 재입력과 재집계 절차를 함께 설계합니다.

<a id="overview-tag-design-flow"></a>

## 설계 순서

1. 태그가 센서, 장비, 검사 회차 중 무엇을 식별하는지 정합니다.
2. 측정 시각 또는 거리 및 위치의 의미와 단위를 정합니다.
3. 값의 타입, NULL과 품질 표시, 관측 주기를 정합니다.
4. 관측마다 보존할 속성과 현재 METADATA를 구분합니다.
5. 구간 조회, 집계, 보정, 보관 요구를 Edition의 지원 범위와 대조합니다.

처음에 만든 테이블에는 아직 데이터가 없습니다. 먼저 machsql에서 구조를 확인하고
`BASETIME`과 `BASEDISTANCE` 선언을 비교하세요. SDK에서는 `DESC` 명령을 건너뜁니다.

```text
-- 예제 테이블의 스키마를 확인합니다.
DESC ch5_overview_time;
DESC ch5_overview_distance;
```

이 두 테이블을 모두 만들었다면 다음과 같이 정리하세요.

```sql
-- 뒤 예제와 이름이 겹치지 않도록 정리합니다.
DROP TABLE ch5_overview_distance;
DROP TABLE ch5_overview_time;
```

다음은 [스키마 설계](/kr/dbms/tables/tag/table-structure-schema/)와
[입력과 조회 실습](/kr/dbms/tables/tag/data-input-mutation/)입니다.
