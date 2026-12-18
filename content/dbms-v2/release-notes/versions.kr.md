---
type: dbms-v2
toc: true
title: 제품 버전별 변경과 호환 범위
weight: 10
description: 운영 중인 계열부터 읽고, 기능별로 최소 패치 버전과 에디션을 교차 확인하세요.
---

## Machbase 9.0

{{< dbms_since "v9.0.0" >}}

- [시계열 분석](/kr/dbms-v2/query/), [파일 조회와 저장](/kr/dbms-v2/files/), [벡터 및 지식 검색](/kr/dbms-v2/ai-search/)을 작업별로 확인합니다.
- [SQL 실행 단위](/kr/dbms-v2/sql/syntax/#one-statement), [오류 분류](/kr/dbms-v2/reference/sqlstate/), [날짜·시간 타입](/kr/dbms-v2/sql/types/)과 [읽기 및 쓰기 경계](/kr/dbms-v2/architecture/visibility/)를 다시 시험합니다.
- [9.0 적용 점검표](/kr/dbms-v2/whats-new/upgrade/)에 따라 앱과 데이터를 따로 이관합니다.

## Machbase 8.7

{{< dbms_since "v8.7.0" >}}

- [TRANSACTION](/kr/dbms-v2/tables/transaction/)에서 업무 변경을 함께 처리할 수 있습니다. 해당 릴리스와 에디션을 확인하세요.
- [CAST](/kr/dbms-v2/sql/functions/cast/), [숫자 ARRAY](/kr/dbms-v2/sql/types/array/)와 선택한 컬럼의 Append 지원을 확인합니다.
- [기존 기능의 지원 종료](/kr/dbms-v2/reference/support-scope-constraints/compatibility-version/#removed-features-870)에서 HTTP, WebAdmin, STREAM, Result Cache와 MachCLI 사용 경로를 확인합니다.

## Machbase 8.5 계열

{{< dbms_since >}}

기존 서버 유지보수에는 [8.5 매뉴얼](/kr/dbms-8.5/)을 함께 사용하세요.
패치별 차이가 있는 인증 방식과 SDK의 지원 범위는 [계정과 인증](/kr/dbms-v2/operations/security/) 및
[호환성](/kr/dbms-v2/reference/support-scope-constraints/compatibility-version/)에서 대조합니다.

제품 패키지의 구체적인 수정 내역은 설치한 배포본의 릴리스 노트를 기준으로 하세요.
이 페이지는 이전 작업에 영향을 주는 기능별 변경을 정리합니다.
