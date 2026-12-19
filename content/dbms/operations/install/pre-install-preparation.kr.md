---
type: dbms
title: 설치 전 준비
description: 설치 홈, 데이터 경로, 포트, 실행 계정과 라이선스를 한 장의 작업표에 기록합니다.
nextstep: operations/install/standard-edition
weight: 10
toc: true
aliases:
  - /dbms/installation-deployment-upgrade/pre-install-preparation/
  - /dbms-9.0/installation-deployment-upgrade/pre-install-preparation/
---

{{< dbms_since >}}

설치 패키지를 풀기 전에 **어느 서버의 어느 디렉터리에 데이터가 남아야 하는지** 먼저 정합니다.
서버를 처음 설치한다면 다음 표의 예시를 자신의 환경으로 바꿔 기록해 두세요.
이미 설치된 서버에 연결만 하려면 [접속 단계](/kr/dbms/getting-started/quick-start/#connect)로 이동합니다.

| 단일 서버 작업표 | 예시 값 | 다음 단계에서 쓰는 곳 |
|---|---|---|
| 서버를 실행할 운영체제 계정 | `machbase` | 설치 파일·데이터·로그의 소유자 |
| 설치 홈 | `/home/machbase/machbase_home` | `MACHBASE_HOME` 및 관리 도구 선택 |
| 데이터 경로 | `/home/machbase/machbase_home/dbs` | `DBS_PATH=?/dbs`일 때 `?`는 설치 홈 |
| 클라이언트 접속 | `127.0.0.1:5656` | DB 서버와 같은 호스트에서 접속하는 예 |
| 검증할 SQL 계정 | 실습용 `SYS` 또는 관리자에게 받은 사용자 | 접속, 테이블 생성, 입력·조회 등 작업 권한 |

다른 서버로 옮길 계획이라면 실제 데이터 파일을 저장한 경로와 백업을 보관한 위치를 별개로 기록합니다.

## 먼저 정할 배포 정보

| 항목 | 정할 내용 | 필요한 이유 |
|---|---|---|
| Edition과 버전 | Standard 또는 Cluster, 서버와 SDK 버전 | 사용할 SQL 기능과 배포 방법 결정 |
| OS 계정 | 서버 실행 계정과 파일 소유자 | 설정, 데이터, 로그 경로의 접근 권한 일치 |
| 설치 홈 | 실행 파일과 설정이 있는 절대 경로 | 관리 명령이 조작할 인스턴스 식별 |
| 데이터 경로 | 실제 `DBS_PATH`, 파일 시스템과 여유 공간 | 재시작과 업그레이드 때 보존할 데이터 식별 |
| 접속 정보 | 서버 주소, SQL 포트, 관리 포트와 허용 클라이언트 | 포트 충돌과 잘못된 인스턴스 접속 방지 |
| 복구와 라이선스 | 백업 저장소, 복원 절차, 사용할 라이선스 | 장애 대응과 운영 범위 확인 |

OS 계정 `machbase`와 DB 사용자 `SYS`는 다릅니다. 전자는 프로세스와 파일의 권한을,
후자는 SQL 접속과 데이터베이스 작업 권한을 결정합니다. 서버 시작에 성공해도 파일 권한이나
SQL 권한이 맞지 않으면 적재와 백업 같은 작업은 실패할 수 있습니다.

| 항목 | 설명 |
|------|------|
| [설치 전 요구사항](/kr/dbms/operations/install/pre-install-preparation/#pre-install-requirements) | OS 버전, 하드웨어 최소 사양, 네트워크 포트 |
| [패키지 구성 이해](/kr/dbms/operations/install/pre-install-preparation/#package) | 패키지 파일 명명 규칙, 디렉터리 구조, 주요 실행 파일 |
| [라이선스 설치](/kr/dbms/operations/install/pre-install-preparation/#license) | license.dat 파일 배치 방법, 라이선스 상태 확인 방법 |

---

<a id="pre-install-requirements"></a>

## 설치 전 요구사항

### 운영체제와 패키지

운영체제 종류와 CPU 아키텍처가 설치 패키지의 표기와 일치해야 합니다.
Linux에서는 다음 두 명령으로 운영체제와 아키텍처를 확인합니다.

```bash
uname -s
uname -m
```

예를 들어 `Linux`, `x86_64`라면 Linux x86-64 패키지를 찾습니다. 지원 운영체제와 최소
버전은 릴리스마다 바뀔 수 있으므로, 고정된 버전 표 대신 패키지와 함께 제공되는 릴리스 정보로
확인하십시오.

### 시스템 자원

CPU, 메모리, 디스크와 네트워크 요구량은 입력률, 보관 기간, 인덱스와 ROLLUP 구성에 따라
달라집니다. 설치 공간뿐 아니라 예상 원시 데이터, 백업과 운영 여유 공간을 포함해 산정하고,
실제 워크로드로 용량과 처리량을 검증하십시오. 초당 행 수와 보관 기간으로 원본 행 수를
예상하고, 대표 데이터를 적재해 행 크기, 압축, 인덱스의 실제 저장 비용을 측정합니다.
장비 100대에서 각각 초당 한 건을 하루 종일 받는다면 100 × 86,400 = **8,640,000행/일**입니다.
30일 보관할 때 원본은 259,200,000행입니다. 바이트 수는 실제 열의 길이, 압축과 인덱스에 따라 달라집니다.
Cluster에서는 복제본 공간도 포함합니다. 같은 디스크의 다른 디렉터리는 별도의 장애
영역이나 독립적인 I/O 장치가 아닙니다.

### 기본 포트

| 포트 | 용도 |
|------|------|
| **5656** | SQL 클라이언트 접속 (Native TCP) |

기본 포트는 단일 서버의 예입니다. 서버 시작 전에 `conf/machbase.conf`의 `PORT_NO`와
실행 셸이나 서비스의 `MACHBASE_PORT_NO`를 함께 확인하세요. 유효한 포트 값이 환경 변수에 있으면
설정 파일보다 우선합니다. 실행 중인 서버에는 다음 기동부터 새 설정이 적용됩니다.

```bash
printf 'MACHBASE_PORT_NO=%s\n' "$MACHBASE_PORT_NO"
ss -ltn 'sport = :5656'
```

여기서 `ss`는 Linux에서 이미 사용 중인 수신 포트를 확인합니다. 다른 포트를 사용할 계획이라면
`5656`을 교체하세요. 새로 설치하는데 수신 행이 보이면 어떤 서비스가 사용 중인지 확인한 뒤
비어 있는 포트로 변경하세요. 클라이언트에도 같은 번호를 `machsql -P`로 지정합니다.

서버와 다른 장비에서 접속한다면 클라이언트가 연결할 수 있는 주소로 수신하는지 확인하고
해당 클라이언트에 필요한 포트만 방화벽에서 허용합니다. Cluster에서는 노드별 SQL, 관리,
링크와 복제 경로를 [노드 구성](/kr/dbms/operations/install/cluster-edition/#overview)에 맞춰 확인합니다.

### 시스템 커널 파라미터 (Linux)

Linux에 설치할 경우 아래 항목을 설치 전에 점검합니다.

#### 파일 디스크립터 한도

다수의 파일을 동시에 여는 워크로드에서는 낮은 파일 디스크립터 한도가 병목이 될 수 있습니다.
기본 한도는 운영체제와 계정 설정에 따라 다르므로 서버를 실행할 계정에서 확인합니다.

```bash
# 현재 값 확인
ulimit -Sn
```

아래는 전용 실행 계정 `machbase`의 한도를 65535로 설정하는 예입니다.
현재 소프트 한도와 하드 한도(`ulimit -Hn`)가 충분하면 변경하지 않아도 됩니다.
Linux에서 프로세스가 열 수 있는 파일 수를 `HANDLE_LIMIT` 이상으로 설정하세요. 9.0의 기본값은 8192입니다.
컨테이너와 서비스로 실행할 때도 프로세스에 실제 적용되는 한도를 확인합니다.
변경이 필요할 때 관리자가 `/etc/security/limits.conf`와 해당 서비스의 설정을 확인합니다.
기존에 더 높은 한도를 사용 중이라면 낮추지 마세요.

```
machbase  hard  nofile  65535
machbase  soft  nofile  65535
```

서버를 실행할 계정으로 다시 로그인한 뒤 값을 확인합니다. 서비스 관리자를 통해 서버를
시작한다면 해당 서비스의 파일 디스크립터 한도도 별도로 확인합니다.

```bash
ulimit -Sn
# 출력: 65535
```

#### 포트 예약

Machbase 서비스 포트가 운영체제의 임시 포트 범위와 겹치면 임시 포트 자동 할당에서 제외하도록 예약합니다.
다른 프로세스가 명시적으로 같은 포트를 사용하는 것은 막지 못합니다. 아래는 Linux 관리자용 예시입니다.

```bash
current=$(cat /proc/sys/net/ipv4/ip_local_reserved_ports)
ports=5656
sudo sysctl -w net.ipv4.ip_local_reserved_ports="${current:+$current,}$ports"
```

기존 예약 포트가 있으면 덮어쓰지 말고 쉼표로 구분해 병합합니다. 영구 적용은 `/etc/sysctl.conf`의 `net.ipv4.ip_local_reserved_ports` 항목을 다음 값과 병합합니다.

```
net.ipv4.ip_local_reserved_ports = 5656
```

### 시간 동기화

시계열 데이터를 처리하므로 서버의 시간이 정확해야 합니다. NTP 또는 `chrony`로 시스템 시간을 동기화하십시오. Cluster Edition에서는 모든 노드의 시간을 일치시켜야 합니다.

```bash
# 타임존 확인
ls -l /etc/localtime
date
```

두 명령은 시간대와 현재 시각을 보여 줍니다. 실제 시계 동기화 여부는 사용 중인 서비스의 상태에서 확인하세요.

---

<a id="package"></a>

## 패키지 구성 이해

### 패키지 파일 명명 규칙

패키지 파일 이름은 에디션에 따라 다음 형식을 따릅니다.

```
machbase-EDITION-VERSION-OS-CPU-BIT-MODE.EXT
```

| 항목 | 설명 | 예시 |
|------|------|------|
| EDITION | 에디션 구분 | `SDK`, `cluster` |
| VERSION | 버전 (Major.Minor.Fix.AUX) | `8.7.0.official` |
| OS | 운영체제 | `LINUX`, `WINDOWS` |
| CPU | CPU 아키텍처 | `X86` |
| BIT | 아키텍처 비트 수 | `64` |
| MODE | 빌드 모드 | `release` |
| EXT | 확장자 | `tgz` (Linux), `zip` 또는 설치 실행 파일 (Windows) |

Standard Edition Linux tarball은 `machbase-SDK-...tgz` 이름으로 생성됩니다.

8.7.0 배포본의 예시입니다. 실제 설치에는 사용 중인 버전의 파일명을 넣습니다.

- Standard Edition — `machbase-SDK-8.7.0.official-LINUX-X86-64-release.tgz`
- Cluster Edition — `machbase-cluster-8.7.0.official-LINUX-X86-64-release.tgz`

Minor 버전이 다르면 DB 파일과 프로토콜의 호환성이 달라질 수 있습니다. Fix 버전 변경을
포함한 실제 업그레이드 가능 경로는 대상 릴리스의 호환성 안내와
[업그레이드 절차](/kr/dbms/operations/install/upgrade/)에서 확인합니다.

### 설치 디렉터리 구조

tarball 압축을 해제하면 `$MACHBASE_HOME` 아래에 다음 구조가 생성됩니다.

```text
$MACHBASE_HOME/
├── bin/        실행 파일
├── conf/       설정 파일 (machbase.conf 등)
├── dbs/        데이터 저장 공간
├── doc/        라이선스 문서
├── include/    C/C++ 헤더 파일
├── install/    Makefile용 mk 파일
├── lib/        공유 라이브러리
├── package/    Cluster Edition 추가 패키지 경로
├── sample/     예제 파일
├── trc/        서버 로그 및 트레이스 파일
├── tutorials/  튜토리얼
├── utility/    유틸리티 파일
└── 3rd-party/  Grafana 플러그인 등
```

### 주요 실행 파일

| 실행 파일 | 설명 |
|-----------|------|
| `machbased` | 서버 데몬 |
| `machadmin` | 서버 관리 (시작, 종료, DB 생성) |
| `machsql` | CLI 쿼리 도구 |
| `machloader` | 대용량 파일 적재와 추출 도구 |
| `csvimport` | CSV 파일 가져오기 |
| `csvexport` | CSV 파일 내보내기 |
| `tagmetaimport` | TAG 메타 데이터 일괄 등록 |

Cluster Edition 패키지에는 `machcoordinatoradmin`, `machdeployeradmin` 등의 관리 도구가 추가됩니다.
`machclusterctl`은 해당 도구를 포함하도록 빌드된 패키지에서 사용할 수 있습니다.

### 설정 파일

`$MACHBASE_HOME/conf/` 아래에 에디션별 샘플 설정 파일이 있습니다.

```bash
ls "$MACHBASE_HOME/conf/"
# machbase.conf
# machbase.conf.sample.standard
# machbase.conf.sample.edge
# machloader.conf.sample
```

서버가 읽는 설정은 `$MACHBASE_HOME/conf/machbase.conf`입니다.
Standard 전체 패키지에는 보통 `machbase.conf.sample.standard`를 복사한 설정이 있습니다.
파일이 없으면 **새 설치 홈인지 먼저 확인한 뒤** 해당 에디션의 샘플에서 생성합니다.
데이터를 보유한 서버에서 기존 설정을 샘플 파일로 덮어쓰지 마세요.

#### 운영 전 확인할 잠금 대기 시간

{{< dbms_since "v9.0.0" >}}
같은 행이나 고유 키를 동시에 쓰면 상대 트랜잭션이 끝날 때까지 기다릴 수 있습니다.
겹치지 않는 행과 키는 동시에 변경할 수 있습니다. 잠금을 기다리는 DML에도
`QUERY_TIMEOUT`(초)과 취소가 적용됩니다. 객체의 DDL 잠금 대기는 `DDL_LOCK_TIMEOUT`(초)을 별도로 사용합니다.
[트랜잭션 잠금과 충돌](/kr/dbms/tables/transaction/locking-conflict-timeout/)에서 동작과 재시도 조건을 확인하세요.

<a id="license"></a>

## 라이선스 설치

### 라이선스 상태 확인

새 서버에서 실행할 라이선스 종류와 자원 제한을 확인합니다. 서버가 기동돼도 원하는 용량과
기능을 모두 이용할 수 있는지는 라이선스에 따라 달라집니다.

| 확인 대상 | 기본 동작과 확인 방법 |
|---|---|
| 8.5 및 8.7의 기존 설치 | 기본 `COMMUNITY`와 별도로 설치한 라이선스를 구분합니다. 파일 유무만으로 판단하지 말고 실제 설치된 `TYPE`을 확인합니다. |
| 9.0 Standard 신규 설치 | {{< dbms_version_status "changed" "v9.0.0" >}} `conf/license.dat`가 없으면 기본 Express로 시작합니다. 별도 라이선스는 발급 대상과 유효 기간을 확인합니다. |
| Cluster | Standard의 기본 Express 정책을 그대로 적용하지 않습니다. 노드별 배포 계획에 맞는 라이선스를 준비하세요. |

기본 Express에서는 DBS 기준 용량 64 GiB의 75%인 48 GiB부터 로그에 경고가 남습니다.
80 GiB까지는 조회를 허용하며, 초과하면 점검 시 `SYS`까지 새 SELECT가 제한됩니다.
이때는 [오류 3038 대응](/kr/dbms/troubleshooting/express-3038/)에서 서버 로그 확인 방법을 먼저 보세요.
별도 발급받은 EXPRESS-UP에는 해당 용량 기준을 적용합니다.

[라이선스 관리](/kr/dbms/operations/license/)와 [버전 및 호환성](/kr/dbms/reference/support-scope-constraints/compatibility-version/)도 함께 확인하세요.
`license.dat` 본문을 수정하거나 지원 요청에 첨부하지 마세요.

### 설치 방법

별도 라이선스가 있으면 셋 중 **한 가지 방법**을 선택합니다. 로컬 관리 명령은 설치 홈을 확인한
서버 터미널에서, SQL은 권한이 있는 DB 계정으로 실행합니다.

#### 방법 1. 서버를 시작하기 전 파일 복사

`license.dat` 파일을 `$MACHBASE_HOME/conf/`에 복사합니다. 서버가 시작될 때 자동으로 인식합니다.

```bash
cp license.dat "$MACHBASE_HOME/conf/license.dat"
```

#### 방법 2. machadmin 명령

`machadmin`으로 라이선스 파일을 검증하고 설치합니다. 서버가 실행 중이면 라이선스 reload 요청을 함께 보냅니다.

```bash
machadmin -t /path/to/license.dat
```

#### 방법 3. 실행 중인 서버에서 SQL 사용

`/path/to/license.dat`는 DB 서버 프로세스가 읽을 수 있는 실제 절대 경로로 바꾸세요.

```sql
ALTER SYSTEM INSTALL LICENSE = '/path/to/license.dat';
```

### 설치 확인

실행 중인 서버에 라이선스를 설치해 에디션을 바꿨다면 새 자원 설정은 서버를 재시작한 뒤 확인합니다.
실제 설치 대상의 서버와 포트가 맞는지도 다시 확인하세요.

#### machadmin 확인

```bash
machadmin -f
```

#### V$LICENSE_INFO 뷰 조회

```sql
SELECT ID, ISSUE_DATE, TYPE, CUSTOMER, VIOLATE_STATUS, VIOLATE_MSG
FROM V$LICENSE_INFO;
```

`VIOLATE_STATUS`가 0이면 직전 판정에서 위반이 없다는 뜻입니다.
`TYPE`은 계획한 종류인지, `VIOLATE_MSG`는 어떤 상태를 알려 주는지 확인합니다.
조회 제한에 걸렸다면 서버 로그에서 최근 판정과 측정 실패 여부를 확인하세요.

machsql에서는 다음 명령으로도 라이선스 정보를 확인합니다.

```sql
SHOW LICENSE;
```

[Standard 설치](/kr/dbms/operations/install/standard-edition/) · [Cluster 설치](/kr/dbms/operations/install/cluster-edition/) · [설치 검증](/kr/dbms/operations/install/validation-checklist/)
