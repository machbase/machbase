---
type: dbms
title: "machsql"
description: "ターミナルから SQL を実行し、結果をファイルに保存します。サーバーで実行する SQL とクライアントの組み込みコマンドを区別します。"
nextstep: getting-started/quick-start
weight: 20
toc: true
aliases:
  - /dbms-9.0/reference/command-line-tools/machsql/
---

{{< dbms_since >}}

## 初めて接続する {#connect-for-the-first-time}

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS
```

インストール例では、サーバーとクライアントを同じマシンで実行します。リモート接続ではサーバーのアドレスを、Cluster では Broker の SQL 接続先を指定してください。`-P` はポート、`-p` はパスワードです。パスワードオプションを省略すると、プロンプトで入力します。初期の実習環境ではアカウントは `SYS`、初期パスワードは `MANAGER` です。

`Mach>` が表示されたら、以下の SQL を実行して目的のサーバーか確認します。

```sql
SELECT BINARY_SIGNATURE, EDITION FROM V$VERSION;
```

サーバーのビルドとエディションを示す 1 行を確認します。`EXIT;` で接続を終了します。テーブルの作成から検索までを試すには [10 分間の SQL 実習](/ja/dbms/getting-started/quick-start/)に進んでください。

| 目的 | クイックリンク |
|---|---|
| スクリプト実行、結果の保存、タイムゾーン設定 | [接続例](#connection-examples) |
| ユーザーごとの証明書や鍵を使用 | [公開鍵認証](#key-auth) |
| 接続先の論理 DB を指定 | [データベースの選択](#selecting-a-logical-database) |
| 現在のテーブルと列を確認 | [組み込みコマンド](#machsql-built-in-commands) |
| ファイルの内容とロード構文を確認 | [ファイルの説明](#dfq-file-descriptions-and-help)、[ロードのヘルプ](#load-help) |

実際のパスワードをコマンド履歴に残さないでください。保守スクリプトでは認証情報の保管ポリシーに合う認証方式を使います。

## オプション一覧 {#options}

```bash
machsql -h
```

| 短いオプション | 長いオプション | 既定値 | 説明 |
|----------|---------|--------|------|
| `-s` | `--server` | 127.0.0.1 | 接続先サーバー IP アドレス |
| `-P` | `--port` | 5656 | サーバーポート番号 |
| `-u` | `--user` | SYS | ユーザー名 |
| `-p` | `--password` | 初期設定の例では MANAGER | DB パスワード。省略時は入力を要求 |
| `-K` | `--auth-key-file` | - | 公開鍵認証用の秘密鍵ファイルのパス（8.5 以降） |
| | `--auth-sig-scheme` | - | 認証署名方式。`ECDSA`、`RSA_PKCS1_V15`、`RSA_PSS`（8.5 以降） |
| `-f` | `--script` | - | 実行する SQL スクリプトファイル |
| `-o` | `--output` | - | クエリ結果の保存先ファイル名 |
| `-r` | `--format` | csv | 出力ファイル形式（`csv`、`json` など） |
| `-z` | `--timezone` | - | セッションのタイムゾーンを指定。固定の時差 `+0900`、`-1230` または、9.0 では `UTC` や `Asia/Seoul` などの名前も使用可能 |
| `-n` | `--nls` | - | NLS 設定 |
| `-c` | `--connstr` | - | 追加の接続パラメーター文字列（6.1 以降） |
| `-D` | `--database` | `MACHBASEDB` | 接続直後に使用する論理データベース（8.7.0 Standard） |
| `-i` | `--silent` | - | 著作権バナーを表示せずに実行 |
| `-v` | `--verbose` | - | 詳細出力 |
| `-x` | `--testing` | - | テストモードで実行 |
| `-h` | `--help` | - | オプション一覧を表示 |

## 接続例 {#connection-examples}

短いオプションと長いオプションのどちらかを使います。以下のパスワード付きの例は初期設定の隔離された実習環境用です。

```bash
machsql -s 127.0.0.1 -u SYS -p MANAGER
machsql --server=localhost --user=SYS --password=MANAGER
```

サーバーのアドレスとポートを一緒に指定する例です。

```bash
machsql -s 192.168.1.10 -P 5656 -u SYS -p MANAGER
```

SQL スクリプトのパスは `machsql` を実行するマシンが基準です。ファイルに含まれる変更・削除コマンドを確認してから実行してください。

```bash
machsql -s 127.0.0.1 -u SYS -p MANAGER -f create_tables.sql
```

それぞれ違うタイムゾーンで接続する例です。一度に 1 コマンドずつ実行します。

```bash
machsql -s 127.0.0.1 -u SYS -p MANAGER -z +0900
machsql -s 127.0.0.1 -u SYS -p MANAGER -z -1230
```

`query.sql` の結果をクライアントの `result.csv` に保存します。既存ファイルの上書きを避けるため、すでに同名のファイルがあれば別の名前を使います。

```bash
machsql -s 127.0.0.1 -u SYS -p MANAGER -o result.csv -f query.sql
```

## 公開鍵認証（Machbase 8.5 以降） {#key-auth}

サーバーに公開鍵を登録したユーザーは、対応する秘密鍵で認証できます。`-K` にはクライアントだけが読み取れる秘密鍵のパスを指定します。準備手順は [AUTH KEY の登録](/ja/dbms/operations/security/authentication-auth-key/)で確認してください。

ECDSA 鍵を使う例です。

```bash
machsql -s 127.0.0.1 -u app_user \
    -K /opt/machbase/keys/app_user_ecdsa.pem \
    --auth-sig-scheme=ECDSA
```

RSA-PSS を使う例です。

```bash
machsql -s 127.0.0.1 -u app_user \
    -K /opt/machbase/keys/app_user_rsa.pem \
    --auth-sig-scheme=RSA_PSS
```

対応する鍵と既定の署名方式は次のとおりです。

| アルゴリズム | 鍵パラメーター | 既定の署名方式 |
|---------|-----------|--------------|
| ECDSA | P-256, P-384, P-521 | `ECDSA` |
| RSA | 2048, 3072, 4096 bits | `RSA_PKCS1_V15` |

## 追加の接続パラメーター（6.1 以降） {#additional-connection-parameters-6-1}

`-c` オプションで追加の接続パラメーターを指定します。

```bash
machsql -s 127.0.0.1 -u SYS -p MANAGER -P 5656 \
    -c 'ALTERNATIVE_SERVERS=192.168.0.147:9209;CONNECTION_TIMEOUT=10'
```

環境変数でも設定できます。

```bash
export MACHBASE_CONNECTION_STRING="ALTERNATIVE_SERVERS=192.168.0.148:8888;CONNECTION_TIMEOUT=3"
machsql -s 127.0.0.1 -u SYS -p MANAGER
```

`-c` オプションが環境変数より優先されます。

## 論理データベースの選択 {#selecting-a-logical-database}

{{< dbms_since "v8.7.0" >}}

Standard Edition では `-D` または `--database` で、接続直後に使う論理データベースを指定できます。

```bash
machsql -s 127.0.0.1 -u app_a -D factory_a
machsql -s 127.0.0.1 -u app_a --database=factory_a
```

`-c` の接続文字列では `DATABASE=factory_a` または互換用の別名 `DBNAME=factory_a` を指定できます。`-D` と接続文字列の database の値が異なると接続が拒否されるため、片方だけを指定するか両方に同じ値を使ってください。接続後、次の SQL で実際のデータベースを確認します。この例では `factory_a` が選ばれているはずです。

```sql
SELECT CURRENT_DATABASE();
SHOW CURRENT DATABASE;
```

## machsql 組み込みコマンド {#machsql-built-in-commands}

`Mach>` では末尾にセミコロンを付けて実行します。JDBC などのドライバーから SQL を送る場合は[システムカタログ](/ja/dbms/reference/system-catalog/)を照会してください。

| コマンド | 説明 |
|------|------|
| `SHOW TABLES` | すべてのテーブル一覧を表示 |
| `SHOW TABLE table_name` | 特定テーブルの列とインデックスの情報を表示 |
| `SHOW INDEXES` | すべてのインデックス一覧を表示 |
| `SHOW INDEX index_name` | 特定インデックスの情報を表示 |
| `SHOW INDEXGAP` | インデックス構築の GAP 情報を表示 |
| `SHOW LSM` | LSM インデックスの構築情報を表示 |
| `SHOW TABLESPACES` | すべてのテーブルスペース一覧を表示 |
| `SHOW TABLESPACE name` | 特定テーブルスペースの情報を表示 |
| `SHOW STORAGE` | テーブル別のディスク使用量を表示 |
| `SHOW STATEMENTS` | サーバーに登録されたクエリ一覧を表示 |
| `SHOW USERS` | ユーザー一覧を表示 |
| `SHOW LICENSE` | ライセンス情報を表示 |
| `SHOW DATABASES` | アクティブ/マウント済みデータベース一覧を表示 |
| `SHOW CURRENT DATABASE` | 現在のセッションのデータベースを表示 |
| `SHOW LAST ROWID` | 直近に成功した単一行 INSERT の ROWID を表示 |
| `SHOW LASTID` | `SHOW LAST ROWID` と同じコマンド |
| `EXIT` | 現在の SQL 接続を終了して端末に戻る |

### PUT {#put}

{{< dbms_since "v9.0.0" >}} Standard Edition

PC の 1 ファイルを転送します。WRITE と READ WRITE モードが必要です。`@~` は接続中の利用者の個人領域です。

```text
PUT <local_file> <stage_file>;
HELP PUT;
PUT ./sensor.csv @~/sensor.csv;
PUT 'C:\My Data\測定値.csv' '@~/windows.csv';
PUT 'today''s data.csv' '@~/today data.csv';
PUT file:///home/user/my%20data.csv @~/linux.csv;
```

### GET {#get}

{{< dbms_since "v9.0.0" >}} Standard Edition

READ でステージの 1 ファイルを PC に取得します。書き込み可能な親フォルダーを先に用意し、環境に合う例を選びます。

```text
GET <stage_file> <local_file>;
HELP GET;
GET @~/sensor.csv ./sensor-copy.csv;
GET '@~/windows.csv' 'C:\My Data\result.csv';
GET @~/linux.csv file:///home/user/download.csv;
```

### パスの基準 {#transfer-paths}

- machsql の実行端末で相対・絶対パスと絶対 file:// URI を使えます。相対パスは作業フォルダー基準です。%20 は URI のときだけ空白になります。
- 空白を含むパスは引用し、単一引用符自体は 2 回書きます。両方のファイル名を明記します。既存ファイルは保持され、一括転送、ワイルドカード、再開は使えません。
- 成功時はバイト数が表示されます。中断は Ctrl+C です。アプリでは [SDK](/ja/dbms/connect/stage-transfer/) を使います。[38 バイトの往復と -f](/ja/dbms/stage/transfer/#roundtrip) · [完了確認](/ja/dbms/stage/transfer-errors/#unknown)

### 最後の INSERT の ROWID 確認 {#checking-the-last-insert-s-rowid}

{{< dbms_since "v8.7.0" >}}

Standard Edition では、単一の `INSERT ... VALUES` を実行した直後に挿入行の ROWID を確認できます。`orders(item)` のように、ほかの必須列すべてに既定値や自動採番があるテーブルを使います。新しい実習環境では以下のように専用テーブルを 1 つ作成してください。すでに同名のテーブルがある場合は中止し、CREATE と INSERT の両方の名前を変更します。

```sql
CREATE TRANSACTION TABLE cli_orders (
    id LONG PRIMARY KEY AUTO_INCREMENT,
    item VARCHAR(100)
);
```

作成に成功したら、同じ `Mach>` で次の 2 文を順に実行してください。`SHOW LAST ROWID` は、`machsql` が現在の接続で受け取った直近の結果を表示する組み込みコマンドです。

```sql
INSERT INTO cli_orders(item) VALUES('pump');
SHOW LAST ROWID;
```

```text
Last ROWID : 2048
```

2048 は例であり、実際の ROWID は行によって異なります。`SHOW LASTID` も同じ値を表示します。返す ROWID がなければ `0` ではなく `NULL` を表示します。INSERT の失敗、バッチ、Append、ローダー、`INSERT ... SELECT`、UPSERT、再接続のあとに以前の値を使わないでください。SELECT や COMMIT など INSERT 以外のコマンドは最後の値を維持します。

自動採番される `id` と ROWID は別の値です。検索結果まで確認したら、最初に自分で作成したテーブルだけを `DROP TABLE cli_orders` で削除してください。

テーブル別の ROWID 条件と SDK での確認方法は、 [ROWID と INSERT 結果 ID](/ja/dbms/sql/rowid/)を参照してください。

## DESC と PRIMARY KEY メタデータ {#desc-and-primary-key-metadata}

たとえば `ACCOUNT` テーブルがあれば、`DESC ACCOUNT;` で構造を確認します。`DESC table_name` は列とインデックスの情報に続いて `[ PRIMARY KEY ]` セクションを表示します。ここで PRIMARY KEY の名前、列名、キーの順序を確認できます。対象は TRANSACTION、LOOKUP、VOLATILE テーブルで宣言した PK と TAG テーブルの `NAME` です。通常の LOG テーブルには PK 行は表示されません。

```sql
DESC ACCOUNT;
```

この出力は SELECT 結果列のメタデータとは別です。SDK で SELECT 結果の列が PK かどうかを確認する方法は、 [PRIMARY KEY メタデータのサポート範囲](/ja/dbms/connect/sdk-support-scope/#support-scope-sdk-primary-key-metadata)を参照してください。

## ARRAY の表示と DESC {#array-display-and-desc}

{{< dbms_since "v8.7.0" >}}

Machbase DBMS 8.7.0 の `DESC` は ARRAY 列を `INT32[3]`、`DECIMAL(12,4)[2]` などの正規の宣言形式で表示します。クエリ結果は `[value,null,value]` 形式です。小文字の `null` は要素の NULL を表し、列の値全体が NULL の場合は通常の SQL `NULL` として表示します。

空の実習環境に `SENSOR_ARRAY` を 1 回作成します。同名のテーブルがすでにあれば実習用の別名に変更し、作成に成功した場合だけ入力します。

```sql
CREATE LOG TABLE sensor_array (id INTEGER, channels INT32[3]);
```

```sql
INSERT INTO sensor_array (id, channels)
VALUES (1, ARRAY_SPARSE(0 => 10, 2 => 30));

DESC sensor_array;
SELECT ID, CHANNELS, ARRAY_LENGTH(CHANNELS), CHANNELS[1]
  FROM SENSOR_ARRAY
 ORDER BY ID;
```

`CHANNELS[1]` は 2 番目の要素です。ID 1 の配列は `[10,null,30]` で、長さは 3、2 番目の値は NULL です。`DESC` は `machsql` 専用のコマンドです。SDK でデータだけを確認する場合は最後の SELECT を使ってください。実習後は自分で作成したテーブルだけを `DROP TABLE sensor_array` で削除します。

ARRAY の宣言、NULL の区別、式は、[数値 ARRAY 型](/ja/dbms/sql/types/array/)を参照してください。

## Named Bind Parameter {#named-bind-parameter}

{{< dbms_since "v8.7.0" >}}

`machsql` の `PREPARE` で指定する SQL には `:name` マーカーを使えます。値はマーカーの名前に関係なく、SQL に出現する順に `$1`、`$2`、…の変数に指定します。以下は専用の `CLI_BIND_SENSOR` テーブルを使う例です。列構成が異なる以前の実習の `SENSOR_DATA` と混同しないよう別名を使います。

先に実習用テーブルを作成してください。すでに同名のテーブルがあれば、列と ID 900 の有無を最初に確認します。

```sql
CREATE LOG TABLE cli_bind_sensor (
    id INTEGER, name VARCHAR(64), value DOUBLE, parent_id INTEGER
);
```

以下のブロックは `machsql` の `Mach>` で実行します。`$1` などの変数への代入と `PREPARE CLEAN` はそのプログラムが処理します。一般のドライバーで実行するときは、SDK のパラメーターバインドを使ってください。

```sql
PREPARE INSERT INTO CLI_BIND_SENSOR (ID, NAME, VALUE)
        VALUES (:id, :name, :value);
$1 := 900;
$2 := 'machsql-client';
$3 := 72.125000;
EXECUTE;
PREPARE CLEAN;
```

同じ名前が繰り返される場合も、各出現位置に値を指定します。

```sql
PREPARE SELECT ID, NAME
        FROM CLI_BIND_SENSOR
        WHERE ID = :id OR PARENT_ID = :id;
$1 := 900;
$2 := 900;
EXECUTE;
PREPARE CLEAN;
```

空のテーブルで各ブロックを 1 回実行すると、`900` と `machsql-client` が 1 行に表示されます。実習を終えたら、今回作成したテーブルだけを `DROP TABLE cli_bind_sensor` で削除します。

名前の構文と出現順序の規則は、[Named Bind Parameter 構文](/ja/dbms/sql/syntax/named-bind-parameter-syntax/)を参照してください。

## 使用例 {#examples}

**OS の端末** で SQL コンソールを開きます。

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS
```

**`Mach>` で** テーブル一覧を確認し、`sensor_data` があれば構造を照会します。

```sql
SHOW TABLES;
SHOW TABLE sensor_data;
EXIT;
```

**端末で** `report.sql` に保存したクエリを実行し、結果を CSV に保存します。`-i` は起動バナーを隠します。ファイルの作成と返された行数の両方を確認してください。

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS -f report.sql -o report_output.csv -i
```

## DFQ ファイルの説明とヘルプ {#dfq-file-descriptions-and-help}

{{< dbms_since "v9.0.0" >}}

```sql
DESC '/srv/dfq/sensor.csv';
DESC '/srv/dfq/sensor.h5';
HELP READ;
HELP READ PARQUET;
HELP READ SQL;
```

DESC はサーバー上のファイルを開き、構造、列、代表的な検索例を示します。同名のリレーションがあれば、従来どおりその説明が優先されます。内部に複数の対象があるファイルでは一覧を確認し、READ の dataset、array、target などで対象を選びます。HELP は machsql に組み込まれた静的ヘルプを表示し、ファイルは開きません。[ファイルの探索手順](/ja/dbms/files/read/inspect/)と [READ 構文](/ja/dbms/sql/syntax/read-syntax/)を参照してください。

## 大きな ARRAY の表示とエクスポート {#displaying-and-exporting-large-arrays}

{{< dbms_since "v9.0.0" >}}

DESC は要素型と宣言上限を表示します。画面幅を超える ARRAY には `...` が表示される場合があります。SELECT を SQL ファイルに保存し、`machsql -f export_samples.sql -o samples.csv -i` で全要素を CSV に記録します。FLOAT や DOUBLE の NaN、±Inf、要素の NULL、負の 0 を維持して再ロードするには、[machloader](/ja/dbms/reference/command-line-tools/machloader/#array-columns) に同じ ARRAY スキーマを用意します。`machloader -i -I` で小文字の `-i` は入力、大文字の `-I` は進行状況の出力抑制です。ARRAY を含むテーブルの入力には INSERT 経路を使います。

## 論理値の表示 {#boolean-output}

{{< dbms_since "v9.0.0" >}}

BOOLEAN と論理式は true、false、NULL のいずれかで表示されます。整数の 0、1 と区別してください。スクリプト内の各 SQL 文は個別のリクエストとして送信されます。

[実行単位](/ja/dbms/sql/syntax/#one-statement)

CSV 出力の NULL は空欄です。TIME の精度はサーバーで文字列にした値と比較します。

```sql
SELECT CURRENT_DATE AS d, LOCALTIME AS tm, TRUE AS b, NOW() AS ts
FETCH FIRST ROW ONLY;
SELECT LOCALTIME(9) AS clock_value,
       CAST(LOCALTIME(9) AS VARCHAR(18)) AS clock_text;
```

## ロードのヘルプ {#load-help}

{{< dbms_since "v9.0.0" >}}

端末から `machsql --help` を実行すると起動オプションが表示されます。次の文は接続後に `Mach>` で SQL 構文を確認するものです。

```sql
HELP VALIDATE;
HELP COPY;
HELP INSERT SELECT;
HELP READ CSV;
```

[VALIDATE](/ja/dbms/sql/syntax/validate/) · [COPY](/ja/dbms/sql/syntax/copy-syntax/)

## 9.0 Standard · BACKUP {#unified-backup}

[BACKUP TABLE](/ja/dbms/sql/syntax/backup-restore-mount-syntax/#rail-backup-table) · [SHOW BACKUP](/ja/dbms/sql/syntax/backup-restore-mount-syntax/#show-backup) · [VERIFY / DROP / RECLAIM](/ja/dbms/sql/syntax/backup-restore-mount-syntax/#manage-backup) · [MOUNT TABLE](/ja/dbms/sql/syntax/backup-restore-mount-syntax/#mount-table) · [BACKUP POLICY](/ja/dbms/sql/syntax/backup-restore-mount-syntax/#policy)

[最初の実習](/ja/dbms/backup/first/) · [対象の選択](/ja/dbms/backup/scope/) · [自動実行](/ja/dbms/backup/policy/)

```text
HELP BACKUP DATABASE;
HELP MOUNT TABLE;
HELP SHOW BACKUP;
HELP CREATE BACKUP POLICY;
```
