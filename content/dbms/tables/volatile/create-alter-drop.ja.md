---
type: dbms
title: VOLATILE テーブルの作成・列変更・削除
weight: 30
toc: true
description: 再起動と DROP の違い、自動採番の初期化、既存行に ARRAY 列を追加したときの NULL の扱いを確認します。
nextstep: tables/volatile/data-input-mutation
aliases:
  - /dbms/volatile-table-usage/create-alter-drop/
  - /dbms-9.0/volatile-table-usage/create-alter-drop/
---

{{< dbms_since >}}

サーバーを再起動した後も同じ名前で VOLATILE テーブルを照会できます。消えたのは行です。初回インストール時の作業とサービスを再起動するときの作業を区別してください。

| 操作 | テーブル定義 | 行 |
|---|---|---|
| 初回作成 | 新規作成 | 空 |
| サーバーの再起動 | 保持 | 空。自動採番も 1 から再開 |
| 条件なしの `DELETE` | 保持 | 全行削除 |
| `DROP TABLE` | 削除 | 全行削除 |

<a id="original-85-creating-volatile-tables"></a>

## VOLATILE テーブルの作成と管理 {#create-and-manage-volatile-tables}

一時結果を格納する `vtable` を作成し、すぐに削除します。後の機器別の状態の例では別のテーブルを使います。

### 作成 {#create}

```sql
create volatile table vtable (id1 integer, name varchar(20));
```

### 削除 {#drop}

```sql
drop table vtable;
```

<a id="differences-persistence-ddl"></a>

<a id="persistence-differences-and-ddl-ref"></a>

## 永続性の違いと DDL {#persistence-differences-and-ddl}

VOLATILE の行はメモリだけに保存されます。テーブル構造はディスクに保持されます。

### 永続性の比較 {#persistence-comparison}

| 項目 | VOLATILE | LOOKUP | TRANSACTION | TAG | LOG |
|------|----------|--------|-----|-----|-----|
| 保存場所 | メモリ | ディスク | ディスク | ディスク | ディスク |
| サーバー再起動後のデータ保持 | X | O | O | O | O |
| テーブル構造（DDL）の保持 | O | O | O | O | O |

### DDL の特性 {#ddl-behavior}

VOLATILE で消失するのはデータであり、テーブル定義は他のテーブルタイプと同様に永続保存されます。再起動後に必要なのは、再作成ではなく初期ロードです。

```sql
-- テーブル定義は一度だけ作成します。
CREATE VOLATILE TABLE ch10_ddl (
    sensor_id  VARCHAR(64) PRIMARY KEY,
    value      DOUBLE,
    updated_at DATETIME
);
```

### 作成構文 {#creation-syntax}

基本構文は `CREATE VOLATILE TABLE テーブル名 (列定義, ...)` です。キーによる更新や削除が必要なら 1 列に `PRIMARY KEY` を指定します。

- `PRIMARY KEY`は任意です。
- PRIMARY KEY 列は 1 つだけ指定します。

### AUTO_INCREMENT PRIMARY KEY {#auto_increment-primary-key}

{{< dbms_since "v8.7.0" >}}

サーバーが数値の PRIMARY KEY を生成する場合は、単一の`LONG`または`INT64`列に`AUTO_INCREMENT`を指定します。

```sql
CREATE VOLATILE TABLE ch10_ddl_seq (
    request_id LONG PRIMARY KEY AUTO_INCREMENT,
    payload    VARCHAR(256)
);

INSERT INTO ch10_ddl_seq(payload) VALUES('refresh');
```

主キー（PK）列を省略するか NULL を指定するとサーバーが値を生成します。単一の `INSERT ... VALUES` では `0..INT64_MAX` の範囲でキーを直接指定することもできます。
指定値が現在の次の自動値以上なら、次の自動値は `指定値 + 1` に進みます。小さい値を指定しても巻き戻りません。AUTO_INCREMENT を使う VOLATILE テーブルでは `INSERT ... SELECT` と `ON DUPLICATE KEY UPDATE` は使えません。

VOLATILE テーブルはサーバー再起動時にデータが消えるため、次の自動値も 1 から再開します。テーブル定義は保持されるため、再作成は不要です。SDK で INSERT 結果の ID を取得する方法は、[ROWID と INSERT 結果 ID](/ja/dbms/sql/rowid/)を参照してください。

### 列の追加と削除 {#add-and-drop-columns}

Standard Edition では、VOLATILE テーブルに数値 ARRAY 列を追加・削除できます。

```sql
ALTER TABLE ch10_ddl
    ADD COLUMN (thresholds DOUBLE[2] DEFAULT [10.0, 20.0]);

ALTER TABLE ch10_ddl
    DROP COLUMN (thresholds);
```

上の SQL では空のテーブルに列を追加して削除します。既存行がある VOLATILE に同じ変更を行うと、`DEFAULT [10.0, 20.0]` を指定しても既存行の `thresholds` は**配列全体が NULL** です。
通常の列を追加する場合も既存行に既定値は設定されません。LOG、LOOKUP、TRANSACTION、TAG METADATA の既存行の扱いと区別してください。

ARRAY のサポート要素型、要素数、DEFAULT 規則は、[数値 ARRAY 型](/ja/dbms/sql/types/array/)を参照してください。

### 削除 {#drop-2}

```sql
DROP TABLE ch10_ddl;
DROP TABLE ch10_ddl_seq;
```

### 注意事項 {#considerations}

- VOLATILE テーブルの DDL（構造定義）はデータベースに保存され、サーバー再起動後も残ります。
- データは再起動後に自動復元されないため、初期ロードスクリプト（起動時の machsql 実行など）を構成する必要があります。

## 列追加前のメモリ確認 {#add-memory}

{{< dbms-path "列追加中のメモリ" "既存の行と索引" "新しい行と索引も確保" "データを入れ替え" "旧領域を解放" >}}

`ALTER TABLE SENSOR_CACHE ADD COLUMN (STATUS INTEGER DEFAULT 888)` を実行すると既存行の STATUS も 888 になります。
入れ替え中は新旧の行と索引が同時にメモリを使用します。可変長データの領域を再利用するため、一律の倍率では見積もれません。
LOOKUP と共有する `VOLATILE_TABLESPACE_MEMORY_MAX_SIZE` と使用量を確認します。上限超過で `ERR-01344` が出ても既存の行・列・索引は維持されます。他のテーブルへの入力も失敗し得るため、空きを確保し低負荷時に再試行します。
