---
type: dbms
title: テーブル別の JSON 検索と更新
weight: 10
toc: true
description: JSON 文書を保存するテーブルを選び、パスによる検索、装置設定の変更、SQL NULL の意味を確認します。
aliases:
  - /dbms/reference/sql/types/table-types-type-support-scope-json/
  - /dbms-9.0/reference/sql/types/table-types-type-support-scope-json/
---

{{< dbms_since >}}

装置によって構成が異なる設定を 1 列に保存するには JSON を使います。設定を頻繁に変更する場合は LOOKUP の JSON 列と[条件付き UPDATE](/ja/dbms/sql/syntax/dml-syntax/lookup-predicate-update-syntax/)を、変更履歴を残す場合は LOG に新しい行を追加する方法を検討してください。JSON 関数が使えても、元の行を更新できるかどうかはテーブルの [DML ポリシー](/ja/dbms/sql/syntax/dml-syntax/)によって決まります。

## サポート範囲の概要 {#support-summary}

| テーブルタイプ | JSON 列の作成 | パスを指定した取得 | JSON の主キー | 備考 |
|------------|:-------------:|:---------------:|:-------:|------|
| TAG | O | O | X | JSON 列と JSON 関数をサポート。PK は非対応 |
| LOG | O | O | X | JSON 列と JSON 関数をサポート |
| LOOKUP | O | O | X | 通常の列としてサポート。JSON パスインデックスは非対応 |
| VOLATILE | X | X | X | JSON 列の作成不可 |
| TRANSACTION | O | O | X | JSON 列と JSON 関数をサポート |

## LOOKUP テーブル {#lookup-tables}

装置 ID を主キーにし、設定は JSON 列に保存します。次の例ではソウル拠点の装置を登録した後、地域が `kr` で等級が 3 以上の装置だけを取得します。空の実習用データベースで実行してください。

```sql
CREATE LOOKUP TABLE config_lookup (
    key    VARCHAR(64) PRIMARY KEY,
    site   VARCHAR(32),
    config JSON
);

INSERT INTO config_lookup VALUES (
    'device-001',
    'SEOUL',
    '{"region":"kr","level":3,"state":"ready"}'
);

SELECT key
FROM config_lookup
WHERE config->'$.region' = 'kr'
  AND JSON_EXTRACT_INTEGER(config, '$.level') >= 3;
```

結果は `device-001` です。地域は文字列として比較し、等級は数値として取り出して比較します。続いてソウル拠点の全装置を `active` に変更します。更新式には `JSON_SET`、`JSON_SET_JSON`、`JSON_REMOVE` などの関数を使用できます。

```sql
UPDATE config_lookup
SET config = JSON_SET(config, '$.state', 'active')
WHERE site = 'SEOUL';

SELECT key, config->'$.state' AS device_state
FROM config_lookup
WHERE site = 'SEOUL';
```

空の実習用データベースで順に実行すると 1 行が更新されます。`device-001` の `DEVICE_STATE` が `active` になっていることを確認してください。

次はエラーを確認する例です。JSON 列自体を主キーに指定すると、テーブルを作成できません。

```sql
-- エラー
CREATE LOOKUP TABLE invalid_lookup (
    config JSON PRIMARY KEY
);
```

## VOLATILE テーブル {#volatile-tables}

次の `CREATE` は VOLATILE に JSON 列を宣言するため拒否されます。文字列の JSON 形式を検査する `JSON_IS_VALID` は利用できます。パスを指定した取得や変更には、上の LOOKUP の例を使ってください。

```sql
CREATE VOLATILE TABLE session_data (
    session_id VARCHAR(64) PRIMARY KEY,
    payload    JSON
);
```

## JSON 関連関数のテーブルタイプ別サポート {#json-functions-by-table-type}

| 関数/演算子 | TAG | LOG | LOOKUP | VOLATILE | TRANSACTION |
|-------------|:---:|:---:|:------:|:--------:|:---:|
| `->` 演算子 | O | O | O | X | O |
| `JSON_EXTRACT*` | O | O | O | X | O |
| `JSON_TYPEOF` | O | O | O | X | O |
| `JSON_IS_VALID` | O | O | O | O | O |
| `JSON_SET` | O | O | O | X | O |
| `JSON_SET_JSON` | O | O | O | X | O |
| `JSON_REMOVE` | O | O | O | X | O |

## SQL の NULL と JSON 文書内の null {#sql-null-and-null-in-a-json-document}

Standard Edition の TRANSACTION テーブルで、JSON 列に値がない場合と JSON 値 `null` を入力した場合を区別します。[バックアップ後の元の値との照合](/ja/dbms/operations/admin/backup-restore-mount/#backup-period)と同じ構成です。実習で作成した `ZZ_J` が残っている場合は、作り直さずクエリだけを実行してください。

```sql
CREATE TRANSACTION TABLE ZZ_J (ID LONG PRIMARY KEY, J JSON);
INSERT INTO ZZ_J VALUES (1, NULL);
INSERT INTO ZZ_J VALUES (2, 'null');
INSERT INTO ZZ_J VALUES (3, '{"k":1}');
```

```sql
SELECT COUNT(*) FROM ZZ_J WHERE ID = 1 AND J IS NULL;
SELECT COUNT(*), COUNT(J) FROM ZZ_J;
```

最初の結果は 1 です。全 3 行のうち SQL の NULL である 1 番だけが `COUNT(J)` から除かれるため、2 番目の結果は 3 と 2 です。2 番の `'null'` も有効な JSON 値です。特定のパスがない場合は [JSON パスと演算子](/ja/dbms/sql/functions/operators-json/)を参照してください。

## 使用上の注意 {#usage-notes}

- JSON パス文字列は単一引用符（`'$.key'`）で囲みます。
- 数値の比較には `JSON_EXTRACT_INTEGER`、`JSON_EXTRACT_DOUBLE` などの型別の関数を使用します。
- LOOKUP テーブルでは JSON パス専用インデックスをサポートしないため、頻繁に検索する値は別の列に分離します。
