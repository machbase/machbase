---
type: dbms
title: "Machbase DBMS 9.0 · 고성능 실시간 데이터베이스 기술 가이드"
weight: 30
toc: false
outputs:
- html
- rss
- markdown
- dbmssearch
description: "시계열, 이벤트, 트랜잭션, 파일과 벡터를 다루는 SQL과 독립 서버의 설계, 설치, 운영, 백업과 복구를 설명합니다."
aliases:
  - /dbms-9.0/
---

{{< dbms-start >}}

## 작업별 기술 가이드 {#현장에서-시작하는-첫-실습}

예를 들어 모터가 정지한 원인을 조사할 때는 정지 시각을 기준으로 직전의 온도와 진동을 찾습니다. 이 과정을 따라가려면
테이블 설계부터 입력과 조회까지 차례로 읽으세요. 이미 서버를 운영 중이라면 아래에서 필요한 작업을 바로 선택할 수
있습니다.

{{< dbms-path "한 건의 측정값이 쓰이는 과정" "장비에서 측정" "테이블에 기록" "시간 구간 조회" "경보 원인 분석" >}}

{{< dbms-cards >}}
getting-started|설치와 첫 쿼리|독립 서버를 설치하고 접속해 첫 행을 확인합니다.
schema-design|데이터 모델링|체결, 서버 로그, 계량값에 맞는 키와 시간축을 정합니다.
sql|SQL 문법과 함수|데이터 타입, SQL 구문도와 함수별 예제를 찾습니다.
ingestion|입력과 검증|INSERT, Append, 파일 적재 중 입력 방식을 선택합니다.
query|시계열 분석|이벤트 직전 상태, 최근접 실측과 보간값을 비교합니다.
operations|운영과 복구|구성, 상태 점검, 백업과 복구 절차를 확인합니다.
{{< /dbms-cards >}}

## 분야별 SQL 실습 {#sectors}

아래에서 분석할 질문을 골라 보세요. 각 실습에 테이블 생성, 입력, 분석과 검산에 필요한 SQL이 들어 있습니다.

{{< sector-cards >}}

[실습 자료 전체 ZIP](/assets/examples/all.zip) · [Neo에서 같은 데이터로 대시보드 만들기](/kr/neo/cookbook/)

독립 설치 환경에서는 [설치 방식](/kr/dbms/operations/install/)과 [첫 SQL](/kr/dbms/getting-started/quick-start/)부터 진행하세요.
[펌프 진동 8건](/kr/dbms/getting-started/pump/)은 DBMS만으로 실습할 수 있습니다.
같은 데이터를 대시보드로 보려면 [Neo 활용 가이드](/kr/neo/getting-started/first-dashboard/)를 여세요.

[파일 공유와 관리 · STAGE](/kr/dbms/stage/) · [파일 직접 조회와 반출 · DFQ/DFE](/kr/dbms/files/) · [정비 문서와 설비 관계 검색](/kr/dbms/ai-search/) · [백업과 복구](/kr/dbms/backup/)

## 모터가 멈춘 순간, 무엇을 확인할까요?

오전 10시, 생산 라인에서 모터 정지 경보가 울렸습니다. 설비 담당자에게는 마지막 온도,
진동 파형, 직전 정비 작업과 해당 모델의 점검 절차가 모두 필요합니다.
현장의 에지 서버에 기록을 모으면 장비와 가까운 곳에서 이 정보를 함께 살펴볼 수 있습니다.

{{< dbms-path "원인 조사 과정" "[경보 시각](/kr/dbms/tables/log/)" "[직전 온도](/kr/dbms/cookbook/before-stop/)" "[진동 파형](/kr/dbms/cookbook/array-export/)" "[정비 작업](/kr/dbms/tables/transaction/)" "[점검 문서](/kr/dbms/cookbook/manual-search/)" >}}

[PRESS-07 정지 조사 실습](/kr/dbms/getting-started/press-incident/) ·
[에지에서 처리하는 이유](/kr/dbms/getting-started/edge-platform/) · [SQL 실습 32개](/kr/dbms/cookbook/)

## 운영과 문제 해결

{{< dbms-cards >}}
operations|서비스 운영|배포 전 점검, 모니터링, 백업과 복구, 권한 관리
troubleshooting|증상으로 찾기|접속 실패, 누락된 행, 시간 차이와 오류 번호로 진단
reference|시스템 레퍼런스|설정 키, 가상 테이블, 관리 도구와 지원 범위
{{< /dbms-cards >}}

## 기존 환경을 운영 중이라면

이 매뉴얼은 **8.5·8.7·9.0**의 기능과 예제를 함께 제공합니다. 버전 표시는 기능별 최소 지원 버전입니다.
8.5 이전부터 지원한 기능에는 통합 범위의 시작점인 8.5.0을 표시합니다. 에디션별 지원 차이도 확인하세요.

| 사용 중인 기능 | 대체 방법과 버전 확인 |
|---|---|
| DB HTTP/REST, WebAdmin, STREAM, Result Cache, MachCLI | {{< dbms_version_status "unsupported" "v8.7.0" >}} [기능별 이전 방법](/kr/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-870) |
| Collector와 이전 저장소 설정 | {{< dbms_version_status "unsupported" "v9.0.0" >}} [수집 프로그램과 설정 전환](/kr/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-900) |

[버전 표시 읽기](/kr/dbms/release-notes/) · [업그레이드 점검](/kr/dbms/whats-new/upgrade/) · [에디션 비교](/kr/dbms/reference/support-scope-constraints/edition/) · [문서 전체 지도](/kr/dbms/reference/manual-map/)
