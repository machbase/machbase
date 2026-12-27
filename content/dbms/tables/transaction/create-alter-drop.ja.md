---
type: dbms
title: TRANSACTION のキーと列の追加・削除
weight: 30
toc: true
description: 既存行のあるテーブルでキー制約と新しい既定値を確認し、列とインデックスの変更順序を決めます。
nextstep: tables/transaction/data-input-mutation
aliases:
  - /dbms/rdb-table-usage/create-alter-drop/
  - /dbms-9.0/rdb-table-usage/create-alter-drop/
---

{{< dbms_since "v8.7.0" >}}

稼働中の業務テーブルにキーを追加する場合は、まず既存値の NULL と重複を確認してください。この実習では先に 1 行を入力し、[キーの追加](#create-rdb-primary-key-index)、[列の既定値の適用](#alter-rdb-table)、[インデックスと列の削除](#column-changes-and-dependent-objects-ref)の順で変更します。

{{< callout type="warning" >}}
9.0 ではスキーマ変更を試みるとそれ以前の変更が先にコミットされる場合があります。業務トランザクションを終えたうえで別の接続から実行し、[DDL エラーごとの対応](/ja/dbms/tables/transaction/transaction/#ddl-outcome)を確認してください。
{{< /callout >}}

<a id="create-rdb-table"></a>

<a id="create-a-table-ref"></a>

## テーブルの作成 {#create-a-table}

この実習では最後まで同じ注文項目の 1 行を追跡します。途中で `ALTER TABLE` が失敗したら以後の変更や削除を止め、テーブル名と列名を確認してください。

| 段階 | 必要な名前と状態 |
|---|---|
| 初回登録 | `ch8_ddl` に ID 1、コード `P-01`、数量 10 |
| 列の追加 | `label`、`status`、`limits` がすべて追加されてから 3 列を照会 |
| 列名の変更 | `code` が `product_code` に変わってから新しい名前で照会 |
| テーブル名の変更 | `ch8_product` で ID 1 を確認してから全件削除の例に進む |

`tx_existing_key_lab` は途中で複合キーだけを確認するための独立した実習です。

```sql
CREATE TRANSACTION TABLE ch8_ddl (
    id   LONG,
    code VARCHAR(32),
    qty  INTEGER
);
INSERT INTO ch8_ddl VALUES (1, 'P-01', 10);
```

<a id="create-rdb-primary-key-index"></a>

<a id="create-keys-and-indexes-ref"></a>

## キーとインデックスの作成 {#create-keys-and-indexes}

```sql
CREATE PRIMARY KEY INDEX ch8_ddl_pk ON ch8_ddl(id);
CREATE UNIQUE INDEX ch8_ddl_code ON ch8_ddl(code);
CREATE INDEX ch8_ddl_qty ON ch8_ddl(qty);
```

machsql では次のコマンドでインデックスの名前と対象列を確認します。SDK ではこのコマンドを省略してください。

```text
SHOW INDEX ch8_ddl_code;
```

id は単一の PRIMARY KEY、code は別の業務キーです。既存データに重複や PRIMARY KEY の NULL がある場合は、作成に失敗することがあります。
複合的な一意性は CREATE UNIQUE INDEX で設定します。CREATE TABLE 内の UNIQUE 制約構文は非対応です。

<a id="create-rdb-auto-increment"></a>

自動採番が必要なら作成時に `LONG PRIMARY KEY AUTO_INCREMENT` を指定します。この節の id は直接入力した値で、自動採番列ではありません。
同じオブジェクトに両方の作成文を実行しないでください。[AUTO_INCREMENT](/ja/dbms/sql/syntax/auto-increment-syntax/) に別の実習があります。

<a id="alter-rdb-table"></a>

<a id="add-a-composite-primary-key-to-an-existing-table-ref"></a>

### 既存テーブルに複合主キーを追加する {#add-a-composite-primary-key-to-an-existing-table}

主キーのないテーブルに追加します。既存データに NULL や重複する組み合わせがあると作成に失敗します。照会結果は (1, 2) です。

```sql
CREATE TRANSACTION TABLE tx_existing_key_lab (a INTEGER, b INTEGER);
INSERT INTO tx_existing_key_lab VALUES (1, 2);
CREATE PRIMARY KEY INDEX tx_existing_key_pk ON tx_existing_key_lab (b, a);
SELECT a, b FROM tx_existing_key_lab ORDER BY b, a;
DROP TABLE tx_existing_key_lab;
```

## 列の追加と既定値 {#add-columns-and-defaults}

```sql
ALTER TABLE ch8_ddl ADD COLUMN (label VARCHAR(64));
ALTER TABLE ch8_ddl ADD COLUMN (status VARCHAR(16) DEFAULT 'NEW');
ALTER TABLE ch8_ddl ADD COLUMN (limits DECIMAL(12)[2] DEFAULT [10, 20]);

SELECT id, label, status, limits FROM ch8_ddl ORDER BY id;
```

行 1 の label は NULL、status は NEW、limits は[10, 20]です。DEFAULT のない ARRAY 列を追加すると、既存行では配列全体が NULL になります。

`ADD COLUMN` の `DEFAULT` と `CREATE TABLE` の `DEFAULT` では指定可能な範囲が異なります。上のように `ADD COLUMN` では型に合う値を指定できますが、`CREATE TABLE` の列定義では `DATETIME` 列の `DEFAULT SYSDATE` だけが許可されます。
ほかの型やほかの値を指定すると、それぞれ `ERR-02346`、`ERR-02347` で拒否されます。作成時に既定値が必要なら、先にテーブルを作って `ADD COLUMN` で列を追加するか、入力文で値を指定してください。
配列内の一部の要素が NULL の場合とは区別します。

列定義は括弧で囲みます。他の DBMS の ALTER TABLE 形式と混同しないでください。TRANSACTION は MODIFY COLUMN による長さ・型の変更をサポートしていません。
必要なら、新しいスキーマへの移行手順を別途用意してください。

<a id="column-changes-and-dependent-objects-ref"></a>

## 列の変更と依存オブジェクト {#column-changes-and-dependent-objects}

```sql
DROP INDEX ch8_ddl_qty;
ALTER TABLE ch8_ddl DROP COLUMN (qty);
ALTER TABLE ch8_ddl DROP COLUMN (label);
ALTER TABLE ch8_ddl DROP COLUMN (limits);
ALTER TABLE ch8_ddl RENAME COLUMN code TO product_code;

SELECT id, product_code, status FROM ch8_ddl;
```

machsql では次のコマンドでインデックスの名前と対象列を確認します。SDK ではこのコマンドを省略してください。

```text
SHOW INDEX ch8_ddl_code;
```

既存の行 1 の P-01・NEW という値と業務キーのインデックスは保持されます。PRIMARY KEY・UNIQUE・一般・JSON パスインデックスが参照する列では、該当するインデックスを先に確認する必要があります。最後のユーザー列は削除できません。

VIEW がテーブルや列を参照している場合、関連する名前変更・削除が拒否される場合があります。VIEW だけでなくアプリケーション SQL とプリペアドステートメントも変更の影響を受けます。
DDL 後に既存のプリペアドステートメントを無条件に再使用せず、再準備の必要性を確認してください。

```sql
ALTER TABLE ch8_ddl RENAME TO ch8_product;
SELECT id, product_code, status FROM ch8_product;
```

以前の名前 `ch8_ddl` が新しいテーブル名 `ch8_product` に変わりました。既存の 1 番の行で `P-01` と `NEW` がそのままか確認してください。
列の追加や改名ができていないと `ERR-02056`、テーブルの改名が完了していないと `ERR-02025` が発生する場合があります。まず該当手順の成否を確認します。

<a id="drop-rdb-table"></a>

<a id="delete-all-rows-and-drop-the-table-ref"></a>

## 全件削除とテーブル削除 {#delete-all-rows-and-drop-the-table}

{{< callout type="warning" >}}
次のコマンドはこの実習の `ch8_product` の全行を削除し、テーブル自体も削除します。9.0 では `TRUNCATE` 直後に削除が確定するので、`ROLLBACK` で行を復元できません。
{{< /callout >}}

```sql
BEGIN;
TRUNCATE TABLE ch8_product;
SELECT COUNT(*) AS during_delete FROM ch8_product;
ROLLBACK;
SELECT COUNT(*) AS after_rollback FROM ch8_product;
DROP TABLE ch8_product;
```

{{< dbms_version_status "changed" "v9.0.0" >}}

9.0 では両方の件数が 0 です。TRUNCATE で確定した削除は ROLLBACK では取り消せません。取り消す必要がある場合は、TRANSACTION テーブルで DELETE を使い、その後に DDL を実行しないでください。

**8.7** では件数は順に 0 と 1 です。TRANSACTION の TRUNCATE は全行削除として処理され、明示的なトランザクション内でロールバックできます。
ほかの種類はテーブルごとの削除規則を確認してください。[TAG データの削除](/ja/dbms/tables/tag/operations-lifecycle/)には範囲を指定した `DELETE` を使います。
最後の DROP はデータ、定義、関連するインデックスを削除します。

[移行ガイド](/ja/dbms/reference/support-scope-constraints/compatibility-version/#upgrade90)

<a id="rdb-ddl-operation-notes"></a>

<a id="operational-ddl-considerations-ref"></a>

## DDL 運用上の注意事項 {#operational-ddl-considerations}

スキーマ変更を BEGIN 内に置けば後で ROLLBACK できるとは考えないでください。同じテーブルのアクティブなトランザクションや開いているカーソルは DDL を妨げる場合があるため、先に結果セットと業務トランザクションを終了します。

ADD・DROP COLUMN はカタログと別の保存ファイルを併せて変更します。処理中にサーバーが停止した場合は、再起動時の復旧が完了する前に同じ DDL を繰り返さないでください。
復旧後に DESC、代表的な SELECT・INSERT、インデックス・VIEW を確認し、サーバーログも点検します。内部保存ファイルを直接移動・変更・削除して復旧しようとしないでください。

予想と異なるスキーマが表示される場合は、変更前の DDL、実行順序、最初のエラーを併せて確認してください。最後のエラーだけを見るより原因を特定しやすくなります。

## 名前を再利用できない場合 {#name-busy}

`SHOW TABLES` に名前がなくても `ERR-02390` で作成できない場合は[前回の CREATE・DROP の後処理](/ja/dbms/reference/error-codes/#cleanup-name)を確認します。
