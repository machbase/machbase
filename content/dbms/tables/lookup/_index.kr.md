---
type: dbms
title: LOOKUP 테이블
weight: 50
toc: true
description: 센서·설비 기준표를 저장하고 기본 키, 메모리 사용량, 측정값과의 조인, 기준 변경의 영향을 확인합니다.
nextstep: tables/lookup/overview-use-criteria
aliases:
  - /dbms/lookup-table-usage/
  - /dbms-9.0/lookup-table-usage/
---

{{< dbms_since >}}

**LOOKUP 테이블**은 코드나 이름을 키로 삼아 여러 기록에서 공통으로 사용하는 기준 정보를 찾는 테이블입니다.
측정값마다 장비의 제조사와 모델명을 반복해서 저장하는 대신, 조회할 때 장비 번호로 기준표를 연결할 수 있습니다.

센서 `TEMP-01`의 측정값은 매초 들어오지만 설치 장소, 단위, 운영 상태는 가끔 바뀝니다.
이런 **현재 기준 정보**를 LOOKUP에 두고 측정 이력과 센서 이름으로 연결합니다.
서버를 다시 시작해도 정보가 유지되며, 조회할 때는 메모리에 올린 전체 행과 인덱스를 사용합니다.

{{< dbms-path "센서 기준표 만들기" "[저장 범위 결정](/kr/dbms/tables/lookup/overview-use-criteria/)" "[키와 컬럼 설계](/kr/dbms/tables/lookup/table-structure-schema/)" "[테이블 생성](/kr/dbms/tables/lookup/create-alter-drop/)" "[속성 변경](/kr/dbms/tables/lookup/data-input-mutation/)" "[측정값과 조인](/kr/dbms/tables/lookup/query-analysis/)" >}}

{{< dbms-cards >}}
tables/lookup/primary-key-policy|설비별 키 결정|이름이 바뀌는 장비, 제품과 지역으로 정해지는 가격
tables/lookup/sequence-column|번호 생성|NEXTVAL로 번호를 생성하고 직접 100을 입력한 뒤 다음 번호 확인
tables/lookup/json-column-query|장치별 설정 검색|단위와 경보 한계를 JSON 경로에서 읽고 숫자로 비교
tables/lookup/predicate-update-delete|여러 행을 한 번에 변경|지역·상태로 대상 행을 세고 상태 갱신과 퇴역 설비 삭제
{{< /dbms-cards >}}

<a id="이-장의-구성"></a>

## 기준 정보를 바꾼 뒤 결과 확인

| 상황 | 살펴볼 내용 |
|---|---|
| 임계값을 바꾸자 어제 측정값도 경보로 표시됨 | [코드·설비·임계값 사례](/kr/dbms/tables/lookup/patterns-scenarios/)에서 현재 기준과 당시 기준의 차이 확인 |
| 센서 이름 외에 위치로도 자주 조회 | [기본 키와 보조 인덱스](/kr/dbms/tables/lookup/index-performance/)에서 메모리 사용량 고려 |
| 서버 재시작 또는 백업 복원 | [운영과 복구](/kr/dbms/tables/lookup/operations-lifecycle/)에서 대표 키와 조인 결과 대조 |
| 기본 키·메모리·변경 오류 | [오류 번호와 해결 방법](/kr/dbms/tables/lookup/constraints-errors-troubleshooting/)에서 제약 확인 |

재시작 뒤 원본에서 다시 만들 수 있는 임시 상태에는 [VOLATILE](/kr/dbms/tables/volatile/)을,
여러 업무 변경을 한 번에 확정하거나 취소해야 할 때는 [TRANSACTION](/kr/dbms/tables/transaction/)을 함께 검토하세요.
