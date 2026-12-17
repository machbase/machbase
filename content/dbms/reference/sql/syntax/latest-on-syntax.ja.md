---
type: docs
title: 'LATEST ON'
weight: 82
toc: true
aliases:
  - /dbms-9.0/reference/sql/syntax/latest-on-syntax/
---

{{< dbms_since "v9.0.0" >}}

Standard Editionで使用します。BNFのεは省略を表します。expression、column、alias、
sourceは、それぞれSELECTの式、列、別名、テーブルまたは派生クエリです。
型、値の範囲、組み合わせの制約は、BNFに続く説明も確認してください。

## BNF

```bnf
<latest_opt> ::= ε | "LATEST" "ON" <column> "PARTITION" "BY"
                    <column_list> <tie_opt>
<column_list> ::= <column> | <column_list> "," <column>
<tie_opt> ::= ε | "TIE" "ERROR"
            | "TIE" "FIRST" "BY" <tie_keys>
            | "TIE" "LAST" "BY" <tie_keys>
<tie_keys> ::= <column> | "(" <column_list> ")"
```

WHEREの後、SAMPLE BYとGROUP BYの前に記述します。LATESTに指定する列は、入力で指定した
DATETIME時間軸と一致する必要があります。WHEREを満たす入力から、キーごとに最新の1行を
返します。入力のないキーは出力しません。最新時刻が同じ候補の既定処理はERRORです。
NULLを含まず候補を一意に区別するBYキーを指定すると、FIRST/LASTで選択できます。
最後のORDER BYは出力順序を指定します。

複合キーでVARCHARが末尾以外にある構成では、同じグループを最新の1行に絞れない場合が
あります。検証済みの「数値キー、最後にVARCHAR」の構成と境界条件の例は、
[14.2 LATEST ON](../../../../time-series-sql/latest/)を参照してください。

同時刻の代表を決められない場合は `ERR-02391` が発生します。`TIE ERROR` で検出するか、`TIE FIRST BY` または `TIE LAST BY` で NULL
を含まない一意な順序キーを指定します。連番も重複する場合は ID を追加します。
[同順位の解消方法](../../../../troubleshooting/tie-conflict/#tie-policies)

## 実行例

[共通の実習準備](../../../../time-series-sql/#실습-준비)を済ませてから実行します。

```sql
SELECT NAME,VALUE FROM TS13_STATUS  LATEST ON TIME PARTITION BY NAME ORDER BY NAME;
```
