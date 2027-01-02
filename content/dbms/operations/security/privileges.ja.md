---
type: dbms
title: "GRANT、REVOKE とファイルのアクセス権"
weight: 30
toc: true
description: "接続先の DB、操作対象のテーブル、読み書きするファイルを個別に確認します。同じ COPY でも入力と出力では必要な権限が異なります。"
aliases:
  - /dbms/security-access-control/privileges/
  - /dbms-9.0/security-access-control/privileges/
---

{{< dbms_since >}}

例えば工場 A の収集アプリには、対象の論理 DB の `CONNECT` とセンサーテーブルの `INSERT` が必要です。アプリで入力結果も照合する場合は、そのテーブルの `SELECT` も付与します。以下はユーザーとテーブルがすでに存在する例です。

```sql
GRANT CONNECT ON DATABASE factory_a TO app_user;
GRANT SELECT, INSERT ON TABLE factory_a.sys.sensor_log TO app_user;
```

## 作業別の権限確認 {#load-permissions}

{{< dbms_since "v9.0.0" >}}

Standard Edition で `COPY` が拒否されたら、ファイルからの入力かファイルへの出力かを確認します。以下は実行ユーザーが対象 DB にアクセスできることを前提とします。

| 操作 | 確認する SQL 権限 | サーバー側の確認事項 |
|---|---|---|
| `SELECT ... FROM READ(...)` | 入力元の `READ` | ローカルファイルの読み取り、またはリモートアドレスと認証方法 |
| `VALIDATE COPY`, `COPY ... FROM FILE` | 入力元の `READ` と対象テーブルの `INSERT` | DB サーバーが実際に読み取るファイルとオプション |
| `VALIDATE INSERT`, `INSERT ... SELECT` | 元データの検索権限と対象の `INSERT`。入力に `READ` を使う場合はファイル読み取り権限も必要 | 実行ユーザーと現在の DB |
| `COPY (SELECT ...) TO FILE` | 入力元の照会権限と、直接指定の `COPY` またはステージの `WRITE` | サーバーと保存先の書き込み権限 |
| ファイル形式の変換 | 入力の `READ` と、出力に応じた `COPY` または `WRITE` | 保存先の認証方式とステージのモード |

例えば `/srv/dfq` の CSV を `SYS.ZZ_MAP` へ取り込む前に検証する場合、実行ユーザーに[元ディレクトリの READ と対象の INSERT](/ja/dbms/files/read/operations/#load-access) を付与します。検証自体ではデータを保存しませんが、実際の入力権限が必要です。`COPY ON DIRECTORY` だけでは入力できません。[取り込み検証の実習](/ja/dbms/ingestion/validate-load/)と[出力権限](/ja/dbms/files/export/operations/)に例があります。

<a id="privileges"></a>

## 権限モデル {#privilege-model}

| 範囲 | 権限 | 用途 |
|---|---|---|
| アクティブデータベース | `CONNECT` | 接続と `USE` |
| アクティブデータベース | `CREATE`, `DROP`, `ALTER` | オブジェクトの作成・削除・変更 |
| アクティブデータベース | `BACKUP` | データベースのバックアップ |
| アクティブデータベース | `DDL` | `CREATE` と `DROP` の組み合わせ |
| アクティブデータベース | `ALL` | `CONNECT`, `CREATE`, `DROP`, `ALTER`, `BACKUP` |
| マウントされたデータベース | `USAGE` | マウント内の参照 |
| 管理データベース | `MOUNT` | `MOUNT DATABASE`, `UMOUNT DATABASE` |
| テーブル | `SELECT`, `INSERT`, `DELETE`, `UPDATE` | 特定テーブルの DML |
| テーブル | `ALL` | テーブルの 4 種類の DML 権限 |
| サーバーのディレクトリ | [`READ ON DIRECTORY`](#dfq-file-reads) | DFQ でそのディレクトリと下位ディレクトリのローカルファイルを読む |
| リモートのエンドポイント | [`READ ON ENDPOINT`](#dfq-file-reads) | 許可された接続アドレスと認証の出所で DFQ のリモートファイルを読む |
| ステージ | [`READ`・`WRITE`](#stage-access) | 共有場所での一覧取得、読み取り、作成、移動、削除 |

データベースの `ALL` にはテーブル DML や `MOUNT` は含まれません。テーブルの `ALL` にも DB 管理権限は含まれません。権限を付与してもテーブル種別が未対応の DML は実行できません。例として LOG は `UPDATE` に対応しません。DFQ の `READ` は `ALL` に含まれず、ディレクトリ、エンドポイント、ステージごとに付与します。

<a id="grant-revoke"></a>

## GRANT / REVOKE {#grant--revoke}

```sql
GRANT privilege_list ON target TO user_name;
REVOKE privilege_list ON target FROM user_name;
```

以下は `factory_a` に接続し、`SYS.sensor_log` に行を追加して検索できるようにする例です。直前の権限付与を実行済みなら再度付与する必要はありません。

```sql
GRANT CONNECT ON DATABASE factory_a TO app_user;
GRANT SELECT, INSERT ON TABLE factory_a.sys.sensor_log TO app_user;
```

以下は権限を取り消す例です。最初の文では検索を許可したまま書き込みを止めます。二つ目の文で DB 接続権限も取り消すかは別に判断してください。

```sql
REVOKE INSERT ON TABLE factory_a.sys.sensor_log FROM app_user;
REVOKE CONNECT ON DATABASE factory_a FROM app_user;
```

テーブルは現在のデータベースの `owner.table` または `database.owner.table` で指定できます。データベース全体に `SELECT` などの DML 権限を付与する構文はサポートされません。

現在の権限記録は `M$SYS_USER_ACCESS` で確認します。 DFQ 権限の付与と回収は[DFQ ファイルの読み取り](#dfq-file-reads)を参照してください。

```sql
SELECT DB_NAME, USER_NAME, OWNER_NAME, TABLE_NAME, PRIV
  FROM M$SYS_USER_ACCESS
 WHERE USER_NAME = 'APP_USER'
 ORDER BY DB_NAME, OWNER_NAME, TABLE_NAME;
```

`OWNER_NAME` と `TABLE_NAME` が `NULL` ならデータベース単位、値があればテーブル単位の記録です。 `PRIV` は複数権限を表すビットマスクです。表示された数値を単独の権限名と解釈したり、運用スクリプトに固定したりしないでください。

<a id="database-privileges"></a>

## データベース権限 {#database-privileges-2}

ユーザーを作るだけでは論理データベースに接続できません。対象データベースの `CONNECT` を明示的に付与し、必要な管理権限を最小単位で追加します。

```sql
GRANT CONNECT ON DATABASE factory_a TO deploy_user;
GRANT DDL ON DATABASE factory_a TO deploy_user;
GRANT ALTER ON DATABASE factory_a TO deploy_user;
```

新規ユーザーに記録される既定の互換権限は、デフォルトデータベース `MACHBASEDB` の範囲です。他の論理データベースへ自動的には拡張されません。

<a id="select-insert-delete-update"></a>
<a id="database-privileges-select-insert-delete-update"></a>

### SELECT / INSERT / DELETE / UPDATE {#select--insert--delete--update}

DML 権限は特定テーブルに対して付与します。

```sql
GRANT SELECT ON sys.sensor_log TO reader_user;
GRANT INSERT ON sys.sensor_log TO writer_user;
GRANT DELETE ON sys.device_config TO maint_user;
GRANT UPDATE ON sys.device_config TO maint_user;
```

`DELETE` と `UPDATE` の付与前に、対象タイプの条件制約も確認します。TAG の変更にはタグと時間条件、 VOLATILE の変更には主キー条件が必要です。

<a id="create-drop"></a>
<a id="database-privileges-create-drop"></a>

### CREATE / DROP {#create--drop}

```sql
GRANT CREATE ON DATABASE factory_a TO deploy_user;
GRANT DROP ON DATABASE factory_a TO deploy_user;
```

`DROP` は復旧が難しい変更を許可するため、ロード・検索専用アカウントには付与しないでください。オブジェクト所有権だけでは、他のデータベースへ接続できません。

<a id="database-privileges-alter"></a>

### ALTER {#alter}

```sql
GRANT ALTER ON DATABASE factory_a TO deploy_user;
```

`ALTER` はテーブル構造と運用設定の変更に影響します。アプリケーションとは別のデプロイ・運用アカウントにだけ付与し、変更後に現在の設定とスキーマを再取得してください。

<a id="database-privileges-backup"></a>

### BACKUP {#backup}

```sql
GRANT BACKUP ON DATABASE factory_a TO backup_user;
```

SQL 権限とは別に、サーバープロセスの OS アカウントにはバックアップパスへの書き込み権限と空き容量が必要です。バックアップ用ユーザーに DML・DDL 権限を併せて付与しない構成を推奨します。

<a id="database-privileges-mount"></a>

### MOUNT {#mount}

```sql
GRANT MOUNT ON DATABASE MACHBASEDB TO recovery_user;
```

MOUNT/UMOUNT は管理操作です。マウントされたデータベースを参照する `USAGE` と、そのテーブルを読む `SELECT` は別の権限です。実際の復旧は [バックアップ・復元・マウント](/ja/dbms/operations/admin/backup-restore-mount/)に従ってください。

<a id="privileges-ddl-all"></a>
<a id="database-privileges-privileges-ddl-all"></a>

### DDL / ALL の複合権限 {#combined-ddl-all-privileges}

```sql
-- CREATE + DROP
GRANT DDL ON DATABASE factory_a TO deploy_user;

-- アクティブデータベースの CONNECT, CREATE, DROP, ALTER, BACKUP
GRANT ALL ON DATABASE factory_a TO database_admin;

-- 1 テーブルの SELECT、INSERT、DELETE、UPDATE
GRANT ALL ON TABLE factory_a.sys.sensor_log TO table_admin;
```

複合権限は便利ですが、最小権限の確認を難しくする場合があります。自動化アカウントには、可能な限り個別の権限を付与してください。

<a id="privileges-grant-exclude"></a>

## デフォルト権限と対象外の権限 {#default-grants-and-exclusions}

新規ユーザーは既定の DB `MACHBASEDB` で `CONNECT`、`CREATE`、`DROP` を初めから持ちます。読み取り専用のアカウントは、SYS が `REVOKE DDL ON DATABASE MACHBASEDB FROM app_user;` で既定の作成・削除権限を取り消します。別ユーザーのテーブルには個別の権限を付与します。ほかの論理 DB には次のように必要な範囲を指定します。

```sql
GRANT CONNECT ON DATABASE factory_a TO app_user;
GRANT SELECT, INSERT ON TABLE factory_a.sys.sensor_log TO app_user;
```

`ALTER`、`BACKUP`、`MOUNT`、`USAGE` と DFQ の `READ` は、必要な範囲を指定して別途付与します。

<a id="privileges-2"></a>

## テーブル権限 {#table-privileges}

テーブル権限は必ず対象オブジェクトとともに管理します。

```sql
GRANT SELECT ON TABLE factory_a.sys.sensor_log TO reader_user;
GRANT SELECT, INSERT ON TABLE factory_a.sys.sensor_log TO ingest_user;

REVOKE INSERT ON TABLE factory_a.sys.sensor_log FROM ingest_user;
```

テーブルを削除すると、その権限も削除されます。復旧やデプロイで同じ名前のテーブルを再作成しても既存の権限は引き継がれません。必要な権限を付与し直し、`M$SYS_USER_ACCESS` で確認してください。

<a id="checklist-diagnosis-privileges"></a>

## 権限診断チェックリスト {#privilege-diagnostic-checklist}

ユーザーと権限を次の順序で確認します。

```sql
SELECT USER_ID, NAME, PWD_POLICY_LEVEL, VALID_BEFORE
  FROM M$SYS_USERS
 ORDER BY USER_ID;

SELECT DB_NAME, USER_NAME, OWNER_NAME, TABLE_NAME, PRIV
  FROM M$SYS_USER_ACCESS
 ORDER BY USER_NAME, DB_NAME, OWNER_NAME, TABLE_NAME;
```

- 未使用アカウントが残っていないか確認します。
- 読み取り用アカウントに書き込み・DDL・管理権限がないか確認します。
- 承認期間が終了した一時権限を `REVOKE` し、結果を再取得します。
- ユーザー削除前に所有オブジェクトと実行中のセッションを確認します。
- `PRIV` を数値から解釈する監査ツールは、稼働バージョンの権限定義と併せて検証します。
- DFQ の権限は[実行アカウントでの読み取り結果](#verifying-dfq-privileges)を確認します。

## ステージで保存先を共有する {#stage-access}

PUT・GET は転送中も権限を再確認します。取り消しや READ ONLY への変更で中断する場合があります。PUT は公開直前にも確認します。

[PC で PUT・GET を実習](/ja/dbms/stage/transfer/)

[個人領域](/ja/dbms/stage/personal/)は本人専用です。[Internal の権限付与と取消](/ja/dbms/stage/privileges/#share)はインスタンス全体に適用されます。

> **削除に注意**　`WRITE` だけでもパスが分かればファイルを削除できます。ファイルの変更は `ROLLBACK` で元に戻せません。

{{< dbms_since "v9.0.0" >}} Standard Edition

日ごとに増えるファイルを共有する場合、SYS が[基準の場所を一度登録](/ja/dbms/stage/manage/)します。閲覧者には入力ステージの READ、レポート作成者には別の出力ステージの WRITE を付与します。作成者が出力を確認するには READ も必要です。

```sql
GRANT READ ON STAGE SYS.PLC_DATA TO ANALYST;
GRANT READ, WRITE ON STAGE SYS.REPORTS TO ANALYST;
```

SQL が `@SYS.PLC_DATA/…` と直接パスのどちらを使うか確認します。取り消し時は[明示的な付与記録](/ja/dbms/reference/system-catalog/meta/#stage-grants)と次の DIRECTORY・ENDPOINT 権限を個別に確認してください。[一時停止と権限取り消しの違い](/ja/dbms/stage/privileges/#pause)

## DFQ ファイルの読み取り {#dfq-file-reads}

{{< dbms_since "v9.0.0" >}}

Standard Edition では SYS が、現在のデータベースの利用者に DFQ 権限を付与します。照会するデータベースで利用者の `CONNECT` 権限と、読み取る場所の `READ` 権限を確認します。同じ利用者に別のデータベースからの照会を許可するには、そのデータベースでも付与します。

### 対象を選んで権限を付与する {#choose-the-target-and-grant-the-privileges}

| 読み取る対象 | 必要な権限 | 併せて確認する項目 |
|---|---|---|
| サーバーのローカルパス、または `file://` URI | `READ ON DIRECTORY` | ファイルを含む実際のサーバー絶対ディレクトリと、サーバー OS アカウントの読み取り権限 |
| 公開・匿名のリモートファイル、または事前署名付き HTTPS URL | 認証句を省略した `READ ON ENDPOINT` | 実際のスキーム、ホスト、ポート |
| AWS 共有ファイルのプロファイルで署名する S3 オブジェクト | `READ ON ENDPOINT … PROFILE '名前'` | 変換後の HTTP(S) アドレスと使用したプロファイル |
| サーバーの環境変数のキーで署名する S3 オブジェクト | `READ ON ENDPOINT … USING ENVIRONMENT` | 変換された HTTP(S)アドレスと、環境のキーを使うかどうか |
| サーバーの .netrc アカウントで読む FTP(S) | `READ ON ENDPOINT … USING NETRC` | 実際の FTP(S)アドレスと、ホストに対応するアカウント |

[実習](/ja/dbms/files/read/remote-read/)のファイルと `DFQ_REMOTE_LAB` アカウントを用意したら、SYS は次のようにローカルファイルと公開 HTTP ファイルへのアクセスを許可できます。

```sql
GRANT READ ON DIRECTORY '/tmp/dfq-read-lab/files' TO DFQ_REMOTE_LAB;
GRANT READ ON ENDPOINT 'http://127.0.0.1:18080' TO DFQ_REMOTE_LAB;
```

S3 には `s3://` の文字列を変換した接続アドレスを使用します。バケットがホストに付く virtual 方式では、バケットを含むホストが権限の対象です。同じ endpoint の `PROFILE` と `USING ENVIRONMENT` は別の権限です。パスやワイルドカードを付けて endpoint 権限の範囲を狭めることはできないため、公開するファイルの範囲はリモートサーバー側でも設定します。 [認証の出所ごとの GRANT と REVOKE の例](/ja/dbms/files/read/operations/#endpoint-read-permissions)を参照してください。

### ビューの利用と権限の取り消し {#access-through-views-and-revocation}

一般利用者が DFQ を含む VIEW を照会するには、VIEW の `SELECT` と元データの `READ` の両方を付与します。入れ子の VIEW でも、元のファイルの権限は実際の実行利用者で検査します。リダイレクトがある場合は、最終的なアドレスだけでなく、接続する各アドレスに対する権限が必要です。

上の演習の公開 HTTP 権限は、次のように回収します。

```sql
REVOKE READ ON ENDPOINT 'http://127.0.0.1:18080' FROM DFQ_REMOTE_LAB;
```

認証句を使って付与した権限は、回収するときも同じ句とプロファイルを指定します。次の実行から回収した権限が適用され、すでに準備済みの SQL を再実行するときも権限を検査します。実行中の照会を止めるには[セッションのキャンセル](/ja/dbms/files/read/operations/#remote-read-spool)を使用します。

### DFQ 権限の確認 {#verifying-dfq-privileges}

`M$SYS_USER_ACCESS` はデータベースとテーブルの権限を表示します。DFQ は、権限を付与したデータベースに対象の利用者で接続し、同じ READ を実行して確認します。

1. 許可したパスまたは URI で想定した行が照会されるかを確認します。VIEW を使う場合は、同じ実行アカウントで VIEW も照会します。
2. 権限を回収したうえで同じ SQL を再実行し、`ACCESS_DENIED` を確認します。
3. 承認したアドレスで拒否される場合は、現在のデータベース、URI 変換後のホストとポート、実際の認証の出所、リダイレクト先の順に突き合わせます。ローカルパスはサーバー OS の権限も確認します。

[DIRECTORY 権限の構文](/ja/dbms/sql/syntax/user-auth-syntax/#server-directory-read-privilege)と [ENDPOINT 権限の構文](/ja/dbms/sql/syntax/user-auth-syntax/#read-on-endpoint)を参照してください。

## GRANT COPY / REVOKE COPY {#grant-copy--revoke-copy}

{{< dbms_since "v9.0.0" >}}

現在の DB で SYS が既存ユーザーにファイルの**出力権限**を付与します。テーブルやビューには検索権限、READ 入力には別途 READ 権限が必要です。準備済みの文でも実行のたびに権限を再確認します。

DIRECTORY は絶対パスで指定したディレクトリとその配下に適用されます。ENDPOINT は HTTPS のスキーム、ホスト、実効ポート、認証元を照合します。既定ポートは 443 です。パス、クエリ、ホストパターンは指定できません。オブジェクトキーの制限はストレージ側で設定します。

以下は入力、出力、認証方式ごとの例です。実際の場所と作業に必要な文だけを選んでください。

```sql
GRANT READ ON DIRECTORY '/srv/export' TO exporter;
GRANT COPY ON DIRECTORY '/srv/export' TO exporter;
GRANT COPY ON ENDPOINT 'https://upload.example:443' TO exporter;
GRANT COPY ON ENDPOINT 'https://sensor-archive.s3.ap-northeast-2.amazonaws.com:443' PROFILE 'archive-writer' TO exporter;
GRANT COPY ON ENDPOINT 'https://storage.example:9443' USING ENVIRONMENT TO exporter;
```

不要になった権限を**付与時と同じ条件**で取り消す例です。

```sql
REVOKE READ ON DIRECTORY '/srv/export' FROM exporter;
REVOKE COPY ON DIRECTORY '/srv/export' FROM exporter;
REVOKE COPY ON ENDPOINT 'https://upload.example:443' FROM exporter;
REVOKE COPY ON ENDPOINT 'https://sensor-archive.s3.ap-northeast-2.amazonaws.com:443' PROFILE 'archive-writer' FROM exporter;
REVOKE COPY ON ENDPOINT 'https://storage.example:9443' USING ENVIRONMENT FROM exporter;
```

[ファイル出力の権限と運用](/ja/dbms/files/export/operations/)

## DDL と先行コミット {#ddl-and-prior-commits}

{{< dbms_version_status "changed" "v9.0.0" >}}

DDL の権限エラー時も以前の DML がコミット済みの場合があります。権限を確認し未反映の処理だけを再実行します。

[コミット結果の確認](/ja/dbms/tables/transaction/transaction/#ddl90)

## BACKUP / MOUNT · 9.0 Standard {#backup-rights}

[対象別の権限](/ja/dbms/backup/disk/#grants) · [S3 接続先](/ja/dbms/backup/s3/#endpoint) · [ステージ](/ja/dbms/backup/stage/) · [テーブル別名の所有者](/ja/dbms/backup/mount-table/)
