---
type: dbms-v2
title: Machbase V9 · 에지 산업용 데이터 플랫폼
weight: 0
toc: false
original: /kr/dbms/
outputs:
- html
- markdown
- v2search
cascade:
  excludeSearch: true
  sitemap:
    disable: true
excludeSearch: true
description: Machbase V9은 설비 곁에서 센서 이력, 정지 경보, 작업 기록과 정비 문서를 함께 분석하는 산업용 데이터 플랫폼입니다.
---

{{< v2-start >}}

## 현장에서 시작하는 첫 실습

{{< v2-cards >}}
getting-started|처음 설치하고 연결하기|설치 환경에 맞는 경로 선택부터 첫 행 조회까지
schema-design|데이터에 맞는 테이블 고르기|센서 이력, 경보, 부품 명세, 작업 지시의 설계 기준
ingestion|데이터 넣기|초당 들어오는 관측과 한 번에 받은 파일의 적재 방법
files|파일을 SQL로 읽기|CSV, Parquet, MCAP을 직접 확인하고 다른 형식으로 저장
query|서로 다른 시각의 데이터 결합|이벤트 직전 상태, 가장 가까운 실측, 결측값 보간 비교
ai-search|정비 문서와 설비 관계 검색|키워드·벡터 검색과 재귀 SQL로 근거 찾기
{{< /v2-cards >}}

## 모터가 멈춘 순간, 무엇을 확인할까요?

오전 10시, 생산 라인에서 모터 정지 경보가 울렸습니다. 설비 담당자에게는 마지막 온도,
진동 파형, 직전 정비 작업과 해당 모델의 점검 절차가 모두 필요합니다.
현장의 에지 서버에 기록을 모으면 장비와 가까운 곳에서 이 정보를 함께 살펴볼 수 있습니다.

{{< v2-path "원인 조사 과정" "[경보 시각](/kr/dbms-v2/tables/log/)" "[직전 온도](/kr/dbms-v2/cookbook/before-stop/)" "[진동 파형](/kr/dbms-v2/cookbook/array-export/)" "[정비 작업](/kr/dbms-v2/tables/transaction/)" "[점검 문서](/kr/dbms-v2/cookbook/manual-search/)" >}}

[PRESS-07 정지 조사 실습](/kr/dbms-v2/getting-started/press-incident/) · [에지에서 처리하는 이유](/kr/dbms-v2/getting-started/edge-platform/) · [25가지 산업 데이터 실습](/kr/dbms-v2/cookbook/)

## 운영과 문제 해결

{{< v2-cards >}}
operations|서비스 운영|배포 전 점검, 모니터링, 백업과 복구, 권한 관리
troubleshooting|증상으로 찾기|접속 실패, 누락된 행, 시간 차이와 오류 번호로 진단
reference|시스템 레퍼런스|설정 키, 가상 테이블, 관리 도구와 지원 범위
{{< /v2-cards >}}

## 기존 환경을 운영 중이라면

이 매뉴얼은 **8.5·8.7·9.0**의 기능과 예제를 함께 제공합니다. 버전 표시는 기능별 최소 지원 버전입니다.
8.5 이전부터 지원한 기능에는 통합 범위의 시작점인 8.5.0을 표시합니다. 에디션별 지원 차이도 확인하세요.

| 사용 중인 기능 | 대체 방법과 버전 확인 |
|---|---|
| DB HTTP/REST, WebAdmin, STREAM, Result Cache, MachCLI | {{< dbms_version_status "unsupported" "v8.7.0" >}} [기능별 이전 방법](/kr/dbms-v2/reference/support-scope-constraints/compatibility-version/#removed-features-870) |
| Collector와 이전 저장소 설정 | {{< dbms_version_status "unsupported" "v9.0.0" >}} [수집 프로그램과 설정 전환](/kr/dbms-v2/reference/support-scope-constraints/compatibility-version/#removed-features-900) |

[버전 표시 읽기](/kr/dbms-v2/release-notes/) · [업그레이드 점검](/kr/dbms-v2/whats-new/upgrade/) · [에디션 비교](/kr/dbms-v2/reference/support-scope-constraints/edition/) · [문서 전체 지도](/kr/dbms-v2/reference/manual-map/)
