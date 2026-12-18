---
type: dbms-v2
title: 서버 설정 찾기
weight: 20
toc: true
original: /kr/dbms/reference/configuration/
description: 설정 파일의 기본값, 실제 서버에 적용된 값과 변경 가능한 범위를 구분합니다.
---

예를 들어 Express에서 설정 파일의 메모리 값을 바꿨는데도 그대로라면 [라이선스 고정값](/kr/dbms-v2/operations/license/)부터 확인하세요.
동일한 이름을 가진 여러 설치가 있다면 접속 포트와 서버 홈도 함께 기록합니다.

{{< v2-path "설정 확인 순서" "서버와 에디션" "설정 파일" "현재 적용값" "재기동 필요 여부" >}}

{{< dbms_since >}}

Machbase 서버는 `$MACHBASE_HOME/conf/machbase.conf` 파일에 정의된 프로퍼티를 통해 동작을 제어합니다. 이 섹션은 각 프로퍼티의 허용 범위와 기본값을 빠르게 찾아볼 수 있는 레퍼런스입니다.

## 하위 섹션

| 섹션 | 설명 |
|------|------|
| [설정 프로퍼티 사전](/kr/dbms-v2/reference/configuration/configuration/) | 서버 기본 설정, 성능, 보안, 로그 등 Standard Edition 전체 프로퍼티 목록 |
| [클러스터 설정 프로퍼티 사전](/kr/dbms-v2/reference/configuration/configuration-2/) | Cluster Edition 전용 Coordinator, Broker, Warehouse 설정 |
| [PVO Cache 프로퍼티 사전](/kr/dbms-v2/reference/configuration/pvo-cache/) | SQL 실행 계획 캐시(PVO Statement Cache) 관련 프로퍼티 |
| [Timezone 설정 사전](/kr/dbms-v2/reference/configuration/configuration-timezone/) | 타임존 프로퍼티 및 클라이언트별 타임존 설정 방법 |

## 프로퍼티 확인 방법

서버 실행 중에 현재 프로퍼티 값을 확인하려면 `v$property` 시스템 뷰를 조회합니다.

```sql
-- 전체 프로퍼티 조회
SELECT name, value, type FROM v$property ORDER BY name;

-- 특정 프로퍼티 조회
SELECT name, value, min, max
  FROM v$property
 WHERE name = 'PORT_NO';
```

## 동적 변경 가능 프로퍼티

서버 재시작 없이 `ALTER SYSTEM SET` 명령으로 변경할 수 있는 프로퍼티도 있습니다.

```sql
ALTER SYSTEM SET TRACE_LOG_LEVEL = 3;
ALTER SYSTEM SET PVO_CACHE_MAX_MEMORY_SIZE = 536870912;
```

변경 후 `v$property`를 조회하면 적용 여부를 확인할 수 있습니다. 재시작이 필요한 프로퍼티를 동적으로 변경하면 오류가 반환됩니다.

## SQL 로그 설정

SQL 트레이스 로그와 새 세션에 적용되는 서버 기본값은 [SQL_LOGGING](/kr/dbms-v2/reference/configuration/configuration/#sql_logging)을 참고하세요.

## IVF 메모리 설정

[VECTOR_IVF_MEMORY_LIMIT](/kr/dbms-v2/reference/configuration/configuration/#vector_ivf_memory_limit)은 서버 시작 시 적용하는 IVF 전용 메모리 예산입니다.
