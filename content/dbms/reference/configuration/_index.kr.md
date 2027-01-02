---
type: dbms
title: 서버 설정 찾기
weight: 20
toc: true
description: 기동 설정 파일, 내장 기본값, 현재 서버와 세션의 값을 대조하고 적용 범위를 확인합니다.
nextstep: reference/configuration/configuration
aliases:
  - /dbms-9.0/reference/configuration/
---

**서버 설정**은 DBMS가 사용할 포트, 메모리 한도, 저장 위치 같은 동작 조건을 정합니다. 설정 파일에 기록한 값과
현재 적용 중인 값은 재기동이나 동적 변경 여부에 따라 다를 수 있습니다.

설비 수집기가 접속하지 못할 때는 연결하려는 주소와 **서버가 실제 사용하는 포트**부터 확인하세요.
같은 호스트에 서버가 두 개라면 하나의 설정 파일을 바꾸고 다른 인스턴스의 값을 조회할 수 있습니다.
SQL을 실행할 수 없으면 [서버 기동과 연결 진단](/kr/dbms/troubleshooting/server-connection/)에서 시작하세요.

{{< dbms-path "설정 확인 순서" "서버 홈과 접속 포트" "에디션·라이선스" "서버 기본값과 적용값" "세션 값" "변경 방법" >}}

{{< dbms_since >}}

서버의 시작 설정 파일은 `$MACHBASE_HOME/conf/machbase.conf`입니다.
배포 파일에서 지정한 값, 서버 내장 기본값, 실행 중인 서버와 연결이 사용하는 값은 다를 수 있습니다.

| 현장 질문 | 먼저 확인할 항목 |
|---|---|
| 포트 5656에 접속되지 않음 | [PORT_NO와 BIND_IP_ADDRESS](/kr/dbms/reference/configuration/configuration/#서버-기본-설정), Cluster는 [Broker의 서비스 포트](/kr/dbms/reference/configuration/configuration-2/#broker-설정) |
| 대시보드 조회가 끊기거나 스키마 변경이 대기 | [세 가지 제한 시간](/kr/dbms/reference/configuration/configuration/#timeout-scope)과 [연결별 값](/kr/dbms/reference/system-catalog/virtual/#vsession) |
| 메모리 한도에 16 TiB로 표시됨 | [설정 상한과 현재 사용량](/kr/dbms/reference/configuration/configuration/#memory-budget), [Express 정책](/kr/dbms/operations/license/) |
| 날짜가 하루 전으로 표시됨 | [세션의 시간대와 입력 시차](/kr/dbms/reference/configuration/configuration-timezone/#session-zone) |
| 전체 디스크 사용량과 Express 경고가 다름 | [저장소 비율과 DBS 사용량](/kr/dbms/reference/system-catalog/virtual/#vstorage_usage) |
| 파일 몇 행만 조회해도 임시 공간이 필요함 | [원격 READ의 임시 공간](/kr/dbms/reference/configuration/configuration/#read-remote-properties)와 [부분 읽기 조건](/kr/dbms/files/read/remote-read/ranges/#conditions) |

## 하위 섹션

| 섹션 | 설명 |
|------|------|
| [설정 프로퍼티 사전](/kr/dbms/reference/configuration/configuration/) | Standard의 주요 설정과 단위, 실행 중 변경할 수 있는 항목 |
| [클러스터 설정 프로퍼티 사전](/kr/dbms/reference/configuration/configuration-2/) | Coordinator·Deployer·Lookup·Broker·Warehouse의 연결 목적과 포트 |
| [PVO Cache 프로퍼티 사전](/kr/dbms/reference/configuration/pvo-cache/) | SQL 실행 계획 캐시(PVO Statement Cache) 관련 프로퍼티 |
| [Timezone 설정 사전](/kr/dbms/reference/configuration/configuration-timezone/) | 타임존 프로퍼티 및 클라이언트별 타임존 설정 방법 |

## 프로퍼티 확인 방법

연결한 서버의 종류와 버전부터 확인합니다. 다음은 9.0에서 사용할 수 있는 조회입니다.

```sql
SELECT edition, binary_signature, tx_savepoints FROM v$version;
```

`EDITION`은 서버 에디션입니다. 예를 들어 Standard에서 `TX_SAVEPOINTS`가 1이면 저장점을 지원합니다.
Express 적용 여부와 저장소 한도는 [라이선스 정보](/kr/dbms/reference/system-catalog/virtual/#vlicense_info)에서 따로 확인합니다.

서버 실행 중에 현재 프로퍼티 값을 확인하려면 `v$property` 시스템 뷰를 조회합니다.

```sql
-- 전체 프로퍼티 조회
SELECT name, value, type FROM v$property ORDER BY name;

-- 특정 프로퍼티 조회
SELECT name, value, min, max
  FROM v$property
 WHERE name = 'PORT_NO';
```

현재 값과 서버에 내장된 기본값을 함께 보려면 확인할 항목만 선택하세요.

```sql
SELECT name, value, type, deflt, min, max
FROM v$property
WHERE name IN ('PORT_NO', 'MAX_SESSION_COUNT', 'SESSION_IDLE_TIMEOUT_SEC',
               'SESSION_QUERY_TIMEOUT_SEC', 'DDL_LOCK_TIMEOUT', 'SQL_LOGGING')
ORDER BY name;
```

| 표시 | 읽는 방법 |
|---|---|
| `VALUE` | 지금 접속한 서버가 사용하는 값. 세션에서 재정의한 값은 [V$SESSION](/kr/dbms/reference/system-catalog/virtual/#vsession)에서 확인 |
| `DEFLT` | 해당 서버의 내장 기본값. 설정 파일에 적힌 값과 별개 |
| `TYPE` | 설정값의 형식. BOOLEAN은 `TRUE`나 `FALSE`로 표시될 수 있음 |
| `MIN`·`MAX` | 숫자형의 허용 범위. 문자형·BOOLEAN은 NULL일 수 있으며 온라인 변경 허용 여부와는 별개 |

예를 들어 `PORT_NO`의 `DEFLT`가 5656이어도 `VALUE`가 다르면 클라이언트는 실제 적용 포트를 사용해야 합니다.
현재 값과 기본값이 같아도 설정 파일에 같은 값이 명시됐는지 이 조회만으로는 알 수 없습니다.
[페이지 캐시 설정의 실제 예](/kr/dbms/reference/configuration/configuration/#memory-budget)를 참고하세요.

## 동적 변경 가능 프로퍼티

아래 예시는 **서버 전역 값을 바꿉니다**. 조회만 하려면 건너뛰세요.
`SYS` 또는 대상 데이터베이스의 `ALTER` 권한을 확인한 뒤, 전용 실습 환경에서 필요한 문장 하나만 실행합니다.
변경 전 `VALUE`를 기록하고 [동적 변경 대상과 제약](/kr/dbms/reference/configuration/configuration/#dynamic-keys)을 확인하세요.

```sql
ALTER SYSTEM SET TRACE_LOG_LEVEL = 3;
ALTER SYSTEM SET PVO_CACHE_MAX_MEMORY_SIZE = 536870912;
```

같은 서버에서 `V$PROPERTY`의 `VALUE`를 다시 확인하세요. 시험이 끝나면 이전 값으로 복원합니다.
다음 기동에도 설정을 유지하려면 해당 노드의 설정 파일에도 반영하세요.
`ERR-02290`이 발생하면 해당 키를 실행 중 바꿀 수 있는지, 라이선스가 값을 고정하는지 확인합니다.

## SQL 로그 설정

SQL 트레이스 로그와 새 세션에 적용되는 서버 기본값은 [SQL_LOGGING](/kr/dbms/reference/configuration/configuration/#sql_logging)을 참고하세요.

## IVF 메모리 설정

[VECTOR_IVF_MEMORY_LIMIT](/kr/dbms/reference/configuration/configuration/#vector_ivf_memory_limit)은 서버 시작 시 적용하는 IVF 전용 메모리 예산입니다.
