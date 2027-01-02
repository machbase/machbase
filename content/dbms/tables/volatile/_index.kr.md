---
type: dbms
title: VOLATILE 테이블
weight: 60
toc: true
description: 여러 연결에서 공유하는 최신 장치 상태를 갱신하고 서버 재시작 뒤 원본에서 캐시를 다시 채웁니다.
nextstep: tables/volatile/overview-use-criteria
aliases:
  - /dbms/volatile-table-usage/
  - /dbms-9.0/volatile-table-usage/
---

{{< dbms_since >}}

**VOLATILE 테이블**은 서버가 실행되는 동안 여러 연결에서 함께 읽고 갱신할 수 있도록 행을 메모리에 보관합니다.
재기동 후 원본에서 다시 만들 수 있는 상태 정보를 빠르게 공유하는 데 쓰입니다.

현장 대시보드에서는 장치별 가장 최근 상태만 필요합니다. 측정 이력은 [TAG](/kr/dbms/tables/tag/)나 [LOG](/kr/dbms/tables/log/)에 보관하고,
다시 계산할 수 있는 현재 상태를 VOLATILE에 두면 여러 연결에서 같은 값을 읽을 수 있습니다.

{{< callout type="warning" >}}
서버를 재시작하면 **테이블 정의는 남고 행은 사라집니다.** 연결 하나를 종료할 때는 행이 그대로 남습니다.
대시보드를 다시 열기 전에 원본에서 상태를 불러오고 장치 수와 최근 측정 시각을 확인하세요.
{{< /callout >}}

{{< dbms-path "상태 캐시 만들기" "[원본 확인](/kr/dbms/tables/volatile/overview-use-criteria/)" "[키 설계](/kr/dbms/tables/volatile/table-structure-schema/)" "[테이블 생성](/kr/dbms/tables/volatile/create-alter-drop/)" "[상태 갱신](/kr/dbms/tables/volatile/data-input-mutation/)" "[조회](/kr/dbms/tables/volatile/query-analysis/)" >}}

<a id="이-장의-구성"></a>

## 운영 중 확인할 일

{{< dbms-cards >}}
tables/volatile/operations-lifecycle|재시작 후 캐시 재구성|기준 시각을 정하고 원본을 다시 적재한 뒤 수집 재개
tables/volatile/index-performance|장치 ID와 이름 검색|기본 키와 REDBLACK 인덱스를 비교하고 메모리 사용량 확인
tables/volatile/constraints-errors-troubleshooting|빈 결과와 메모리 부족|서버 재시작, 공유 한도, 키와 갱신 조건 점검
tables/lookup/overview-use-criteria|전원을 껐다 켜도 남는 기준표|설비 위치·설정처럼 복원할 원본이 필요한 정보 저장
{{< /dbms-cards >}}
