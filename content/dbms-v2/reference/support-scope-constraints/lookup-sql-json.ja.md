---
type: dbms-v2
title: "LOOKUP の JSON 検索と更新"
weight: 50
toc: true
original: /ja/dbms/reference/support-scope-constraints/lookup-sql-json/
description: "マスターデータの属性を読み書きする際に、行を選択する条件と JSON パスで値を取り出す方法を区別します。"
---

{{< dbms_since >}}

温度計の識別子 `sensor_id` で行を探し、装置ごとに異なるアラーム設定を `config JSON` に保存する場合を考えます。**行を選ぶキー** と **文書内の値を探すパス** は役割が異なります。

| 確認項目 | 選択 |
|---|---|
| 温度計 TEMP-01 の設定 | 通常列の `sensor_id` を主キーに使用 |
| 設定内のアラームレベルが 3 以上 | `JSON_EXTRACT_INTEGER(config, '$.level') >= 3` で数値比較 |
| 同じアラームレベルの装置を頻繁に検索 | レベルを別の数値列に分け、[通常のインデックス](/ja/dbms-v2/tables/lookup/json-column-query/#lookup-json-design-criteria)を検討 |
| 複数の設定変更をまとめて取り消したい | [TRANSACTION テーブル](/ja/dbms-v2/reference/support-scope-constraints/rdb/)を検討 |

[LOOKUP JSON の実習](/ja/dbms-v2/tables/lookup/json-column-query/)では `TEMP-01` のレベルは 3、上限は 90.0 です。文書から値を取り出せても、パス自体を主キーやパス別インデックスとして指定することはできません。

## サポート状況 {#feature-support}

| 機能 | サポート | 備考 |
|------|:---:|------|
| **基本 CRUD** | | |
| INSERT | O | 通常の INSERT を使用 |
| SELECT | O | 主キー（PK）条件と一般の検索条件の両方を使用可能 |
| UPDATE（PK 条件） | O | 主キーで対象行を直接検索 |
| DELETE（PK 条件） | O | 主キーで対象行を直接検索 |
| UPDATE（一般の検索条件） | O | 8.7 以降。条件に合う主キーを集めて対象行をすべて更新 |
| DELETE（一般の検索条件） | O | 8.7 以降。条件に合う主キーを集めて対象行をすべて削除 |
| **JSON 機能** | | |
| JSON 型列 | O | 通常の列として作成、保存、参照、更新が可能 |
| JSON path query (`$.key`) | O | `->`、`JSON_EXTRACT_*`、`JSON_TYPEOF`、`JSON_IS_VALID` を使用可能 |
| JSON PK | X | JSON 列は主キーとして宣言不可 |
| JSON path index | X | 個別の JSON パスインデックスは非対応 |
| **その他** | | |
| 明示的トランザクション（`BEGIN`/`COMMIT`/`ROLLBACK`） | X | DML は文ごとに反映され、複数の文をまとめてロールバックすることは不可 |
| Prepared Statement | O | 主キー条件と一般の検索条件でパラメーターバインドをサポート |
| Append API | △ | SDK の LOOKUP 対応と[キー重複時の設定](/ja/dbms-v2/tables/lookup/data-input-mutation/#duplicate-key-handling)に従う |


## パスがない場合と値が空の場合 {#missing-path-or-empty-value}

同じ装置の設定にアラームレベルが見当たらない場合は、先に `config IS NULL` を確認します。文書があれば、`JSON_TYPEOF(config, '$.level')` の結果で次の状態を区別してください。

| 設定 | 解釈 | 確認結果 |
|---|---|---|
| SQL NULL | 設定文書自体がない | `config IS NULL` が真 |
| `{"unit":"celsius"}` | 文書に level パスがない | 文字列 `None` |
| `{"level":null}` | パスは存在し、値は JSON null | 文字列 `Null` |

実際のレベルに 0 を設定した場合は数値 0 を読み取れます。欠けた設定に既定値を補う前に、[JSON パスと演算子](/ja/dbms-v2/sql/functions/operators-json/)の戻り値の規則を確認してください。

<a id="checks-before-changing-values-ref"></a>

## 値を変更する前の確認 {#checks-before-changing-values}

`UPDATE` には `WHERE` が必要です。`DELETE` で `WHERE` を省略すると全行が削除されます。一般条件は複数の装置に一致する場合があります。[同じ条件で件数を確認](/ja/dbms-v2/tables/lookup/predicate-update-delete/)してから変更し、対象キーと変更後の値を再照会してください。構文は [DML](/ja/dbms-v2/sql/syntax/dml-syntax/) を参照してください。
