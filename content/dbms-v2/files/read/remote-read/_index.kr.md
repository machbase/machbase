---
type: dbms-v2
title: 로컬 URI와 원격 파일 읽기
weight: 120
toc: true
original: /kr/dbms/dfq/remote-read/
---

{{< dbms_since "v9.0.0" >}}

파일을 DB에 적재하기 전에 `READ()`로 내용과 타입을 확인합니다. 파일의 **위치**는
경로나 URI로 지정하고 **데이터 형식**은 `format`으로 지정합니다. 예를 들어 CSV를
로컬 파일에서 읽다가 같은 CSV를 HTTPS로 제공하면 위치만 바꿔 같은 열을 조회할 수 있습니다.

| 읽을 위치 | 주소 예 | 다음 단계 |
|---|---|---|
| 로컬 파일 | `/data/events.csv`, `./data/events.csv`, `file:///data/events.csv` | [파일 URI와 HTTP(S)](/kr/dbms-v2/files/read/remote-read/file-http/) |
| HTTP(S) 파일 | `https://files.example/data/events.parquet` | [파일 URI와 HTTP(S)](/kr/dbms-v2/files/read/remote-read/file-http/) |
| FTP(S)와 TFTP 파일 | `ftp://archive.example/events.csv`, `ftps://archive.example/events.csv`, `tftp://boot.example/events.csv` | [FTP, FTPS, TFTP](/kr/dbms-v2/files/read/remote-read/ftp-tftp/) |
| AWS S3 또는 호환 저장소 | `s3://robot-data/episodes/part-001.parquet` | [S3와 호환 저장소](/kr/dbms-v2/files/read/remote-read/s3/) |

이 기능은 Machbase DBMS 9.0 Standard Edition의 Linux x86-64와 ARM64, macOS
x86-64와 ARM64, Windows x86-64 배포에서 사용합니다. 위치를 읽을 수 있어도 해당
배포에 설치된 포맷 reader와 옵션을 확인합니다. 파일 접근과 네트워크 연결은 Machbase
**서버**가 수행합니다. 상대경로, 인증 파일, 환경변수와 `127.0.0.1`도 서버 기준입니다.

주소가 하나라면 `source=`로 지정합니다. 여러 주소는 위치 인자로 나열하거나 `sources=`에 넣습니다. 서명 URL의 쿼리 문자열과 등호를 그대로 유지합니다. [입력 문법](/kr/dbms-v2/files/read/read-options/#source-list)

## 같은 데이터로 실습하기

1. [전체 실습 자료](/assets/dbms-9.0/dfq/remote-read/samples.zip)를 내려받습니다.
2. 묶음의 [실행 안내](/assets/dbms-9.0/dfq/remote-read/README.md)에 따라 Machbase 서버와
   같은 호스트에서 전용 DBMS를 준비하고 아래 명령으로 실습 서비스를 시작합니다.
   `/tmp/dfq-read-lab`은 아직 존재하지 않는 경로여야 합니다.

   ```bash
   .venv/bin/python lab.py --example-ports /tmp/dfq-read-lab
   ```

3. 각 절의 SQL을 복사하거나 `/tmp/dfq-read-lab/sql/file.sql`과
   `/tmp/dfq-read-lab/sql/http.sql`을 `machsql -f`로 실행합니다. 본문의 경로와 포트는
   위 실습 명령 기준입니다.
4. 공통 CSV와 Parquet에서 `ID`와 `V`가 모두 LONG인지 확인합니다. 첫 행은 (1, 10),
   마지막 행은 (100, 1000), 전체는 100행입니다. `V`의 합계는 50500입니다.

같은 조회를 일반 사용자로 실행할 때는 [디렉터리 또는 ENDPOINT 읽기 권한](/kr/dbms-v2/files/read/operations/#endpoint-read-permissions)을
먼저 받습니다. 오류 사례는 성공 조회와 분리해 실행합니다.

## 여러 주소로 실습하기 {#multi-lab}

위 절에서 시작한 실습 서비스의 `/tmp/dfq-read-lab/sql/multi.sql`을 한 문장씩 실행하세요. 주소와 파일은 모두 DB 서버 기준입니다. 각 입력에 대한
접근 권한이 필요합니다.

| 실습 | 확인할 결과 |
|---|---|
| [로컬 및 file URI](/kr/dbms-v2/files/read/remote-read/file-http/#multi-file-uri) | CSV 4행, 합계 100 |
| [HTTP](/kr/dbms-v2/files/read/remote-read/file-http/#multi-http) · [FTP, FTPS, TFTP](/kr/dbms-v2/files/read/remote-read/ftp-tftp/#multi-ftp) | ID 1, 2, 3, 4 |
| [S3](/kr/dbms-v2/files/read/remote-read/s3/#s3-list) | CSV, JSON, Parquet |
| [포맷 오류](/kr/dbms-v2/files/read/troubleshooting/#multi-errors) | `multi-errors.sql` |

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

[파일 형식별 결합 규칙](/kr/dbms-v2/files/read/multiple-files/#format-rules) · [권한과 전송량](/kr/dbms-v2/files/read/operations/#remote-read-spool) · [JOIN과 적재](/kr/dbms-v2/files/read/analysis-load/)

## DFE · COPY

S3 입력은 source.s3.profile, 출력은 target.s3.profile을 사용합니다. COPY의 원격 대상은 S3와 HTTPS PUT입니다.

[S3 객체 저장](/kr/dbms-v2/files/export/s3/) · [HTTPS PUT](/kr/dbms-v2/files/export/https/)
