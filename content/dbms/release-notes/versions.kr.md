---
type: dbms
toc: true
title: 제품 버전별 변경과 호환 범위
weight: 10
description: 운영 중인 계열부터 읽고, 기능별로 최소 패치 버전과 에디션을 교차 확인하세요.
---

## Machbase 9.0

{{< dbms_since "v9.0.0" >}}

- [시계열 분석](/kr/dbms/query/), [파일 조회와 저장](/kr/dbms/files/), [벡터 및 지식 검색](/kr/dbms/ai-search/)을 작업별로 확인합니다.
- [개인 공간 `@~`](/kr/dbms/stage/first/)과 [Internal](/kr/dbms/stage/internal/)을 일반 계정으로 사용합니다. STAGE와 권한은 인스턴스 전역입니다. [목록 조회와 복원 변경점](/kr/dbms/reference/support-scope-constraints/compatibility-version/#stage-global)
- [ALTER STAGE](/kr/dbms/sql/syntax/stage-syntax/#file-actions)로 파일과 디렉터리를 복사·이동·삭제하고 폴더를 만듭니다. [반입과 백업 실습](/kr/dbms/stage/backup/)에서 결과를 확인하세요.
- [내 PC에서 PUT·GET 실습](/kr/dbms/stage/transfer/) · [Native SDK 전송 API](/kr/dbms/connect/stage-transfer/)
- [16장 백업·마운트·복원](/kr/dbms/backup/) · DB가 하나여도 이름을 생략하면 전체 인스턴스입니다. 마운트와 온라인 복원에는 `BACKUP DATABASE MACHBASEDB`처럼 이름을 명시합니다. [이전 형식 전환](/kr/dbms/backup/migration/)
- [파일 목록 처리](/kr/dbms/stage/listing/)에서 STAGE 폴더를 SELECT로 열고 파일명으로 검색하거나 크기를 합산합니다.
- [SQL 실행 단위](/kr/dbms/sql/syntax/#one-statement), [오류 분류](/kr/dbms/reference/sqlstate/), [날짜·시간 타입](/kr/dbms/sql/types/)과 [읽기 및 쓰기 경계](/kr/dbms/architecture/visibility/)를 다시 시험합니다.
- 서버가 TCP 연결을 닫을 때 [`TCP_LINGER_TIMEOUT`](/kr/dbms/reference/configuration/configuration/#tcp-linger-timeout)으로 송신 대기 시간을 지정합니다. 생략하면 기존처럼 즉시 닫습니다.
- [9.0 적용 점검표](/kr/dbms/whats-new/upgrade/)에 따라 앱과 데이터를 따로 이관합니다.

## Machbase 8.7

{{< dbms_since "v8.7.0" >}}

- 8.7.4에서는 [`TCP_LINGER_TIMEOUT`](/kr/dbms/reference/configuration/configuration/#tcp-linger-timeout)을 지원하지 않습니다. 이후 패치에서 설정을 추가하기 전에 `V$PROPERTY`를 확인하세요. [`TCP_NODELAY`](/kr/dbms/connect/concepts-common/#tcp-transfer)는 지원 빌드에서 자동 적용됩니다.
- [TRANSACTION](/kr/dbms/tables/transaction/)에서 업무 변경을 함께 처리할 수 있습니다. 해당 릴리스와 에디션을 확인하세요.
- [CAST](/kr/dbms/sql/functions/cast/), [숫자 ARRAY](/kr/dbms/sql/types/array/)와 선택한 컬럼의 Append 지원을 확인합니다.
- [기존 기능의 지원 종료](/kr/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-870)에서 HTTP, WebAdmin, STREAM, Result Cache와 MachCLI 사용 경로를 확인합니다.

## Machbase 8.5 계열

{{< dbms_since >}}

8.5.15에서는 [`TCP_LINGER_TIMEOUT`](/kr/dbms/reference/configuration/configuration/#tcp-linger-timeout)을 지원하지 않습니다. 이후 패치에서 설정을 추가하기 전에 `V$PROPERTY`를 확인하세요. [`TCP_NODELAY`](/kr/dbms/connect/concepts-common/#tcp-transfer)는 지원 빌드에서 자동 적용됩니다.

기존 서버 유지보수에는 [8.5 매뉴얼](/kr/dbms-8.5/)을 함께 사용하세요.
패치별 차이가 있는 인증 방식과 SDK의 지원 범위는 [계정과 인증](/kr/dbms/operations/security/) 및
[호환성](/kr/dbms/reference/support-scope-constraints/compatibility-version/)에서 대조합니다.

제품 패키지의 구체적인 수정 내역은 설치한 배포본의 릴리스 노트를 기준으로 하세요.
이 페이지는 이전 작업에 영향을 주는 기능별 변경을 정리합니다.
