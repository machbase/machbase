---
type: dbms
title: "M$SYS · テーブル、索引、ステージの定義"
weight: 10
toc: true
description: "DB と所有者を確認してから、入力先の列、複合キーの順序、TAG の属性と保持ポリシーを調べます。"
nextstep: reference/system-catalog/virtual
aliases:
  - /dbms-9.0/reference/system-catalog/meta/
---

{{< dbms-lookup "テーブルまたは列を検索" "例）M$SYS_INDEXES、IS_NOT_NULL" >}}

収集プログラムが `SENSOR_TAG` に列を見つけられなかったら、まず接続先 DB とテーブル所有者を確認します。別の DB に同名のテーブルがあったり、アプリと運用担当者が違うアカウントを使っていたりする場合があります。以下は 9.0 で **定義だけを読む** 例です。`SENSOR_TAG` を実際のテーブル名に置き換えてください。

```sql
SELECT database_name, user_id, name, type
FROM m$sys_tables
WHERE name = 'SENSOR_TAG'
ORDER BY database_id, user_id;
```

| 結果 | 次に確認 |
|---|---|
| 0 行 | 現在の DB、オブジェクト名、照会権限を確認します。実習テーブルをまだ作成していない場合は 0 行で正常です。 |
| 同じ名前の行が複数ある | `DATABASE_NAME` と `USER_ID` で対象を絞ります。所有者が異なる同名のテーブルを混同しないでください。 |
| TYPE が 6 | [メタテーブルの関連付け](#tag90)で TAG の観測列と現在の属性の格納先を区別します。 |
| ID 列に値を渡す必要があるかわからない | [キーと自動採番](#keys90)または[既存テーブルの照会](#read-existing-keys)で確認します。 |

{{< dbms_since >}}

`M$` メタテーブルは DDL の結果を反映する読み取り専用の一覧です。8.7 以降の Standard で複数のデータベースを使う場合は、両方の一覧に共通する `DATABASE_ID`、`TABLESPACE_ID`、上位オブジェクト ID を一緒に照合します。論理 DB と物理テーブルスペースの番号は相互に代用できません。[複数データベースへの接続範囲](/ja/dbms/operations/admin/multi-database/)で現在の DB を確認してください。

## キーと入力必須列の確認 {#keys90}

{{< dbms_since "v9.0.0" >}}

`M$SYS_COLUMNS` の 3 つのフラグは 1 なら該当する属性が設定されています。以下は **テーブルとインデックスを作成し、そのテーブルを削除する独立した実習** です。既存の DB を点検中なら[読み取り専用の例](#read-existing-keys)に進んでください。`DOC90_DEVICE` と `DOC90_LABEL` のない実習用 DB で順に実行し、作成手順が失敗した場合は `DROP TABLE` を実行しないでください。

```sql
CREATE LOOKUP TABLE doc90_device (
    id LONG PRIMARY KEY AUTO_INCREMENT, label VARCHAR(40) NOT NULL, note VARCHAR(80)
);
CREATE INDEX doc90_label ON doc90_device(label);
SELECT c.name, c.is_primary_key, c.is_not_null, c.is_auto_increment, c.nextval
FROM M$SYS_TABLES t, M$SYS_COLUMNS c
WHERE t.database_id = c.database_id AND t.id = c.table_id
  AND t.name = 'DOC90_DEVICE' AND c.name IN ('ID','LABEL','NOTE')
ORDER BY c.id;
SELECT i.name, i.rdb_kind, k.ordinal_position, k.name
FROM M$SYS_TABLES t, M$SYS_INDEXES i, M$SYS_INDEX_COLUMNS k
WHERE t.database_id = i.database_id AND t.id = i.table_id
  AND i.database_id = k.database_id AND i.table_id = k.table_id
  AND i.id = k.index_id AND t.name = 'DOC90_DEVICE'
ORDER BY i.name, k.ordinal_position;
DROP TABLE doc90_device;
```

| 列 | 主キー | NOT NULL | 自動採番 | 入力時 |
|---|---:|---:|---:|---|
| `ID` | 1 | 1 | 1 | 自動採番する場合は省略 |
| `LABEL` | 0 | 1 | 0 | この定義には既定値がないため指定必須 |
| `NOTE` | 0 | 0 | 0 | 省略可能 |

`IS_NOT_NULL` は格納される値に対する制約です。アプリがどの列を省略できるかを判断するには、自動採番、既定値、現在時刻を使う既定値の有無も確認してください。

`M$SYS_INDEXES.RDB_KIND` は主キーで PRIMARY、一意索引で UNIQUE、通常の索引で NULL を返します。索引名から推定せずこの値を確認します。複合キーの順序は `M$SYS_INDEX_COLUMNS.ORDINAL_POSITION` で確認します。

IS_PRIMARY_KEY は複合キーのすべての構成列と TAG 名で 1 です。IS_NOT_NULL には明示的な制約に加え、主キー、TAG 名、BASETIME、SUMMARIZED も含まれます。この制約は保存値に適用されるため、自動採番列に NULL を渡して番号を生成できる場合があります。LOOKUP の SEQUENCE は自動採番フラグを設定しません。

### 既存テーブルで列の役割を確認する {#read-existing-keys}

次の照会では名前が似たテーブルを区別し、ユーザー列の属性だけを表示します。必要に応じて、上で確認した DB 名と所有者の条件も追加してください。

```sql
SELECT t.database_name, t.user_id, t.name AS table_name,
       c.id, c.name AS column_name, c.is_primary_key, c.is_not_null,
       c.is_auto_increment, c.nextval
FROM m$sys_tables t JOIN m$sys_columns c
  ON c.database_id = t.database_id
 AND c.tablespace_id = t.tablespace_id
 AND c.table_id = t.id
WHERE t.name = 'SENSOR_TAG'
  AND c.name NOT IN ('_ARRIVAL_TIME','_RID')
ORDER BY t.database_id, t.user_id, c.id;
```

たとえば名前、時刻、`SUMMARIZED` 測定値で構成した TAG では、名前だけに `IS_PRIMARY_KEY=1`、3 列すべてに `IS_NOT_NULL=1` が表示されます。名前と時刻が異なる観測行の件数はここではわかりません。

#### 自動採番と再起動 {#automatic-numbers-and-restarts}

`NEXTVAL` だけを見て次に保存される ID を確定しないでください。メタデータを読んでも番号は予約されません。特に TRANSACTION では、行がすでにあっても `NEXTVAL` が 0 になることがあります。

| 自動採番の例 | 1 番、2 番を入力してサーバーを正常に再起動したあと | 次に挿入する ID |
|---|---|---:|
| [LOOKUP](/ja/dbms/tables/lookup/create-alter-drop/#create-lookup-auto-increment) | 既存の 2 行を保持 | 3 |
| [VOLATILE](/ja/dbms/tables/volatile/create-alter-drop/) | 定義を保持、データは 0 行 | 1 |
| [TRANSACTION](/ja/dbms/tables/transaction/create-alter-drop/) | 確定済みの 2 行を保持 | 3 |

上の表はほかの入力がない独立した実習の結果です。確認目的で本番サーバーを再起動しないでください。実際に割り当てられた値は[挿入結果 ID](/ja/dbms/sql/rowid/) で確認してください。

### TAG メタテーブル {#tag90}

```sql
SELECT t.name, x.table_id, x.meta_table_id
FROM M$SYS_TABLES t, M$SYS_TAG_TABLES x
WHERE t.database_id = x.database_id AND t.id = x.table_id;
```

`M$SYS_TAG_TABLES` は TAG テーブルごとに 1 行です。センサーを 100 台登録しても、ここに 100 行が作られるわけではありません。センサーごとの登録済みの場所や単位は [TAG METADATA](/ja/dbms/tables/tag/tag-metadata/#metadata-query-tag) で確認します。以下の `COLUMN_ROLE` ではユーザー列の役割を区別します。複数 DB を照会する場合は `DATABASE_ID` も確認してください。

```sql
SELECT x.table_id, x.column_id, x.meta_column_id, x.column_role
FROM M$SYS_TAG_COLUMNS x
ORDER BY x.table_id, x.column_id;
```

`COLUMN_ID` は元の TAG 列、`META_COLUMN_ID` は内部 META 列です。`TAG_NAME` はセンサー名、`METADATA` はユーザーのメタデータ列を示します。測定行では同じセンサー名が繰り返される場合があります。

| 探す項目 | 基準にする列 |
|---|---|
| 元 TAG と登録情報の対応 | `M$SYS_TAG_TABLES` の `DATABASE_ID`、`TABLE_ID`、`META_TABLE_ID` |
| センサー名とユーザー属性の区別 | `M$SYS_TAG_COLUMNS` の `COLUMN_ROLE`、`COLUMN_ID`、`META_COLUMN_ID` |
| 属性インデックスの元の列 | `META_TABLE_ID` と `META_COLUMN_ID` をインデックスの `TABLE_ID` と `COL_ID` に関連付ける。[完全な例](#tag-join90)を参照 |

`M$SYS_TAG_COLUMNS` には `DATABASE_ID` と `TABLE_ID` もあります。テーブルが異なる場合は `COLUMN_ID` だけが同じでも同じ列とは判断できません。

## メタデータテーブル一覧 {#metadata-tables}

| テーブル名 | 説明 |
|------------|------|
| `M$SYS_TABLES` | ユーザー作成テーブルの一覧とタイプ |
| `M$SYS_TABLE_PROPERTY` | テーブルに適用されたプロパティ情報 |
| `M$SYS_COLUMNS` | テーブルの列定義（型、長さなど） |
| `M$SYS_INDEXES` | インデックス定義 |
| `M$SYS_INDEX_COLUMNS` | [索引列と順序](#keys90) |
| `M$SYS_TAG_TABLES` | [TAG と META テーブル](#tag90) |
| `M$SYS_TAG_COLUMNS` | [元の列と META 列](#tag90) |
| `M$SYS_TABLESPACES` | テーブルスペース一覧 |
| `M$SYS_TABLESPACE_DISKS` | テーブルスペースが使用するディスクパス |
| `M$SYS_USERS` | 登録済みユーザー一覧 |
| [M$SYS_STAGES](#stages) | ステージ定義と実効権限 |
| [M$SYS_STAGE_GRANTS](#stage-grants) | ステージ別の権限付与記録 |
| [M$SYS_STAGE_USAGE](#stage-usage) | 管理領域の使用量 |
| `M$SYS_VIEWS` | ビューを定義する SQL テキスト |
| `M$SYS_USER_ACCESS` | データベースとテーブル別のユーザー権限。DFQ の読み取り権限の確認は[DFQ 権限の確認](/ja/dbms/operations/security/privileges/#verifying-dfq-privileges)を参照 |
| `M$RETENTION` | 保持ポリシー情報 |
| `M$TABLES` | M$ メタデータテーブル自体の一覧 |
| `M$COLUMNS` | M$ メタデータテーブルの列一覧 |

### メタテーブル自体の列名を確認する {#check-column-names-of-the-metadata-tables-themselves}

スキーマ名の入力ミスを確認するには、`M$TABLES` と `M$COLUMNS` で **メタテーブルの構造** を調べます。`M$SYS_TABLES` と `M$SYS_COLUMNS` はユーザーが作成した業務テーブルの定義を読むときに使います。

```sql
SELECT t.name AS view_name, c.id, c.name AS column_name
FROM m$tables t JOIN m$columns c
  ON c.database_id = t.database_id
 AND c.tablespace_id = t.tablespace_id
 AND c.table_id = t.id
WHERE t.name = 'M$SYS_INDEX_COLUMNS'
  AND c.name IN ('TABLE_ID','INDEX_ID','COL_ID','ORDINAL_POSITION','NAME')
ORDER BY c.id;
```

このクエリが返すのは 5 列の **名前** です。実際のテーブルに作成したインデックスが 5 個という意味ではありません。

| メタデータテーブル一覧 | 確認できる項目 |
|---|---|
| `M$TABLES` | `NAME`, `TYPE`, `DATABASE_ID`, `TABLESPACE_ID`, `DATABASE_NAME`, `ID`, `USER_ID`, `COLCOUNT`, `FLAG` |
| `M$COLUMNS` | `NAME`, `TYPE`, `DATABASE_ID`, `TABLESPACE_ID`, `ID`, `LENGTH`, `PRECISION`, `SCALE`, `TABLE_ID`, `FLAG` |
| `M$COLUMNS` の追加項目 | `PART_PAGE_COUNT`、`PAGE_VALUE_COUNT`、`MINMAX_CACHE_SIZE`、`MAX_CACHE_PART_COUNT`、`NEXTVAL`、`EMBEDDING_SPACE`。一部の列はビルドや型によって意味が異なります。 |

## M$SYS_TABLES {#msys_tables}

ユーザーが作成したテーブルの一覧とタイプを参照します。

| 列名 | 型 | 説明 |
|--------|------|------|
| `NAME` | VARCHAR | テーブル名 |
| `TYPE` | INTEGER | テーブルの種類 |
| `ID` | LONG | テーブル識別子 |
| `DATABASE_ID` | LONG | 論理データベース識別子 |
| `TABLESPACE_ID` | LONG | 物理テーブルスペース識別子 |
| `USER_ID` | INTEGER | テーブルを作成したユーザーの識別子 |
| `DATABASE_NAME` | VARCHAR | 対象論理データベースの名前 |
| `COLCOUNT` | INTEGER | 管理用の隠し列を含む場合がある列数 |
| `FLAG` | INTEGER | サブタイプ（1 は Tag Data、2 は Rollup、4 は Tag Meta、8 は Tag Stat） |

`COLCOUNT` で `INSERT` の値の個数を決めないでください。名前、時刻、測定値の 3 列だけを宣言した TAG でも、内部の `_RID` を含むため `COLCOUNT` が 4 と表示される場合があります。

**TYPE の値とテーブルの種類**

| 値 | テーブルの種類 |
|----|------------|
| `0` | Log テーブル |
| `1` | Fixed テーブル |
| `3` | Volatile テーブル |
| `4` | Lookup テーブル |
| `5` | Key Value テーブル |
| `6` | Tag テーブル |
| `7` | View |
| `8` | TRANSACTION テーブル |

## M$SYS_COLUMNS {#msys_columns}

テーブルの列定義を参照します。

| 列名 | 型 | 説明 |
|--------|------|------|
| `NAME` | VARCHAR | 列名 |
| `TYPE` | INTEGER | 列のデータ型 |
| `TABLE_ID` | LONG | 所属テーブルの識別子 |
| `DATABASE_ID` | LONG | 論理データベース識別子 |
| `TABLESPACE_ID` | LONG | 物理テーブルスペース識別子 |
| `ID` | INTEGER | テーブル内の列識別子。インデックスの `COL_ID` と照合 |
| `LENGTH` | INTEGER | 列の最大長 |
| `PRECISION` | INTEGER | DECIMAL などの精度（全体の桁数） |
| `SCALE` | INTEGER | 小数部の桁数 |
| `FLAG` | INTEGER | 列の属性フラグ。キーと NULL の可否は専用の属性列を優先して確認 |
| `PAGE_VALUE_COUNT` | INTEGER | ページ当たりの値の数 |
| `MAX_CACHE_PART_COUNT` | INTEGER | キャッシュ可能なパーティション数に関する設定 |
| `EMBEDDING_SPACE` | VARCHAR | VECTOR 対応ビルドの埋め込み空間名 |
| `PART_PAGE_COUNT` | INTEGER | パーティション当たりのページ数 |
| `MINMAX_CACHE_SIZE` | LONG | MIN-MAX キャッシュサイズ |
| `DEFAULT_CLOCK` | VARCHAR(31) | {{< dbms_since "v9.0.0" >}} `CURRENT_TIMESTAMP(3)`, `CURRENT_DATE`, `LOCALTIME(6)` |
| `IS_PRIMARY_KEY` | INTEGER | {{< dbms_since "v9.0.0" >}} 主キー列なら 1 |
| `IS_NOT_NULL` | INTEGER | {{< dbms_since "v9.0.0" >}} NULL を許可しない列では 1 |
| `IS_AUTO_INCREMENT` | INTEGER | {{< dbms_since "v9.0.0" >}} 自動採番なら 1 |
| `NEXTVAL` | LONG | [テーブル別の意味](/ja/dbms/tables/lookup/sequence-column/) |

## M$SYS_INDEXES {#msys_indexes}

インデックス定義を参照します。

| 列名 | 型 | 説明 |
|--------|------|------|
| `NAME` | VARCHAR | インデックス名 |
| `TYPE` | INTEGER | インデックスタイプ |
| `TABLE_ID` | LONG | 所属テーブルの識別子 |
| `DATABASE_ID` | LONG | 論理データベース識別子 |
| `TABLESPACE_ID` | LONG | 物理テーブルスペース識別子 |
| `ID` | LONG | 該当インデックスの識別子 |
| `COLCOUNT` | INTEGER | インデックスの列数 |
| `PART_VALUE_COUNT` | INTEGER | パーティション当たりの値の数 |
| `KEY_COMPRESS` | INTEGER | キー圧縮設定 |
| `PAGE_SIZE` | INTEGER | インデックスのページサイズ |
| `MAX_KEYWORD_SIZE` | SHORT | KEYWORD インデックスのキーワード長設定 |
| `BITMAP_ENCODE` | SHORT | BITMAP インデックスのエンコーディング設定 |
| `RDB_KIND` | VARCHAR | {{< dbms_since "v9.0.0" >}} PRIMARY, UNIQUE, NULL |
| `MAX_LEVEL` | INTEGER | 最大 LSM レベル |

## M$SYS_INDEX_COLUMNS {#msys_index_columns}

複合キーでは `ORDINAL_POSITION` が 1 の列が先頭です。`COL_ID` は元テーブルの列識別子なので、インデックスのキーの順序と異なる場合があります。たとえば元の列順が `a, b` で、キーを `(b, a)` と定義した場合、先頭のキーは `b` です。

| 列 | 型 | 確認内容 |
|---|---|---|
| `DATABASE_ID` | LONG | 論理 DB の区別 |
| `TABLESPACE_ID` | LONG | 物理テーブルスペースの区別 |
| `TABLE_ID` | LONG | インデックスの対象テーブル |
| `INDEX_ID` | LONG | `M$SYS_INDEXES.ID` に対応するインデックス |
| `INDEX_TYPE` | INTEGER | インデックスの種類 |
| `COL_ID` | INTEGER | `M$SYS_COLUMNS.ID` に対応する列 |
| `NAME` | VARCHAR | 構成列名 |
| `TYPE` | INTEGER | 構成列の型 |
| `ORDINAL_POSITION` | SHORT | インデックス内の 1 から始まる順序 |

1 つのインデックスが複数の列にまたがる場合は、構成列ごとに 1 行が表示されます。`INDEX_ID` だけで結合すると、ほかの DB やテーブルの同名列が混ざることがあります。[複数 DB の例](#catalog-index-join)を使ってください。

### テーブルスペースと保存先 {#tablespaces-and-storage-locations}

| メタデータテーブル | 確認する列と意味 |
|---|---|
| `M$SYS_TABLESPACES` | `NAME`、`ID`、`DISK_COUNT` で名前、テーブルスペース番号、接続ディスク数を確認 |
| `M$SYS_TABLESPACE_DISKS` | `TABLESPACE_ID` を上記の `ID` に結合。`ID`、`NAME`、`PATH`、`IO_THREAD_COUNT`、`VIRTUAL_DISK_COUNT` でディスクごとの構成を確認 |
| `M$SYS_TABLE_PROPERTY` | `ID`、`NAME`、`VALUE` でテーブルごとのプロパティを確認。サーバー全体の値は [V$PROPERTY](/ja/dbms/reference/system-catalog/virtual/#vproperty) で確認 |

## M$SYS_USERS {#msys_users}

登録済みユーザー一覧を参照します。

| 列名 | 型 | 説明 |
|--------|------|------|
| `USER_ID` | INTEGER | ユーザー識別子 |
| `NAME` | VARCHAR | ユーザー名 |
| `PWD_POLICY_LEVEL` | INTEGER | パスワードポリシーレベル |
| `VALID_BEFORE` | VARCHAR | アカウントの有効期間 |

### ビューとアカウントのアクセス範囲 {#views-and-account-access}

| メタデータテーブル | 区別する項目 |
|---|---|
| `M$SYS_VIEWS` | `DB_NAME`、`USER_NAME`、`VIEW_NAME` で対象ビューを識別し、`VIEW_SQL` で元のオブジェクトを確認 |
| `M$SYS_USER_ACCESS` | `DATABASE_ID`・`DB_NAME` と `USER_NAME`・`OWNER_NAME`・`TABLE_NAME` で権限を付与されたアカウントと所有者を区別。`PRIV` は権限情報 |

特定ユーザーがテーブルを読む権限と、サーバー上のファイルを読む権限は別です。ファイルパスやリモートアドレスの権限は [DFQ 権限の確認](/ja/dbms/operations/security/privileges/#verifying-dfq-privileges)を参照してください。照会結果を共有するときは、アカウント名とビュー定義内の業務情報を隠してください。

## M$SYS_STAGES {#stages}

{{< dbms_since "v9.0.0" >}} Standard Edition

インスタンス内で実行者に見える[ステージ](/ja/dbms/stage/)です。CAN_READ と CAN_WRITE は DB 権限です。保存先の接続とアクセスも確認します。

| 列名 | 型 | 説明 |
|---|---|---|
| `STAGE_ID` | LONG | 登録 ID。再登録すると変わる |
| `OWNER_ID` | LONG | 所有者 ID |
| `OWNER_NAME` | VARCHAR | ステージ所有者 |
| `NAME` | VARCHAR | ステージ名 |
| `PROVIDER` | VARCHAR | 保存先の種類。LOCAL や S3 など |
| `ACCESS_MODE` | VARCHAR | READ ONLY または READ WRITE |
| `LOCATION` | VARCHAR | 登録先。SYS と所有者だけに表示 |
| `PROFILE` | VARCHAR | S3 プロファイル名。SYS と所有者だけに表示 |
| `CAN_READ` | INTEGER | 実行者の実効読み取り権限 |
| `CAN_WRITE` | INTEGER | 実行者の実効書き込み権限 |
| `COMMENT` | VARCHAR | 登録時のコメント |
| `CREATED_TIME` | DATETIME | 作成日時 |
| `MODIFIED_TIME` | DATETIME | 最終変更日時 |
| `ENABLED` | INTEGER | 有効状態。0 なら SYS もファイルにアクセス不可 |
| `STAGE_TYPE` | VARCHAR | USER, INTERNAL, EXTERNAL |

```sql
SELECT OWNER_NAME, NAME, STAGE_TYPE, PROVIDER, ENABLED, ACCESS_MODE, CAN_READ, CAN_WRITE
FROM M$SYS_STAGES ORDER BY OWNER_NAME, NAME;
```

[ファイル操作](/ja/dbms/stage/privileges/#changes)の前に書き込めるステージを調べます。`CAN_READ=0` でもファイルは削除できますが、改名には READ も必要です。

```sql
SELECT OWNER_NAME, NAME, PROVIDER, CAN_READ
FROM M$SYS_STAGES WHERE CAN_WRITE = 1 ORDER BY OWNER_NAME, NAME;
```

## M$SYS_STAGE_GRANTS {#stage-grants}

{{< dbms_since "v9.0.0" >}} Standard Edition

明示的に付与した権限ごとに 1 行を返します。SYS と所有者にはそのステージの全付与記録が表示されます。それ以外の利用者には自分が受けた権限だけが表示されます。所有権に由来する権限は記録に含まれません。

| 列名 | 型 | 説明 |
|---|---|---|
| `STAGE_ID` | LONG | 権限の対象となるステージの ID |
| `OWNER_NAME` | VARCHAR | ステージ所有者 |
| `STAGE_NAME` | VARCHAR | ステージ名 |
| `GRANTOR_NAME` | VARCHAR | 権限を付与したアカウント |
| `GRANTEE_NAME` | VARCHAR | 権限を付与されたアカウント |
| `PRIVILEGE` | VARCHAR | 明示的に付与された READ または WRITE |
| `GRANTED_TIME` | DATETIME | 付与日時 |

```sql
SELECT S.OWNER_NAME, S.NAME, S.ENABLED, S.ACCESS_MODE,
       G.GRANTEE_NAME, G.PRIVILEGE
FROM M$SYS_STAGES S JOIN M$SYS_STAGE_GRANTS G
  ON S.STAGE_ID = G.STAGE_ID
WHERE S.OWNER_NAME = 'SYS' AND S.NAME = 'REPORTS'
ORDER BY G.GRANTEE_NAME, G.PRIVILEGE;
```

[最初の実習](/ja/dbms/stage/quick-start/)の直後には ANALYST の READ と WRITE が 1 行ずつあります。READ ONLY に切り替えても WRITE の行は残ります。`CAN_WRITE` は実行者を対象とするため、ANALYST の実効権限は ANALYST で接続して確認します。

## M$SYS_STAGE_USAGE {#stage-usage}

{{< dbms_since "v9.0.0" >}} Standard Edition

```sql
SELECT OWNER_ID, USED_BYTES, RESERVED_BYTES, USER_QUOTA, TOTAL_QUOTA
FROM M$SYS_STAGE_USAGE ORDER BY OWNER_ID;
```

すべて LONG です。OWNER_ID は所有者 ID、残りは使用量・予約量・所有者上限・全体上限（バイト）です。SYS は所有者別、一般利用者は自分の合計だけ確認できます。[管理領域](/ja/dbms/stage/usage/)

## M$RETENTION {#mretention}

保持ポリシーの情報を参照します。

| 列名 | 型 | 説明 |
|--------|------|------|
| `USER_ID` | INTEGER | ポリシー所有者の ID |
| `POLICY_NAME` | VARCHAR | ポリシー名 |
| `DURATION` | LONG | 保持期間（秒） |
| `INTERVAL` | LONG | 削除実行間隔（秒） |

`DURATION` と `INTERVAL` は SQL の構文でも使われます。以下のように列名を **二重引用符** で囲んでください。引用符を省くと `ERR-02010` が発生することがあります。

```sql
SELECT policy_name, "DURATION", "INTERVAL" FROM m$retention ORDER BY policy_name;

SELECT database_name, table_name, policy_name, state, last_deleted_time
FROM v$retention_job
ORDER BY database_name, table_name;
```

たとえば `DURATION=86400`、`INTERVAL=60` は 1 日分を保持し、1 分間隔で整理するポリシーです。最初の照会にポリシーがあっても、2 番目の照会に対象テーブルがない場合は、まず関連付けを確認してください。ジョブが `WAITING` で `LAST_DELETED_TIME` が NULL なら、まだ初回の処理を待っている場合があります。[LOG の保持ポリシー実習](/ja/dbms/tables/log/operations-lifecycle/#retention-log-policy)で 2 つの結果を比較します。

## SQL 例 {#sql-examples}

以下の例ではテーブル名と接続アカウントを実際の対象に合わせてください。同名のオブジェクトが複数ある場合は、このページの最初の照会で DB 名と所有者を区別してから進めます。列一覧には隠し列が含まれることがあります。入力対象だけを調べるには[ユーザー列の照会](#read-existing-keys)を参照してください。

```sql
-- 全テーブル一覧（タイプを含む）
SELECT name, type, colcount
  FROM m$sys_tables
 ORDER BY name;

-- Tagテーブルのみ参照（type = 6）
SELECT name FROM m$sys_tables WHERE type = 6;

-- 特定テーブルの列一覧
SELECT c.name AS col_name, c.type AS col_type, c.length
  FROM m$sys_columns c
  JOIN m$sys_tables  t
    ON c.database_id = t.database_id
   AND c.tablespace_id = t.tablespace_id
   AND c.table_id = t.id
 WHERE t.name = 'SENSOR_TAG'
 ORDER BY c.id;

-- 特定テーブルのインデックス一覧
SELECT i.name AS idx_name, i.type AS idx_type, i.colcount
  FROM m$sys_indexes i
  JOIN m$sys_tables  t
    ON i.database_id = t.database_id
   AND i.tablespace_id = t.tablespace_id
   AND i.table_id = t.id
 WHERE t.name = 'SENSOR_TAG';

```

<a id="catalog-index-join"></a>

### 同名のテーブルがある場合のインデックス構成の確認 {#check-index-columns-when-tables-share-a-name}

```sql
SELECT t.database_name, t.user_id, t.name AS table_name,
       i.name AS index_name, k.name AS column_name,
       k.index_type, i.rdb_kind, k.ordinal_position
FROM m$sys_tables t
JOIN m$sys_indexes i
  ON i.database_id = t.database_id
 AND i.tablespace_id = t.tablespace_id
 AND i.table_id = t.id
JOIN m$sys_index_columns k
  ON k.database_id = i.database_id
 AND k.tablespace_id = i.tablespace_id
 AND k.table_id = i.table_id
 AND k.index_id = i.id
WHERE t.name = 'SENSOR_TAG'
ORDER BY t.database_id, t.user_id, i.name, k.ordinal_position;
```

9.0 では `RDB_KIND` が NULL でも通常のインデックスが存在する場合があります。元の TAG テーブルのメタ属性インデックスを調べるには [META テーブルの関連付け](#tag-join90)を確認してください。

### ストレージ、ユーザー、ポリシーの一覧 {#storage-user-and-policy-lists}

```sql
-- テーブルスペースのディスクパスの確認
SELECT ts.name AS tbs_name, d.path, d.io_thread_count
  FROM m$sys_tablespace_disks d
  JOIN m$sys_tablespaces ts ON d.tablespace_id = ts.id;

-- ユーザー一覧の参照
SELECT user_id, name, pwd_policy_level, valid_before
  FROM m$sys_users;

-- 保持ポリシー一覧
SELECT * FROM m$retention;
```

> メタデータテーブルは読み取り専用です。`INSERT`、`UPDATE`、`DELETE` はエラーを返します。スキーマの変更には `CREATE TABLE`、`ALTER TABLE`、`DROP TABLE` などの DDL を使用してください。

## TAG 索引の元の列を調べる {#tag-join90}

{{< dbms_since "v9.0.0" >}}

MACHBASEDB で SYS として実行します。内部テーブルは ID で検索し、別所有者に同名の表があれば USER_ID でも絞ります。

```sql
CREATE LOOKUP TABLE MB90_meta_device (
    id LONG PRIMARY KEY AUTO_INCREMENT,
    label VARCHAR(40) NOT NULL,
    note VARCHAR(80)
);
CREATE INDEX MB90_meta_label ON MB90_meta_device(label);
CREATE TAG TABLE MB90_meta_sensor (
    name VARCHAR(32) PRIMARY KEY,
    tm DATETIME BASETIME,
    value DOUBLE SUMMARIZED
) METADATA (site VARCHAR(20));
SELECT t.name, m.name
FROM M$SYS_TABLES t, M$SYS_TAG_TABLES x, M$SYS_TABLES m
WHERE t.database_id = x.database_id AND t.id = x.table_id
  AND m.database_id = x.database_id AND m.id = x.meta_table_id
  AND t.database_name = 'MACHBASEDB' AND t.name = 'MB90_META_SENSOR';
```

```sql
INSERT INTO MB90_meta_device(label) VALUES ('Temperature');
SELECT id, label, note FROM MB90_meta_device ORDER BY id;
```

自動生成された ID は 1、NOTE は NULL です。

```sql
SELECT c.name, x.column_role, i.name, k.ordinal_position
FROM M$SYS_TABLES t, M$SYS_TAG_COLUMNS x, M$SYS_COLUMNS c,
     M$SYS_INDEXES i, M$SYS_INDEX_COLUMNS k
WHERE t.database_id = x.database_id AND t.id = x.table_id
  AND c.database_id = x.database_id AND c.table_id = x.table_id
  AND c.id = x.column_id
  AND i.database_id = x.database_id AND i.table_id = x.meta_table_id
  AND k.database_id = i.database_id AND k.table_id = i.table_id
  AND k.index_id = i.id AND k.col_id = x.meta_column_id
  AND t.database_name = 'MACHBASEDB' AND t.name = 'MB90_META_SENSOR'
ORDER BY c.id, i.name, k.ordinal_position;
```

| name | column_role | ordinal_position |
|---|---|---|
| NAME | TAG_NAME | 1 |
| SITE | METADATA | 1 |

時刻、測定値、内部管理列はこのマッピングに含まれません。同じセンサー名は複数の行に現れます。内部 META キーの一意性を測定行に適用しないでください。複合インデックスではすべての列のマッピングと 1 から始まる順序を確認します。Cluster では INDEX_ID が 0 で重複する場合があるため、DATABASE_ID と TABLE_ID も一緒に比較します。

```sql
DROP TABLE MB90_meta_sensor;
DROP TABLE MB90_meta_device;
```

### 既存アプリケーションの確認 {#existing-applications}

データ変換は不要です。既存の列順と FLAG は維持されます。属性追加に備え必要な列を指定します。JDBC と ODBC は Native 4.0.5 で新属性を読み、4.0.4 では従来方式を使います。`getPrimaryKeys()` と `SQLPrimaryKeys()` は TAG 名を論理キーとして返します。

| FLAG | PRIMARY KEY | NOT NULL | AUTO_INCREMENT | TAG_NAME |
|---|---|---|---|---|
| 8.x | `0x00400000` | `0x00800000` | `0x00100000` | `0x08000000` |
