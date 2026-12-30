---
type: dbms
toc: true
title: 8.7에서 9.0으로 이전하기
weight: 10
description: 기존 서버의 파일을 새 엔진으로 바로 열 수 있는지부터 확인합니다. 물리 형식이 다르면 기존 환경에서 데이터를 논리적으로 반출해야 합니다.
---

> **전역 STAGE 전환 전 확인**　Standard QP 카탈로그 형식 4는 이전 형식의 DB와 백업을 직접 사용할 수 없습니다. [원본 보존과 새 DB 준비](/kr/dbms/stage/restore/#format)를 먼저 확인하세요.

{{< dbms_version_status "changed" "v9.0.0" >}}

> 8.7의 물리 DB와 백업을 9.0에서 그대로 기동·마운트·복원할 수 없습니다.
> 기존 환경과 복구 가능한 백업을 보존하고, 별도의 새 DB에 이관하세요.

{{< dbms-path "버전 전환" "기존 버전 기록" "논리 반출" "새 DB 적재" "업무 대조" "전환 결정" >}}

8.5에서 시작한다면 [8.7에서 지원이 끝난 기능](/kr/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-870)과
[9.0 지원 종료 항목](/kr/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-900)을 순서대로 확인하세요.
설정 파일에 남은 키도 거부되는 경우와 허용되지만 무시되는 경우가 있습니다.
예를 들어 `COLLECTOR_TIMEOUT_SEC`는 9.0에서 `V$PROPERTY`에 표시돼도 설정값이 작동하지 않습니다.

## 1. 어떤 파일과 프로그램이 영향을 받나요?

| 구성 요소 | 8.7 | 9.0 | 점검 |
|---|---|---|---|
| Standard META | 17.0 | 19.0 | 새 인스턴스와 새 저장소 준비 |
| Cluster META | 17.0 | 18.0 | 구성 노드와 지원 전환 방식 확인 |
| Native 프로토콜 | 4.0.4 | 4.0.5 | 신규 타입, 배열, NULL과 바인딩 확인 |

META의 major와 minor를 모두 대조합니다. [물리 호환성 표](/kr/dbms/reference/support-scope-constraints/compatibility-version/#dbms-90-array-meta)에서
8.5 계열도 확인할 수 있습니다. 드라이버가 기존 SQL을 실행할 수 있다는 사실만으로 물리 파일 호환성을 판단하지 마세요.

### 기존 저장소 형식 식별과 이전 {#storage-format}

구형 시험 설치본의 데이터 경로에 `transaction.pg`가 남아 있다면 먼저 해당 DB를 만든 버전을 확인합니다. 9.0의 `transaction.store`로 자동 변환되지 않습니다.

1. 기존 버전에서 스키마와 데이터를 내보내고 원본을 보존합니다.
2. 별도의 빈 경로에 새 DB를 만들고 스키마와 데이터를 적재합니다. 기존 저장소가 남은 경로에서는 생성이나 오프라인 복원이 거부될 수 있습니다.
3. 테이블별 행 수, 대표값, 인덱스와 업무 쿼리 결과를 대조한 뒤 서비스를 전환합니다.

디렉터리 이름만 바꾸거나 `STORE_VERSION`, `global/store_control`을 편집하지 마세요. 기동 실패 시에는 우선 마운트 상태와 접근 권한을 확인하세요.

## 2. 앱에서 먼저 고칠 항목

| 기존 코드나 운영 습관 | 적용할 수정 |
|---|---|
| SQL 두 문장을 한 실행 요청에 전송 | 문장별 호출로 분리. 오류 2850이면 두 문장 모두 실행되지 않음 |
| DML, DDL과 ROLLBACK으로 전체 작업 복구 | [DDL 전후를 분리](/kr/dbms/architecture/visibility/)하고 실제 남은 행 확인 |
| 소수 초 .1을 1밀리초로 가정 | [ISO 해석과 명시 서식](/kr/dbms/sql/functions/datetime/#iso90) 비교. 자동 인식은 100밀리초 |
| ARRAY 길이를 고정 크기 또는 INTEGER로 바인딩 | 실제 길이를 확인하고 [ARRAY_LENGTH](/kr/dbms/sql/functions/array-length/) 결과를 LONG으로 처리 |
| LOGGER와 경보 앱이 오류 문구만 파싱 | [오류 번호와 SQLSTATE](/kr/dbms/reference/error-codes/#sqlstate) 함께 비교 |
| 기존 설정 파일을 그대로 복사 | [지원 종료와 무시되는 설정](/kr/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-900)을 구분 |

## 3. 전환 승인 전 대조

기존 설치가 지원하는 도구로 원본과 스키마를 반출합니다. 새 기능인 COPY를 구버전에서 실행한다고 가정하지 마세요.
[실제 반출과 적재 절차](/kr/dbms/operations/install/upgrade/#storage-format-migration)에 따라 새 DB로 옮긴 뒤 다음 결과를 비교합니다.

- 테이블별 건수와 장비별 최초·최종 시각, NULL 수와 단위
- 계정·권한, PK·인덱스, 집계 및 보존 정책
- 앱에서 보낸 첫 INSERT와 마지막 SELECT의 결과 타입
- 오류 처리와 복구 절차, 되돌릴 대상과 전환 시점 이후에 받은 행의 처리 방법

차이가 남아 있으면 서비스를 전환하지 않습니다. [이전 후 점검](/kr/dbms/operations/install/upgrade/#upgrade-90-check)에서 순서를 확인하세요.
