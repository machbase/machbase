---
type: docs
title: '12.12.2 FTP、FTPS、TFTP'
weight: 20
toc: true
aliases:
  - /dbms-9.0/dfq/remote-read/ftp-tftp/
---

{{< dbms_since "v9.0.0" >}}

ファイルサーバーが提供する転送方式を確認し、`READ`アドレスを選びます。
サーバーのCAとアカウントファイルを使う手順は、
[TLSとアカウントファイル](../../operations/#remote-read-auth)を参照してください。

| 方式 | アドレスとオプション | アカウントと権限 |
|---|---|---|
| 匿名FTP | `ftp://host/path.csv` | 認証句を省略したendpoint権限 |
| アカウントFTP | `ftp://host/path.csv` | ホストに対応する.netrcアカウントと`USING NETRC`権限 |
| 明示的TLS | `ftp://host/path.csv`、`source.ftp.tls=required` | FTP endpoint、信頼CA、使用する認証元の権限 |
| Implicit FTPS | `ftps://host/path.csv` | FTPS endpoint、信頼CA、使用する認証元の権限 |
| TFTP | `tftp://host/path.csv` | 認証句を省略したendpoint権限 |

`source.ftp.tls`は`none`または`required`です。FTPの既定値は`none`です。
`required`では制御接続のTLS移行とデータ接続の保護を要求し、移行に失敗するとエラーです。
FTPSは接続開始時からTLSを使うため、移行オプションは必要ありません。
`ftps://`に`none`を指定したり、TFTPにFTPオプションを指定したりするとエラーになります。

## 実行例

専用実習サーバーの設定でCAと.netrcを準備します。以下のSYSの例は、呼び出しごとの
オプションで実習用のサーバーファイルを選びます。匿名FTPの例はアカウントを指定して
いない`localhost`アドレスを使います。平文FTPでは、アカウント情報とデータが
転送中に暗号化されません。

**匿名FTPでCSVを読む**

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

**FTPで.netrcアカウントを使う**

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

**明示的FTP TLSでCSVを読む**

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

**接続開始からTLSを使うFTPS**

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

**TFTPで小さなCSVを読む**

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

各クエリは同じ`ID`と`V`の100行を返します。ファイル形式の扱いは
[形式別の説明](../../formats/)を確認してください。
全例は`/tmp/dfq-read-lab/sql/ftp.sql`で実行します。

## 複数のファイルと認証設定 {#multi-ftp}

[実習サービス](../#multi-lab)から CSV 2件を読みます。各文は ID 1～4 の4行を返します。1回の呼び出しでは同一方式を使い、全接続先の権限を確認します。

### 匿名 FTP とアカウント認証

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

netrc ファイルのホスト別設定を確認します。ユーザー名やパスワードを URL に含めないでください。

### FTP の明示的 TLS と FTPS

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

最初の文は FTP の TLS 切り替えを要求します。2番目は最初から TLS を使います。TFTP には FTP の認証や TLS オプションを指定できません。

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
