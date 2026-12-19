---
type: dbms
title: "논리 데이터베이스 분리와 현재 DB 확인"
weight: 30
toc: true
description: "공장별로 이름이 같은 테이블을 관리할 때 현재 연결의 DB와 객체 소유자를 구분합니다. 논리 DB를 나눠도 인스턴스 자원은 공유합니다."
aliases:
  - /dbms/operations-configuration-recovery/multi-database/
  - /dbms-9.0/operations-configuration-recovery/multi-database/
---

{{< dbms_since "v8.7.0" >}}

예를 들어 A 공장과 B 공장에서 모두 `sensor_event`를 사용할 수 있습니다.
DB 이름으로 데이터를 분리하고, 두 공장의 기록을 함께 볼 때는 대상 객체를 명확히 지정합니다.

| 이름 | 해석 |
|---|---|
| `sensor_event` | 현재 DB와 현재 사용자 |
| `SYS.sensor_event` | 현재 DB 안에서 SYS가 소유한 테이블 |
| `manual_multidb_a.SYS.sensor_event` | 명시한 DB의 SYS 소유 테이블 |

## 적용 범위

- 다중 데이터베이스는 Standard Edition 기능입니다.
- 논리 데이터베이스는 별도 서버 프로세스나 자원 할당량을 만들지 않습니다.
- 객체 이름은 `object`, `owner.object`, `database.owner.object`의 최대 세 부분입니다.
- 다른 데이터베이스를 지정할 때 소유자를 생략하지 않습니다.
- 마운트된 데이터베이스는 활성 데이터베이스와 다른 읽기 전용 백업 조회 경로입니다.

## 도입 전 결정 사항

1. 데이터베이스별 소유자와 애플리케이션 사용자를 정합니다.
2. `CONNECT`와 객체별 최소 권한을 정의합니다.
3. 연결 풀이 연결을 빌려주고 돌려받을 때 현재 DB를 어떻게 초기화하는지 확인합니다.
4. 백업 단위, 복구 순서와 마운트된 데이터베이스 이름 규칙을 정합니다.
5. 데이터베이스별 사용량과 장애를 구분할 모니터링 기준을 마련합니다.

## 빠른 검증

전용 Standard 실습 환경에서 SYS로 시작합니다. `manual_multidb_a`와 `manual_multidb_b`가
없는지 확인합니다. `IF NOT EXISTS`는 같은 이름의 기존 DB도 그대로 사용하므로,
이미 존재한다면 예제의 두 이름을 일괄 변경합니다. 테이블 생성이나 입력이 실패하면 중단하고
마지막 삭제 단계로 넘어가지 마세요.

```sql
CREATE DATABASE IF NOT EXISTS manual_multidb_a;
CREATE DATABASE IF NOT EXISTS manual_multidb_b;
```

두 생성 문장이 성공한 뒤 **같은 SQL 연결**에서 A로 전환하고 현재 이름을 확인합니다.
프로그램에서 문장마다 새 연결을 열면 직전 `USE`의 설정이 이어지지 않습니다.

```sql
USE manual_multidb_a;
SELECT CURRENT_DATABASE();
```

`MANUAL_MULTIDB_A`인지 확인한 뒤 첫 테이블을 만듭니다.

```sql
CREATE LOG TABLE sensor_event (
    event_time DATETIME,
    message    VARCHAR(100)
);
INSERT INTO sensor_event VALUES (SYSDATE, 'from-a');
```

이제 B로 전환합니다. 결과가 여전히 A이면 다음 `CREATE`를 실행하지 마세요.

```sql
USE manual_multidb_b;
SELECT CURRENT_DATABASE();
```

`MANUAL_MULTIDB_B`를 확인한 뒤 B의 테이블에 입력합니다.
다른 데이터베이스에 있기 때문에 두 테이블 이름이 같아도 됩니다.

```sql
CREATE LOG TABLE sensor_event (
    event_time DATETIME,
    message    VARCHAR(100)
);
INSERT INTO sensor_event VALUES (SYSDATE, 'from-b');
```

이제 `데이터베이스.소유자.테이블` 형식으로 두 곳을 조회합니다. `SYS`로 생성했다는 전제입니다.

```sql
SELECT message FROM manual_multidb_a.SYS.sensor_event;
SELECT message FROM manual_multidb_b.SYS.sensor_event;
```

마지막 `USE`로 B에 연결했더라도 첫 결과는 `from-a`, 둘째는 `from-b`입니다.
`ERR-02024`가 뜨면 새 테이블을 만들려는 연결이 여전히 A인지, 이전 실습 객체가 있는지 확인합니다.
`ERR-02839`가 뜨면 데이터베이스 이름과 생성 성공 여부를 확인합니다. 오류를 무시하고
다음 `INSERT`를 실행하면 다른 데이터베이스에 값을 쓸 수 있습니다.

이제 기본 DB로 돌아가 **이 실습에서 새로 만든 DB 두 개만** 정리합니다.
`CASCADE FORCE`는 대상의 객체와 활성 연결에 영향을 주므로 공유 환경에서 실행하지 마세요.

```sql
USE MACHBASEDB;
SELECT CURRENT_DATABASE();
```

현재 DB가 `MACHBASEDB`이고 두 실습 DB를 사용하는 다른 연결이 없는지 확인한 뒤 실행합니다.

```sql
DROP DATABASE manual_multidb_a CASCADE FORCE;
DROP DATABASE manual_multidb_b CASCADE FORCE;
```

`USE database_name`은 현재 연결의 데이터베이스를 변경합니다. 트랜잭션, 열린 커서,
준비된 문장(*prepared statement*)과 Appender가 있는 상태에서 전환하지 마십시오. 다른 데이터베이스의 객체는
`database.owner.object`로 명시합니다.

## 권한 경계

사용자는 대상 데이터베이스의 `CONNECT` 권한과 실제 객체 작업에 필요한 권한을 모두 가져야
합니다. 데이터베이스 생성, 삭제, 권한 SQL은
[계정과 권한](/kr/dbms/operations/security/privileges/)을 참고하십시오. 운영 계정에
관리자 권한을 일괄 부여하지 않습니다.

## 애플리케이션 연결

<a id="94-python"></a>
<a id="95-nodejs"></a>
<a id="97-net"></a>

SDK마다 초기 데이터베이스를 지정하는 옵션 이름과 연결 풀 초기화 동작이 다릅니다. 각 SDK의
연결 문서에서 지원 여부를 확인하고, 연결을 빌린 직후 다음 값을 검증합니다.

```sql
SELECT CURRENT_DATABASE();
```

다른 DB 이름이 반환되면 그 연결의 조회나 쓰기를 보류합니다. 앱이 지정한 초기 DB와
이전 요청의 `USE`가 남았는지 확인하고 같은 연결에서 다시 대조합니다.

언어별 설정은 [개발 및 애플리케이션 연동](/kr/dbms/connect/)을,
서버와 SDK 호환성은
[서버와 SDK 호환성](/kr/dbms/reference/support-scope-constraints/compatibility-xma-protocol/)을
참고하십시오.

## 백업과 복구

백업 전에 포함할 활성 데이터베이스와 복구 순서를 기록합니다. 여러 활성 DB가 들어 있는 전체
인스턴스 이미지를 단일 논리 DB 복원이나 마운트에 사용할 수는 없습니다.
마운트된 DB는 읽기 전용이며 `USE`로 전환할 수 없습니다. 현재 DB에서
`마운트별칭.소유자.테이블`로 조회합니다. [백업 유형별 사용 경로](/kr/dbms/reference/support-scope-constraints/backup-mount/#image-type)와
[마운트 조회 예제](/kr/dbms/operations/admin/backup-restore-mount/#query-database-mount)를 함께 확인합니다.

## 운영 체크리스트

- 연결 직후와 연결 풀 재사용 직후 `CURRENT_DATABASE()`가 기대값인가
- SQL과 모니터링이 동일 이름의 다른 데이터베이스 객체를 혼동하지 않는가
- 사용자에게 대상 데이터베이스와 객체의 최소 권한만 부여했는가
- 백업과 복구 훈련에서 모든 대상 데이터베이스를 확인했는가
- 데이터베이스 삭제 전에 열린 연결, 객체와 백업 보존 조건을 확인했는가

정확한 `CREATE/DROP/USE DATABASE` 문법은
[DATABASE 문법](/kr/dbms/sql/syntax/database-syntax/)을 참고하십시오.
