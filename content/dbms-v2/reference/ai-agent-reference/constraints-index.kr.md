---
type: dbms-v2
title: 기능별 제약 찾기
weight: 50
toc: true
original: /kr/dbms/reference/ai-agent-reference/constraints-index/
description: 지원 여부를 묻는 질문에는 서버 버전, 대상 테이블과 실제 실행 위치가 필요합니다.
nextstep: reference/ai-agent-reference/terminology-disambiguation
---

{{< dbms_since >}}

> 건물에 속한 장비를 재귀 SQL로 찾고, 그 장비의 사용량을 TAG 테이블에서 읽을 수 있나요?

한 문장 안에서도 **테이블을 어디에서 읽는지**에 따라 답이 달라집니다.
9.0 Standard에서 `WITH RECURSIVE`의 시작 행과 다음 단계의 행을 만드는 부분은
TRANSACTION 테이블을 사용합니다. 탐색을 끝낸 후에는 결과를 TAG와 연결할 수 있습니다.
[건물별 집계 실습](/kr/dbms-v2/cookbook/building/)에서 건물·장비 관계는 `BIM_NODE`,
실제 측정값은 `BIM_USAGE`가 맡습니다.

| 오류가 나타난 위치 | 무엇을 확인할까요? |
|---|---|
| 최초 노드를 선택하거나 다음 노드를 찾는 부분 | TAG를 직접 읽거나 뷰·다른 CTE를 통해 읽는지 확인합니다. [ERR-02392](/kr/dbms-v2/reference/error-codes/#recursive-input)의 메시지에 나온 입력을 찾으세요. |
| 관계 탐색이 끝난 뒤의 SELECT | 계량기 이름의 중복과 기간 조건을 확인합니다. 같은 계량기가 여러 설비에 속할 수 있습니다. |

## 제약별 확인 질문

| 범주 | 이렇게 질문하면 확인 범위가 좁아집니다 |
|---|---|
| [에디션과 테이블 타입](/kr/dbms-v2/reference/support-scope-constraints/) | Standard에서 사용한 테이블과 같은 기능이 Cluster의 해당 테이블에도 있나요? |
| [SQL 조건과 SET 대상](/kr/dbms-v2/sql/syntax/) | 검색 조건에 쓸 수 있는 열을 `SET`에서도 바꿀 수 있나요? |
| [TAG](/kr/dbms-v2/tables/tag/constraints-errors-troubleshooting/) | 태그명만 지정해도 되나요? 측정 시각 조건은 어느 범위여야 하나요? |
| [ROLLUP](/kr/dbms-v2/troubleshooting/rollup/) | 뒤늦게 도착한 자료를 따라잡는 작업과 이미 처리한 과거 구간의 정정이 같은가요? |
| [LOG](/kr/dbms-v2/tables/log/constraints-errors-troubleshooting/) | 저장한 로그 한 행을 수정해야 한다면 이 테이블을 계속 사용할 수 있나요? |
| [TRANSACTION](/kr/dbms-v2/tables/transaction/constraints-errors-troubleshooting/) | 두 번째 UPDATE가 0행이어도 첫 번째 변경이 커밋될 수 있나요? |
| [LOOKUP](/kr/dbms-v2/tables/lookup/constraints-errors-troubleshooting/) | 코드 하나와 조건에 맞는 여러 기준값의 수정 범위가 어떻게 다른가요? |
| [VOLATILE](/kr/dbms-v2/tables/volatile/constraints-errors-troubleshooting/) | 재시작 후 값을 다시 채울 수 있나요? 한 행을 바꿀 때 기본 키를 지정했나요? |

오류가 발생하면 버전·에디션, 테이블 정의, 원래 SQL과 오류 전문을 함께 보관하세요.
도움받을 때는 인증 정보를 제거하고 관련 열 이름, 타입과 조건의 관계는 유지합니다.

## 9.0 SQL 검증

{{< dbms_since "v9.0.0" >}}

- **문장 경계**를 확인합니다. 한 SQL 요청에는 문장 하나를 보냅니다.
  재귀 CTE와 이를 소비하는 마지막 SELECT는 한 문장이므로 도중에 나누지 않습니다.
- **커밋 시점**을 확인합니다. 데이터 변경 뒤에 DDL이 있으면
  [선행 커밋](/kr/dbms-v2/tables/transaction/transaction/#ddl90)에 도달했는지 별도로 확인합니다.
- **열의 역할과 타입**을 확인합니다. TAG의 `BASETIME`에는 `DATETIME`을 사용합니다.
  매개변수의 타입을 추론할 수 없으면 [타입이 지정된 NULL](/kr/dbms-v2/connect/concepts-common/#bind90)로 전달합니다.

이전 버전에서 사용한 문장을 옮길 때는 [9.0 변경 사항](/kr/dbms-v2/reference/support-scope-constraints/compatibility-version/#upgrade90)도 비교하세요.
