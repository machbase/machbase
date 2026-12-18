---
type: dbms-v2
title: 테이블
weight: 60
toc: true
description: 같은 모터에서 나오는 데이터라도 보관 기간과 갱신 방식이 다릅니다. 한 행이 의미하는 사실부터 정하세요.
---

## 이력인가요, 현재 상태인가요?

{{< v2-path "선택 과정" "한 행의 의미" "고유 키와 시각" "수정·삭제 범위" "재시작 후 보관" >}}

| 저장할 사실 | 알맞은 테이블 | 설계에서 먼저 결정할 점 |
|---|---|---|
| 매초 들어오는 온도와 진동 | [TAG](/kr/dbms-v2/tables/tag/) | 이름, 기준 시각 또는 거리, 값과 단위 |
| 장애와 경보, 서비스 로그 | [LOG](/kr/dbms-v2/tables/log/) | 발생 시각과 수신 시각을 구분할 별도 열 |
| 작업 지시와 사용한 부품 재고 | [TRANSACTION](/kr/dbms-v2/tables/transaction/) | 동시에 확정할 변경 범위, PK와 UNIQUE |
| 장비 번호에 대응하는 모델과 제조사 | [LOOKUP](/kr/dbms-v2/tables/lookup/) | 기준 정보의 키와 변경 주기 |
| 새로 읽어 복구할 수 있는 현재 상태 | [VOLATILE](/kr/dbms-v2/tables/volatile/) | 재시작 후 복구할 원본과 순서 |

계측 이력에서 매시간 같은 통계를 반복한다면 [TAG ROLLUP](/kr/dbms-v2/tables/rollup/)을 추가로 검토하세요.
집계 단위와 보존 기간을 먼저 정하고 정정한 값이 통계에 반영되는 방법을 확인합니다.

## 한 테이블에 모든 값을 넣으면 어떻게 될까요?

공장에 모터가 100대 있고 모터마다 모델명이 있습니다. 초당 한 행씩 온도를 기록한다면
매초 100번 모델 이름까지 중복 저장할 필요가 있을까요?
모델은 LOOKUP, 측정값은 TAG에 저장하고 모델별 보고서를 만들 때 키로 연결할 수 있습니다.
반대로 측정 당시의 모델을 고정해야 한다면 모델 변경 이력과 적용 시각을 따로 관리해야 합니다.

[스키마 설계](/kr/dbms-v2/schema-design/) · [테이블별 기능 비교](/kr/dbms-v2/reference/support-scope-constraints/table-types-type/) · [활용 사례](/kr/dbms-v2/cookbook/)

## 기존 데이터를 바꾸기 전에

- 과거 한 행을 고쳐야 하는지, 새 이력으로 추가해야 하는지 구분합니다.
- 수정할 대상이 TAG의 측정값인지 메타데이터인지 확인합니다.
- 재시작 시점과 롤백 가능 여부는 테이블마다 다릅니다. [변경 전략](/kr/dbms-v2/schema-design/alter-data-mutation-policy/)에서 확인하세요.
