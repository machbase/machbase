---
type: dbms
title: ROLLUP 구간 집계
weight: 20
toc: true
description: 시간축 TAG의 집계 간격과 실행 주기를 정하고 센서별 통계, 품질 조건, 보정 후 재구성을 확인합니다.
nextstep: tables/rollup/overview-use-criteria
aliases:
  - /neo/sql/rollup/
  - /dbms/tag-rollup-usage/
  - /dbms-9.0/tag-rollup-usage/
---

{{< dbms_since >}}

**ROLLUP**은 자주 조회하는 통계값을 일정한 구간별로 미리 계산해 저장하는 기능입니다. 원본에서 매번 같은 집계를
반복하는 비용을 줄이는 대신 집계 결과를 저장하고 갱신할 공간과 시간이 필요합니다.

예를 들어 대시보드가 지난 한 달의 5분 평균을 반복해서 요청한다면 시간축 TAG에 ROLLUP을 만들고
조회할 때 `rollup()`으로 미리 계산한 통계를 사용합니다.

{{< dbms-path "첫 집계 검증 순서" "[1분 집계 만들기](/kr/dbms/tables/rollup/overview-use-criteria/)" "[처리 상태 확인](/kr/dbms/tables/rollup/ingestion-control-rollup/)" "[구간 조회](/kr/dbms/tables/rollup/query-syntax-rollup/)" "[원본과 대조](/kr/dbms/tables/rollup/performance-tuning-rollup/)" >}}

설비 이상 시점의 원본 파형을 다시 보거나 특정 측정값을 고칠 수 있어야 한다면 원본도 따로 보존하세요.
구간의 평균이나 최댓값만으로는 각 측정값을 복원할 수 없습니다.
거리축 TAG는 [거리 구간으로 집계](/kr/dbms/tables/tag/query-analysis/#tag-query-distance)합니다.

## 먼저 구분할 세 가지 간격

<figure class="dbms-figure">
<figcaption>10초마다 작업을 깨우고 1분 통계로 5분 평균 구하기</figcaption>
<div class="flow-frame">
<svg role="img" aria-label="작업 요청은 10초마다, 저장할 집계는 1분마다, 조회 결과는 5분마다 한 구간입니다." viewBox="0 0 760 245" xmlns="http://www.w3.org/2000/svg">
<title>10초마다 작업을 깨우고 1분 통계로 5분 평균 구하기</title>
<text x="123" y="27" class="flow-label">하나의 5분 보고서</text>
<text x="490" y="27" class="flow-label">00시부터 5분간 모은 온도 값</text>
<path d="M248 44 V209" fill="none" stroke="var(--chart)" stroke-width="1" stroke-dasharray="3 3"/>
<text x="248" y="225" class="flow-detail">00:00</text>
<rect x="250" y="92" width="90" height="42" rx="8" fill="var(--mist)"/>
<text x="295" y="119">1분째</text>
<circle cx="248.0" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="263.7" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="279.3" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="295.0" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="310.7" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="326.3" cy="63" r="3.8" fill="var(--a)"/>
<path d="M342 44 V209" fill="none" stroke="var(--chart)" stroke-width="1" stroke-dasharray="3 3"/>
<text x="342" y="225" class="flow-detail">00:01</text>
<rect x="344" y="92" width="90" height="42" rx="8" fill="var(--mist)"/>
<text x="389" y="119">2분째</text>
<circle cx="342.0" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="357.7" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="373.3" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="389.0" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="404.7" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="420.3" cy="63" r="3.8" fill="var(--a)"/>
<path d="M436 44 V209" fill="none" stroke="var(--chart)" stroke-width="1" stroke-dasharray="3 3"/>
<text x="436" y="225" class="flow-detail">00:02</text>
<rect x="438" y="92" width="90" height="42" rx="8" fill="var(--mist)"/>
<text x="483" y="119">3분째</text>
<circle cx="436.0" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="451.7" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="467.3" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="483.0" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="498.7" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="514.3" cy="63" r="3.8" fill="var(--a)"/>
<path d="M530 44 V209" fill="none" stroke="var(--chart)" stroke-width="1" stroke-dasharray="3 3"/>
<text x="530" y="225" class="flow-detail">00:03</text>
<rect x="532" y="92" width="90" height="42" rx="8" fill="var(--mist)"/>
<text x="577" y="119">4분째</text>
<circle cx="530.0" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="545.7" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="561.3" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="577.0" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="592.7" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="608.3" cy="63" r="3.8" fill="var(--a)"/>
<path d="M624 44 V209" fill="none" stroke="var(--chart)" stroke-width="1" stroke-dasharray="3 3"/>
<text x="624" y="225" class="flow-detail">00:04</text>
<rect x="626" y="92" width="90" height="42" rx="8" fill="var(--mist)"/>
<text x="671" y="119">5분째</text>
<circle cx="624.0" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="639.7" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="655.3" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="671.0" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="686.7" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="702.3" cy="63" r="3.8" fill="var(--a)"/>
<path d="M718 44 V209" fill="none" stroke="var(--chart)" stroke-width="1" stroke-dasharray="3 3"/>
<text x="718" y="225" class="flow-detail">00:05</text>
<text x="123" y="58">실행 요청 주기</text>
<text x="123" y="77" class="flow-detail">10초마다 작업 깨우기</text>
<text x="123" y="108">저장할 집계 간격</text>
<text x="123" y="127" class="flow-detail">1분 단위로 통계 생성</text>
<text x="123" y="164">조회할 구간</text>
<text x="123" y="184" class="flow-detail">5분 단위 결과 반환</text>
<rect x="249" y="146" width="468" height="47" rx="8" fill="var(--tint)"/>
<text x="483" y="175">5개 구간의 합계와 유효 건수로 평균 계산</text>
</svg>
</div>
<div class="flow-compact">
<div><strong>WAKEUP INTERVAL · 10초</strong><br>처리가 필요한지 자주 확인</div>
<div><strong>INTERVAL · 1분</strong><br>측정 시각을 1분 단위로 묶어 통계 저장</div>
<div><strong>rollup() · 5분</strong><br>1분 통계 다섯 개의 합계와 유효 건수로 한 구간의 평균 계산</div>
</div>
<p>10초는 작업을 깨우는 주기입니다. 10초마다 집계가 끝난다는 뜻은 아닙니다.</p>
</figure>

| 개념 | 의미 | 예 |
|---|---|---|
| 생성 INTERVAL | 저장할 집계 버킷의 간격 | 1 MIN |
| WAKEUP INTERVAL | 집계 작업을 깨우는 주기 | 10 SEC |
| 조회 버킷 | 보고서가 요청하는 결과 구간 | `rollup('min', 5, time)` |

같은 버킷에 여러 차례의 부분 집계가 저장될 수 있습니다. 기본 ROLLUP은 공개 조회 구문이
필요한 통계를 병합하고, Custom 대상 TAG는 사용자가 최종 재집계 쿼리를 작성합니다.
원본 보존 기간과 ROLLUP 보존 및 재구성 정책은 별도로 정합니다.

<a id="이-장의-구성"></a>

## 필요한 통계에 맞게 고르기

{{< dbms-cards >}}
tables/rollup/conditional-rollup|정상 신호만 집계|품질이 나쁜 표본을 제외한 평균과 전체 평균 비교
tables/rollup/extension-rollup|첫 값과 마지막 값|구간 시작·종료값과 같은 시각의 관측 순서 지정
tables/rollup/json-summarized-rollup|JSON 안의 숫자|특정 경로와 문서 전체에서 유효 표본 수 확인
tables/rollup/custom-rollup|별도 TAG에 결과 저장|합계와 유효 건수로 가중 평균 계산, OHLCV를 다시 집계
{{< /dbms-cards >}}

| 작업 | 확인할 내용 |
|---|---|
| 초·분·시간 계층 구성 | [대상 설계](/kr/dbms/tables/rollup/target-tag-table-design/)에서 원본과 하위 집계, 간격과 크기 결정 |
| 기존 테이블에 추가하거나 새 테이블과 함께 생성 | [생성과 삭제](/kr/dbms/tables/rollup/create-delete-rollup/)에서 `ON`, `FROM`, `WITH ROLLUP` 비교 |
| 온도와 압력을 함께 수집 | [센서별 사례](/kr/dbms/tables/rollup/patterns-scenarios/)에서 이름·단위별 집계 확인 |
| 막 도착한 값이 아직 보이지 않음 | [작업 상태](/kr/dbms/tables/rollup/ingestion-control-rollup/)에서 `V$ROLLUP`, `GAP`, `FORCE` 확인 |
| 과거 원본을 고쳤는데 평균이 그대로임 | [ROLLUP_REBUILD](/kr/dbms/tables/rollup/rollup-rebuild/)에서 지원 대상과 다시 계산할 전체 구간 확인 |

## 실습 준비

각 페이지는 독립 실습이며 객체 이름을 `ch6_`로 구분합니다. 기존 업무 객체와 이름이
겹치지 않는지 확인하고, 의도적 오류 예제는 성공 스크립트와 분리합니다. 고정 시각 데이터는
표시한 고정 구간으로 조회합니다. 실습 테이블과 ROLLUP만 정리합니다.

Custom과 REBUILD는 Standard Edition 전용입니다. ROLLUP이 생성됐거나 입력에 성공했다는
사실만으로 집계가 끝났다고 판단하지 않습니다. 실습에서는 이름을 지정한 FORCE로 처리
범위를 따라잡고 결과를 확인합니다.

[지원 범위](/kr/dbms/reference/support-scope-constraints/rollup/)와
[문제 해결](/kr/dbms/troubleshooting/rollup/)에서 제약과 진단을 이어 확인합니다.
