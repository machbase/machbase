---
type: dbms
title: 파일 URI와 원격 저장소 실습
weight: 120
toc: true
description: 서버에서 같은 센서 파일을 로컬 경로와 여러 URI로 읽고 행 수·합계를 대조합니다.
nextstep: files/read/remote-read/file-http
aliases:
  - /dbms/dfq/remote-read/
  - /dbms-9.0/dfq/remote-read/
---

{{< dbms_since "v9.0.0" >}}

**URI**는 어떤 방식으로 어느 저장소의 파일을 열지 나타내는 주소입니다. 예를 들어 `https://`로 시작하는
주소는 웹 서버의 자원을, `s3://`로 시작하는 주소는 버킷 안의 객체를 가리킵니다. `READ()`는 DB 서버에서
실행되므로 그 서버에서 목적지에 연결할 수 있어야 합니다.

한 대의 센서가 매일 같은 형식의 파일을 남기고, 지난달 파일은 원격 저장소로 이동했다고 가정합니다.
`READ`에서 **파일의 위치**는 경로나 URI로, **해석 방법**은 `format` 등의 옵션으로 선택합니다.
CSV의 위치를 HTTPS로 바꿔도 헤더와 타입이 같으면 같은 열을 조회할 수 있습니다.

여러 사용자가 같은 위치에 접근한다면 [원격 STAGE](/kr/dbms/stage/storage/)로 기준 주소를 공유할 수 있습니다. HTTP(S)·FTP(S)·TFTP는 상대 경로로 파일을 지정하고 S3는 목록도 조회할 수 있습니다.

{{< dbms-path "서버에서 원격 파일 조회" "경로 또는 URI" "서버 권한·인증" "파일 형식" "결과 건수 대조" >}}

| 읽을 위치 | 주소 예 | 다음 단계 |
|---|---|---|
| 로컬 파일 | `/data/events.csv`, `./data/events.csv`, `file:///data/events.csv` | [파일 URI와 HTTP(S)](/kr/dbms/files/read/remote-read/file-http/) |
| HTTP(S) 파일 | `https://files.example/data/events.parquet` | [파일 URI와 HTTP(S)](/kr/dbms/files/read/remote-read/file-http/) |
| FTP(S)와 TFTP 파일 | `ftp://archive.example/events.csv`, `ftps://archive.example/events.csv`, `tftp://boot.example/events.csv` | [FTP, FTPS, TFTP](/kr/dbms/files/read/remote-read/ftp-tftp/) |
| AWS S3 또는 호환 저장소 | `s3://robot-data/episodes/part-001.parquet` | [S3와 호환 저장소](/kr/dbms/files/read/remote-read/s3/) |

이 기능은 Machbase DBMS 9.0 Standard Edition의 Linux x86-64와 ARM64, macOS
x86-64와 ARM64, Windows x86-64 배포에서 사용합니다. 위치를 읽을 수 있어도 해당
배포에 설치된 포맷 reader와 옵션을 확인합니다. 파일 접근과 네트워크 연결은 Machbase
**서버**가 수행합니다. 상대경로, 인증 파일, 환경변수와 `127.0.0.1`도 서버 기준입니다.

주소가 하나라면 `source=`로 지정합니다. 여러 주소는 위치 인자로 나열하거나 `sources=`에 넣습니다. 서명 URL의 쿼리 문자열과 등호를 그대로 유지합니다. [입력 문법](/kr/dbms/files/read/read-options/#source-list)

몇 행만 요청했는데 큰 파일 전체를 받았다면 [범위 요청 실습](/kr/dbms/files/read/remote-read/ranges/)에서
파일 형식별 읽기 조건과 첫 응답을 확인하세요.

<a id="setup"></a>

## 같은 데이터로 실습하기

실제 외부 저장소가 없어도 전용 Linux 서버에서 예제 서비스를 실행할 수 있습니다.
**전체 실습용 ZIP에는 가상 환경이 들어 있지 않습니다.** Linux에서 Python 3.10 이상과 OpenSSL을 준비하고
압축을 푼 디렉터리에서 시작하세요. 운영 서버의 프로필이나 권한을 바꾸지 말고 전용 설치를 사용합니다.

1. [전체 실습 자료](/assets/dbms-9.0/dfq/remote-read/samples.zip)를 내려받습니다.
2. [실행 안내](/assets/dbms-9.0/dfq/remote-read/README.md)를 열고 첫 번째 터미널에서 가상 환경을 생성한 뒤 서비스를 시작합니다.
   파일을 읽을 Machbase 서버와 같은 호스트를 사용합니다.
   `/tmp/dfq-read-lab`은 아직 존재하지 않는 경로여야 합니다.

   ```bash
   python3 -m venv .venv
   .venv/bin/python -m pip install -r requirements.txt
   .venv/bin/python lab.py --example-ports /tmp/dfq-read-lab
   ```

3. `DFQ lab ready`가 표시되면 첫 번째 터미널을 열어 둡니다. 두 번째 터미널에서
   [실행 안내](/assets/dbms-9.0/dfq/remote-read/README.md)에 따라 전용 DBMS의 CA와 FTP 계정 파일을 지정하고
   `server.env`를 적용한 뒤 DB를 기동합니다. 기존 서비스에서 사용 중인 포트가 있다면
   `--example-ports`를 생략해 별도 포트를 할당하고 생성된 SQL을 사용합니다.
4. 각 절의 SQL을 복사하거나 `/tmp/dfq-read-lab/sql/file.sql`과
   `/tmp/dfq-read-lab/sql/http.sql`을 `machsql -f`로 실행합니다. 본문의 경로와 포트는
   위 실습 명령 기준입니다.
5. 공통 CSV와 Parquet에서 `ID`와 `V`가 모두 LONG인지 확인합니다. 첫 행은 (1, 10),
   마지막 행은 (100, 1000), 전체는 100행입니다. `V`의 합계는 50500입니다.

| 실습 파일 | 검증 범위 |
|---|---|
| `file.sql`, `http.sql` | 같은 데이터를 로컬 경로·file URI·HTTP(S)로 대조 |
| `ftp.sql`, `s3.sql` | 인증 설정과 저장소별 읽기 |
| `multi.sql` | 파일을 여러 개 선택하는 문법과 결과 |
| `errors.sql`, `multi-errors.sql` | 의도적으로 실패하는 조건과 진단 비교 |

사전 서명 URL 실습은 발급 후 30분 안에 실행합니다. 서명된 URL이 포함된 SQL과 로그를 외부에 공유하지 마세요.
같은 조회를 일반 사용자로 실행할 때는 [디렉터리 또는 ENDPOINT 읽기 권한](/kr/dbms/files/read/operations/#endpoint-read-permissions)을
먼저 받습니다. 오류 사례는 성공 조회와 분리해 실행합니다. 실습을 마치면 전용 DB 서버를 먼저 정상 종료하고 첫 번째 터미널에서 Ctrl+C로 서비스를 종료합니다.

## 여러 주소로 실습하기 {#multi-lab}

위 절에서 시작한 실습 서비스의 `/tmp/dfq-read-lab/sql/multi.sql`을 한 문장씩 실행하세요. 주소와 파일은 모두 DB 서버 기준입니다. 각 입력에 대한
접근 권한이 필요합니다.

| 실습 | 확인할 결과 |
|---|---|
| [로컬 및 file URI](/kr/dbms/files/read/remote-read/file-http/#multi-file-uri) | CSV 4행, 합계 100 |
| [HTTP](/kr/dbms/files/read/remote-read/file-http/#multi-http) · [FTP, FTPS, TFTP](/kr/dbms/files/read/remote-read/ftp-tftp/#multi-ftp) | ID 1, 2, 3, 4 |
| [S3](/kr/dbms/files/read/remote-read/s3/#s3-list) | CSV, JSON, Parquet |
| [포맷 오류](/kr/dbms/files/read/troubleshooting/#multi-errors) | `multi-errors.sql` |

### HTTPS 파일 여러 개 조회하기 {#https-union}

두 Parquet 파일은 각각 12,000행이며 `episode_index`가 0–11,999와 12,000–23,999입니다. 첫 문장은 포맷을 지정하고, 둘째는 자동으로
판별합니다. 실습용 사설 CA 경로는 서버의 인증서 경로에 맞추세요.

```sql
SELECT COUNT(*) AS n, SUM(episode_index) AS total
FROM READ(
    'https://127.0.0.1:18443/multi-1.parquet',
    'https://127.0.0.1:18443/multi-2.parquet',
    'format=parquet',
    'source.tls.ca_file=/tmp/dfq-read-lab/ca.pem'
);

SELECT COUNT(*) AS n, SUM(episode_index) AS total
FROM READ(
    'sources=https://127.0.0.1:18443/multi-1.parquet,https://127.0.0.1:18443/multi-2.parquet',
    'source.tls.ca_file=/tmp/dfq-read-lab/ca.pem'
);
```

| n | total |
|---:|---:|
| 24000 | 287988000 |

이전의 개별 조회도 같은 결과를 반환합니다. 각 파일의 옵션이나 변환식이 다를 때 이 방법을 사용하세요.

```sql
SELECT COUNT(*) AS n, SUM(episode_index) AS total
FROM (
    SELECT episode_index FROM READ('source=https://127.0.0.1:18443/multi-1.parquet',
        'format=parquet', 'source.tls.ca_file=/tmp/dfq-read-lab/ca.pem', 'source.consistency=strong')
    UNION ALL
    SELECT episode_index FROM READ('source=https://127.0.0.1:18443/multi-2.parquet',
        'format=parquet', 'source.tls.ca_file=/tmp/dfq-read-lab/ca.pem', 'source.consistency=strong')
) files;
```

### 서로 다른 형식이나 프로토콜 결합

HTTP와 HTTPS 또는 CSV와 JSON은 각각 별도 READ로 조회하고 호환되는 컬럼을 UNION ALL로 합칩니다. 아래에서는 두 파일의 중복 행도 유지하며 ID 1–4를
반환합니다.

```sql
SELECT id, v FROM (
    SELECT id, v FROM READ('source=http://127.0.0.1:18080/multi-1.csv', 'format=csv', 'header=true')
    UNION ALL
    SELECT id, v FROM READ('source=http://127.0.0.1:18080/multi-2.json', 'format=json')
) files ORDER BY id;
```

[파일 형식별 결합 규칙](/kr/dbms/files/read/multiple-files/#format-rules) · [권한과 전송량](/kr/dbms/files/read/operations/#remote-read-spool) · [JOIN과 적재](/kr/dbms/files/read/analysis-load/)

<a id="dfe--copy"></a>

## 조회한 결과를 다른 저장소로 전송하기

S3에서 원본을 읽을 때는 `source.s3.profile`을, 결과를 S3에 쓸 때는 `target.s3.profile`을 사용합니다. `COPY TO FILE`의 원격 대상은 S3와 HTTPS PUT입니다. 입력에 사용할 수 있는 모든 프로토콜이 출력도 지원하는 것은 아닙니다.

[S3 객체 저장](/kr/dbms/files/export/s3/) · [HTTPS PUT](/kr/dbms/files/export/https/)
