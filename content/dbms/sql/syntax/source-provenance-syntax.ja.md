---
type: dbms
title: TIMESTAMP・WITH SOURCE・WITH PROVENANCE
weight: 85
toc: true
description: 選ばれた実測値と、補間や補完に使った元の観測をたどります。値が元から NULL だった場合と観測が見つからない場合を区別します。
aliases:
  - /dbms/reference/sql/syntax/source-provenance-syntax/
  - /dbms-9.0/reference/sql/syntax/source-provenance-syntax/
---

{{< dbms_since "v9.0.0" >}}

Standard Edition では入力の時間軸と元の行の識別子を宣言し、最終結果に出典情報を含めます。BNF の `ε` は省略を示します。

| 構文 | 記述する位置 | 役割 |
|---|---|---|
| `TIMESTAMP(ts)` | 入力または入力の別名の後 | 比較に使う DATETIME の時間軸を選択 |
| `WITH SOURCE(ID(...))` | その入力の時間軸の後 | 元の行と時計の情報を指定 |
| `WITH PROVENANCE AS P` | 最終 ORDER BY と LIMIT の前 | 追跡情報を JSON 結果列 P に表示 |

## BNF {#bnf}

{{< sql_syntax name="source" >}}

{{< sql_syntax name="provenance" >}}

```bnf
<annotated_source> ::= <source> <alias_opt> <timestamp_opt> <source_opt>
<alias_opt> ::= ε | <alias> | "AS" <alias>
<timestamp_opt> ::= ε | "TIMESTAMP" "(" <column> ")"
<source_opt> ::= ε | "WITH" "SOURCE" "(" <source_items> ")"
<source_items> ::= <source_item> | <source_items> "," <source_item>
<source_item> ::= "ID" "(" <expression_list> ")"
                | "CLOCK_DOMAIN" "(" <expression> ")"
                | "CLOCK_SESSION" "(" <expression> ")"
                | "ORIGINAL_TIME" "(" <expression> ")"
                | "RECEIVED_TIME" "(" <expression> ")"
                | "CLOCK_VERSION" "(" <expression> ")"
                | "CLOCK_ERROR" "(" <expression> ")"
<expression_list> ::= <expression> | <expression_list> "," <expression>
<provenance_opt> ::= ε | "WITH" "PROVENANCE" <alias_clause_opt>
<alias_clause_opt> ::= ε | "AS" <alias>
```

## 宣言する項目 {#declared-items}

| 項目 | 型と規則 |
|---|---|
| TIMESTAMP | 比較する DATETIME 列。TAG で省略すると BASETIME |
| ID | 元の行を識別する、NULL を含まない単一の値または値の組み合わせ |
| CLOCK_DOMAIN | 時計の名前を表す文字列。新規の入力元では既定値は utc |
| CLOCK_SESSION | UTC 以外の時計に必要なセッション識別子。NULL は不可 |
| ORIGINAL_TIME と RECEIVED_TIME | 元の時刻と受信時刻の DATETIME。未指定は NULL |
| CLOCK_VERSION | 外部の時刻補正バージョンを示すスカラー |
| CLOCK_ERROR | 0 以上の整数で表すナノ秒数。省略または NULL は unknown |

SOURCE には、その入力が公開する列と許可されたスカラー式を使います。ID には集約、ウィンドウ、サブクエリ、ARRAY、JSON、VECTOR を使えません。異なる元の行に同じ ID を与えないでください。domain/session が異なれば結合エラーです。CLOCK_ERROR は許容差に自動加算されません。domain を指定するだけでは時刻は変換されません。派生 SAMPLE はクロックを継承しますが、実測のないバケットは unknown のままになる場合があります。

WITH PROVENANCE は SUBSAMPLE の後、最終 ORDER BY/LIMIT の前に記述します。追加する
JSON 列の既定名は `_provenance` で、既存の列名と重複するとエラーです。データの行数と値は変わりません。sources と columns の ordinal は 1 から、JSON 配列の添字は 0 から始まります。時刻、期間、delta は、正確な 10 進ナノ秒文字列です。`delta_ns` は選択時刻−基準時刻です。
selected、left、right、status、observed、reason で実測 NULL、未一致、補間の両端、補完を区別します。

### UNION ALL と出典追跡 {#union-provenance}

各 SELECT に `WITH PROVENANCE` を付けて `UNION ALL` で結合すると、サブクエリや VIEW 内でも `ERR-02010`（`E_PROVENANCE_UNION_ALL`）になります。
出典が必要なら個別に実行します。片側だけに指定すると JSON 列が増えて列数が一致しない場合があります。

## 実行例 {#runnable-examples}

[共通の実習準備](/ja/dbms/query/#exercise-setup)を済ませてから実行します。

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
ASOF JOIN TS13_MOTOR m WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
ON e.NAME=m.NAME TOLERANCE 5s WHERE e.ID=2
WITH PROVENANCE AS P;
```

結果にはイベント ID 2、測定値 324、出典列 `P` が表示されます。アラームは 21 秒、観測は 18 秒なので `delta_ns` は `-3000000000` です。許容差が 5 秒のため、この観測は候補に含まれます。[JSON 全体と各フィールドの意味](/ja/dbms/query/provenance/)も確認してください。
