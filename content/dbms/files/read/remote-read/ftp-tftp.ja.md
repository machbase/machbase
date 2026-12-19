---
type: dbms
title: FTP、FTPS、TFTP のファイルを読む
weight: 20
toc: true
description: FTP の TLS への切り替え、FTPS、TFTP を区別し、認証設定に合う URL とアカウントを選びます。
nextstep: files/read/operations
aliases:
  - /dbms/dfq/remote-read/ftp-tftp/
  - /dbms-9.0/dfq/remote-read/ftp-tftp/
---

{{< dbms_since "v9.0.0" >}}

まず、転送サーバーが接続開始時から TLS を使うのか、FTP 接続後に TLS に切り替えるのかを確認します。URI のスキームによって必要な権限とオプションも変わります。
サーバーに用意した CA とアカウントファイルの使い方は [TLS とアカウントファイル](/ja/dbms/files/read/operations/#remote-read-auth)を参照してください。

| 方式 | アドレスとオプション | アカウントと権限 |
|---|---|---|
| 匿名 FTP | `ftp://host/path.csv` | 認証句を省略したエンドポイント権限 |
| アカウント認証を使う FTP | `ftp://host/path.csv` | ホストに対応する .netrc のアカウントと `USING NETRC` の権限 |
| 明示的 TLS | `ftp://host/path.csv`, `source.ftp.tls=required` | FTP の接続先、信頼済み CA、使用する認証情報の取得元に対する権限 |
| Implicit FTPS | `ftps://host/path.csv` | FTPS の接続先、信頼済み CA、使用する認証情報の取得元に対する権限 |
| TFTP | `tftp://host/path.csv` | 認証句を省略したエンドポイント権限 |

`source.ftp.tls`は`none`または`required`です。FTP の既定値は`none`です。 `required`では制御接続の TLS 移行とデータ接続の保護を要求し、移行に失敗するとエラーです。
FTPS は接続開始時から TLS を使うため、移行オプションは必要ありません。 `ftps://`に`none`を指定したり、TFTP に FTP オプションを指定したりするとエラーになります。

## 実行例 {#runnable-examples}

[実習サービス](/ja/dbms/files/read/remote-read/#setup)の `ftp.sql` を使います。正常な CSV の ID は 1～100、`v` の合計は 50,500 です。
専用の実習サーバーの設定ファイルで CA と `.netrc` を準備します。次の SYS の例では、呼び出しごとのオプションで実習用に作成したサーバー上のファイルを選択します。
匿名 FTP ではアカウントが設定されていない `localhost` を使います。平文 FTP はアカウント情報とデータを暗号化せずに転送します。TFTP にはこの実習のように個別のアカウントが不要な小さいファイルを指定します。

**匿名 FTP で CSV を読む**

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

**FTP で .netrc のアカウントを使う**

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

**明示的 FTP TLS で CSV を読む**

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

**接続開始から TLS を使う FTPS**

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

**TFTP で小さな CSV を読む**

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

各クエリは同じ `ID` と `V` の 100 行を返します。FTP でのファイル形式の扱いは[形式別の文書](/ja/dbms/files/read/formats/)を確認してください。
全クエリは `/tmp/dfq-read-lab/sql/ftp.sql` で実行します。

## 複数のファイルと認証設定 {#multi-ftp}

明示的に TLS に切り替える `ftp://` と最初から TLS を使う `ftps://` は異なる入力方式です。1 つのリストには同じスキームのアドレスだけをまとめ、[各アドレスの権限](/ja/dbms/files/read/operations/#list-privileges)を確認してください。

[実習サービス](/ja/dbms/files/read/remote-read/#multi-lab)の CSV を 2 つ読み込みます。各 SQL は ID 1～4 の 4 行を返します。
同じ呼び出しでは同じ URI スキームを使い、すべての接続先の権限を確認します。

### 匿名 FTP とアカウント認証の FTP {#anonymous-and-authenticated-ftp}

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

### FTP の明示的 TLS と FTPS {#explicit-tls-over-ftp-and-ftps}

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

最初の文は FTP から TLS への切り替えを要求します。2 番目の文は最初から TLS で接続します。TFTP には FTP アカウントや TLS オプションを指定できません。

### TFTP {#tftp}

```sql
SELECT id, v
FROM READ(
    'tftp://127.0.0.1:18069/multi-1.csv',
    'tftp://127.0.0.1:18069/multi-2.csv',
    'header=true'
)
ORDER BY id;
```
