---
type: dbms
title: AUTO_INCREMENT による連番の生成
weight: 230
toc: true
description: 値の省略、NULL、明示した番号が次の主キーに与える影響と、サーバー再起動後の違いを確認します。
aliases:
  - /dbms/reference/sql/syntax/auto-increment-syntax/
  - /dbms/rdb-table-usage/auto-increment/
  - /dbms-9.0/reference/sql/syntax/auto-increment-syntax/
  - /dbms-9.0/rdb-table-usage/auto-increment/
---

{{< dbms_since >}}

アプリで次の装置番号を毎回計算する手間を省くには、`LONG PRIMARY KEY AUTO_INCREMENT` 列を作成します。行の追加時にこの列を省略すると、サーバーが 64 ビット整数のキーを割り当てます。

{{< dbms_since "v8.7.0" >}} Machbase 8.7.0 から LOOKUP と VOLATILE でも利用可能

## サポート範囲 {#support-scope}

| 項目 | サポート範囲 |
|---|---|
| Edition | Standard Edition |
| テーブル | TRANSACTION, LOOKUP, VOLATILE |
| 列の型 | `LONG`, `INT64` |
| キー | 列単位の単一 `PRIMARY KEY` |

テーブルレベル・複合 PRIMARY KEY には使用できません。
LOOKUP の同じ列に `PROPERTY(SEQUENCE)` を併用したり、`NEXTVAL()` を使用したりしないでください。

```sql
CREATE TRANSACTION TABLE device_master (
    id          LONG PRIMARY KEY AUTO_INCREMENT,
    device_name VARCHAR(80),
    site_code   VARCHAR(32)
);

CREATE LOOKUP TABLE lookup_order (
    id   INT64 PRIMARY KEY AUTO_INCREMENT,
    item VARCHAR(100)
);

CREATE VOLATILE TABLE volatile_order (
    id   LONG PRIMARY KEY AUTO_INCREMENT,
    item VARCHAR(100)
);
```

{{< dbms_version_status "changed" "v9.0.0" >}}

9.0 ではテーブル作成前に[先行する DML がコミット](/ja/dbms/tables/transaction/transaction/#ddl90)されます。8.5 系と 8.7 系では、明示的トランザクション中に TRANSACTION テーブルの DDL は拒否されます。テーブル作成前に保留中の処理を `COMMIT` または `ROLLBACK` で終えてください。

## 自動値の生成 {#automatic-value-generation}

自動生成列を省略するか `NULL` を入力すると、サーバーが値を生成します。

```sql
INSERT INTO device_master(device_name, site_code)
VALUES ('compressor-01', 'SEOUL-A');

INSERT INTO device_master(id, device_name, site_code)
VALUES (NULL, 'pump-02', 'SEOUL-A');

SELECT id, device_name FROM device_master ORDER BY id;
```

新しい `device_master` に上の 2 行だけを挿入した結果です。

| ID | DEVICE_NAME | 入力方法 |
|---:|---|---|
| 1 | compressor-01 | 列を省略 |
| 2 | pump-02 | NULL を指定 |

`NULL` 以外の値を直接指定することもできます。指定値が現在の次の値以上なら、次の自動値はそれより大きい値から進み、小さい値を指定しても番号は戻りません。
`0` は有効です。`INT64_MAX` の後は生成できる値がないため、自動 INSERT は失敗します。

主キーの重複や INSERT 失敗の後に番号が再利用されるかどうかに依存しないでください。この値は行識別子です。欠番が生じる場合があるため、生成した番号から件数を推定しないでください。

## テーブル別の違い {#differences-by-table-type}

| 動作 | TRANSACTION | LOOKUP | VOLATILE |
|---|:---:|:---:|:---:|
| 再起動後の行と次の自動値の保持 | O | O | X |
| 明示的トランザクション | O | X | X |
| `INSERT ... SELECT` による自動値生成 | O | X | X |
| 単一 INSERT 結果の ROWID | O | O | O |

例えば 3 つのテーブルに自動採番で 1 と 2 の 2 行ずつを挿入し、サーバーを正常に停止して再起動した場合、以下の違いが現れます。実習のために本番サーバーを再起動する必要はありません。

| 同じテーブルを再度開いたとき | 検索された ID | 新しい行の自動採番値 |
|---|---|---:|
| TRANSACTION | 1, 2 | 3 |
| LOOKUP | 1, 2 | 3 |
| VOLATILE | 0 行 | 1 |

VOLATILE はテーブル定義を保持しますが、行と次の自動採番値は保持しません。再起動前後に同じ番号が別の対象を指すことがあるため、外部システムの永続キーとして保存しないでください。起動後は[基準データからキャッシュを再構築する手順](/ja/dbms/tables/volatile/operations-lifecycle/)に従います。

移行時に自動採番列を省略した `INSERT ... SELECT` を使用できるのは TRANSACTION だけです。以下の `staging_device` は `device_name` と `site_code` を持つ移行元のテーブルです。

```sql
INSERT INTO device_master(device_name, site_code)
SELECT device_name, site_code
  FROM staging_device
 ORDER BY device_name;
```

## INSERT 結果の確認 {#checking-insert-results}

対応する SDK は、成功した単一の `INSERT ... VALUES` の実行結果から、生成された識別子を提供できます。
batch、Append、loader、`INSERT ... SELECT`、UPSERT では単一値を返しません。詳細条件は[ROWID](/ja/dbms/sql/rowid/)、言語別 API は
[SDK 機能のサポート範囲](/ja/dbms/connect/sdk-support-scope/)を参照してください。

## 関連文書 {#related-documentation}

- [TRANSACTION テーブルの構造](/ja/dbms/tables/transaction/table-structure-schema/)
- [LOOKUP テーブルの構造](/ja/dbms/tables/lookup/table-structure-schema/)
- [VOLATILE テーブルの構造](/ja/dbms/tables/volatile/table-structure-schema/)
- [LOOKUP SEQUENCE](/ja/dbms/tables/lookup/sequence-column/)
