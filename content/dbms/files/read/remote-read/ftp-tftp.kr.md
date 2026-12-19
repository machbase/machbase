---
type: dbms
title: FTP·FTPS·TFTP 파일 조회
weight: 20
toc: true
description: FTP의 TLS 전환, FTPS 및 TFTP를 구분하고 인증 설정에 맞는 주소와 계정을 선택합니다.
nextstep: files/read/operations
aliases:
  - /dbms/dfq/remote-read/ftp-tftp/
  - /dbms-9.0/dfq/remote-read/ftp-tftp/
---

{{< dbms_since "v9.0.0" >}}

먼저 전송 서버가 연결을 시작할 때부터 TLS를 쓰는지, FTP 연결을 맺은 뒤 TLS로 전환하는지 확인합니다.
주소의 스킴이 달라지면 필요한 권한과 옵션도 달라집니다. 서버에 설치한
CA와 계정 파일을 사용하는 절차는 [TLS와 계정 파일](/kr/dbms/files/read/operations/#remote-read-auth)을
참고하십시오.

| 방식 | 주소와 옵션 | 계정과 권한 |
|---|---|---|
| 익명 FTP | `ftp://host/path.csv` | 인증 절을 생략한 endpoint 권한 |
| 계정 FTP | `ftp://host/path.csv` | 호스트에 맞는 .netrc 계정과 `USING NETRC` 권한 |
| 명시적 TLS | `ftp://host/path.csv`, `source.ftp.tls=required` | FTP endpoint, 신뢰 CA, 사용한 인증 출처의 권한 |
| Implicit FTPS | `ftps://host/path.csv` | FTPS endpoint, 신뢰 CA, 사용한 인증 출처의 권한 |
| TFTP | `tftp://host/path.csv` | 인증 절을 생략한 endpoint 권한 |

`source.ftp.tls`는 `none` 또는 `required`입니다. FTP 기본은 `none`입니다.
`required`는 제어 연결의 TLS 전환과 데이터 연결 보호를 요구합니다. 전환에 실패하면
오류가 발생합니다. FTPS는 연결 시작부터 TLS를 사용하므로 별도 전환 옵션이 필요하지
않습니다. `ftps://`에 `none`을 지정하거나 TFTP에 FTP 옵션을 지정하면 오류입니다.

## 실행 예제

[실습 서비스](/kr/dbms/files/read/remote-read/#setup)의 `ftp.sql`을 사용합니다.
정상 CSV의 ID 범위는 1~100, `v`의 합계는 50,500입니다.
전용 실습 서버의 설정 파일에서 CA와 `.netrc`를 준비합니다. 다음 SYS 예제의 호출별 옵션은
실습에서 만든 서버 파일을 선택합니다. 익명 FTP 예제는 계정이 지정되지 않은 `localhost`
주소를 사용합니다. 평문 FTP의 계정과 데이터는 전송 중 암호화되지 않습니다. TFTP는 이 실습처럼 별도 계정이 필요 없는 작은 파일을 지정합니다.

**익명 FTP로 CSV 읽기**

```sql
SELECT id, v
FROM READ(
    'source=ftp://localhost:18210/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG'
)
ORDER BY id;
```

**FTP에서 .netrc 계정으로 읽기**

```sql
SELECT id, v
FROM READ(
    'source=ftp://127.0.0.1:18210/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG',
    'source.ftp.netrc_file=/tmp/dfq-read-lab/ftp.netrc'
)
ORDER BY id;
```

**명시적 FTP TLS로 CSV 읽기**

```sql
SELECT id, v
FROM READ(
    'source=ftp://127.0.0.1:18211/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG',
    'source.ftp.tls=required',
    'source.tls.ca_file=/tmp/dfq-read-lab/ca.pem',
    'source.ftp.netrc_file=/tmp/dfq-read-lab/ftp.netrc'
)
ORDER BY id;
```

**연결 시작부터 TLS를 사용하는 FTPS**

```sql
SELECT id, v
FROM READ(
    'source=ftps://127.0.0.1:18990/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG',
    'source.tls.ca_file=/tmp/dfq-read-lab/ca.pem',
    'source.ftp.netrc_file=/tmp/dfq-read-lab/ftp.netrc'
)
ORDER BY id;
```

**TFTP에서 작은 CSV 읽기**

```sql
SELECT id, v
FROM READ(
    'source=tftp://127.0.0.1:18069/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG'
)
ORDER BY id;
```

각 조회는 동일한 `ID`, `V` 100행을 반환합니다. FTP의 파일 형식 처리 방법은
[포맷별 문서](/kr/dbms/files/read/formats/)에서 확인합니다.
전체 조회는 `/tmp/dfq-read-lab/sql/ftp.sql`을 실행합니다.

## 여러 파일과 인증 설정 {#multi-ftp}

명시적 TLS의 `ftp://`와 연결부터 TLS를 쓰는 `ftps://`는 서로 다른 입력 방식입니다.
한 목록에는 같은 스킴의 주소만 넣고 [각 주소의 권한](/kr/dbms/files/read/operations/#list-privileges)을 확인하세요.

[실습 서비스](/kr/dbms/files/read/remote-read/#multi-lab)의 두 CSV를 조회합니다. 각 SQL은 ID 1–4의 네 행을 반환합니다. 같은 호출에서는 같은 URI 방식을 사용하고 모든 접속 대상의 권한을 확인합니다.

### 익명 FTP와 계정 FTP

```sql
SELECT id, v
FROM READ(
    'ftp://localhost:18210/multi-1.csv',
    'ftp://localhost:18210/multi-2.csv',
    'header=true'
)
ORDER BY id;

SELECT id, v
FROM READ(
    'sources=ftp://127.0.0.1:18210/multi-1.csv,ftp://127.0.0.1:18210/multi-2.csv',
    'header=true',
    'source.ftp.netrc_file=/tmp/dfq-read-lab/ftp.netrc'
)
ORDER BY id;
```

계정 파일을 사용할 때는 호스트별 항목을 확인합니다. 사용자 이름과 비밀번호를 주소에 넣지 마세요.

### FTP 명시적 TLS와 FTPS

```sql
SELECT id, v
FROM READ(
    'ftp://127.0.0.1:18211/multi-1.csv',
    'ftp://127.0.0.1:18211/multi-2.csv',
    'header=true',
    'source.ftp.tls=required',
    'source.tls.ca_file=/tmp/dfq-read-lab/ca.pem',
    'source.ftp.netrc_file=/tmp/dfq-read-lab/ftp.netrc'
)
ORDER BY id;

SELECT id, v
FROM READ(
    'sources=ftps://127.0.0.1:18990/multi-1.csv,ftps://127.0.0.1:18990/multi-2.csv',
    'header=true',
    'source.tls.ca_file=/tmp/dfq-read-lab/ca.pem',
    'source.ftp.netrc_file=/tmp/dfq-read-lab/ftp.netrc'
)
ORDER BY id;
```

첫 문장은 FTP에서 TLS 전환을 요구합니다. 둘째 문장은 처음부터 TLS로 연결합니다. TFTP에는 FTP 계정이나 TLS 옵션을 지정할 수 없습니다.

### TFTP

```sql
SELECT id, v
FROM READ(
    'tftp://127.0.0.1:18069/multi-1.csv',
    'tftp://127.0.0.1:18069/multi-2.csv',
    'header=true'
)
ORDER BY id;
```
