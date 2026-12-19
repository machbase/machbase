---
type: dbms
title: 설치 검증 체크리스트
weight: 50
toc: true
description: 서버 상태, 실제 접속 대상, 읽기와 쓰기를 순서대로 확인하고, Cluster에서는 복제 상태까지 대조합니다.
nextstep: getting-started/quick-start
aliases:
  - /dbms/installation-deployment-upgrade/validation-checklist/
  - /dbms-9.0/installation-deployment-upgrade/validation-checklist/
---

{{< dbms_since >}}

서버를 처음 설치하거나 업그레이드한 뒤 **첫 번째로 실패한 단계**를 찾으면 원인을 좁히기 쉽습니다.
실제 호스트, 설치 홈, 주소와 포트, 점검 시각을 기록하세요. 업그레이드 후라면 이전 기록과 대조합니다.

{{< dbms-path "설치 검증 순서" "프로세스" "포트" "접속" "버전·라이선스" "읽기·쓰기" "Cluster 복제" >}}

| 맡은 일 | 실행할 항목 | 통과 기준 |
|---|---|---|
| DB에 연결하는 앱 개발 | [3~5단계](#connect) | 예정한 서버·DB에 접속하고 읽기 성공 |
| Standard 신규 설치 | [1~6단계](#standard) | 실제 서비스 경로에서 입력 후 같은 값 조회 |
| Cluster 신규 배포 | [7~9단계](#cluster)와 Broker의 [4~5단계](#version) | 역할별 상태 일치, SQL 실행과 복제 확인 |
| 기존 버전에서 이전 | 환경별 절차와 [호환성 점검](#upgrade) | 주요 데이터 건수, 시간 범위와 업무 조회 결과 대조 |

## Standard Edition 체크리스트 {#standard}

### 1. 서버 프로세스 확인

서버에 로그인한 뒤 대상 인스턴스의 `MACHBASE_HOME`과 실행 파일을 확인합니다.
아래는 Linux 터미널의 예입니다. Windows에서는 설치한 홈의 `machadmin.exe -e`를 실행하세요.

```bash
printf '%s\n' "$MACHBASE_HOME"
command -v machadmin
machadmin -e
```

```text
Machbase server is running with PID(<pid>).
```

`<pid>`에는 사용 중인 프로세스의 번호가 표시됩니다. 여러 인스턴스가 있으면
경로와 번호를 대조합니다. Linux에서는 다음으로 실행 중인 프로세스를 확인할 수 있습니다.

```bash
ps -ef | grep machbased | grep -v grep
```

서버가 꺼져 있다면 직전 기동 로그를 먼저 확인합니다.
기존 DB에서 `machadmin -c`를 다시 실행해 복구하려고 하지 마세요.

### 2. 수신 포트 확인

```bash
ss -ltnp 'sport = :5656'
```

```text
LISTEN 0 128 0.0.0.0:5656 ...
```

위 주소는 출력 형태의 예시입니다. 포트를 바꿨다면 `5656` 대신 실제 번호를 사용합니다.
`127.0.0.1`에서만 수신하면 같은 서버에서만 접속할 수 있습니다.
포트가 열려 있어도 원격 앱의 접근 권한이나 네트워크 경로까지 확인한 것은 아닙니다.

### 3. machsql 접속 테스트 {#connect}

앱이 실행될 컴퓨터에서 접속합니다. 앱과 서버가 다른 장비라면 `127.0.0.1`을 **서버 주소**로 바꿉니다.
실제 계정을 사용하세요. 새 실습 환경의 초기 관리자 계정과 비밀번호는 `SYS`와 `MANAGER`입니다.

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS
```

비밀번호를 입력한 후 아래처럼 `Mach>`가 보이면 로그인까지 성공했습니다.

```text
MACHBASE_CONNECT_MODE=INET, PORT=5656 EDITION=STANDARD
Mach>
```

로컬에서만 성공한다면 수신 주소, 포트 매핑, 접근 정책 및 방화벽을 확인합니다.
인증 실패는 계정·인증 방식과 만료 상태를 확인하고, 접속 후 객체 접근 실패는 DB 선택과 SQL 권한을 확인합니다.

### 4. 접속한 서버의 빌드와 에디션 확인 {#version}

이제부터는 `Mach>`에서 한 문장씩 실행합니다.

```sql
SELECT * FROM V$VERSION;
```

| 컬럼 | 확인할 정보 |
|---|---|
| `EDITION` | Standard 또는 Cluster 등 배포한 에디션과 일치하는지 |
| `BINARY_SIGNATURE` | 접속한 서버에서 실행 중인 바이너리의 빌드 정보 |
| `BINARY_DB_*`, `BINARY_META_*` | 실행 파일이 사용하는 DB·메타데이터 형식 버전 |
| `FILE_DB_*`, `FILE_META_*` | 실제 파일의 DB·메타데이터 형식 버전 |

`machbased -v`는 그 명령을 실행한 컴퓨터의 바이너리 정보를 보여 줍니다.
제품 릴리스 번호와 내부 파일 형식의 버전 번호도 서로 다릅니다.
[V$VERSION 컬럼](/kr/dbms/reference/system-catalog/virtual-table-full/#vversion)을 참고하세요.

{{< dbms_since "v8.7.0" >}} Standard Edition에서 작업할 논리 데이터베이스를 확인합니다.
기본 데이터베이스를 사용했다면 `MACHBASEDB`가 표시됩니다.

```sql
SELECT CURRENT_DATABASE();
```

### 5. 라이선스 확인

```sql
SELECT ID, ISSUE_DATE, TYPE, VIOLATE_STATUS FROM V$LICENSE_INFO;
```

`TYPE`이 계획한 종류와 일치하고 `VIOLATE_STATUS`가 0이면 직전 점검에서 위반이 없었던 상태입니다.
`ISSUE_DATE`는 발급일입니다. 유효 기간도 [라이선스 관리](/kr/dbms/operations/license/)에서 별도로 확인하세요.
위반 상태라면 `VIOLATE_MSG`와 서버 로그를 함께 확인합니다.

기본 Express에서 저장소 용량 초과로 SELECT가 차단되면 관리자도 이 뷰를 조회할 수 없습니다.
[오류 3038 대응](/kr/dbms/troubleshooting/express-3038/)의 서버 로그 확인부터 진행하세요.

### 6. 한 행 입력 후 조회하기

쓰기 검사는 테이블 생성·입력·조회·삭제 권한이 있는 **전용 실습 DB**에서 실행합니다.
`SHOW TABLES;`로 `check_test`가 없는지 확인하고, 이미 있으면 모든 문장에서 새 이름을 사용하세요.
생성 명령이 실패하면 다음 단계로 진행하지 않습니다.

```sql
CREATE LOG TABLE check_test (id INTEGER, ts DATETIME);
```

```sql
INSERT INTO check_test (id, ts) VALUES (1, NOW);
SELECT id, ts FROM check_test;
```

`id=1` 한 행과 입력 시각을 확인합니다. 저장된 시각은 실행할 때마다 다릅니다.
확인 후에는 이번에 만든 실습용 테이블만 삭제합니다.

```sql
DROP TABLE check_test;
```

여기까지는 LOG 입력 경로를 확인한 것입니다. 실제 서비스가 TAG, TRANSACTION 또는 SDK의 APPEND를
사용한다면 동일한 테이블 유형과 입력 방식으로 소량의 대표 데이터를 넣고 조회 결과를 대조합니다.

## Cluster Edition 추가 체크리스트 {#cluster}

### 7. 노드별 목표 상태 확인

Coordinator 관리 셸에서 확인합니다.

```bash
machcoordinatoradmin --cluster-status
```

배포 계획과 실제 역할별 노드 수를 대조합니다. Coordinator의 `primary`, Broker의 `leader`,
Warehouse의 복제 상태처럼 정상 표시는 역할에 따라 다릅니다.
[구성 예시와 명령](/kr/dbms/operations/install/cluster-edition/#machclusterctl-status-check-state)을 참고하세요.

### 8. Broker 접속 테스트

클라이언트에서 Broker의 SQL 서비스 포트로 접속합니다. 관리 포트나 링크 포트로는 실행할 수 없습니다.

```bash
machsql -s 192.168.1.11 -P 5656 -u SYS
```

`Mach>`에서 다음 **Cluster 전용** 뷰를 조회합니다.
Standard에서는 이 뷰가 없으므로 `ERR-02025`가 나올 수 있습니다. Standard라면
[Standard 체크리스트](#standard)의 6단계까지 확인하고, Cluster에 접속할 계획이었다면 호스트와 Broker 포트를 다시 확인하세요.

```sql
SELECT * FROM V$NODE_STATUS;
```

[V$NODE_STATUS](/kr/dbms/reference/system-catalog/virtual-table-full/#vnode_status)는
접속한 노드 한 건을 반환합니다. `NODETYPE`이 Broker인지 확인하고 `HOST`와 `STATE`를
7단계 결과와 대조하세요. `COORD_HOST`와 `COORD_HTTP_ADMIN_PORT`는 Coordinator의 주소와
관리 포트입니다. 전체 노드와 그룹 구성은 `machcoordinatoradmin --cluster-status`에서 확인합니다.

### 9. 데이터 복제 확인

Broker에서 전용 실습 테이블을 새로 만듭니다. 6단계와 같이 이름이 비어 있는지 먼저 확인합니다.

```sql
CREATE LOG TABLE cluster_check_test (id INTEGER, ts DATETIME);
```

```sql
INSERT INTO cluster_check_test (id, ts) VALUES (1, NOW);
SELECT COUNT(*) FROM cluster_check_test;
```

첫 조회에서 확인할 값은 1입니다. 다음 두 항목을 **따로** 확인하세요.

- **SQL 경로** — Broker를 통해 입력한 한 행을 읽을 수 있는지 확인합니다.
- **복제 경로** — `machcoordinatoradmin --cluster-status`에서 같은 그룹의 active와 standby peer를 확인합니다.
  필요하면 운영 담당자가 각 peer의 네이티브 포트에서 동일한 조회를 비교합니다.
  서로 다른 Warehouse 그룹은 다른 데이터를 가질 수 있습니다.

복제 진단을 위한 직접 접속을 애플리케이션의 일반 접속에 사용하지 않습니다.
검증이 끝나면 다시 Broker 연결에서 실습 테이블을 정리합니다.

```sql
DROP TABLE cluster_check_test;
```

## 완료 기준과 문제 발생 시 {#문제-발생-시}

| 처음 실패한 확인 | 우선 기록할 정보 | 조치 |
|---|---|---|
| 서버 기동 | 설치 홈과 `machbase.trc`의 첫 오류 | [시작 실패](/kr/dbms/troubleshooting/server-connection/) |
| 접속·인증 | 클라이언트에서 사용하는 주소, 포트와 오류 번호 | [연결과 인증](/kr/dbms/troubleshooting/server-connection/#연결할-수-없을-때) |
| 조회 제한 | 실제 라이선스 종류와 최근 점검 로그 | [Express 저장소](/kr/dbms/troubleshooting/express-3038/) |
| 테이블 생성 또는 입력 | 소유자, DB, 권한, 최초 실패 SQL과 오류 코드 | [입력 문제](/kr/dbms/troubleshooting/item/) |
| 역할·복제 상태 | 노드 주소, 그룹, 목표 및 현재 상태 | [Cluster 진단](/kr/dbms/troubleshooting/cluster/) |

기본 로그는 `$MACHBASE_HOME/trc/machbase.trc`에 있습니다. 지원 요청에는 계정 비밀번호나
라이선스 파일 원문을 넣지 마세요. [운영과 장애 진단](/kr/dbms/operations/admin/diagnosis-observability/)을 참고합니다.

서버, 접속, 권한, 대표 SQL과 필요한 복제 검사가 모두 통과하면 서비스 인수를 진행합니다.
재시작 후에도 데이터가 유지되는지 확인하려면 별도 검증 환경에서 정상 종료·기동 전후의 결과를 비교합니다.
실제 업무 데이터를 담은 서버를 실습 때문에 재초기화하지 마세요.

## 9.0으로 이전한 뒤 점검 {#upgrade}

{{< dbms_since "v9.0.0" >}}

DDL 오류가 난 뒤 저장된 행과 날짜 입력의 소수 초·`Z` 해석을 대조합니다.
한 요청에 SQL 한 문장만 보내고 새 SDK의 결과 타입과 오류 코드도 확인합니다.
[버전별 변경표](/kr/dbms/reference/support-scope-constraints/compatibility-version/#upgrade90)를 참고하세요.
