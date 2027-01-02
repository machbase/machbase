---
type: dbms
title: 릴리스와 변경 이력
weight: 170
toc: true
description: 9.0에서 쓸 수 있는 기능, 버전 전환 시 달라지는 동작, 매뉴얼에서 바뀐 설명을 구별해 찾습니다.
---

**릴리스**는 특정 시점에 배포한 제품 버전입니다. **변경 이력**은 버전 사이에 어떤 기능이 추가됐고, 기존 명령과
설정의 동작이 어떻게 달라졌는지 기록합니다. 같은 SQL을 사용해도 서버와 드라이버의 조합에 따라 결과나 지원 범위가
달라질 수 있습니다.

업그레이드할 때는 설치 버전과 목표 버전 사이의 변경을 순서대로 확인하세요. 예를 들어 백업 명령의 문법이 같아도 이전
이미지의 복원 가능 여부는 별도로 확인해야 합니다. 매뉴얼에 예제가 추가된 날짜와 기능이 처음 지원된 버전도 구분합니다.

## 무엇이 바뀌었나요?

| 찾는 내용 | 문서 |
|---|---|
| 새 버전으로 할 수 있는 일 | [Machbase V9의 새 기능](/kr/dbms/whats-new/) |
| 설치본별로 확인할 동작 | [제품 버전별 변경](/kr/dbms/release-notes/versions/) |
| 지원 종료·무시되는 설정과 이전 방법 | [버전 및 호환성](/kr/dbms/reference/support-scope-constraints/compatibility-version/) |
| 설명의 정정과 신규 실습 | [매뉴얼 변경 이력](/kr/dbms/release-notes/documentation/) |

## 버전 표시 읽기

표시는 해당 위치에 가장 가까운 설명에 적용합니다. 한 페이지에 다른 버전의 예제가 함께 있을 수 있습니다.
아래의 표시는 기능이 처음 포함된 **지원 범위**를 뜻하며 각 패키지의 실제 배포일과 구분합니다.

| 표시 | 의미 | 예 |
|---|---|---|
| {{< dbms_since "v8.5.0" >}} | 8.5 이전부터 지원된 경우도 포함 | [TAG](/kr/dbms/tables/tag/)와 [LOG](/kr/dbms/tables/log/) |
| {{< dbms_since "v8.7.0" >}} | 8.7.0부터 지원 | [숫자 배열](/kr/dbms/sql/types/array/)과 [LOOKUP·VOLATILE 자동 증가](/kr/dbms/sql/syntax/auto-increment-syntax/) |
| {{< dbms_since "v9.0.0" >}} | 9.0.0부터 지원 | [파일 직접 조회](/kr/dbms/files/read/), [TEXT 파티션 키](/kr/dbms/sql/syntax/window-function-over-syntax/#text-partition), [MCAP 이미지 추출](/kr/dbms/files/read/formats/mcap/#mcap-images) |
| {{< dbms_version_status "changed" "v9.0.0" >}} | 같은 기능을 호출해도 동작에 변화 | [DDL 선행 커밋](/kr/dbms/tables/transaction/transaction/#ddl90) |
| {{< dbms_version_status "unsupported" "v8.7.0" >}} | 최초 미지원 버전 | [기존 DB HTTP/REST, WebAdmin, STREAM, Result Cache, MachCLI](/kr/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-870) |
| {{< dbms_version_status "unsupported" "v9.0.0" >}} | 최초 미지원 버전 | [Collector와 이전 설정](/kr/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-900) |

설치할 서버의 정확한 버전과 에디션은 [설치 확인](/kr/dbms/operations/install/validation-checklist/)에서 조회하세요.

## Neo와 DBMS의 공통 릴리스 {#neo}

Machbase 9.0은 Neo와 DBMS에 같은 릴리스 번호를 사용합니다.
이 가이드에서는 독립 DBMS의 SQL, 저장, 운영과 복구를 다룹니다.
HTTP·MQTT 수집, TQL과 웹 UI의 변경은 [Neo 릴리스](/kr/neo/releases/#release-90)에서 확인하세요.
설치 버전이 같아도 제품의 구성과 에디션에 따라 사용할 수 있는 기능이 다릅니다.
