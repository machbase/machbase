---
type: dbms-v2
title: 오류별 진단 경로
weight: 110
toc: true
original: /kr/dbms/reference/ai-agent-reference/error-resolution-map/
description: 일반적인 오류 번호와 개별 연산이 발생시킨 원인을 구분합니다.
nextstep: reference/error-codes
---

{{< dbms_since >}}

> `ERR-03038`이 표시되고 SYS 계정에서도 SELECT가 실패합니다. 계정 권한을 바꿔야 하나요?

같은 3038이라도 먼저 **메시지에 `DBS storage`가 있는지** 확인하세요.
9.0 Standard의 Express에서 저장소 점검 결과가 `SELECT=blocked`이면
SYS도 라이선스 뷰를 조회할 수 없습니다. 이 경우 서버 로그에서 마지막으로 성공한 점검을 찾습니다.

| 확인한 내용 | 다음 단계 |
|---|---|
| `DBS storage`와 `SELECT=blocked` | [Express 저장소 진단](/kr/dbms-v2/troubleshooting/express-3038/)에 따라 점검 시각·경로·한도와 사용량을 대조 |
| 마지막 기록이 `Failed to measure Express` | 직전 성공 기록에서 조회 허용 또는 차단 상태 확인 |
| `DBS storage`가 없는 3038 | [오류 사전](/kr/dbms-v2/reference/error-codes/)에서 전체 메시지를 읽고 [라이선스 조건](/kr/dbms-v2/operations/license/) 확인 |
| 서버에 연결하지 못함 | [서버와 연결 문제](/kr/dbms-v2/troubleshooting/server-connection/)에서 주소·포트·인증 실패부터 구분 |

저장소 문제를 조치했다면 **다음 성공 점검**의 `SELECT=allowed`와 실제 조회 결과를 확인합니다.
경고가 사라졌거나 행을 일부 삭제했다는 사실만으로 조회 재개를 판단하기 어렵습니다.

## SQL 실행 문제 진단

{{< dbms_since "v9.0.0" >}}

| 오류 또는 증상 | 먼저 확인할 질문 | 대응 |
|---|---|---|
| `ERR-02850` | 한 요청에 SQL을 두 개 이상 넣었나요? | 한 번에 한 문장씩 보냅니다. 같은 트랜잭션은 같은 연결을 유지합니다. |
| `ERR-02851` | 매개변수의 타입을 결정할 정보가 있나요? | [타입을 지정한 NULL이나 CAST](/kr/dbms-v2/reference/ai-agent-reference/sdk-api-selection-rules/#타입을-결정할-수-없는-입력)를 사용합니다. |
| `ERR-02857` | DDL을 실행할 때 저장점이 남아 있나요? | 보존할 변경과 취소할 변경을 정한 뒤 저장점과 트랜잭션을 정리합니다. |
| `ERR-02858` | 이전 조회의 커서를 닫았나요? | 필요한 결과를 읽고 커서를 닫습니다. |
| `ERR-02859` | Append가 열려 있나요? | 입력 세션을 닫고 성공·실패 건수를 확인합니다. |
| `ERR-03044` | 시간대 이름을 잘못 입력했나요? | [시간대 설정](/kr/dbms-v2/query/time-zones/)을 대조합니다. 세션 변경이 실패하면 이전 시간대가 유지됩니다. |
| ROLLBACK 후 남은 행 | 변경 뒤 DDL을 실행했나요? | [선행 커밋 결과](/kr/dbms-v2/tables/transaction/transaction/#ddl90)를 확인한 뒤 재처리 여부를 정합니다. |
| 날짜가 하루 다름 | 원본이 `Z` 또는 시차를 포함하나요? | 입력 문자열과 세션 시간대, 출력 형식을 같은 시점 기준으로 비교합니다. |

저장점·커서·Append로 DDL이 실행 전에 거절된 경우와 DDL이 앞선 변경을 확정한 뒤
실패한 경우는 결과가 다릅니다. [오류 위치](/kr/dbms-v2/reference/error-codes/#sqlstate)와
[DDL의 실제 반영 상태](/kr/dbms-v2/tables/transaction/transaction/#ddl-outcome)를 함께 보세요.

## 진단 순서

1. 발생 시각과 `ERR-XXXXX` 메시지 전문, SQLSTATE, 실패한 SQL 또는 명령을 보관합니다.
2. 서버·SDK 버전, 에디션, 접속 대상, 데이터베이스·소유자·테이블, 관련 연결 옵션을 기록합니다.
   외부에 공유할 사본에서 비밀번호·인증 키와 민감한 입력값을 제거하세요.
3. [오류 사전](/kr/dbms-v2/reference/error-codes/)에서 번호와 메시지를 함께 대조합니다.
4. 아래 표에서 실패한 작업을 찾아 [문제 해결](/kr/dbms-v2/troubleshooting/)의 확인 순서를 따릅니다.
5. 같은 조건으로 정상 여부를 확인합니다. 쓰기 중 연결이 끊겼다면 이미 반영된 행을 확인한 뒤 다시 입력할 범위를 정합니다.

| 증상 | 표를 읽고 먼저 할 일 |
|---|---|
| [서버, 인증, 연결](/kr/dbms-v2/troubleshooting/server-connection/) | 같은 장비의 접속과 원격 접속 결과를 나눠 기록합니다. |
| [입력, Append, 파일](/kr/dbms-v2/troubleshooting/item/) | 원본 건수와 거부 단계, 성공한 행을 구분합니다. |
| [쿼리, 성능, 메모리](/kr/dbms-v2/troubleshooting/performance/) | 같은 입력의 조회 시간과 결과를 받는 시간을 구분합니다. |
| [백업과 복구](/kr/dbms-v2/troubleshooting/recovery-backup/) | 이미지 경로 및 시점과 복원 대상의 원본 건수를 대조합니다. |
| [Cluster](/kr/dbms-v2/troubleshooting/cluster/) | 접속한 Broker와 실제 저장·복제 노드의 상태를 각각 확인합니다. |

예를 들어 `SQLSTATE 21000`은 단일 행 하위 쿼리에서 여러 행이 나온 경우와
시계열 후보가 동률인 경우에 모두 나타날 수 있습니다. 제품 번호가 `ERR-02391`이면
[동률 후보와 선택 기준](/kr/dbms-v2/troubleshooting/tie-conflict/)을 확인하세요.
같은 분류 코드만으로 두 상황에 같은 수정 SQL을 적용하지 마세요.
