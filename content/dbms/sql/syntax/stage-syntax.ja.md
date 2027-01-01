---
type: dbms
title: STAGE · 場所・権限・ファイル管理
weight: 234
toc: true
description: "ステージの登録、照会、変更、削除、ファイル一覧の取得、読み書き権限の管理に使う構文です。"
nextstep: sql/syntax/read-syntax
---

{{< dbms_since "v9.0.0" >}} Standard Edition

[作成](#create) · [一覧](#directory-select) · [ファイル操作](#file-actions) · [削除](#drop) · [旧構文](/ja/dbms/reference/support-scope-constraints/compatibility-version/#stage-global)

## 名前とパス {#notation}

| 対象 | コマンド | パス |
|---|---|---|
| USER | `ALTER STAGE @~` | `'@~/a.csv'` |
| Internal | `CREATE STAGE REPORTS` | `'@REPORTS/a.csv'` |
| External | `DESC STAGE SYS.PLC_DATA` | `'@SYS.PLC_DATA/a.csv'` |

名前はインスタンス内で所有者ごとに一意です。省略すると自分が所有者です。識別子は引用符なしの英数字・`_`・`$` で数字からは開始できません。ファイルパスは大文字と小文字を区別します。

管理 DDL 前にトランザクションを終了します。暗黙のコミットやセーブポイントによる拒否があり得ます。ファイル操作はコミットしません。

## CREATE STAGE {#create}

{{< sql_syntax name="create-stage" >}}

```text
CREATE STAGE [IF NOT EXISTS] name [READ ONLY | READ WRITE];
CREATE STAGE [IF NOT EXISTS] [owner.]name LOCATION 'root'
    [PROFILE 'server-profile'] [READ ONLY | READ WRITE] [COMMENT 'text'];
```

```sql
CREATE STAGE REPORTS;
CREATE STAGE IF NOT EXISTS PLC_DATA LOCATION '/data/factory/plc'
    READ ONLY COMMENT 'PLC input';
```

### 既定のモード {#default-mode}

- LOCATION 省略時は一般利用者も自分の Internal を作成できます。既定は READ WRITE で、所有者または SYS が変更できます。
- LOCATION 指定時は External です。作成とモード変更は SYS に限り、既定は READ ONLY です。所有者省略時は SYS が所有します。
- IF NOT EXISTS は同種の既存定義と権限を残します。異種の同名登録は失敗します。READ ONLY では所有者も SYS も書き込めません。

### オプションの順序と長さ {#stage-limits}

`LOCATION` を先頭、`PROFILE` をモードの前、`COMMENT` を最後に置き、各項目は 1 回だけ指定します。上限はバイト単位なので、マルチバイト文字では入力可能な文字数が減ります。

| 項目 | 上限バイト数 |
|---|---:|
| `LOCATION` | 4,096 |
| `PROFILE` | 100 |
| `COMMENT` | 1,024 |

サーバーのファイルシステムと保存先によるパス制限も適用されます。[S3 プロファイルの例](/ja/dbms/stage/storage/#s3)

## SHOW STAGES {#show}

{{< sql_syntax name="show-stages" >}}

SHOW と DESC の `STAGE_TYPE` は USER、INTERNAL、EXTERNAL です。管理パスは表示しません。

```sql
SHOW STAGES;
```

`OWNER_NAME`、`NAME`、`PROVIDER`、`ACCESS_MODE`、`CAN_READ`、`CAN_WRITE`、`COMMENT`、`STAGE_TYPE` を返します。有効状態は [M$SYS_STAGES](/ja/dbms/reference/system-catalog/meta/#stages) で確認します。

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
DESC STAGE { [owner.]name | @~ };
```

```sql
DESC STAGE @~;
DESC STAGE SYS.PLC_DATA;
```

SHOW の列に `STAGE_ID`、`LOCATION`、`PROFILE`、`CREATED_TIME`、`MODIFIED_TIME` が加わります。所有者を省略すると現在の利用者が所有する名前だけを検索します。

SYS の `LOCATION` には `/data/factory/plc` が表示されます。ANALYST などの利用者では NULL でも `CAN_READ=1` なら読み取れます。`CAN_WRITE=1` は DB 側の許可を示します。保存先での書き込み権限と同名ファイルの有無も確認します。

<a id="list"></a>
<a id="list-options"></a>
<a id="list-examples"></a>
<a id="list-columns"></a>
<a id="list-access"></a>
<a id="list-errors"></a>
<a id="list-plc"></a>
<a id="rail-list-stage"></a>

## SELECT と DESC による一覧の照会 {#directory-select}

```sql
SELECT RELATIVE_PATH, ENTRY_TYPE, SIZE_BYTES, LAST_MODIFIED, VERSION
FROM '@~/' ORDER BY RELATIVE_PATH;
```

既定は直下の 1 階層です。ENTRY_TYPE は FILE または DIRECTORY で、未提供の値は NULL です。LIMIT 省略時は全件です。大規模な場合はフォルダーを絞ります。[検索とページ移動](/ja/dbms/stage/listing/#next-page)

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

- `SET READ ONLY` は WRITE の付与記録を維持します。再開後は書き込み権限を保持している利用者だけが作成できます。PUT・GET は転送中も権限を再確認します。取り消しや READ ONLY への変更で中断する場合があります。PUT は公開直前にも確認します。
- `RENAME TO` は ID、権限、場所を維持します。以降の SQL では `'@SYS.OLD_REPORTS/avg.csv'` のようにパスも変更します。

## ALTER STAGE · FILE / DIRECTORY {#file-actions}

以下 7 操作では `[owner.]name` に `@~` も指定できます。例として `ALTER STAGE @~ ADD DIRECTORY 'work';` で個人フォルダーを作成します。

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
DROP STAGE [IF EXISTS] [owner.]name [CASCADE];
```

```sql
DROP STAGE IF EXISTS SYS.OLD_REPORTS;
```

使用中のカーソルや依存するビューがあると、名前の変更や登録解除はできません。[エラーごとの対処](/ja/dbms/stage/operations/#errors)

`IF EXISTS` で回避できるのは指定名が存在しない場合のエラーだけです。ファイルを削除する `PURGE` はありません。同じ名前で再作成すると ID が変わるため、権限を再設定し、[文を再準備](/ja/dbms/stage/operations/#prepare-again)します。

- **Internal** · 通常の DROP は空の領域が対象です。`CASCADE` は**ファイルとフォルダーも削除**します。
- **External** · 登録と権限だけを削除します。ファイルは残り CASCADE は拒否されます。
- **USER** · 個人領域自体は削除できません。
