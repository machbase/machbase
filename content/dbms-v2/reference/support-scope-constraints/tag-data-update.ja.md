---
type: dbms-v2
title: "TAG 測定値の訂正条件"
weight: 40
toc: true
original: /ja/dbms/reference/support-scope-constraints/tag-data-update/
description: "特定の時刻の値を訂正する前に、対象行と影響を受ける集計区間を確認します。"
---

[TAG 訂正の実習](/ja/dbms-v2/tables/tag/tag-data-update-correction/)で変更前後の元データの値を比較してください。メタデータにある装置の属性を直すには [TAG メタデータ](/ja/dbms-v2/tables/tag/tag-metadata/)の手順を使います。

{{< dbms_since "v8.7.0" >}}

たとえば温度計 `TEMP-01` の 12 時 30 分の値を 99.0 から 25.0 に訂正するには、まず時間軸 TAG テーブルか、変更する列が測定データかを確認します。

| 変更対象 | 使用する方法 |
|---|---|
| 特定時刻の測定値 | `UPDATE table_name SET ... WHERE ...` にタグ条件と時刻条件を両方指定 |
| 温度計の設置場所 | `UPDATE ... METADATA` でタグの属性を修正 |
| 記録済みのタグ名や測定時刻 | 測定値 UPDATE の SET 対象外。[元データの保全と訂正方法](/ja/dbms-v2/tables/tag/tag-data-update-correction/#design-correction-tag)を確認 |
| すでに計算した分平均 | 元データ訂正後に [ROLLUP を再構築できるか](/ja/dbms-v2/reference/support-scope-constraints/rollup/)確認 |

{{< dbms_since "v8.7.0" >}} Standard Edition でユーザーが作成した時間軸 TAG テーブルが対象です。
Cluster Edition での TAG データの UPDATE と、TAG 内部の格納テーブルへの直接 UPDATE は非対応です。

## WHERE 条件別のサポート状況 {#where-predicate-support}

以下の O は **組み合わせの一部としてその条件を使える** ことを表します。`name = 'tag-01'` だけでは時刻条件がなく、`time = t1` だけではタグ条件がないため、どちらも失敗します。タグ選択条件 1 つと BASETIME 条件 1 つ以上を `AND` で結びます。

| WHERE 条件 | サポート | 備考 |
|-----------|:---:|------|
| `name = 'tag-01'` | O | 単一タグを選択 |
| `name = ?`, `name = :tag_name` | O | 位置指定/名前付きバインドで単一タグを選択 |
| `? = name`, `:tag_name = name` | O | 左右を逆にした等値条件もサポート。列を左辺に置く形式を推奨 |
| `name IN ('tag-01', 'tag-02')` | O | リテラル/バインド値のリストをサポート。サブクエリの `IN` は非対応 |
| `name LIKE 'tag-%'` | O | パターンに一致するタグを対象に展開 |
| `time = t1` | O | BASETIME 列の等値条件 |
| `time = ?`, `time = :base_time` | O | 位置指定/名前付きバインドで基準時刻を指定 |
| `? = time`, `:base_time = time` | O | 左右を逆にした等値条件をサポート |
| `time BETWEEN t1 AND t2` | O | 両端を含む |
| `time >= t1 AND time < t2` | O | `>`、`>=`、`<`、`<=` の組み合わせをサポート |
| `time >= ? AND time < ?` | O | 範囲の境界値にもバインドマーカーを使用可能 |
| 片側のみの時刻条件 | O | 例として `time >= t1` |
| データ列の述語 | O | 例として `value > 100` をタグ・時刻条件と併用 |
| 条件のない UPDATE | X | TAG データ全体の UPDATE は不可 |
| タグ選択のない時刻条件のみ | X | 対象タグの指定が必要 |
| 時刻条件のないタグ条件のみ | X | BASETIME 範囲の指定が必要 |
| `OR` 条件 | X | TAG データ UPDATE 条件では不可 |
| サブクエリ/集約式 | X | UPDATE 対象の決定条件には使用不可 |
| タグ/軸列を関数・演算式で囲む式 | X | タグ選択と BASETIME 条件では該当列を直接指定する必要がある |

たとえば `name = 'TEMP-01' AND time >= t1 AND time < t2` の `t1` と `t2` は実際の開始・終了時刻に置き換えます。この方法なら次の区間と境界が重なりません。同じ時刻に複数行があるとすべて対象になる可能性があるので、変更前に対象の件数と値を確認してください。

パラメーターは条件の値だけを置き換えます。同じプリペアドステートメントを再実行すると、新しくバインドした値で行を選びます。一致する行がない場合はエラーにならず、影響行数 0 を返します。

## SET 対象列別のサポート状況 {#set-target-support}

| SET 対象 | サポート | 備考 |
|---------|:---:|------|
| データ列 | O | `value` や補助列などのユーザーデータ列 |
| `SUMMARIZED` データ列 | O | 元の TAG データを更新 |
| 複数のデータ列 | O | 同じ UPDATE 文でまとめて指定可能 |
| `name` (PRIMARY KEY) | X | タグ名は変更不可 |
| `time` (BASETIME) | X | 時間軸列は変更不可 |
| メタデータ列 | X | `UPDATE table_name METADATA SET ...` を使用 |
| 隠し/システム列 | X | 内部列は UPDATE 対象外 |

SET 式には、定数、バインド変数、既存行の列を参照しない算術式・関数・`CASE` 式・文字列連結、列制約が許容する場合は NULL 値を使用できます。SET の右辺で既存行の列を参照することはできず、サブクエリと集約式も使用できません。


`SET value = 25.0` は指定できますが、`SET value = value + 1` は既存行の値を読み取るため拒否されます。既存値を使って補正値を計算する場合は、対象行と値を先に確認してから計算結果を渡してください。

## 変更結果の確認 {#verify-the-change}

1. [事前照会と修正](/ja/dbms-v2/tables/tag/tag-data-update-correction/)で同じ条件を使って元データを確認します。入力直後に 0 件なら、すぐに再投入したり対象を広げたりせず、同じ照会でもう一度確認します。
2. 元データを保存する必要がある場合は、補正値と補正の有無を別の列に用意します。無効な測定を示す NULL と正常な測定値 0 を区別してください。
3. 変更した区間を読み直し、保存済みの集計と比較します。複数のタグの処理中に失敗した場合は、変更済みの値と残りの対象を区別してから再試行します。

<a id="related-syntax-and-diagnostics-ref"></a>

## 関連する構文と診断 {#related-syntax-and-diagnostics}

構文とパラメーターの情報は [TAG data UPDATE](/ja/dbms-v2/sql/syntax/dml-syntax/tag-data-update-syntax/#tag-data-update-predicate-bind)、各 SDK の名前・位置指定のバインドは [Named Bind Parameter](/ja/dbms-v2/sql/syntax/named-bind-parameter-syntax/)、診断は [TAG の制約とトラブルシューティング](/ja/dbms-v2/tables/tag/constraints-errors-troubleshooting/)を参照してください。
