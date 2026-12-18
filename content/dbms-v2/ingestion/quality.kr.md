---
type: dbms-v2
toc: true
title: 빈 값·중복·늦게 도착한 데이터
weight: 50
description: 파일의 빈칸, 숫자 0과 SQL NULL을 구분하고 재전송한 행을 어떻게 판단할지 결정합니다.
---

{{< dbms_since "v9.0.0" >}} Standard

## 수량이 없다는 말의 두 가지 의미

재고를 확인한 결과 0개라면 수량은 숫자 0입니다. 아직 확인하지 않았다면 NULL입니다.
문자 '0'은 길이 1인 문자열입니다. 아래 네 행은 ID, 수량, LABEL 순서입니다.
마지막 칸을 비워 둔 행과 따옴표로 빈 문자열을 표시한 행을 비교하세요.
두 값을 빈 문자열로 보관할지 결측으로 처리할지는 데이터의 의미에 따라 정합니다.

{{< v2-lab "nulls" "두 종류의 빈칸과 숫자 0이 있는 네 행" >}}

수량이 0인 행과 문자 '0'인 행은 집계에 남습니다.
[빈칸과 건수 비교 실습](/kr/dbms-v2/cookbook/null-count/)에서는 ID와 LABEL 두 열만 있는
별도 CSV 세 행으로 `COUNT(*)`와 `COUNT(label)`을 비교합니다.

 CSV의 빈 문자열을 보존하는 기능은
[9.0에서 새로 만든 TRANSACTION](/kr/dbms-v2/tables/transaction/table-structure-schema/#empty-values)에 적용됩니다.
[실행할 수 있는 CSV와 SQL](/kr/dbms-v2/files/read/formats/csv/#empty-load)에서 빈 문자열 리터럴 `''`과의 차이도 확인하세요.

## 중복을 판단할 키

| 상황 | 확인할 기준 |
|---|---|
| 장비가 같은 시각에 서로 다른 두 값을 측정 | 센서 이름과 시각 외에 측정 순번이 있는지 확인 |
| 네트워크 복구 후 같은 파일을 재전송 | 입력 버전과 원본 행의 키로 이전 적재와 대조 |
| 기존 작업 번호의 상태 변경 | 트랜잭션과 [키 충돌 시 갱신 규칙](/kr/dbms-v2/tables/transaction/insert-on-duplicate-key-update/) 선택 |
| 뒤늦게 도착한 과거 측정 | 장비 시각과 수신 시각 구분, 해당 [집계 구간 재검토](/kr/dbms-v2/tables/rollup/rollup-rebuild/) |

`ON ERROR IGNORE`는 기존 값을 바꾸는 옵션이 아닙니다.
같은 태그 이름으로 여러 번 측정하는 것은 정상일 수 있습니다. 테이블의 키 정책과 원본의 이벤트 의미를 함께 확인합니다.
