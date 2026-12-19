---
type: dbms
title: "사용자 생성·만료와 계정 폐기"
weight: 20
toc: true
description: "신규 계정의 사용 범위를 확인하고 비밀번호 만료 전에 교체합니다. 계정 삭제 뒤에도 남을 수 있는 기존 연결을 먼저 정리하세요."
aliases:
  - /dbms/security-access-control/account/
  - /dbms-9.0/security-access-control/account/
---

{{< dbms_since >}}

예제의 `app_user`는 시험용 수집 계정입니다. 앱이 어떤 DB와 테이블을 사용하는지
파악하고, 계정 생성·권한 설정과 실제 앱 연결을 별도 단계로 확인합니다.
코드 블록의 비밀번호는 모두 예시입니다. 실제 배포에 사용하거나 변경 이력에 남기지 마세요.

<a id="create-delete-user"></a>

## 사용자 생성과 삭제

```sql
CREATE USER app_user IDENTIFIED BY 'App#Strong123' PASSWORD POLICY HIGH;

SELECT USER_ID, NAME, PWD_POLICY_LEVEL, VALID_BEFORE
  FROM M$SYS_USERS
 WHERE NAME = 'APP_USER';
```

조회 결과에 `APP_USER`가 표시되는지 확인합니다. `PWD_POLICY_LEVEL`이 2인지,
`VALID_BEFORE`에 만료일이 있는지도 봅니다. 기본 데이터베이스와 다른 논리 DB에 접속하려면
해당 DB의 `CONNECT`를 따로 부여합니다. 아래 예시는 이미 생성된 `factory_a`와
그 안의 `SYS.sensor_log`가 필요합니다.

```sql
GRANT CONNECT ON DATABASE factory_a TO app_user;
GRANT SELECT, INSERT ON TABLE factory_a.sys.sensor_log TO app_user;
```

### 비밀번호를 교체할 때

만료일, 연결 풀과 예약 작업이 사용하는 계정을 확인하고 앱의 자격 증명 배포와 같은 작업으로
계획합니다. 새 비밀번호와 정책을 함께 지정할 수 있습니다.

```sql
ALTER USER app_user IDENTIFIED BY 'App#Changed456' PASSWORD POLICY HIGH;
```

변경 후에는 기존 연결을 재사용하지 말고 새 연결로 로그인과 대상 테이블 접근을 확인합니다.
앱의 예약 작업이 이전 값으로 연결을 계속 시도하지 않는지도 확인합니다.

### 계정 사용을 종료할 때

다음 예제는 사용자를 유지할 때는 건너뜁니다. 소유 객체가 있으면 삭제할 수 없으므로,
앱의 연결 재생성을 중단하고 [활성 세션](#drop-user-active-session), [테이블 권한](/kr/dbms/operations/security/privileges/#checklist-diagnosis-privileges)과
소유 객체의 처리 계획을 먼저 확인하세요.

```sql
DROP USER app_user;
```

계정을 삭제하면 그 계정의 기존 디렉터리와 엔드포인트 READ 권한도 정리됩니다.
같은 이름으로 계정을 다시 생성해도 SQL 객체와 파일 접근 권한은 별도로 대조해야 합니다.
필요한 DFQ 권한을 다시 부여한 뒤 해당 계정에서 검증하세요.

`SYS` 계정과 현재 연결 중인 자기 계정은 삭제할 수 없습니다. `machsql`에서 다른 계정으로
작업을 계속하려면 `CONNECT user/password;`로 새 세션 인증을 수행하거나 클라이언트를 다시
연결합니다.

<a id="drop-user-active-session"></a>

### 활성 세션이 있는 사용자 삭제

다른 관리자 세션이 사용자를 삭제해도 해당 사용자로 이미 인증한 세션은 즉시 종료되지
않습니다. 기존 세션은 로그인할 때 보존한 사용자명과 내부 ID를 유지하지만, 삭제된 사용자는
새로 접속할 수 없고 `M$SYS_USERS`에서도 조회되지 않습니다. 삭제 전 활성 세션을 확인하고
애플리케이션 연결을 먼저 종료합니다.

Machbase 8.7.0부터 기존 세션의 사용자 컨텍스트는
[CURRENT_USER와 SESSION_USER 함수](/kr/dbms/sql/functions/functions-full/#current-session-user)로
확인할 수 있습니다.

<a id="policy-password"></a>

## 비밀번호 정책

| 정책 | 주요 동작 |
|---|---|
| `NONE` | 호환성을 위한 기본 정책. 강도와 만료 제약 없음 |
| `LOW` | 길이와 문자 조합을 검사 |
| `HIGH` | LOW 검사, 최근 비밀번호 재사용 제한, 유효기간 적용 |

LOW와 HIGH는 10자 이상의 비밀번호를 요구합니다. 대소문자 검사 방식은
`ENABLE_CASE_SENSITIVE_PASSWORD` 설정의 영향을 받습니다. HIGH는 설정 시점에서 90일 뒤를
`VALID_BEFORE`로 기록합니다. 다음 예제에서는 새 사용자에게 HIGH를 적용한 뒤 새 비밀번호와 함께
LOW로 바꾸므로 두 시점의 정책과 만료일을 각각 조회해 비교합니다.

```sql
CREATE USER reader_user
  IDENTIFIED BY 'Reader#Strong123'
  PASSWORD POLICY HIGH;

ALTER USER reader_user
  IDENTIFIED BY 'Reader#Changed456'
  PASSWORD POLICY LOW;
```

정책만 단독으로 바꾸는 대신 새 비밀번호를 함께 지정합니다. 현재 정책과 만료일은 다음처럼
확인합니다.

```sql
SELECT USER_ID, NAME, PWD_POLICY_LEVEL, VALID_BEFORE
  FROM M$SYS_USERS
 ORDER BY USER_ID;
```

`PWD_POLICY_LEVEL`은 `0=NONE`, `1=LOW`, `2=HIGH`입니다. 애플리케이션에 비밀번호를 직접
기록하지 말고 운영 환경의 비밀 관리 수단을 사용하십시오. 전체 문법은
[USER/AUTH 문법](/kr/dbms/sql/syntax/user-auth-syntax/#create-drop-alter-user)을
참고하십시오.
