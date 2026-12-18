---
type: dbms-v2
toc: true
title: 단일 서버에서 수집과 조회의 흐름
weight: 10
description: 한 현장 인스턴스에서 SQL, 지속 입력과 관리 요청이 어떤 자원을 함께 사용하는지 파악합니다.
nextstep: architecture/storage
---

{{< dbms_since >}}

{{< v2-figure "standard" >}}

## 센서 한 건의 경로

1. 수집기가 장비 ID와 측정 시각, 단위가 정해진 값을 만듭니다.
2. 한 행을 확인할 때는 INSERT를, 연속 수집에서는 [SDK Append](/kr/dbms-v2/connect/data-input-load-export/)를 검토합니다.
3. 서버는 세션 권한과 스키마를 확인합니다. 입력 실패는 전송 실패와 대상 열의 형식 오류를 구분해서 기록합니다.
4. [TAG의 이름과 시각](/kr/dbms-v2/tables/tag/)을 기준으로 관심 구간을 찾습니다. 장기 통계는 원본과 집계 중 목적에 맞는 자료를 선택합니다.

## SELECT를 실행하면

{{< v2-path "SQL 조회 흐름" "문장 해석" "객체·권한·타입 확인" "실행 계획 선택" "필터와 집계" "결과 반환" >}}

쿼리가 느리면 먼저 반환 행 수와 읽은 범위를 구분합니다. 한 행을 반환하는 평균도 범위 안의 원본 전체를 읽을 수 있습니다.
[실행 계획 확인](/kr/dbms-v2/operations/tuning/performance-query-tuning/)에서 입력 범위를 좁히고
정렬이나 조인으로 늘어나는 작업을 살펴보세요.

## 어디까지가 DBMS의 역할인가요?

| 필요 기능 | 담당 구성 요소 |
|---|---|
| 테이블 저장, SQL, 접근 제어 | Machbase DBMS |
| 장비별 통신 규약 변환과 재시도 | 현장 수집기 또는 수집 애플리케이션 |
| 브라우저 SQL과 대시보드 | [Machbase Neo](/kr/neo/) |
| 여러 현장에 집계 결과 전송 | 애플리케이션과 [파일 반출 작업](/kr/dbms-v2/files/export/) |

단일 서버에 부하가 집중되면 입력량, 동시 조회, 백업 시각을 같은 시간축에 놓고 비교합니다.
[에디션 선택](/kr/dbms-v2/concepts/concepts-edition/)에서는 분산이 필요한 부분과 단일 서버에 남길 기능을 구분하세요.
