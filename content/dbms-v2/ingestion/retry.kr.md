---
type: dbms-v2
toc: true
title: 오류 진단과 안전한 재시도
weight: 70
description: 처리 상태를 먼저 확인하고 결과가 남아 있는 행을 제외한 뒤 재처리합니다.
---

{{< dbms_since "v9.0.0" >}} Standard

## 실행 결과 확인

같은 물리 연결에서 `VALIDATE`나 `ON ERROR IGNORE`를 실행한 직후 아래를 조회합니다.
기본 적재나 준비 단계의 실패 뒤에는 직전 진단이 남을 수 있습니다.

```sql
SELECT execution_id, operation, target_table, status, apply_status,
       read_rejected, target_rejected, inserted_rows
FROM V$INSERT_RESULT;
```

| APPLY_STATUS와 필요한 경우 STATUS | 다음 행동 |
|---|---|
| NOT_APPLIED + VALID | 저장 전 검사만 통과. 입력 수와 대상이 맞으면 실제 적재 실행 |
| NOT_APPLIED + INVALID | 거부 사유를 확인하고 원본을 수정한 뒤 같은 조건으로 재검증 |
| PENDING_COMMIT | 같은 연결에서 정상 행을 확정할지 취소할지 결정 |
| COMMITTED 또는 APPLIED | 저장된 키는 제외하고 거부된 행만 준비 |
| ROLLED_BACK | 취소 범위와 데이터를 확인하고 다시 수행 |
| PARTIAL 또는 UNKNOWN | 먼저 대상의 키·건수·시간 범위 확인. 전체 파일 재입력 보류 |

진단 뷰 세 개의 [컬럼과 보관 한도](/kr/dbms-v2/reference/system-catalog/virtual-table-full/#insert-errors),
[오류 행 찾기](/kr/dbms-v2/files/read/troubleshooting/#load-errors)에서 원인을 확인합니다.

## 재처리 파일 만들기

1. 읽기 단계에서 실패한 파일과 해당 레코드의 시작 줄을 확인합니다.
2. 키 중복은 입력 중복과 대상 충돌로 나눕니다. 어느 행을 유지할지 업무 규칙으로 결정합니다.
3. 수정한 행만 별도 파일로 저장해 검사합니다. 다른 세션이 같은 키를 추가했다면 대조를 반복합니다.
4. 실제 적재 후 원본 전체에서 기대한 키 수와 측정 건수를 확인합니다.

외부 연결 풀을 사용한다면 [진단 결과와 미리보기 정보](/kr/dbms-v2/sql/syntax/system-session-alter-syntax/#insert-preview)를
보관한 뒤 초기화하고 연결을 반환합니다. [다섯 건 재처리 실습](/kr/dbms-v2/ingestion/validate-load/)을 따라 해 보세요.
