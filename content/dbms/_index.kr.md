---
type: docs
title: 'Machbase DBMS 통합 매뉴얼'
weight: 30
toc: true
aliases:
  - /dbms-9.0/
---

이 매뉴얼은 Machbase DBMS 8.5, 8.7, 9.0의 설치, 테이블 활용, 애플리케이션 개발,
운영, 보안 및 SQL 문법을 설명합니다.

처음 사용하는 독자는 1장에서 SQL 실습을 진행하고 2장에서 데이터 모델과 저장 및 운영 원리를
익힙니다. 시스템을 설계할 때는 4장의 테이블 선택 기준을 확인한 뒤 필요한 테이블 장으로
이동합니다. 이미 사용 중인 기능의 정확한 문법이나 지원 범위는 20장에서 찾을 수 있습니다.

## 버전 태그 확인하기

기본 버전은 8.5.0입니다. 장과 페이지 상단에는 주제의 기준 버전을 표시합니다. 개별 기능이나 실습 옆의 태그에서 해당 기능의 지원 버전을 확인하세요.

8.5.0 태그에는 8.5 이전부터 제공된 기능도 포함됩니다. 이후 버전의 태그는 해당 기능의 최소 지원 버전을 나타냅니다.

| 태그 | 통합 범위 내 최초 지원 버전 | 예시 |
|---|---|---|
| {{< dbms_since "v8.5.0" >}} | 8.5.0 또는 이전 | [TAG 테이블](./tag-table-usage/overview-use-criteria/), [LOG 테이블](./log-table-usage/overview-use-criteria/) |
| {{< dbms_since "v8.7.0" >}} | 8.7.0 | [숫자 ARRAY](./reference/sql/types/array/), [LOOKUP·VOLATILE의 AUTO_INCREMENT](./reference/sql/syntax/auto-increment-syntax/) |
| {{< dbms_since "v9.0.0" >}} | 9.0.0 | [윈도 함수의 TEXT 파티션 키](./reference/sql/syntax/window-function-over-syntax/#text-partition), [MCAP에서 JPEG와 PNG 추출하기](./dfq/formats/mcap/#mcap-images), [숫자 배열 저장과 복원](./dfe/types/#numeric-arrays), [READ 다중 파일 조회](./dfq/multiple-files/#input-methods), [S3 Parquet prefix](./dfq/remote-read/s3/#s3-parquet-prefix), [벡터 검색](./ai-search-graphrag/), [데이터 타입](./reference/sql/types/), [시간대](./time-series-sql/time-zones/), [트랜잭션과 DDL](./rdb-table-usage/transaction/#ddl90), [9.0 이전 안내](./reference/support-scope-constraints/compatibility-version/#upgrade90) |

미지원 표시는 해당 항목을 처음으로 지원하지 않는 버전을 뜻합니다. 기존 시스템을 운영할 때는 해당 버전의 설명과 예제를 참고하세요.

- {{< dbms_version_status "unsupported" "v8.7.0" >}} [DB HTTP/REST, WebAdmin, STREAM, Result Cache, MachCLI](./reference/support-scope-constraints/compatibility-version/#removed-features-870)
- {{< dbms_version_status "unsupported" "v9.0.0" >}} [Collector 및 이전 저장소 설정](./reference/support-scope-constraints/compatibility-version/#removed-features-900)

예제를 실행하기 전에 최소 패치 버전과 에디션을 확인하세요. [버전 및 호환성](./reference/support-scope-constraints/compatibility-version/)과 [8.5 보관본](../dbms-8.5/)에서 이전 절차를 확인할 수 있습니다.

## 매뉴얼 구성

| 장 | 제목 | 내용 | 기준 버전 |
|----|------|------|---|
| 1 | [처음 시작하기](./getting-started/) | 개요, 접속 확인, 빠른 시작, 기본 명령 | {{< dbms_since >}} |
| 2 | [핵심 개념](./core-concepts/) | 테이블 유형, 시간 모델, 데이터를 줄이는 방법, Retention Policy, Edition | {{< dbms_since >}} |
| 3 | [설치, 배포, 업그레이드](./installation-deployment-upgrade/) | 설치 준비, Standard Edition, Cluster Edition, 업그레이드 | {{< dbms_since >}} |
| 4 | [테이블 타입 선택과 스키마 설계](./data-modeling-table-design/) | 타입 결정, 스키마, 변경 정책과 모델링 패턴 | {{< dbms_since >}} |
| 5 | [TAG 테이블 활용](./tag-table-usage/) | TAG 구조, 메타데이터, 입력, 조회, 보정, 운영 | {{< dbms_since >}} |
| 6 | [TAG 테이블을 위한 ROLLUP 활용](./tag-rollup-usage/) | ROLLUP 설계, 생성, 조회, 재구성, 운영, 성능 튜닝 | {{< dbms_since >}} |
| 7 | [LOG 테이블 활용](./log-table-usage/) | LOG 구조, 입력과 텍스트 검색 | {{< dbms_since >}} |
| 8 | [TRANSACTION 테이블 활용](./rdb-table-usage/) | TRANSACTION 스키마, DML, 트랜잭션, JOIN, 백업과 복원 | {{< dbms_since "v8.7.0" >}} |
| 9 | [LOOKUP 테이블 활용](./lookup-table-usage/) | 기준 정보, PRIMARY KEY, JSON, 일반 predicate DML, JOIN | {{< dbms_since >}} |
| 10 | [VOLATILE 테이블 활용](./volatile-table-usage/) | 메모리 테이블, UPSERT, 상태 캐시, 재시작과 데이터 소실 | {{< dbms_since >}} |
| 11 | [AI 벡터 검색과 GraphRAG](./ai-search-graphrag/) | 벡터와 Hybrid 검색, 재귀 SQL, 근거 기반 답변 | {{< dbms_since "v9.0.0" >}} |
| 12 | [DFQ(DIRECT FILE QUERY)](./dfq/) | 로컬, 원격 파일 직접 조회, 포맷별 옵션, 원문 추출 | {{< dbms_since "v9.0.0" >}} |
| 13 | [DFE(DIRECT FILE EXPORT)](./dfe/) | COPY로 조회 결과를 로컬 파일, S3, HTTPS에 저장 | {{< dbms_since "v9.0.0" >}} |
| 14 | [시계열 분석 SQL](./time-series-sql/) | 시간 JOIN, 최신값, 샘플링, 윈도 집계, 출처 추적 | {{< dbms_since "v9.0.0" >}} |
| 15 | [개발 및 애플리케이션 연동](./development-tools-integration/) | 연동 방식, 공통 개념과 언어별 SDK/API | {{< dbms_since >}} |
| 16 | [성능 튜닝](./performance-tuning/) | 쿼리 성능, 수집 성능, 캐시 튜닝 | {{< dbms_since >}} |
| 17 | [운영, 설정, 복구](./operations-configuration-recovery/) | 서버 관리, 백업, Cluster 운영 | {{< dbms_since >}} |
| 18 | [계정, 권한, 접속 제어](./security-access-control/) | 계정, 권한, AUTH KEY와 접속 제어 | {{< dbms_since >}} |
| 19 | [문제 해결](./troubleshooting/) | 오류 진단 및 해결 방법 | {{< dbms_since >}} |
| 20 | [레퍼런스](./reference/) | SQL 문법, 함수, 설정, 시스템 카탈로그 | {{< dbms_since >}} |
