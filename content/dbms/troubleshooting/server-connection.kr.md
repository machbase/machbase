---
type: dbms
title: 서버 기동과 연결 실패
weight: 20
toc: true
description: "서버 시작, 연결 수립, 사용자 인증 중 어느 단계가 실패했는지 먼저 확인합니다."
aliases:
  - /dbms-9.0/troubleshooting/server-connection/
---

{{< dbms_since >}}

| 관찰한 현상 | 확인할 위치 |
|---|---|
| 서버 호스트에서도 응답이 없음 | [기동 상태와 서버 로그](#start-server) |
| 로컬 접속은 성공하고 원격에서만 거절되거나 시간 초과 | [접속 주소, 포트와 수신 설정](#connection) |
| 서버가 사용자 또는 인증 관련 오류를 반환 | [인증 모드와 계정 상태](#failure-authentication) |
| 마지막 응답 누락, 연결 재설정 또는 종료 지연 | [TCP 연결 종료 점검](#tcp-close) |
| 로그인 성공 후 조회만 거절 | [객체 권한](/kr/dbms/operations/security/privileges/), [Express 오류 3038](/kr/dbms/troubleshooting/express-3038/) |

아래 명령의 5656은 예시 포트입니다. 같은 호스트에서 DB를 여러 개 운영한다면 서비스가 쓰는
`MACHBASE_HOME`과 실제 `PORT_NO`를 먼저 확인합니다.

<a id="start-server"></a>

## 서버가 시작되지 않을 때

```bash
machadmin -e
tail -100 "$MACHBASE_HOME/trc/machbase.trc"
```

서버가 이미 실행 중이면 중복 기동하지 말고 [연결 시험](#connection)으로 이동합니다.
기동하지 못했다면 로그에서 처음 실패한 시각과 앞선 경고를 찾아 다음과 대조합니다.

1. 설정한 포트를 다른 프로세스가 사용 중인지
2. Machbase 서버 OS 계정이 설치, 데이터, 로그 경로를 읽고 쓸 수 있는지
3. 파일 시스템의 공간과 inode가 충분한지
4. `machadmin -f`에서 확인한 라이선스와 [적용 에디션](/kr/dbms/operations/license/)이 예상과 일치하는지
5. 이전 프로세스와 lock 파일이 남은 원인이 무엇인지

원인을 확인하지 않은 강제 종료나 lock 파일 삭제는 피하십시오. 정상 종료가 불가능하면 로그와
프로세스 상태를 보존한 뒤 승인된 복구 절차를 사용합니다.

### TRANSACTION 공유 버퍼 변경 후 기동 실패 {#tx-buffer-recovery}

1. 기동 로그에서 `TX_TABLE_BUFFER_SIZE` 또는 메모리 부족 오류를 확인하세요.
2. `$MACHBASE_HOME/conf/machbase.conf`에서 [공유 버퍼 설정](/kr/dbms/reference/configuration/configuration/#tx-table-buffer-size)을 확인하세요.
   `0`이나 `1M` 미만의 값은 사용할 수 없습니다. `32MB`는 `32M`으로 고치세요.
3. 메모리가 부족하면 이전에 기동에 성공한 값으로 낮추세요. 설정 줄을 지우면 기본값 128 MiB로 돌아갑니다.
4. 기존 DB를 다시 생성할 필요가 없습니다. 서버를 시작한 뒤 `V$PROPERTY`의 적용값과 기동 로그의 `shared_buffers`를 확인하세요.

<a id="connection"></a>

## 연결할 수 없을 때

서버 호스트에서 먼저 로컬 연결을 시험합니다. 서버가 특정 인터페이스만 사용하도록 설정되어 있다면
`127.0.0.1` 대신 해당 수신 주소를 씁니다. 계정과 인증 방식은 실제 사용 중인 값으로 바꿉니다.

```bash
machadmin -e
machsql -s 127.0.0.1 -P 5656 -u app_user
```

비밀번호 인증에서 `-p`를 생략한 경우 machsql이 비밀번호 입력을 요청합니다.
같은 대상 인스턴스로 연결되는지 확인한 뒤 원격 환경에서만 실패한다면 다음을 확인합니다.

- 클라이언트가 사용하는 주소와 포트
- `GRANT_REMOTE_ACCESS`, `BIND_IP_ADDRESS`의 현재 값
- 운영체제 및 클라우드 방화벽과 중간 네트워크 경로
- `MAX_SESSION_COUNT` 도달 여부와 닫히지 않은 세션

```sql
SELECT NAME, VALUE
  FROM V$PROPERTY
 WHERE NAME IN ('GRANT_REMOTE_ACCESS', 'BIND_IP_ADDRESS', 'MAX_SESSION_COUNT');

SELECT ID, USER_NAME, CLOSED
  FROM V$SESSION
 ORDER BY ID;
```

`V$PROPERTY`의 수신 주소가 클라이언트가 접속하는 인터페이스에 해당하는지 확인합니다.
`V$SESSION`에서는 닫히지 않은 세션과 연결 풀 크기를 대조합니다. 리스너 설정을 바꿨다면
유지보수 시간에 재시작한 후 로컬 관리 연결과 허용한 원격 앱을 모두 시험합니다.
[접속 제어](/kr/dbms/operations/security/access-control/)의 설정 범위를 확인한 뒤 방화벽 정책과 함께 검토하세요.

<a id="failure-authentication"></a>

## 인증이 실패할 때

먼저 연결에서 선택한 인증 방식을 확인합니다. `AUTH_MODE`는 서버 `V$PROPERTY`가 아니라
클라이언트 연결 옵션입니다.

비밀번호 인증은 사용자명, 비밀번호 정책과 만료일을 확인합니다.

```sql
SELECT USER_ID, NAME, PWD_POLICY_LEVEL, VALID_BEFORE
  FROM M$SYS_USERS
 WHERE NAME = 'APP_USER';
```

AUTH KEY 인증은 등록 키와 클라이언트 옵션을 확인합니다.

```sql
SELECT KEY_ID, USER_NAME, KEY_ALGO, KEY_PARAM, ACTIVATED, VALID_BEFORE
  FROM V$USER_AUTH_KEYS
 WHERE USER_NAME = 'APP_USER'
 ORDER BY KEY_ID;
```

```bash
machsql -s 127.0.0.1 -P 5656 -u app_user \
  -c "AUTH_MODE=CHALLENGE" \
  -K /secure/path/app_user.key
```

개인키 파일이 존재하고 클라이언트 프로세스가 읽을 수 있는지, 서버의 공개키와 짝이 맞는지,
키가 활성과 유효 상태인지 확인합니다. 계정 잠금 해제나 `CREATE AUTH KEY` 같은 현행 문법에 없는
구문을 사용하지 마십시오. 등록과 교체는 [AUTH KEY 인증](/kr/dbms/operations/security/authentication-auth-key/)을
따릅니다.

## TCP 연결 종료 시 문제가 발생할 때 {#tcp-close}

클라이언트가 마지막 행을 읽은 시각과 서버가 연결을 닫은 시각을 양쪽 로그에서 대조하세요.
[`TCP_LINGER_TIMEOUT`](/kr/dbms/reference/configuration/configuration/#tcp-linger-timeout)은 서버가 TCP 연결을 닫을 때만 적용됩니다.

| 증상 | 확인과 조치 |
|---|---|
| `Connection reset by peer` | 서버가 즉시 종료했는지, 중간 네트워크 장비가 연결을 끊었는지 확인합니다. 서버의 즉시 종료로 미전송 데이터가 유실됐다면 `-1` 또는 짧은 양수로 시험합니다. |
| 마지막 응답 누락 | 결과를 모두 읽기 전에 앱이 연결을 닫는지 확인합니다. 마지막 행과 오류 정보를 읽은 뒤 결과와 연결을 차례로 닫습니다. |
| 세션 정리 지연 | 클라이언트가 응답을 읽지 않고 있는지 확인합니다. 양수로 설정한 대기 시간이 너무 길면 줄입니다. |
| 조회 중 응답 지연 | 서버와 클라이언트 버전, TCP 경로를 확인합니다. [`TCP_NODELAY`의 역할](/kr/dbms/connect/concepts-common/#tcp-transfer)을 참고하세요. 종료 대기 시간을 늘려도 조회 중에는 적용되지 않습니다. |
| 설정 변경 후 기동 실패 | 기동 로그의 프로퍼티 오류를 확인합니다. `machbase.conf`의 값을 `-1`부터 `60` 사이의 정수로 수정하거나 설정 줄을 삭제한 뒤 서버를 시작합니다. |

## 접속이 복구된 뒤

오류가 났던 애플리케이션의 주소와 인증 방식으로 **새 연결**을 열어 대상 데이터베이스와
업무 조회 결과를 확인합니다. 별도 관리자 연결의 성공만으로 애플리케이션 복구를 판단하지 않습니다.
간헐적으로 실패하면 [연결 수와 실행 중인 문장](/kr/dbms/operations/admin/diagnosis-observability/#execution-session)을
장애 직전 상태와 대조합니다.
