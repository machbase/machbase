---
type: docs
title: '1.4 다음에 읽을 문서 선택하기'
weight: 40
toc: true
aliases:
  - /dbms-8.9/getting-started/choose-next-doc/
---

{{< dbms_since >}}

빠른 시작에서는 한 행을 저장하고 조회했습니다. 실제 시스템을 만들 때는 데이터의
형태뿐 아니라 변경 방식, 시간 기준, 조회 패턴과 보관 기간을 함께 결정합니다.

## 설계 전에 답할 질문

- 같은 대상의 값을 시간에 따라 누적합니까, 현재 상태를 덮어씁니까?
- 측정 및 발생 시각과 서버 수신 시각 중 어떤 시각이 조회의 기준입니까?
- 특정 태그의 구간 조회, 여러 컬럼 검색, 키 조회와 조인 중 무엇을 자주 수행합니까?
- 늦게 도착하거나 중복된 데이터, 잘못된 값을 어떻게 처리합니까?
- 원본과 집계는 각각 얼마나 오래 필요하며, 재시작 후 반드시 남아야 하는 데이터는 무엇입니까?
- 측정 주기가 서로 다른 값을 한 행으로 비교하거나, 차트에 보낼 행 수를 줄여야 합니까?
- DB에 적재하지 않고 서버의 파일을 그대로 조회해야 합니까?
- 문장이나 문서를 뜻으로 찾고 근거를 함께 제시해야 합니까?
- 필요한 기능을 어느 Edition에서 사용할 수 있습니까?

## 다음 경로

| 해야 할 일 | 다음 문서 |
|---|---|
| 시간 이력, 저장, 조회 원리 이해 | [핵심 개념](../../core-concepts/) |
| 테이블 유형과 변경 정책 결정 | [테이블 타입 선택과 스키마 설계](../../data-modeling-table-design/) |
| 센서와 계측 이력 저장 | [TAG 테이블 활용](../../tag-table-usage/) |
| 이벤트와 로그 수집 및 검색 | [LOG 테이블 활용](../../log-table-usage/) |
| 장기간의 태그 통계 조회 | [TAG 테이블을 위한 ROLLUP 활용](../../tag-rollup-usage/) |
| 기준 정보와 업무 데이터 관리 | [LOOKUP](../../lookup-table-usage/), [TRANSACTION](../../rdb-table-usage/) |
| 다시 생성할 수 있는 상태 관리 | [VOLATILE 테이블 활용](../../volatile-table-usage/) |
| 시각이 다른 관측 결합, 샘플링, 최신값 조회 | [시계열 분석 SQL](../../time-series-sql/) |
| 적재 없이 서버 파일을 SQL로 조회 | [DFQ(DIRECT FILE QUERY)](../../dfq/) |
| 문서 의미 검색과 근거 기반 답변 | [AI 벡터 검색과 GraphRAG](../../ai-search-graphrag/) |
| 애플리케이션에서 입력과 조회 | [개발 및 애플리케이션 연동](../../development-tools-integration/) |
| 조회와 수집 성능 개선 | [성능 튜닝](../../performance-tuning/) |
| SQL 문법과 타입 확인 | [SQL 레퍼런스](../../reference/sql/) |
| 운영, 백업, 권한 설정 | [운영, 설정, 복구](../../operations-configuration-recovery/), [계정과 권한](../../security-access-control/) |
| 오류 원인 확인 | [문제 해결](../../troubleshooting/) |

시계열 분석 SQL, DFQ, AI 벡터 검색은 Standard Edition 기능입니다. Cluster Edition을
검토한다면 [Edition 개념](../../core-concepts/concepts-edition/)에서 기능 차이를 먼저
확인하십시오.

처음에는 대표 데이터와 자주 쓰는 조회를 정해 작은 규모로 실행합니다. 입력 속도, 조회
지연과 저장 공간을 측정한 뒤 수집 방식, 인덱스, 집계와 보관 정책을 조정합니다.
