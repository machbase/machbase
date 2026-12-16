---
type: docs
title: '20.3.1 メタデータテーブル辞典'
weight: 10
toc: true
aliases:
  - /dbms-9.0/reference/system-catalog/meta/
---

{{< dbms_since >}}

メタデータテーブルは`M$`で始まり、テーブル定義、列、インデックス、ユーザーなどのMachbaseスキーマ情報を参照します。DDLの実行結果を自動反映する読み取り専用テーブルです。

8.7.0 Standard Editionの複数データベース環境でカタログローカルなメタデータを結合するときは、
`DATABASE_ID`、`TABLESPACE_ID`、親オブジェクトIDを併用してください。論理的な`DATABASE_ID`と
物理的な`TABLESPACE_ID`は相互に代用できません。データベースの運用境界は
[複数データベースの運用ガイド](/dbms/operations-configuration-recovery/multi-database/)を参照してください。

## キーと入力必須列の確認 {#keys90}

{{< dbms_since "v9.0.0" >}}

未使用の名前で実行します。`M$SYS_COLUMNS` の各フラグは1で有効です。ID は自動生成、LABEL は必須、NOTE は省略可能です。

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

`M$SYS_INDEXES.RDB_KIND` は主キーで PRIMARY、一意索引で UNIQUE、通常の索引で NULL を返します。索引名から推定せずこの値を確認します。複合キーの順序は `M$SYS_INDEX_COLUMNS.ORDINAL_POSITION` で確認します。

IS_PRIMARY_KEY は複合キーの各列と TAG 名で1です。IS_NOT_NULL は明示的な制約のほか主キー、TAG 名、BASETIME、SUMMARIZED を含みます。自動採番列への
NULL は採番要求になる場合があり、属性は保存値に適用されます。LOOKUP の SEQUENCE は自動採番フラグを設定しません。

### TAG メタテーブル {#tag90}

```sql
SELECT t.name, x.table_id, x.meta_table_id
FROM M$SYS_TABLES t, M$SYS_TAG_TABLES x
WHERE t.database_id = x.database_id AND t.id = x.table_id;
```

`M$SYS_TAG_TABLES` は TAG テーブルごとに1行を返します。`M$SYS_TAG_COLUMNS` の `COLUMN_ROLE` でユーザー列の役割を確認します。複数のデータベースでは結合条件に DATABASE_ID も含めます。

```sql
SELECT x.table_id, x.column_id, x.meta_column_id, x.column_role
FROM M$SYS_TAG_COLUMNS x
ORDER BY x.table_id, x.column_id;
```

`COLUMN_ID` は元の TAG 列、`META_COLUMN_ID` は対応する内部列です。`TAG_NAME` はセンサー名、`METADATA` はユーザーメタ列を示します。測定行でセンサー名は重複できます。

## メタデータテーブル一覧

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
| `M$SYS_VIEWS` | ビューを定義するSQLテキスト |
| `M$SYS_USER_ACCESS` | データベースとテーブル別のユーザー権限。DFQの読み取り権限の確認は[DFQ権限の確認](/dbms/security-access-control/privileges/#dfq-privilege-verification)を参照 |
| `M$RETENTION` | 保持ポリシー情報 |
| `M$TABLES` | M$メタデータテーブル自体の一覧 |
| `M$COLUMNS` | M$メタデータテーブルの列一覧 |

## M$SYS_TABLES

ユーザーが作成したテーブルの一覧とタイプを参照します。

| 列名 | 型 | 説明 |
|--------|------|------|
| `NAME` | VARCHAR | テーブル名 |
| `TYPE` | INTEGER | テーブルタイプ |
| `ID` | LONG | テーブル識別子 |
| `DATABASE_ID` | LONG | 論理データベース識別子 |
| `TABLESPACE_ID` | LONG | 物理テーブルスペース識別子 |
| `USER_ID` | INTEGER | テーブルを作成したユーザーの識別子 |
| `COLCOUNT` | INTEGER | 列数 |
| `FLAG` | INTEGER | サブタイプ（1: Tag Data, 2: Rollup, 4: Tag Meta, 8: Tag Stat） |

**TYPE値の意味:**

| 値 | テーブルタイプ |
|----|------------|
| `0` | Log テーブル |
| `1` | Fixed テーブル |
| `3` | Volatile テーブル |
| `4` | Lookup テーブル |
| `5` | Key Value テーブル |
| `6` | Tag テーブル |
| `7` | View |
| `8` | TRANSACTION テーブル |

## M$SYS_COLUMNS

テーブルの列定義を参照します。

| 列名 | 型 | 説明 |
|--------|------|------|
| `NAME` | VARCHAR | 列名 |
| `TYPE` | INTEGER | 列のデータ型 |
| `TABLE_ID` | LONG | 所属テーブルの識別子 |
| `DATABASE_ID` | LONG | 論理データベース識別子 |
| `TABLESPACE_ID` | LONG | 物理テーブルスペース識別子 |
| `LENGTH` | INTEGER | 列の最大長 |
| `PART_PAGE_COUNT` | INTEGER | パーティション当たりのページ数 |
| `MINMAX_CACHE_SIZE` | LONG | MIN-MAXキャッシュサイズ |
| `DEFAULT_CLOCK` | VARCHAR(31) | {{< dbms_since "v9.0.0" >}} `CURRENT_TIMESTAMP(3)`, `CURRENT_DATE`, `LOCALTIME(6)` |
| `IS_PRIMARY_KEY` | INTEGER | {{< dbms_since "v9.0.0" >}} 主キー列なら 1 |
| `IS_NOT_NULL` | INTEGER | {{< dbms_since "v9.0.0" >}} NOT NULL なら 1 |
| `IS_AUTO_INCREMENT` | INTEGER | {{< dbms_since "v9.0.0" >}} 自動採番なら 1 |
| `NEXTVAL` | LONG | [テーブル別の意味](../../../lookup-table-usage/sequence-column/) |

## M$SYS_INDEXES

インデックス定義を参照します。

| 列名 | 型 | 説明 |
|--------|------|------|
| `NAME` | VARCHAR | インデックス名 |
| `TYPE` | INTEGER | インデックスタイプ |
| `TABLE_ID` | LONG | 所属テーブルの識別子 |
| `DATABASE_ID` | LONG | 論理データベース識別子 |
| `TABLESPACE_ID` | LONG | 物理テーブルスペース識別子 |
| `COLCOUNT` | INTEGER | インデックスの列数 |
| `RDB_KIND` | VARCHAR | {{< dbms_since "v9.0.0" >}} PRIMARY, UNIQUE, NULL |
| `MAX_LEVEL` | INTEGER | 最大LSMレベル |

## M$SYS_USERS

登録済みユーザー一覧を参照します。

| 列名 | 型 | 説明 |
|--------|------|------|
| `USER_ID` | INTEGER | ユーザー識別子 |
| `NAME` | VARCHAR | ユーザー名 |
| `PWD_POLICY_LEVEL` | INTEGER | パスワードポリシーレベル |
| `VALID_BEFORE` | VARCHAR | アカウントの有効期間 |

## M$RETENTION

保持ポリシーの情報を参照します。

| 列名 | 型 | 説明 |
|--------|------|------|
| `POLICY_NAME` | VARCHAR | ポリシー名 |
| `DURATION` | LONG | 保持期間（秒） |
| `INTERVAL` | LONG | 削除実行間隔（秒） |

## SQL例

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

-- インデックスを構成する列の確認
SELECT ic.name AS col_name, ic.index_type
  FROM m$sys_index_columns ic
  JOIN m$sys_indexes i ON ic.index_id = i.id
  JOIN m$sys_tables  t ON i.table_id = t.id
 WHERE t.name = 'SENSOR_TAG';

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

> メタデータテーブルは読み取り専用です。`INSERT`、`UPDATE`、`DELETE`はエラーを返します。スキーマの変更には`CREATE TABLE`、`ALTER TABLE`、`DROP TABLE`などのDDLを使用してください。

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

時刻、測定値、内部管理列は対応に含まれません。同じセンサー名の行は複数存在でき、META の一意性は測定行には適用しません。複合索引は全列を1始まりの順序で確認します。Cluster では
INDEX_ID が 0 で重複する場合があるため DATABASE_ID と TABLE_ID も比較します。

```sql
DROP TABLE MB90_meta_sensor;
DROP TABLE MB90_meta_device;
```

### 既存アプリケーションの確認

データ変換は不要です。既存の列順と FLAG は維持されます。属性追加に備え必要な列を指定します。JDBC と ODBC は Native 4.0.5 で新属性を読み、4.0.4
では従来方式を使います。`getPrimaryKeys()` と `SQLPrimaryKeys()` は TAG 名を論理キーとして返します。

| FLAG | PRIMARY KEY | NOT NULL | AUTO_INCREMENT | TAG_NAME |
|---|---|---|---|---|
| 8.x | `0x00400000` | `0x00800000` | `0x00100000` | `0x08000000` |
