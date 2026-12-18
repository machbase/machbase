---
type: dbms-v2
title: TAG 측정값 정정 조건
weight: 40
toc: true
original: /kr/dbms/reference/support-scope-constraints/tag-data-update/
description: 특정 시각의 값을 정정하기 전에 대상 행과 영향받는 집계 구간을 확인합니다.
---

[TAG 정정 실습](/kr/dbms-v2/tables/tag/tag-data-update-correction/)에서 변경 전후 원본 값을 비교하세요.
메타데이터의 장비 속성을 고칠 때는 [TAG 메타데이터](/kr/dbms-v2/tables/tag/tag-metadata/)의 절차를 사용합니다.

{{< dbms_since "v8.7.0" >}}

예를 들어 온도계 `TEMP-01`의 12시 30분 값 99.0을 25.0으로 고치려면
먼저 시간축 TAG인지, 바꿀 열이 측정 데이터인지 확인합니다.

| 바꿀 대상 | 사용할 방법 |
|---|---|
| 특정 시각의 측정값 | `UPDATE table_name SET ... WHERE ...`에 태그와 시간 조건을 함께 지정 |
| 온도계의 설치 위치 | `UPDATE ... METADATA`로 태그 속성 수정 |
| 기록한 태그 이름이나 측정 시각 | 측정값 UPDATE의 SET 대상에서 제외. [원본 보존과 정정 방법](/kr/dbms-v2/tables/tag/tag-data-update-correction/#design-correction-tag) 확인 |
| 이미 만들어진 분 평균 | 원본 정정 후 [ROLLUP 재구성 가능 여부](/kr/dbms-v2/reference/support-scope-constraints/rollup/) 확인 |

{{< dbms_since "v8.7.0" >}} Standard Edition에서 사용자가 만든 시간축 TAG 테이블을 대상으로 합니다.
Cluster Edition과 TAG의 내부 저장 테이블에 대한 직접 UPDATE는 지원하지 않습니다.

## WHERE 조건별 지원 현황

아래의 O는 **조건 하나를 조합에 쓸 수 있다**는 뜻입니다.
`name = 'tag-01'`만 사용하면 시간 조건이 없고 `time = t1`만 사용하면 태그 조건이 없어
둘 다 실패합니다. 태그 선택 조건 하나와 BASETIME 조건 한 개 이상을 `AND`로 연결하세요.

| WHERE 조건 | 지원 | 비고 |
|-----------|:---:|------|
| `name = 'tag-01'` | O | 단일 태그 선택 |
| `name = ?`, `name = :tag_name` | O | positional/named bind로 단일 태그 선택 |
| `? = name`, `:tag_name = name` | O | 역방향 등치도 지원하며 컬럼-왼쪽 형식을 권장 |
| `name IN ('tag-01', 'tag-02')` | O | 리터럴/바인드 값 목록 지원, 서브쿼리 `IN`은 미지원 |
| `name LIKE 'tag-%'` | O | 패턴에 맞는 태그를 대상으로 확장 |
| `time = t1` | O | BASETIME 컬럼 등치 조건 |
| `time = ?`, `time = :base_time` | O | positional/named bind로 기준 시간 지정 |
| `? = time`, `:base_time = time` | O | 역방향 등치 지원 |
| `time BETWEEN t1 AND t2` | O | 양 끝 포함 |
| `time >= t1 AND time < t2` | O | `>`, `>=`, `<`, `<=` 조합 지원 |
| `time >= ? AND time < ?` | O | 범위 값에도 bind marker 사용 가능 |
| 한쪽 시간 조건 | O | 예: `time >= t1` |
| 데이터 컬럼 predicate | O | 예: `value > 100`, 태그/시간 조건과 함께 사용 |
| 조건 없는 UPDATE | X | 전체 TAG data UPDATE는 허용하지 않음 |
| 태그 선택 없는 시간 조건만 사용 | X | 대상 태그를 지정해야 함 |
| 시간 조건 없는 태그 조건만 사용 | X | BASETIME 범위를 지정해야 함 |
| `OR` 조건 | X | TAG data UPDATE 조건에서는 허용하지 않음 |
| 서브쿼리/집계식 | X | UPDATE 대상 결정 조건으로 사용할 수 없음 |
| 태그/축 컬럼을 함수와 연산식으로 감싼 표현식 | X | 태그 선택자와 BASETIME은 해당 컬럼을 직접 지정해야 함 |

예를 들어 `name = 'TEMP-01' AND time >= t1 AND time < t2`에서 `t1`과 `t2`는
실제 시작·종료 시각으로 바꿉니다. 이 방식이면 다음 구간과 경계가 겹치지 않습니다.
같은 시각에 여러 행이 있으면 모두 대상이 될 수 있으므로 변경 전 대상 건수와 값을 확인하세요.

매개변수는 조건의 값만 대체합니다. 같은 준비문을 다시 실행하면 새로 바인딩한 값으로
행을 고릅니다. 일치하는 행이 없으면 오류 없이 영향 행 수 0을 반환합니다.

## SET 대상 컬럼별 지원 현황

| SET 대상 | 지원 | 비고 |
|---------|:---:|------|
| 데이터 컬럼 | O | `value`, 보조 컬럼 등 사용자 데이터 컬럼 |
| `SUMMARIZED` 데이터 컬럼 | O | 원본 TAG 데이터가 갱신됨 |
| 여러 데이터 컬럼 | O | 같은 UPDATE 문에서 함께 지정 가능 |
| `name` (PRIMARY KEY) | X | 태그 이름은 변경할 수 없음 |
| `time` (BASETIME) | X | 시간 축 컬럼은 변경할 수 없음 |
| 메타데이터 컬럼 | X | `UPDATE table_name METADATA SET ...` 사용 |
| 숨김/시스템 컬럼 | X | 내부 컬럼은 UPDATE 대상이 아님 |

SET 표현식에는 상수, bind 변수, 기존 행 컬럼을 참조하지 않는 산술식과 함수, `CASE`
표현식과 문자열 연결, NULL 값(컬럼 제약이 허용하는 경우)을 사용할 수 있습니다. SET
우변에서 기존 행 컬럼을 참조할 수 없으며, 서브쿼리와 집계식도 사용할 수 없습니다.


`SET value = 25.0`은 사용할 수 있지만 `SET value = value + 1`은 기존 행의 값을 읽으므로 거부됩니다.
기존 값으로 보정량을 계산해야 하면 대상 행과 값을 먼저 확인하고 계산한 결과를 전달하세요.

## 변경 결과 확인

1. [사전 조회와 수정](/kr/dbms-v2/tables/tag/tag-data-update-correction/)에서 같은 조건으로 원본을 조회합니다.
   입력 직후 0건이면 바로 재입력하거나 대상을 넓히지 말고 같은 조회를 다시 확인합니다.
2. 원본을 보존해야 한다면 보정값과 보정 여부를 별도 열에 둡니다. 측정 무효를 나타내는
   NULL과 정상 측정값 0을 구분하세요.
3. 바꾼 구간을 다시 읽고 저장된 집계와 비교합니다. 여러 태그를 처리하다 실패하면 이미 변경된
   값과 남은 대상을 구분한 뒤 재시도합니다.

<a id="정본"></a>

## 관련 문법과 진단

실행 문법과 매개변수 정보는
[TAG data UPDATE](/kr/dbms-v2/sql/syntax/dml-syntax/tag-data-update-syntax/#tag-data-update-predicate-bind)를,
SDK별 이름과 위치 바인딩 방식은
[Named Bind Parameter](/kr/dbms-v2/sql/syntax/named-bind-parameter-syntax/)를,
진단은 [TAG 제약과 문제 해결](/kr/dbms-v2/tables/tag/constraints-errors-troubleshooting/)을
참고하십시오.
