---
type: dbms
title: LATEST ON でキーごとの最新の観測を取得する
weight: 82
toc: true
description: センサーごとの最新の観測時刻とその行の測定値を一度に取得します。最新値と最大値は一致するとは限りません。
aliases:
  - /dbms/reference/sql/syntax/latest-on-syntax/
  - /dbms-9.0/reference/sql/syntax/latest-on-syntax/
---

{{< dbms_since "v9.0.0" >}}

Standard Edition で入力を時刻順に比較し、グループごとの最新行を取得します。例えば温度が 30 から 20 に下がったなら、最新値は 20、最大値は 30 です。キーにタグ名を指定すると、装置ごとの最新状態が 1 行ずつ返ります。

{{< dbms-path "最新の観測を選ぶ" "WHERE で候補を絞る" "PARTITION BY でグループ分け" "LATEST ON で最新時刻を選択" "同順位を解消" "ORDER BY で表示" >}}

BNF の `ε` は省略を表します。

## BNF {#bnf}

{{< sql_syntax name="latest" >}}

```bnf
<latest_opt> ::= ε | "LATEST" "ON" <column> "PARTITION" "BY"
                    <column_list> <tie_opt>
<column_list> ::= <column> | <column_list> "," <column>
<tie_opt> ::= ε | "TIE" "ERROR"
            | "TIE" "FIRST" "BY" <tie_keys>
            | "TIE" "LAST" "BY" <tie_keys>
<tie_keys> ::= <column> | "(" <column_list> ")"
```

`WHERE` の後、`SAMPLE BY` と `GROUP BY` の前に指定します。`LATEST ON` の DATETIME 列は入力に指定した時間軸と同じである必要があります。`WHERE` の条件を満たす行が 1 件もないキーは結果に出ません。最後の `ORDER BY` は選択済みの行の表示順だけを変えます。

| 質問 | 条件を置く場所 |
|---|---|
| アラームが出た行のうち最新の記録は？ | `LATEST ON` より前の `WHERE` でアラーム条件を適用 |
| 最新の記録がアラーム状態だった装置は？ | 内側の SELECT で最新行を選択し、外側の `WHERE` で状態を確認 |

複合キーで VARCHAR が末尾にない場合、同じグループを最新の 1 行に絞れないことがあります。確認済みの数値キーと末尾の VARCHAR の順序、境界の例は[LATEST ON](/ja/dbms/query/latest/)を参照してください。

同時刻の代表を決められない場合は `ERR-02391` が発生します。`TIE ERROR` で検出するか、`TIE FIRST BY` または `TIE LAST BY` で NULL
を含まない一意な順序キーを指定します。連番も重複する場合は ID を追加します。
[同順位の解消方法](/ja/dbms/troubleshooting/tie-conflict/#tie-policies)

## 実行例 {#runnable-examples}

[共通の実習準備](/ja/dbms/query/#exercise-setup)を済ませてから実行します。

```sql
SELECT NAME,VALUE FROM TS13_STATUS  LATEST ON TIME PARTITION BY NAME ORDER BY NAME;
```

実習結果は `alpha` が 5、`beta` が 42、`gamma` が 18 です。[検索期間を変えた場合](/ja/dbms/query/latest/#example-2)と[最新時刻の候補が複数ある場合](/ja/dbms/query/latest/#example-9)を比較してください。
