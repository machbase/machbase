---
type: dbms
title: STAGE · 場所・権限・ファイル管理
weight: 234
toc: true
description: "ステージの登録、照会、変更、削除、ファイル一覧の取得、読み書き権限の管理に使う構文です。"
nextstep: sql/syntax/read-syntax
---

{{< dbms_since "v9.0.0" >}} Standard Edition

[一覧の構文](#list)・[PREFIX、AFTER、LIMIT](#list-options)・[結果の列](#list-columns)・[一覧のエラー](#list-errors)

管理文では `SYS.PLC_DATA` のようにオブジェクト名を指定します。ファイルを開く場合は `'@SYS.PLC_DATA/part-01.csv'` のように `@` と相対パスを含む文字列を使います。実行順と結果は[センサー CSV の実習](/ja/dbms/stage/quick-start/)で確認できます。

| 操作 | 文 | 実行者 |
|---|---|---|
| 登録・モード変更 | [CREATE](#create)・[ALTER SET](#alter) | SYS |
| オブジェクト管理 | [ALTER RENAME](#alter)・[DROP](#drop)・[GRANT](#grant)・[REVOKE](#revoke) | SYS または所有者 |
| 登録情報の確認 | [SHOW](#show)・[DESC](#desc) | 利用者に表示される範囲 |
| ファイル一覧 | [LIST](#list) | READ が必要 |
| ファイルとフォルダーの変更 | [ALTER STAGE … FILE / DIRECTORY](#file-actions) | [操作別の権限](/ja/dbms/stage/privileges/#changes) |
| フォルダー探索と集計 | [SELECT・DESC](#directory-select)・[READ オプション](#directory-options) | READ が必要 |

このページの例は文ごとに選んで実行してください。REPORTS と ANALYST は実習の出力用ステージとユーザーです。`REVOKE`、`ALTER`、`DROP` は既存の設定を変更します。

## 名前とパスの書き方 {#notation}

角括弧は省略できる部分です。波括弧の中では `|` で区切られた候補から 1 つを選びます。角括弧、波括弧、縦線は入力しません。

| 使用箇所 | 記述例 | 意味 |
|---|---|---|
| `DESC`、`LIST`、`ALTER`、`DROP`、`GRANT`、`REVOKE` | `SYS.PLC_DATA` | 現在の論理 DB で SYS が所有するステージ |
| `PREFIX`、`AFTER` | `'logs/part-01.csv'` | 基準の場所からの相対パス |
| `READ()`、`COPY`、`VALIDATE COPY` | `'@SYS.PLC_DATA/part-01.csv'` | ステージとファイルを一緒に指定 |

- ステージ名と所有者名には引用符を付けません。英字、数字、`_`、`$` を使い、先頭に数字は使えません。ファイルパスの大文字と小文字は区別します。
- SYS が PLC_DATA を共有しても、ANALYST が `LIST STAGE PLC_DATA` を実行すると自分が所有する名前を探します。共有先は `LIST STAGE SYS.PLC_DATA` で指定します。
- 登録・変更・削除と権限変更は DDL です。先にトランザクションを終了します。DDL の直前に変更が暗黙にコミットされる場合があり、セーブポイントが残っていると DDL は拒否されます。

## CREATE STAGE {#create}

{{< sql_syntax name="create-stage" >}}

```text
CREATE STAGE [IF NOT EXISTS] [owner.]name
    LOCATION 'root'
    [PROFILE 'server-profile']
    [READ ONLY | READ WRITE]
    [COMMENT 'text'];
```

```sql
CREATE STAGE IF NOT EXISTS PLC_DATA
    LOCATION '/data/factory/plc'
    READ ONLY COMMENT 'PLC input';
```

| 項目 | 意味と既定動作 |
|---|---|---|
| `IF NOT EXISTS` | 同じ所有者の同名ステージがあれば定義と権限を維持 |
| `[owner.]name` | 引用符なしの識別子。作成時の所有者の既定値は SYS |
| `LOCATION` | 必須。既存の絶対ディレクトリ、ローカル file URI、または末尾が `/` の基準 URL |
| `PROFILE` | S3 で必要なサーバープロファイル名。接続キーは SQL に記述しない |
| `READ ONLY`・`READ WRITE` | 既定は読み取り専用。書き込みの可否は[保存先](/ja/dbms/stage/storage/)に依存 |
| `COMMENT` | 任意の説明 |

### モードを省略した場合 {#default-mode}

次の 2 文は**同じ読み取り専用の設定**です。新しい実習用 DB でどちらか一方を実行します。

```sql
CREATE STAGE PLC_DATA LOCATION '/data/factory/plc';
```

```sql
CREATE STAGE PLC_DATA LOCATION '/data/factory/plc' READ ONLY;
```

`READ ONLY` は SYS と所有者を含む全員に対し、このステージ経由の新規ファイル作成を禁止します。保存先自体の権限は変わりません。収集プログラムが自身の権限で `/data/factory/plc/part-02.csv` をコピーしたら、再登録せずに次の文で読み取れます。

```sql
LIST STAGE SYS.PLC_DATA PREFIX 'part-02';
SELECT COUNT(*) FROM READ('@SYS.PLC_DATA/part-02.csv', 'header=true');
```

| 操作 | 省略または READ ONLY | READ WRITE |
|---|---|---|
| `LIST STAGE`・`READ()` | READ が必要 | READ が必要 |
| `VALIDATE COPY`・`COPY … FROM FILE` | READ と取り込み先の INSERT が必要 | 同左 |
| `COPY … TO FILE` | 不可 | WRITE で新規作成のみ |
| `GRANT WRITE` | 拒否 | SYS または所有者が付与可能 |

一般利用者には表の権限を別途付与します。[保存先の対応操作](/ja/dbms/stage/storage/)も確認します。入出力を分ける場合は SYS で次の出力先を登録します。

```sql
CREATE STAGE REPORTS LOCATION '/data/reports' READ WRITE;
```

`IF NOT EXISTS` を付けて再登録してもモードは変わりません。変更には [ALTER STAGE](#alter) を使います。

### オプションの順序と長さ {#stage-limits}

`LOCATION` を先頭、`PROFILE` をモードの前、`COMMENT` を最後に置き、各項目は 1 回だけ指定します。上限はバイト単位なので、マルチバイト文字では入力可能な文字数が減ります。

| 項目 | 上限バイト数 |
|---|---:|
| `LOCATION` · `PREFIX` · `AFTER` | 4,096 |
| `PROFILE` | 100 |
| `COMMENT` | 1,024 |

サーバーのファイルシステムと保存先によるパス制限も適用されます。[S3 プロファイルの例](/ja/dbms/stage/storage/#s3)

## SHOW STAGES {#show}

{{< sql_syntax name="show-stages" >}}

```sql
SHOW STAGES;
```

`OWNER_NAME`、`NAME`、`PROVIDER`、`ACCESS_MODE`、`CAN_READ`、`CAN_WRITE`、`COMMENT` を返します。有効状態は [M$SYS_STAGES](/ja/dbms/reference/system-catalog/meta/#stages) で確認します。

同名の行がある場合は `OWNER_NAME` と `NAME` を併せて確認します。[実習の権限付与](/ja/dbms/stage/quick-start/#register)後に ANALYST から見える主な列は次のとおりです。

| OWNER_NAME | NAME | ACCESS_MODE | CAN_READ | CAN_WRITE |
|---|---|---|---:|---:|
| SYS | PLC_DATA | READ ONLY | 1 | 0 |
| SYS | REPORTS | READ WRITE | 1 | 1 |

所有者による絞り込みや並べ替えには `M$SYS_STAGES` を照会します。

```sql
SELECT NAME, ENABLED, CAN_READ, CAN_WRITE
FROM M$SYS_STAGES
WHERE OWNER_NAME = 'SYS'
ORDER BY NAME;
```

## DESC STAGE {#desc}

{{< sql_syntax name="desc-stage" >}}

```text
DESC STAGE [owner.]name;
```

```sql
DESC STAGE SYS.PLC_DATA;
```

SHOW の列に `STAGE_ID`、`LOCATION`、`PROFILE`、`CREATED_TIME`、`MODIFIED_TIME` が加わります。所有者を省略すると現在の利用者が所有する名前だけを検索します。

SYS の `LOCATION` には `/data/factory/plc` が表示されます。ANALYST などの利用者では NULL でも `CAN_READ=1` なら読み取れます。`CAN_WRITE=1` は DB 側の許可を示します。保存先での書き込み権限と同名ファイルの有無も確認します。

## LIST STAGE {#list}

{{< sql_syntax name="list-stage" >}}

[SELECT で探索・絞り込み](#directory-select)・[方式の比較](/ja/dbms/stage/listing/#choose)

1 つのステージにある**ファイルの相対パスと属性**を取得します。内容は読み込みません。登録先の一覧には `SHOW STAGES`、1 件の設定には `DESC STAGE`、その中のファイル一覧には `LIST STAGE` を使います。

```text
LIST STAGE [owner.]name
    [PREFIX 'prefix']
    [AFTER 'relative_path']
    [LIMIT n];
```

[6 ファイルで試す](/ja/dbms/stage/listing/#list-lab)・[ページごとの結果](/ja/dbms/stage/listing/#next-page)

### 引数と処理順序 {#list-options}

| 引数 | 省略時 | 指定方法 |
|---|---|---|
| `owner.` | 現在の利用者 | 所有者名の後にピリオドを付けます。 |
| `name` | 必須 | `@`、引用符、パスは付けません。 |
| `PREFIX` | 全パス | 相対パスの先頭が指定文字列と一致するファイルに絞ります。 |
| `AFTER` | 先頭から | 並び順で指定した相対パスより後のファイルだけを残します。 |
| `LIMIT` | 1,000 | 1～10,000 の整数リテラルを引用符なしで指定します。 |

{{< dbms-path "結果の絞り込み" "PREFIX で選択" "AFTER まで除外" "相対パスの昇順" "LIMIT 件まで返す" >}}

各オプションは上記の順に 1 回だけ指定します。先行するオプションは省略できます。`LIMIT` はファイル数の上限です。すべて省略しても 1,000 件を超える場合は[次のページ](/ja/dbms/stage/listing/#next-page)を取得します。

### よく使う組み合わせ {#list-examples}

[LIST_LAB](/ja/dbms/stage/listing/#list-lab) を準備します。順に全 6 件、先頭 2 件、`logs/` 配下の 4 件、指定パスの次の 1 件、B シフトの 2 件を返します。

```sql
LIST STAGE SYS.LIST_LAB;
LIST STAGE SYS.LIST_LAB LIMIT 2;
LIST STAGE SYS.LIST_LAB PREFIX 'logs/';
LIST STAGE SYS.LIST_LAB AFTER 'logs-old.csv' LIMIT 1;
LIST STAGE SYS.LIST_LAB PREFIX 'logs/' AFTER 'logs/part-02.csv' LIMIT 2;
```

`PREFIX 'logs'` は `logs-old.csv` にも一致します。フォルダーに限定するには末尾に `/` を付けます。サブフォルダー内のファイルも対象です。相対パスを文字列で並べるため、`part-02`、`part-10` のように桁をそろえます。

### 結果の列 {#list-columns}

| 列 | SQL 型 | 意味 |
|---|---|---|
| `RELATIVE_PATH` | VARCHAR | 基準の場所を除いたパス。次の `AFTER` や照会に使用 |
| `SIZE_BYTES` | LONG | バイト単位のサイズ。空ファイルは 0 |
| `LAST_MODIFIED` | DATETIME | ファイルまたはオブジェクトの最終更新日時 |
| `VERSION` | VARCHAR | ローカルでは NULL。S3 では VersionId、なければ ETag、どちらもなければ NULL |

### 保存先と権限 {#list-access}

- 一覧には `READ` が必要です。`WRITE` だけの利用者はファイルを作成できても一覧は取得できません。`READ ONLY` でも読み取り権限があれば一覧を取得できます。
- サーバーディレクトリ、`file://`、マウント済み NAS では通常ファイルが対象です。空のフォルダーは表示されません。
- [S3](/ja/dbms/stage/storage/#s3) のオブジェクト読み取りと一覧取得には別の権限が必要です。`LOCATION` が `s3://factory-data/production/` なら `production/` を重ねず `PREFIX '2026/12/'` と指定します。
- HTTP(S)・FTP(S)・TFTP は `LIST` 非対応です。既知のパスを [READ で直接照会](/ja/dbms/stage/storage/#remote)します。

### 期待どおりの一覧が出ない場合 {#list-errors}

`machsql -f` で行が表示されない場合は [JDBC で全ページを確認](/ja/dbms/stage/listing/#jdbc-pages)します。

| 症状 | 確認事項 |
|---|---|
| 0 行 | 空の場所、接頭辞の大文字と小文字、末尾の `AFTER` を確認し、条件なしで試します。 |
| `PREFIX '*.csv'` | `*` と `%` は文字として扱われます。拡張子はクライアントで絞り込みます。 |
| `INVALID_OPTION` | `/logs/` を `logs/` に直します。空のパス要素、`.`、`..`、バックスラッシュは避けます。 |
| `ACCESS_DENIED` | 所有者、有効状態、READ、保存先の権限、シンボリックリンクを確認します。 |
| 構文エラー | `@` を外し、順序と LIMIT の範囲を確認します。`WHERE`、`LIKE`、`ORDER BY`、`OFFSET` は指定できません。 |

### PLC_DATA の実習で次を取得する {#list-plc}

```sql
LIST STAGE SYS.PLC_DATA PREFIX 'part-' AFTER 'part-01.csv' LIMIT 100;
```

`PREFIX` で始まり `AFTER` の指定より後にある相対パスを順に最大 100 件返します。[対応する保存先](/ja/dbms/stage/storage/)と[ページ送り](/ja/dbms/stage/listing/#pages)を確認してください。

## SELECT と DESC による一覧の照会 {#directory-select}

[ファイル一覧の実習](/ja/dbms/stage/listing/#browse)・[ファイルブラウザー](/ja/dbms/stage/listing/#explorer)・[並べ替えと集計](/ja/dbms/stage/listing/#queries)

`LIST STAGE` は配下のファイルをパス順で返します。フォルダーを表示したりサイズや時刻で並べたりする場合は、次の形式に通常の SELECT の WHERE、GROUP BY、JOIN、ORDER BY、LIMIT、OFFSET を組み合わせます。

```text
DESC '@[owner.]name[/]';
DESC '@[owner.]name/directory/';
SELECT columns FROM '@[owner.]name/directory/';
SELECT columns FROM READ('@[owner.]name/directory/'
    [, 'stage.recursive=true'] [, 'stage.pattern=pattern']);
```

```sql
DESC '@SYS.LIST_LAB/logs/';
SELECT RELATIVE_PATH, ENTRY_TYPE, SIZE_BYTES
FROM '@SYS.LIST_LAB/logs/'
WHERE ENTRY_TYPE = 'FILE'
ORDER BY SIZE_BYTES DESC, RELATIVE_PATH;
```

ルートの `'@SYS.LIST_LAB'` と `'@SYS.LIST_LAB/'` は同じです。下位フォルダーの末尾は `/` にします。ファイルを指定した `DESC` はその列を示します。引用した名前がテーブルやビューと重なる場合は `READ()` を使います。

[5 列と NULL](/ja/dbms/stage/listing/#describe)・[ページ送り](/ja/dbms/stage/listing/#offset)・[一覧とデータ](/ja/dbms/stage/listing/#contents)

### READ の一覧オプション {#directory-options}

| オプション | 既定値 | 値と動作 |
|---|---|---|
| `stage.recursive` | `false` | 小文字の `true` は全階層、`false` は直下のみ |
| `stage.pattern` | 絞り込みなし | 空でない[ファイル名パターン](/ja/dbms/stage/listing/#patterns)。一致するファイルだけを返す |

```sql
SELECT RELATIVE_PATH FROM READ('@SYS.LIST_LAB/logs/',
    'stage.recursive=true', 'stage.pattern=*.csv')
ORDER BY RELATIVE_PATH;
```

| 誤った指定 | 修正方法 |
|---|---|---|
| `stage.recursive=1`、`stage.recursive=yes` | `true` または `false` のみ指定 |
| `stage.pattern=` | 省略するか、ファイル限定なら `stage.pattern=*` |
| `stage.pattern=logs/*.csv` | `logs/` は第 1 引数に入れ、パターンは `*.csv` |
| 重複、複数パス、単一ファイル | 1 つのルートまたはフォルダーに、各オプションを別の文字列で 1 回ずつ指定 |
| `format`、`header`、`mode`、`source.mode` との混在 | 一覧の取得後に別の SQL でファイルを読む |

SELECT に LIST の 10,000 件の上限は適用されません。実行中は一覧をメモリーに保持するため、大きな保存先では[範囲と権限](/ja/dbms/stage/listing/#listing-errors)を確認します。

## GRANT ON STAGE {#grant}

{{< sql_syntax name="grant-stage" >}}

```text
GRANT {READ | WRITE | READ, WRITE | WRITE, READ}
    ON STAGE [owner.]name TO user;
```

```sql
GRANT READ ON STAGE SYS.PLC_DATA TO ANALYST;
GRANT READ, WRITE ON STAGE SYS.REPORTS TO ANALYST;
```

REPORTS は `READ WRITE` モードにします。`READ ONLY` で WRITE を含めると付与文全体が失敗します。[モードと権限の違い](/ja/dbms/stage/privileges/#pause)

`READ WRITE` は登録時のモードです。2 つの権限を与えるときは `READ, WRITE` または `WRITE, READ` のように**カンマ**で区切ります。同じ権限の重複や `GRANT COPY ON STAGE` は構文エラーです。

> **削除に注意**　`WRITE` だけでもパスが分かればファイルを削除できます。ファイルの変更は `ROLLBACK` で元に戻せません。

次の文は既存の READ 権限を取り消しません。

```sql
GRANT WRITE ON STAGE SYS.REPORTS TO ANALYST;
```

## REVOKE ON STAGE {#revoke}

{{< sql_syntax name="revoke-stage" >}}

```text
REVOKE {READ | WRITE | READ, WRITE | WRITE, READ}
    ON STAGE [owner.]name FROM user;
```

```sql
REVOKE WRITE ON STAGE SYS.REPORTS FROM ANALYST;
```

ANALYST の READ 権限は維持されます。変更は次の実行またはファイルを開く時点から適用されます。

両方を取り消す場合は上の例の代わりに次の文を使います。取り消し後に[明示的な付与記録](/ja/dbms/reference/system-catalog/meta/#stage-grants)を確認します。直接パスや URI に対する権限は残ります。

```sql
REVOKE READ, WRITE ON STAGE SYS.REPORTS FROM ANALYST;
```

## ALTER STAGE {#alter}

{{< sql_syntax name="alter-stage" >}}

```text
ALTER STAGE [owner.]name SET {READ ONLY | READ WRITE};
ALTER STAGE [owner.]name RENAME TO new_name;
```

```sql
ALTER STAGE SYS.REPORTS SET READ ONLY;
ALTER STAGE SYS.REPORTS RENAME TO OLD_REPORTS;
```

`RENAME TO` には新しい名前だけを書きます。場所やプロファイルを変える場合は[別のステージに切り替えます](/ja/dbms/stage/manage/#move)。

### 書き込みを再開する {#resume}

名前を変更した場合は新しい名前を使います。SYS が書き込みを再開し、状態を確認する例です。

```sql
ALTER STAGE SYS.OLD_REPORTS SET READ WRITE;
DESC STAGE SYS.OLD_REPORTS;
```

- `SET READ ONLY` は WRITE の付与記録を維持します。再開後は書き込み権限を保持している利用者だけが作成できます。転送中のファイルは完了する場合があります。
- `RENAME TO` は ID、権限、場所を維持します。以降の SQL では `'@SYS.OLD_REPORTS/avg.csv'` のようにパスも変更します。

## ALTER STAGE · FILE / DIRECTORY {#file-actions}

{{< sql_syntax name="stage-file" >}}

{{< sql_syntax name="stage-directory" >}}

```text
ALTER STAGE [owner.]name COPY FILE source TO target;
ALTER STAGE [owner.]name RENAME FILE source TO target;
ALTER STAGE [owner.]name DROP FILE [IF EXISTS] path;
ALTER STAGE [owner.]name ADD DIRECTORY [IF NOT EXISTS] path;
ALTER STAGE [owner.]name COPY DIRECTORY source TO target;
ALTER STAGE [owner.]name RENAME DIRECTORY source TO target;
ALTER STAGE [owner.]name DROP DIRECTORY [IF EXISTS] path [RESTRICT | CASCADE];
```

> **削除に注意**　`WRITE` だけでもパスが分かればファイルを削除できます。ファイルの変更は `ROLLBACK` で元に戻せません。

`RENAME TO` は登録名を変更し、`RENAME FILE` と `RENAME DIRECTORY` は実体を移動します。両パスとも指定したステージのルートが起点です。削除の既定は RESTRICT です。

```sql
ALTER STAGE SYS.DATA ADD DIRECTORY 'daily';
ALTER STAGE SYS.DATA COPY FILE '2026/sensor.csv' TO 'daily/input.csv';
ALTER STAGE SYS.DATA RENAME FILE 'daily/input.csv' TO 'daily/day01.csv';
```

完了時は 1 行を返します。変更前の失敗は SQL エラーになり、複数項目の処理は最初のエラーで停止します。

| 列 | 意味 |
|---|---|
| OPERATION | サブコマンド名（例 COPY FILE） |
| SOURCE / TARGET | 所有者付きの論理パス。ADD の SOURCE、DROP の TARGET は NULL |
| STATUS | SUCCESS または [PARTIAL_SUCCESS](/ja/dbms/stage/operations/#partial) |
| MESSAGE | IF による省略理由（SUCCESS）または部分成功の詳細 |

[ファイルパス](/ja/dbms/stage/file-actions/#paths) · [ディレクトリ操作](/ja/dbms/stage/directory-actions/) · [権限](/ja/dbms/stage/privileges/#changes)

## DROP STAGE {#drop}

{{< sql_syntax name="drop-stage" >}}

```text
DROP STAGE [IF EXISTS] [owner.]name;
```

```sql
DROP STAGE IF EXISTS SYS.OLD_REPORTS;
```

使用中のカーソルや依存するビューがあると、名前の変更や登録解除はできません。[エラーごとの対処](/ja/dbms/stage/operations/#errors)

`IF EXISTS` で回避できるのは指定名が存在しない場合のエラーだけです。ファイルを削除する `PURGE` はありません。同じ名前で再作成すると ID が変わるため、権限を再設定し、[文を再準備](/ja/dbms/stage/operations/#prepare-again)します。
