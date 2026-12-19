---
type: dbms
title: LOG テーブルの作成と列の変更
weight: 30
toc: true
description: 既存行の既定値と NULL、インデックスの依存関係を確認してから列を追加・削除します。
nextstep: tables/log/data-input-mutation
aliases:
  - /dbms/log-table-usage/create-alter-drop/
  - /dbms-9.0/log-table-usage/create-alter-drop/
---

{{< dbms_since >}}

コレクターの交換に合わせてログにホスト名と入力元を追加します。既存の行がどのような値になるか、旧コレクターが送信する列の順序が今も合っているかを確認してください。

| 確認段階 | 以下の例で確認する結果 |
|---|---|
| [列の追加](#alter-log-table) | 既存行の `host_name` は NULL、`source_kind` は `agent` |
| [NOT NULL の指定](#not-null-and-existing-data-ref) | `host_name` に NULL があるため拒否 |
| [列の削除](#alter-log-limitations) | 依存するインデックスを先に削除 |
| [全データの削除](#delete-log-table-definition) | `TRUNCATE` は定義を保持し、`DROP` は定義も削除 |

<a id="original-85-creating-log-tables"></a>

<a id="create-a-log-table-ref"></a>

## LOG テーブルの作成 {#create-a-log-table}

テーブル型を省略した`CREATE TABLE`は TRANSACTION テーブルを作成します。この実習では`CREATE LOG TABLE`を使用してください。

```sql
CREATE LOG TABLE ch7_ddl (
    event_id INTEGER,
    category VARCHAR(32),
    severity SHORT,
    message  VARCHAR(128)
);
INSERT INTO ch7_ddl VALUES (1, 'network', 3, 'connection timeout');
```

<a id="create-log-schema-rules"></a>

自動列`_arrival_time`は DDL に再宣言しません。実際の発生時刻が必要なら、別の DATETIME 列を用意してください。LOG では PRIMARY KEY・UNIQUE 制約をサポートしていません。

<a id="alter-log-table"></a>

<a id="add-columns-and-defaults-ref"></a>

## 列の追加と既定値 {#add-columns-and-defaults}

```sql
ALTER TABLE ch7_ddl ADD COLUMN (host_name VARCHAR(64));
ALTER TABLE ch7_ddl ADD COLUMN (source_kind VARCHAR(16) DEFAULT 'agent');
ALTER TABLE ch7_ddl ADD COLUMN (channels INT32[3] DEFAULT [1, NULL, 3]);

SELECT event_id, host_name, source_kind, channels
  FROM ch7_ddl
 ORDER BY event_id;
```

既存の 1 番の行では `host_name` が NULL、`source_kind` が `agent`、`channels` が `[1, NULL, 3]` と表示されます。
DEFAULT のある列とない列の違いを確認してください。9.0 では ARRAY の宣言長は要素数の上限です。たとえば `INT32[3] DEFAULT [1, NULL]` を指定すると、既存行の既定値は 2 要素の `[1, NULL]` になります。

続いて、列名を変更し、文字列長を拡張します。

```sql
ALTER TABLE ch7_ddl RENAME COLUMN category TO event_category;
ALTER TABLE ch7_ddl MODIFY COLUMN (message VARCHAR(4096));
ALTER TABLE ch7_ddl MODIFY COLUMN severity SET MINMAX_CACHE_SIZE = 1048576;

SELECT event_id, event_category, severity, message FROM ch7_ddl;
```

既存行の値は保持されます。名前の変更後は、検索 SQL でも`event_category`を使用する必要があります。MINMAX の例は数値列に 1MiB を指定したもので、すべてのテーブルに推奨する値ではありません。

型変更には注意が必要です。VARCHAR の長さの拡張は、TEXT を VARCHAR に変換する操作ではありません。 `MINMAX_CACHE_SIZE`も VARCHAR・TEXT などの可変長列には設定できません。

<a id="not-null-and-existing-data-ref"></a>

## NOT NULL と既存データ {#not-null-and-existing-data}

現在の`event_category`には値があるため、次の変更が可能です。

```sql
ALTER TABLE ch7_ddl MODIFY COLUMN event_category NOT NULL;
ALTER TABLE ch7_ddl MODIFY COLUMN event_category NULL;
```

オプションなしの`NOT NULL`は既存行を検査します。NULL を含む`host_name`には適用できません。次の SQL は、失敗を確認する場合にのみ個別に実行してください。

```sql
-- 既存行の host_name が NULL のため失敗します。
ALTER TABLE ch7_ddl MODIFY COLUMN host_name NOT NULL;
```

この例では `ERR-01345` が想定されます。新たに追加した 5 番目の列 `host_name` には、既存の 1 番の行に対応する値がありません。このエラーでその行が削除されることはありません。

`NOT NULL NOCHECK`は既存の NULL 検査を省略します。既存の NULL を埋めたり、過去のデータも条件を満たすと保証したりするオプションではありません。この実習の通常の手順では使用しません。

<a id="alter-log-limitations"></a>

<a id="drop-indexes-and-columns-ref"></a>

## インデックスと列の削除 {#drop-indexes-and-columns}

```sql
CREATE INDEX ch7_ddl_host_idx ON ch7_ddl(host_name) INDEX_TYPE LSM;
DROP INDEX ch7_ddl_host_idx;
ALTER TABLE ch7_ddl DROP COLUMN (host_name);
ALTER TABLE ch7_ddl DROP COLUMN (source_kind);
ALTER TABLE ch7_ddl DROP COLUMN (channels);

SELECT event_id, event_category, severity, message FROM ch7_ddl;
```

インデックスが参照する列を削除するには、先にそのインデックスを削除します。内部列の `_ARRIVAL_TIME` と `_RID` は削除、改名、属性変更ができません。
ユーザー列は少なくとも 1 つ残す必要があります。VARCHAR の長さは元の値より大きくする場合だけ変更でき、上限は 32,767 バイトです。

<a id="delete-log-table-definition"></a>

<a id="delete-rows-and-drop-a-table-ref"></a>

## データの削除とテーブルの削除 {#delete-rows-and-drop-a-table}

次のコマンドは実習データを削除します。LOG のデータは TRANSACTION テーブルの `ROLLBACK` では元に戻せません。

```sql
TRUNCATE TABLE ch7_ddl;
SELECT COUNT(*) AS remaining_rows FROM ch7_ddl;
DROP TABLE ch7_ddl;
```

TRUNCATE 後の件数は 0 になり、定義は残ります。最後の DROP は定義も削除します。古いデータの一部だけを削除するには、[保持期間に基づく削除](/ja/dbms/tables/log/operations-lifecycle/)を使用してください。

<a id="create-log-checklist"></a>

<a id="operational-ddl-considerations-ref"></a>

## DDL 運用上の注意事項 {#operational-ddl-considerations}

変更前に入力処理と DDL の実行時刻を調整し、変更後に SQL・Appender・ファイルマッピングの列名・順序・型を確認します。リソース使用中エラーが発生したら、繰り返し実行する前に、対象テーブルを使用している処理を確認してください。

どの変更で失敗したか分からない場合は、変更前の DDL と失敗した SQL を照らし合わせて原因を絞り込んでください。
