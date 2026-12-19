---
type: dbms
title: "AUTH KEY 등록과 교체 절차"
weight: 40
toc: true
description: "서버에는 공개키를 등록하고 클라이언트는 개인키로 인증합니다. 새 키로 로그인되는지 확인한 뒤에만 이전 키를 비활성화합니다."
aliases:
  - /dbms/security-access-control/authentication-auth-key/
  - /dbms-9.0/security-access-control/authentication-auth-key/
---

{{< dbms_since "v8.5.0" >}} Cluster Edition 지원.

{{< dbms_since "v8.5.3" >}} Standard Edition 지원.

| 지금 하려는 일 | 확인할 단계 |
|---|---|
| 기존 사용자에 처음 등록 | [키 파일 준비](#auth-key-file) → [ADD AUTH KEY](#alter-user-add-auth-key) → [새 연결 확인](#auth-mode-challenge) |
| 등록한 키로 접속하지 못함 | [사용자별 활성 상태와 기간](#user-auth-key) → [인증 모드](#authentication-auth-key-challenge) → [서명 방식](#auth-sig-scheme) |
| 만료 전에 교체 | [키 롤오버](#키-롤오버) → [기존 키 비활성화](#enable-disable-auth-key) → [폐기](#delete-auth-key) |

서버가 보낸 인증 요청값에 클라이언트가 자신의 개인키로 서명합니다.
연결마다 `AUTH_MODE=PASSWORD` 또는 `AUTH_MODE=CHALLENGE`를 선택합니다.
키를 교체할 때는 연결 풀에 남은 기존 세션과 새로 인증한 연결을 구분합니다.

{{< dbms_since "v8.5.10" >}} 8.5 계열에서는 8.5.10부터 X.509 인증서를 AUTH KEY로 등록할 수 있습니다. [인증서 등록 절차](/kr/dbms-8.5/sql-reference/user-manage/)를 참고하세요.

## 준비 사항

1. 기존 앱 계정을 확인하거나, 신규 사용자는 공개키와 함께 만들 준비를 합니다.
2. 클라이언트 호스트에서 키 쌍을 생성합니다.
3. 공개키만 서버에 등록합니다.
4. 개인키 파일을 클라이언트의 비밀 저장소에 보관합니다.
5. CHALLENGE 연결을 확인한 뒤 키 만료와 교체 일정을 기록합니다.

`APP_USER`와 ID 3은 예시입니다. 기존 계정에 공개키를 추가할 때 사용자 생성 절은 건너뜁니다.
키 상태 변경과 삭제는 순서대로 실행하는 실습이 아닙니다. 현재 사용자와 해당 키 ID를 먼저 대조하세요.

지원되는 키와 AUTH KEY SQL의 전체 문법은
[USER/AUTH 문법](/kr/dbms/sql/syntax/user-auth-syntax/#auth-key)을
참고하십시오.

<a id="user-auth-key"></a>

## 사용자 AUTH KEY 관리

등록 상태는 `V$USER_AUTH_KEYS`에서 확인합니다.

```sql
SELECT KEY_ID, USER_NAME, KEY_ALGO, KEY_PARAM,
       ACTIVATED, VALID_AFTER, VALID_BEFORE, COMMENT
  FROM V$USER_AUTH_KEYS
 WHERE USER_NAME = 'APP_USER'
 ORDER BY KEY_ID;
```

`ACTIVATED`와 `VALID_AFTER`, `VALID_BEFORE`를 함께 확인합니다. 활성 상태여도 기간 밖이면
인증이 실패할 수 있습니다. `PUBKEY`에는 공개키 본문이 있으므로 일반 운영 보고서에는
포함하지 않는 것이 좋습니다.

<a id="create-user-auth-key"></a>
<a id="user-auth-key-create-user-auth-key"></a>

### CREATE USER ... WITH AUTH KEY

사용자를 만들면서 공개키를 등록할 수 있습니다. 예시 비밀번호를 교체하고, 아래 공개키 문자열은 실제 PEM의 줄바꿈을
`\n`으로 바꾼 값으로 교체합니다.

```sql
CREATE USER app_user IDENTIFIED BY 'App#Strong123'
WITH AUTH KEY (
    key='-----BEGIN PUBLIC KEY-----\n...\n-----END PUBLIC KEY-----\n',
    valid_before='2047-12-31',
    comment='initial application key'
);
```

비밀번호도 비상 복구 경로로 관리될 수 있으므로 별도의 강한 값과 정책을 사용합니다.

<a id="alter-user-add-auth-key"></a>
<a id="user-auth-key-alter-user-add-auth-key"></a>

### ALTER USER ... ADD AUTH KEY

기존 사용자에는 다음처럼 새 공개키를 추가합니다.

```sql
ALTER USER app_user ADD AUTH KEY (
    key='-----BEGIN PUBLIC KEY-----\n...\n-----END PUBLIC KEY-----\n',
    valid_before='2047-12-31',
    comment='replacement key'
);
```

등록 후 새 `KEY_ID`, 알고리즘, 활성 상태, 만료일을 조회합니다.

<a id="enable-disable-auth-key"></a>
<a id="user-auth-key-enable-disable-auth-key"></a>

### AUTH KEY 활성화와 비활성화

```sql
ALTER USER app_user DEACTIVATE AUTH KEY ID 3;
ALTER USER app_user ACTIVATE AUTH KEY ID 3;
```

비활성화는 키 메타데이터를 보존하면서 인증을 차단합니다. 운영 키를 비활성화하기 전에는 다른
인증 경로가 실제로 동작하는지 확인하십시오.

<a id="alter-expiration-auth-key"></a>
<a id="user-auth-key-alter-expiration-auth-key"></a>

### AUTH KEY 만료 변경

```sql
ALTER USER app_user
  ALTER AUTH KEY ID 3 VALID_BEFORE='2048-06-30';
```

만료일을 연장하기 전에 키 사용 주체와 보관 상태를 다시 확인합니다. 유효기간을 연장해도
키 자체가 바뀌지는 않으므로 교체 주기는 별도로 관리합니다.

<a id="delete-auth-key"></a>
<a id="user-auth-key-delete-auth-key"></a>

### AUTH KEY 삭제

```sql
ALTER USER app_user DROP AUTH KEY ID 3;
```

삭제는 되돌릴 수 없습니다. 새 키 접속 성공과 이전 키 비활성화 상태를 확인한 뒤 삭제합니다.
사용자를 삭제하면 그 사용자의 AUTH KEY도 함께 정리됩니다.

## 키 롤오버

{{< dbms-path "공개키 교체 순서" "새 키 등록" "새 연결 확인" "이전 키 비활성화" "결과 확인 후 폐기" >}}

1. 클라이언트에서 새 키 쌍을 생성합니다.
2. 새 공개키를 `ADD AUTH KEY`로 등록하고 이전 ID와 새 ID를 기록합니다.
3. 새 개인키와 CHALLENGE 모드로 새 연결을 열어 대상 DB와 업무 조회를 확인합니다.
   이 단계에서 실패한다면 기존 키를 유지하고 경로·유효 기간·서명 방식을 다시 확인합니다.
4. 사용 중인 모든 앱이 새 키를 사용하는지 확인한 뒤 이전 키를 비활성화합니다.
   새 키로는 접속할 수 있고 이전 키로는 새 연결이 실패하는지 확인합니다.
5. 관찰 기간이 끝나면 이전 키의 ID를 다시 확인하고 삭제합니다.

한 번에 기존 키를 덮어쓰지 않으면 서비스 중단 없이 교체 결과를 검증할 수 있습니다.

<a id="authentication-auth-key-challenge"></a>

## AUTH KEY challenge 인증

클라이언트는 서버에 등록된 공개키와 짝을 이루는 개인키 파일을 읽을 수 있어야 합니다. 개인키
자체는 서버에 등록하지 않습니다. 키 파일이 없거나, 등록된 키와 일치하지 않거나, 비활성 또는
만료 상태이면 CHALLENGE 인증이 실패합니다. 자동으로 PASSWORD 인증으로 전환되지 않으므로
필요한 경우 별도의 PASSWORD 연결을 명시합니다.

<a id="authentication-sys-user"></a>

## SYS AS USER 인증 제약

`SYS`도 CHALLENGE 인증을 사용하려면 `SYS` 사용자에 AUTH KEY가 등록되어 있어야 합니다.
그러나 애플리케이션 접속에는 `SYS`를 사용하지 말고, 전용 계정에 최소 권한과 키를 부여하십시오.
`SYS` 키 변경은 다른 관리 경로가 검증된 유지보수 시간에 수행합니다.

<a id="auth-mode-challenge"></a>

## AUTH_MODE=CHALLENGE

`machsql`에서는 연결 문자열과 개인키 옵션을 함께 지정합니다.

```bash
machsql -s 127.0.0.1 -P 5656 -u app_user \
  -c "AUTH_MODE=CHALLENGE" \
  -K /secure/path/app_user.key
```

JDBC 연결 속성 예시는 다음과 같습니다.

```text
jdbc:machbase://127.0.0.1:5656/machbasedb?AUTH_MODE=CHALLENGE&AUTH_KEY_FILE=/secure/path/app_user.key
```

로그나 오류 보고서에 개인키 내용, 비밀번호, 연결 문자열의 비밀값을 남기지 마세요.
키가 있는 클라이언트 호스트의 경로와 DB 서버에서 등록한 공개키의 역할은 다릅니다.

<a id="auth-key-file"></a>

## AUTH_KEY_FILE

개인키는 클라이언트 호스트에서 생성하고 공개키만 SQL 등록에 사용합니다.
예를 들어 ECDSA P-256 키 쌍은 다음처럼 만들 수 있습니다. 기존 키를 덮어쓰지 않도록
사용하지 않은 파일 이름과 접근 권한을 제한한 디렉터리에서 실행합니다.

```bash
openssl ecparam -name prime256v1 -genkey -noout -out app_user.key
openssl ec -in app_user.key -pubout -out app_user.pub
chmod 600 app_user.key
```

`chmod 600`은 개인키 노출을 줄이기 위한 운영 권장사항입니다. 실제 프로세스 계정이 파일과
상위 디렉터리를 읽을 수 있는지도 확인합니다. 공개키를 SQL 인라인 문자열로 만들 때는 다음과
같이 줄바꿈을 `\n`으로 표현합니다.

```bash
awk '{printf "%s\\n", $0}' app_user.pub
```

PKCS#8을 포함한 실제 지원 개인키 형식은 사용 중인 클라이언트와 배포 버전에서 검증하십시오.

<a id="auth-sig-scheme"></a>

## AUTH_SIG_SCHEME

| 공개키 | 사용 가능한 서명 스킴 |
|---|---|
| ECDSA P-256, P-384, P-521 | `ECDSA` |
| RSA 2048, 3072, 4096 | `RSA_PKCS1_V15`, `RSA_PSS` |

키에 맞는 기본 스킴을 사용할 수 있습니다. RSA-PSS를 명시하려면 클라이언트 옵션을 함께
지정합니다.

```bash
machsql -s 127.0.0.1 -P 5656 -u app_user \
  -c "AUTH_MODE=CHALLENGE" \
  -K /secure/path/app_user_rsa.key \
  --auth-sig-scheme=RSA_PSS
```

등록된 공개키 타입과 서명 스킴이 맞지 않으면 인증에 실패합니다.

<a id="support-scope-rsa-ecdsa-rsa-pss"></a>

## RSA / ECDSA / RSA_PSS 지원 범위

알고리즘은 보안 정책, 사용 중인 클라이언트 지원, 키 관리 시스템과의 호환성을 기준으로
선택합니다. 특정 알고리즘의 속도나 보안성을 모든 환경에 동일하게 단정하지 마십시오. 키를
등록하기 전에 실제 클라이언트로 생성, 연결, 롤오버, 폐기 전 과정을 검증합니다.
