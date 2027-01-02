---
type: dbms
title: 원본·집계·표본의 차이
weight: 20
toc: true
description: 보고서의 평균, 원본 파형의 모양, 장기 보관 비용은 각각 다른 도구로 다룹니다.
aliases:
  - /dbms/core-concepts/features-concepts/
  - /dbms/core-concepts/terminology-distinction/
  - /dbms-9.0/core-concepts/features-concepts/
  - /dbms-9.0/core-concepts/terminology-distinction/
---

[백업 실습](/kr/dbms/backup/first/) · [범위 선택](/kr/dbms/backup/scope/) · [자동 정책](/kr/dbms/backup/policy/)

{{< dbms_since >}}

## 결과 한 행이 의미하는 것

| 질문 | 방법 | 결과에 남는 정보 |
|---|---|---|
| 매분 평균 온도는? | [SAMPLE BY](/kr/dbms/query/sample/) · 9.0 Standard | 구간에서 새로 계산한 값 |
| 같은 보고서를 반복 조회하려면? | [ROLLUP](/kr/dbms/tables/rollup/) | 관리되는 구간 통계 |
| 차트에 원본 일부만 표시하려면? | [SUBSAMPLE](/kr/dbms/query/subsample/) · 9.0 Standard | 입력으로 지정한 행 가운데 선택된 시각과 값 |
| 원본을 다른 곳에 전달하려면? | [COPY TO FILE](/kr/dbms/files/export/) · 9.0 Standard | SELECT로 선택한 행과 열 |
| 장애 이전 상태로 되돌리려면? | [BACKUP과 RESTORE](/kr/dbms/operations/admin/backup-restore-mount/) | 복구에 쓰는 백업 이미지 |

{{< dbms-figure "rollup" >}}

## ROLLUP 통계의 역할

TAG 테이블의 장기간 데이터를 매번 원시 행에서 집계하면 조회 범위가 커질수록 처리 비용도
증가합니다. ROLLUP은 시간축 TAG의 지정한 숫자 컬럼 등을 구간별로 집계해 반복 조회에
사용하는 기능입니다. 집계할 컬럼과 집계 방식은 ROLLUP 정의에 따라 결정됩니다.

기본 ROLLUP은 초(SEC), 분(MIN), 시간(HOUR) 계층을 구성합니다. 테이블을 만들 때
`WITH ROLLUP`을 지정하거나, 일반 `CREATE ROLLUP`으로 필요한 주기와 조건을 지정할 수 있습니다.
생성되는 객체의 이름이나 저장 구조에 의존하지 말고 공개된 ROLLUP SQL로 관리하십시오.

### 선택 기준

| 조회 패턴 | 선택 |
| --- | --- |
| 장기간의 분과 시간 단위 통계를 반복 조회 | 기본 ROLLUP 검토 |
| 집계 주기나 필터 조건을 직접 지정 | 주기와 조건을 지정한 일반 ROLLUP 검토 |
| 직접 작성한 집계 SELECT의 결과를 별도 TAG에 저장 | Standard Edition의 Custom ROLLUP 검토 |
| 첫 값과 마지막 값이 필요 | 확장 ROLLUP 검토 |
| 원시 값 조회가 대부분이거나 집계 빈도가 낮음 | ROLLUP 없이 시작하고 실행 시간을 측정 |

ROLLUP은 원시 데이터를 대신하는 보관 정책이 아닙니다. 원시 데이터의 보관 기간은 Retention
Policy로 별도 설계하고, TAG 데이터를 수정했다면 해당 범위의 ROLLUP 재구성 여부도 확인합니다.

### 집계 결과를 해석할 때

집계는 정보의 해상도를 낮춥니다. 1분 평균만 남기면 그 1분 안에 있었던 순간적인 이상값이나
개별 측정 순서를 복원할 수 없습니다. 최대와 최소값을 함께 보관하면 범위를 알 수 있지만,
이 역시 원본의 모든 정보를 보존하는 것은 아닙니다.

여러 구간의 평균을 다시 평균 내면 전체 평균과 달라질 수 있습니다. 예를 들어 2건의
평균이 10이고 8건의 평균이 20이면 전체 평균은 `(2 × 10 + 8 × 20) / 10 = 18`이며,
두 평균을 단순히 평균 낸 15가 아닙니다. 재집계에는 합계와 유효 건수 등 필요한 통계를
함께 사용하고, ROLLUP의 지원 조회 함수를 따릅니다.

ROLLUP 처리는 원본 입력과 별도로 진행되므로 최신 원본과 집계의 반영 시점이 다를 수
있습니다. 지연 도착이나 값 보정이 있다면 원본 범위, 집계 진행 상태와 재구성 필요성을
함께 확인합니다.

자세한 생성 구문, 조회 함수, 재구성 절차는 [TAG와 ROLLUP 활용](/kr/dbms/tables/rollup/)을
참고하십시오.

<a id="reduce-rollup-sample-subsample"></a>

## 데이터를 줄이는 세 가지 방법

조회할 행이 너무 많을 때 줄이는 방법이 세 가지 있습니다. 이름이 비슷하지만 **언제 계산하는지**와
**원본 값을 남기는지**가 다릅니다.

| 방법 | 계산 시점 | 결과 값 | 주 용도 |
|---|---|---|---|
| ROLLUP | 입력과 별도로 **미리** 계산해 저장 | 구간 집계로 만든 새 값 | 긴 기간의 분·시간 통계를 반복 조회 |
| SAMPLE BY | **조회할 때** 계산 | 구간 집계로 만든 새 값 | 일정한 시간 격자의 통계가 필요할 때 |
| SUBSAMPLE | **조회할 때** 계산 | 입력에서 선택한 행 | 차트에 보낼 행 수를 줄일 때 |

TAG의 ROLLUP은 구간 통계를 미리 저장하므로 매번 원본 전체를 집계하는 일을 줄일 수 있습니다.
입력과 집계가 따로 진행되므로 최근 측정값이 통계에 포함됐는지 확인해야 합니다.
구간 통계를 읽는 [전력 실습](/kr/dbms/cookbook/energy-rollup/)에서 `rollup()`을 명시한 쿼리를 확인하세요.

[SAMPLE BY](/kr/dbms/query/sample/)는 구간의 측정값으로 평균과 같은 새 값을 계산합니다.
[SUBSAMPLE](/kr/dbms/query/subsample/)은 입력으로 주어진 행에서 차트에 남길 행을 고릅니다.
따라서 원본 측정 테이블을 읽으면 실제 관측이 남고, 1분 평균을 계산한 결과를 읽으면
선택된 점도 1분 평균입니다. 최고점의 실측 시각과 측정값이 필요하다면 집계 전 원본을
입력으로 사용하고 [최댓값이 있는 행](/kr/dbms/sql/functions/arg-max/)을 함께 확인하세요.

구간이 비었을 때도 다릅니다. SAMPLE BY는 측정이 끊긴 구간이 결과에서 행째로 빠지므로, 결측을
드러내려면 `FILL`을 지정합니다. SUBSAMPLE은 있는 관측에서 고르기 때문에 없는 구간을 만들어
내지 않습니다.

SAMPLE BY와 SUBSAMPLE은 Standard Edition 기능입니다. 문법과 알고리즘별 선택 기준은
[시계열 분석 SQL](/kr/dbms/query/)을 참고하십시오.

<a id="role-retention-policy"></a>
<a id="retention-vs-delete-truncate"></a>

## Retention Policy의 역할

Retention Policy는 LOG 또는 TAG 테이블에서 보관 기간을 넘긴 데이터를 정해진 주기로
정리합니다. 데이터가 계속 유입되는 테이블의 저장 공간을 운영자가 반복적인 삭제 작업 없이
관리할 때 사용합니다.

| 요구사항 | 선택 |
| --- | --- |
| 일정 기간이 지난 데이터를 계속 자동 정리 | Retention Policy |
| 잘못 입력한 특정 범위를 즉시 제거 | 테이블 유형이 지원하는 `DELETE` |
| 지원 테이블의 전체 데이터를 비움 | `TRUNCATE TABLE` |

Retention은 적용 즉시 모든 오래된 데이터가 사라진다는 의미가 아닙니다. 정책의 실행 주기,
대상 테이블 지원 범위와 실제 삭제 상태를 함께 확인해야 합니다. LOOKUP, VOLATILE,
TRANSACTION 테이블의 수명 관리는 해당 테이블이 지원하는 명시적 DML로 처리합니다.

보관 기간은 입력량과 함께 저장 용량을 결정합니다. 초당 입력 건수에 보관 초 수를 곱하면
원본 행 수의 대략적인 규모를 예상할 수 있지만, 실제 디스크 용량에는 타입, 압축, 인덱스,
복제와 백업이 영향을 줍니다. 원본을 지우기 전에 집계의 범위와 보관 기간, 감사와 재분석에
필요한 해상도를 확인합니다. ROLLUP을 생성했다고 원본의 보관 기간이 자동 변경되지는 않습니다.

정책 생성, 적용, 해제 구문과 운영 점검은
[데이터 보존 정책](/kr/dbms/operations/admin/policy-data-retention/)을
참고하십시오.

<a id="concepts-backup-restore-mount"></a>
<a id="backup-vs-restore-mount"></a>

<a id="backuprestoremount의-관계"></a>

## Backup, Restore, Mount의 관계

세 기능은 모두 백업 데이터와 관련되지만 결과가 다릅니다.

| 기능 | 목적 | 운영 서버 | 결과 |
| --- | --- | --- | --- |
| Backup | 복구에 사용할 복사본 생성 | 실행 중 수행 가능 | 별도 경로에 백업 생성 |
| 인스턴스 Restore | 백업으로 인스턴스 복구 | 오프라인 절차 필요 | 운영 데이터베이스를 복구 |
| Mount | 백업 내용을 읽기 전용으로 확인 | 실행 중 수행 가능 | 백업을 별도 이름으로 조회 |

인스턴스 복원과 별개로, 논리 데이터베이스를 복원하는 `RESTORE DATABASE` SQL도 있습니다.
이 명령은 실행 중인 서버에서 수행하므로 오프라인 인스턴스 복원과 대상 및 절차를 구분합니다.

Backup이 성공했다는 사실만으로 복구 절차까지 검증된 것은 아닙니다. 지원하는 Edition에서
Mount로 내용을 조회하거나 격리 환경에서 Restore를 수행해 백업을 검증합니다. 백업 경로의
권한과 보존 주기도 함께 관리하십시오. Mount는 백업을 운영 데이터로 되돌리지 않으며,
마운트한 데이터에는 쓸 수 없습니다. Restore와 Mount는 Standard Edition 기능이므로
Cluster 환경에서는 해당 Edition의 백업과 장애 복구 절차를 확인합니다.

운영 계획에서는 허용 가능한 데이터 손실 구간(RPO)과 서비스 복구에 허용되는 시간(RTO)을
정합니다. 전자는 백업과 복제 간격을, 후자는 복구할 데이터 규모와 실제 복원 시간을 검토하는
기준입니다. 특정 Edition이나 백업 주기만으로 두 목표가 자동 보장되지는 않습니다.
복제본에도 잘못된 삭제가 반영될 수 있으므로 복제와 백업의 목적을 구분합니다.

명령, 권한, Edition별 지원 범위와 복구 순서는
[백업, 복원, 마운트](/kr/dbms/operations/admin/backup-restore-mount/)를
참고하십시오. 여러 logical database를 운용한다면
[다중 데이터베이스 운영](/kr/dbms/operations/admin/multi-database/)도 함께
확인하십시오.

<a id="machloader-vs-csvimport-csvexport-tagmetaimport"></a>
<a id="load-data-infile-vs-machloader"></a>

## 입력 경로 비교

작은 SQL 실습에는 `INSERT`, 애플리케이션의 연속 수집에는 지원 SDK의 Append, 파일 적재에는
`machloader` 같은 도구를 검토합니다. 도구마다 지원 테이블, 입력 형식과 실패 확인 방법이
다르므로 이름이 비슷하다는 이유로 서로 바꿔 사용할 수는 없습니다.

{{< dbms_since "v9.0.0" >}} 파일을 꼭 적재해야 하는지도 먼저 따져 봅니다. 서버에 둔 CSV, JSON, Parquet, HDF5 등을 한 번
확인하거나 가끔 분석하는 정도라면 적재하지 않고 `READ()`로 직접 조회할 수 있습니다. 적재는
반복 조회와 인덱스가 필요할 때 선택합니다. 직접 조회는 Standard Edition 기능이며 자세한 내용은
[DFQ(DIRECT FILE QUERY)](/kr/dbms/files/read/)에 있습니다.

SQL 입력, SDK, 파일 적재 도구의 선택 기준은
[데이터 입력과 반출](/kr/dbms/connect/data-input-load-export/#machloader-vs-csvimport-csvexport-tagmetaimport)을
참고하십시오.
