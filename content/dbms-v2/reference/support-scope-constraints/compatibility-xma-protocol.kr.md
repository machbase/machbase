---
type: dbms-v2
title: 서버·드라이버와 Native 프로토콜 호환성
weight: 90
toc: true
original: /kr/dbms/reference/support-scope-constraints/compatibility-xma-protocol/
description: 접속 성공 뒤에도 타입의 실제 반환 형식, 바인딩과 취소 동작을 확인합니다.
---

같은 SQL을 서버 콘솔과 앱에서 각각 실행해 시간 정밀도, NULL, 배열 길이와 실제 반환 타입을 비교하세요.
설치된 드라이버는 [SDK 선택 및 지원 범위](/kr/dbms-v2/connect/sdk-support-scope/)에서 대조합니다.

{{< dbms_since >}}

## 9.0으로 옮기는 앱에서 확인할 항목

{{< dbms_since "v9.0.0" >}}

새 서버에서 로그인이 되더라도 입력과 조회까지 같은 결과를 내는지 확인해야 합니다.
제품 버전, 앱이 실제로 불러온 [드라이버 버전](#sdk-버전-확인), 연결에서 양쪽이 지원하는
Native 통신 버전은 서로 다른 값입니다. 물리 백업의 호환 여부는 [META 버전](/kr/dbms-v2/reference/support-scope-constraints/compatibility-version/#dbms-90-array-meta)으로
따로 판단합니다.

| 먼저 실행할 작업 | 앱에서 확인할 것 |
|---|---|
| 날짜와 시각 읽기 | [TIME의 소수 초](/kr/dbms-v2/sql/types/time/)가 필요한 자릿수까지 남는지 확인 |
| 길이가 다른 측정 배열 읽기 | [4.0.5 지원 여부](#array-extension-negotiation)와 행의 실제 길이 확인 |
| 빈 문자열 또는 0바이트 입력 | [입력 API에 따른 NULL과 빈 값](#실제-빈-값의-전송)을 따로 시험 |
| 같은 준비문을 다른 값으로 재실행 | [실행 후 반환 타입 정보](#native-드라이버의-타입-정보-갱신)가 바뀔 때 앱의 읽기 방식 확인 |
| 긴 조회 취소 | [SDK별 취소 방식](/kr/dbms-v2/connect/sdk-support-scope/)과 취소 후 같은 연결을 계속 쓸 수 있는지 확인 |

예를 들어 8.7 드라이버로 기존 길이 3의 배열을 읽는 데 성공했어도 길이 2 또는 빈 배열을
같이 받을 수 있다고 판단하면 안 됩니다. 9.0에서 새 데이터 타입과 가변 길이 배열을 쓸 때는
서버와 드라이버 **모두** Native 4.0.5 지원 여부를 확인하세요.

## 서버와 SDK 버전 호환 표

다음은 **8.5와 8.7.0 간**의 기본 연결과 기능 범위입니다. 9.0의 새 타입과 입력 기능은 위 점검표를 따릅니다.

| 서버 버전 | 8.5 클라이언트 드라이버 | 8.7.0 클라이언트 드라이버 |
|-----------|:---------------------:|:---------------------:|
| **8.7.0 서버** | 제한적 호환 | 완전 호환 |
| **8.5 서버** | 완전 호환 | 하위 호환, 8.7.0 이름 API 미지원 |

- **완전 호환**은 같은 버전의 조합입니다. 에디션·테이블·SDK별 지원 범위는 여전히 적용됩니다.
- **제한적 호환**은 기본 연결이 가능해도 새 서버의 이름 기반 바인딩 같은 기능을 쓰지 못할 수 있음을 뜻합니다.
- **하위 호환**에서는 8.5 서버가 제공하는 기능만 사용할 수 있습니다.

## Machbase 8.7.0 SDK의 주요 변경 사항

{{< dbms_since "v8.7.0" >}}

### AUTH KEY 인증 확장

8.7.0으로 이전할 때는 설치한 클라이언트가 서버에 등록한 공개키와 같은 서명 방식을
지원하는지 확인합니다. AUTH KEY는 Cluster의 8.5.0, Standard의 8.5.3부터 사용할 수 있습니다.

- 지원 서명 방식은 `ECDSA`, `RSA_PKCS1_V15`, `RSA_PSS`입니다.
- 8.5를 사용하는 경우에도 패치와 드라이버 종류에 따라 지원 방식이 다릅니다.
  8.7.0으로 전환할 때는 인증을 지원하는 해당 버전의 드라이버로 새 연결을 먼저 확인합니다.

아래는 기존 사용자에게 키를 추가하는 형식입니다. 생략 기호를 실제 **공개키**로 바꾸고
만료일과 설명을 지정합니다. [키 등록과 교체 절차](/kr/dbms-v2/operations/security/authentication-auth-key/)에서
활성 상태와 새 연결을 확인한 뒤 기존 키를 정리하세요.

```text
-- AUTH KEY 등록 (서버)
ALTER USER app_user ADD AUTH KEY (
    KEY='-----BEGIN PUBLIC KEY-----\n...\n-----END PUBLIC KEY-----\n',
    VALID_BEFORE='2047-12-31',
    COMMENT='app_user key'
);
```

### 연결 문자열 호환성

Machbase SQLCLI와 ODBC에서는 다음 옵션으로 인증 모드와 키 파일, 서명 방식을 지정합니다.

```ini
AUTH_MODE=CHALLENGE;
AUTH_KEY_FILE=./private_key.pem;
AUTH_SIG_SCHEME=ECDSA;
```

8.5 드라이버는 빌드에 따라 `AUTH_SIG_SCHEME`을 처리하지 않을 수 있습니다.
옵션을 전달한 뒤 실제 [서명 방식과 클라이언트 지원 범위](/kr/dbms-v2/operations/security/authentication-auth-key/#auth-sig-scheme)를 대조하세요.

### Nullable 메타데이터

결과 컬럼이 NULL을 허용하는지 확인하는 API와 서버 및 SDK 조합별 제약은
[Nullable 메타데이터 지원 범위](/kr/dbms-v2/connect/sdk-support-scope/#support-scope-sdk-nullable-metadata)를
참고하십시오. 호환성을 점검할 때는 서버와 클라이언트 버전을 함께 기록합니다.

### Named Bind Parameter

이름이 있는 매개변수를 서버에 준비된 문장으로 전달하는지, 위치 순서로 바인딩하는지,
클라이언트에서 SQL 문자열로 변환하는지는 SDK마다 다릅니다.
[SDK 기능 지원 범위](/kr/dbms-v2/connect/sdk-support-scope/#support-scope-sdk-transaction-prepare-bind)에서
사용하는 클라이언트의 동작을 확인하십시오.

### ARRAY와 선택 컬럼 Append

숫자 ARRAY와 선택 컬럼 APPEND는 8.7부터 지원합니다. 9.0에서는 [Native 버전별 지원 범위](#array-extension-negotiation)를 확인하세요.

SQL에서 `A[0]`은 첫 원소입니다. Machbase 전용 SDK의 희소 배열과 요소별 Append 위치도
0부터 셉니다. 기존 코드가 1부터 센 경우에만 위치를 1씩 낮추세요.
저장된 원소 순서와 JDBC의 첫 매개변수 번호 1, `java.sql.Array`의 부분 읽기 위치는 유지합니다.

Cluster Edition은 coordinator, broker와 warehouse를 모두 ARRAY를 지원하는 같은 DBMS
빌드로 구성합니다. 혼합 버전 상태에서는 ARRAY DDL이나 ARRAY 데이터를 사용하는
작업을 시작하지 마십시오.

SQL과 SDK별 요구사항은
[숫자 ARRAY 타입](/kr/dbms-v2/sql/types/array/)과
[Sparse ARRAY와 선택 컬럼 Append API](/kr/dbms-v2/connect/data-input-load-export/array-append/)를
참고하십시오.

## SDK 버전 확인

아래는 **이미 연결한 프로그램 안에서** 드라이버 버전을 읽는 코드입니다.
서버는 [V$VERSION](/kr/dbms-v2/operations/install/validation-checklist/#version)에서 별도로 확인합니다.
드라이버의 버전 문자열만으로 실제 통신에서 사용하는 기능을 확정할 수는 없습니다.

### JDBC

```java
Connection conn = DriverManager.getConnection(url, props);
DatabaseMetaData meta = conn.getMetaData();
System.out.println("Driver: " + meta.getDriverVersion());
```

### Machbase SQLCLI

```c
SQLGetInfo(conn, SQL_DRIVER_VER, buf, sizeof(buf), NULL);
```

### ODBC

```c
SQLGetInfo(conn, SQL_DRIVER_VER, buf, sizeof(buf), NULL);
```

## 업그레이드 권장 사항

**9.0으로 전환할 때**는 기존 드라이버로 읽을 데이터와 새 드라이버가 필요한 데이터를 구분합니다.
[버전별 SQL 변경](/kr/dbms-v2/reference/support-scope-constraints/compatibility-version/#upgrade90)과
실제 반환 결과를 함께 점검한 후 새 열 타입을 배포하세요.

**8.5에서 8.7.0으로 전환할 때**는 다음 사항을 확인합니다.

1. 서버와 SDK를 같은 버전(8.7.0)으로 함께 업그레이드하십시오.
2. SDK를 순차적으로 업그레이드하는 경우, 업그레이드 기간 동안 8.5 SDK가 8.7.0 서버에 제한적으로 연결될 수 있음을 인지하십시오.
3. AUTH KEY 인증을 사용하는 경우 SDK를 가장 먼저 업그레이드하십시오.
4. Nullable 메타데이터를 애플리케이션 로직에 사용하는 경우 서버와 SDK를 모두 8.7.0으로
   업그레이드하십시오.
5. Named Bind Parameter의 이름 기반 SDK API를 사용하는 경우 서버와 SDK를 모두 8.7.0으로
   업그레이드하십시오.
6. ARRAY 또는 선택 컬럼 Append를 사용하는 경우 서버는 Machbase DBMS 8.7.0으로,
   클라이언트는 해당 기능이 포함된 SDK 빌드로 업그레이드하십시오. Cluster Edition은
   모든 노드를 함께 맞춥니다.

## 실제 빈 값의 전송

{{< dbms_since "v9.0.0" >}}

하나의 빈 문자열도 전달 방법에 따라 뜻이 다릅니다. 아래 표에서 앱의 실제 호출 방법을 찾으세요.

| 입력 | 의미 |
|---|---|
| SQL 리터럴 `''` | 기존 SQL NULL |
| SQLCLI 명시 길이 0 | protocol 4.0.5 지원 조합의 실제 빈 입력 |
| SQLCLI SQL_NULL_DATA | SQL NULL |
| SQLCLI SQL_NTS 빈 문자열 | 기존 NULL 정책 유지 |
| JDBC setString("") / setText("") | 기존 NULL 정책 유지 |
| JDBC 길이 0 stream / 빈 byte 배열 | protocol 4.0.5 지원 조합의 실제 빈 입력 |

서버와 드라이버가 함께 protocol 4.0.5를 지원해야 합니다. 구서버에 실제 빈 bind를 보낼 수
없는 새 드라이버는 미지원 오류를 반환하며 NULL로 대체하지 않습니다. 기존 드라이버의
NULL bind 의미는 유지합니다. 패키지 버전과 통신 protocol 번호는 다른 값입니다.

UTF-8 경계 절삭이나 인코딩 함수가 생성한 실제 빈 결과는 SQL NULL과 구분해 읽습니다.
조회, 변환에서 빈 값을 보존하더라도 기존 테이블, 컬럼의 저장 형식이 이를 보존하지 못하면
INSERT는 오류입니다. Cluster는 관련 함수를 지원하는 같은 버전으로 구성합니다.

[SQLCLI 바인딩](/kr/dbms-v2/connect/cli-odbc/#실제-빈-값과-null-바인딩)과
[JDBC 예제](/kr/dbms-v2/connect/jdbc/prepared-types/#빈-인코딩-입력을-명시적으로-바인딩)를 참고하십시오.

## 9.0 숫자 ARRAY와 Native 버전 {#array-extension-negotiation}

{{< dbms_since "v9.0.0" >}}

서버와 SDK 양쪽이 Native 4.0.5 이상이면 가변 길이와 대형 ARRAY 메타데이터를 자동으로 사용합니다. 별도 기능 플래그는 필요 없습니다. 8.7(4.0.4)은 상한 1,024 이하에서 선언 길이와 같은 dense 값과 전체 NULL을 처리합니다. 짧은 값, 빈 배열 또는 상한 1,024 초과 컬럼의 메타데이터 요청은 호환 오류를 반환합니다.

예를 들어 `A DOUBLE[3]`의 네 값을 비교합니다. 앱에서는 SQL 질의의
[ARRAY_LENGTH 결과](/kr/dbms-v2/sql/types/array/#배열의-길이와-null-확인)와 받은 배열의 길이를 대조하세요.

| 입력 | 실제 길이 | 4.0.4에서 확인할 점 |
|---|---:|---|
| `[10,NULL,30]` | 3 | 선언 길이와 같은 배열. 가운데 원소만 비어 있음 |
| `[10,30]` | 2 | 짧은 배열이므로 4.0.5 필요 |
| `[]` | 0 | 빈 배열이므로 4.0.5 필요 |
| `NULL` | NULL | 배열 전체가 없는 상태 |

### 전송 형식이 필요한 드라이버 구현자용

| 값 | dense 길이 헤더 |
|---|---|
| 원소 1~1,024개 | 기존 16비트 길이 |
| 빈 배열 | 16비트 `0xFFFE` |
| 원소 1,025~65,536개 | 16비트 `0xFFFF` 뒤에 32비트 길이 |

길이는 big-endian이며 비트맵과 원소가 이어집니다. SQLCLI, JDBC, Python의 희소 입력은
1,025원소부터 원소 NULL을 유지하는 확장 dense로 전송할 수 있습니다. 4.0.5의 APPEND에서
배열 위치 1,024부터 32비트 위치 형식을 사용합니다.

## Native 드라이버의 타입 정보 갱신

{{< dbms_since "v9.0.0" >}}

연결 요청과 응답의 버전이 모두 4.0.5 이상이면 시간대 규칙, 새 타입, 동적 입력 타입을 사용합니다. `0x45`는 서버가 선택한 지역의 시차 전환 규칙을 보내는 문자열
필드입니다.

| 단계 | 드라이버 처리 |
|---|---|
| Prepare | `CMD_UNKNOWN_TYPE` (184)는 길이와 scale이 0인 설명 전용 값 |
| NULL | 타입 미지정은 `CMD_NUL_TYPE` (24). 타입 지정은 입력 방향에 `0x80`을 더하고 실제 타입과 길이 0 두 개를 전송 |
| `""` | 방향 비트를 설정하지 않고 할당 길이 1, 값 길이 0 |
| Execute | `CMI_P_COLUMNS_ID`가 있으면 첫 행 전에 결과 설명 교체. 0행에도 적용하며 입력 설명과 이름은 유지 |
