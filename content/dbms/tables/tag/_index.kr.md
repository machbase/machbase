---
type: dbms
title: TAG 테이블
weight: 10
toc: true
description: 이름과 시간 또는 거리로 계측 이력을 쌓고 현재 속성, 중복 처리, 집계와 값 보정을 관리합니다.
nextstep: tables/tag/overview-use-criteria
aliases:
  - /neo/sql/tag-table/
  - /dbms/tag-table-usage/
  - /dbms-9.0/tag-table-usage/
---

{{< dbms_since >}}

**TAG 테이블**은 센서나 장비처럼 이름으로 구분하는 대상마다 시간 또는 거리에 따른 측정 이력을 저장합니다. 이름은
어느 대상의 값인지, 기준 축은 언제 또는 어느 지점에서 얻은 값인지 알려 줍니다.

온도계 `TEMP_001`에서 10시와 10시 1분에 측정값이 들어왔습니다.
이름은 하나지만 측정 이력은 **두 행**입니다. 센서 위치처럼 태그당 하나만 필요한 현재 속성은
`METADATA`에 두고, 각 시점의 값과 품질 코드는 `DATA`에 남깁니다.

{{< dbms-path "첫 TAG 테이블 만들기" "[축 선택](/kr/dbms/tables/tag/overview-use-criteria/)" "[테이블 생성](/kr/dbms/tables/tag/create-alter-drop/)" "[두 행 입력](/kr/dbms/tables/tag/data-input-mutation/)" "[구간 조회](/kr/dbms/tables/tag/query-analysis/)" >}}

{{< dbms-cards >}}
tables/tag/table-structure-schema|측정 단위와 컬럼 설계|시간축과 거리축, 허용 범위, 파형과 이진 데이터
tables/tag/tag-metadata|센서 속성 관리|설치 위치와 상태, JSON, ARRAY를 태그별로 관리
tables/tag/tag-data-update-correction|잘못된 값 보정|원본 유지 여부와 NULL 처리, ROLLUP 재구성
tables/tag/patterns-scenarios|센서·계량기·차량 모델|공장 데이터와 건물 내 여러 설비가 공유하는 계량기 분석
{{< /dbms-cards >}}

<a id="이-장의-구성"></a>

## 수집을 시작한 뒤 확인할 일

| 상황 | 살펴볼 내용 |
|---|---|
| 계측 전에 센서 목록부터 등록 | [tagmetaimport](/kr/dbms/tables/tag/tagmetaimport/)로 CSV를 읽고 측정 행과 별도로 등록 건수 확인 |
| 과거 패킷이 다시 들어옴 | [중복 제거와 보관 정책](/kr/dbms/tables/tag/operations-lifecycle/)에서 검사 기간과 삭제 범위 결정 |
| 센서별로 늦게 들어온 값 확인 | [TAG 조회와 통계](/kr/dbms/tables/tag/query-analysis/#tag-stat-axis-schema)에서 축 범위와 최근 행 구분 |
| 이상 신호를 조건으로 반복 검색 | [인덱스 선택](/kr/dbms/tables/tag/index-performance/)에서 이름·축 범위와 값 조건 분리 |
| 정정 실패 또는 통계 컬럼 오류 | [증상별 문제 해결](/kr/dbms/tables/tag/constraints-errors-troubleshooting/)에서 태그·시간 조건과 축 타입 확인 |
| 장기간의 시간별 통계 필요 | [ROLLUP](/kr/dbms/tables/rollup/)에서 자동 집계와 구간별 재구성 선택 |

## 실습과 지원 범위

각 문서는 별도의 실습 테이블을 사용합니다. 준비 SQL의 테이블이 이미 있으면 다른 업무 객체인지
확인하고, 임의로 삭제하지 않습니다. 성공 예제와 실패를 확인하는 예제를 분리해 실행하며
정리 SQL은 해당 실습에서 만든 객체에만 적용합니다.

TAG DATA UPDATE는 Standard Edition 전용입니다. 자동 중복 검사 기간, METADATA ALTER와
LSL/USL의 세부 작업도 Edition별 범위를 확인합니다. SQL INSERT, Append의 처리 응답,
저장 버퍼 반영과 인덱스·통계 처리 시점은 [입력한 값이 보이는 시점](/kr/dbms/architecture/visibility/)에서 구분합니다.
