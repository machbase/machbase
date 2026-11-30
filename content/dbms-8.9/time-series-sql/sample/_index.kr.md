---
type: docs
title: '13.3 SAMPLE BY와 FILL'
weight: 30
toc: true
---

[SAMPLE, FILL, ALIGN, EXPECT KEYS 전체 BNF](../../reference/sql/syntax/sample-fill-syntax/)에서 작성 순서와 인자 제약을 확인합니다.

시간 구간의 통계와 연속 출력 축을 만듭니다. 먼저 집계 결과를 확인한 다음 결측 정책, 입력 범위, 버킷 원점을 조정합니다.

| 절 | 주제 |
|---|---|
| [13.3.1 시간 구간별 집계](./basic/) | 간격, 집계, 시리즈 |
| [13.3.2 FILL 정책 비교](./fill/) | 이전값, 선형, 상수, NULL 비교 |
| [13.3.3 LINEAR와 MAX GAP](./linear-gap/) | 보간 한계와 실측 NULL |
| [13.3.4 입력 범위와 출력 범위](./bounds/) | 원본 WHERE와 출력 FROM/TO |
| [13.3.5 ALIGN TO와 시간대](./alignment/) | 정렬, 시간대, DST |
| [13.3.6 태그 집합의 특정 시각 조회](./tag-targets/) | 메타데이터 태그 집합의 목표 시각 |


## 공통 데이터와 처리 순서

[공통 실습 준비](../#실습-준비)를 실행합니다. TS13_FILL의 관측은 다음과 같습니다.

| NAME | 지난 초 | VALUE |
|---|---|---|
| A | 0 | 20 |
| A | 2 | 24 |
| A | 5 | 30 |
| B | 1 | 10 |
| B | 4 | 16 |

입력 WHERE → 시리즈별 버킷 집계 → FILL → 윈도 계산 → 최종 정렬 순으로 결과를 이해합니다.
PREV와 LINEAR의 기간은 각 FILL 정책 안에 명시하며 별도의 기능 활성화 설정은 필요하지 않습니다.
