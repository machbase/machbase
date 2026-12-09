---
type: docs
title: 'TIMESTAMP / WITH SOURCE / WITH PROVENANCE'
weight: 85
toc: true
aliases:
  - /dbms-8.9/reference/sql/syntax/source-provenance-syntax/
---

{{< dbms_since "v8.9.0" >}}

Standard Editionで使用します。BNFのεは省略を表します。expression、column、alias、
sourceは、それぞれSELECTの式、列、別名、テーブルまたは派生クエリです。
型、値の範囲、組み合わせの制約は、BNFに続く説明も確認してください。

## BNF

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

## 宣言する項目

| 項目 | 型と規則 |
|---|---|
| TIMESTAMP | 比較するDATETIME列。TAGで省略するとBASETIME |
| ID | 元の観測行を識別する、安定した非NULLのスカラータプル |
| CLOCK_DOMAIN | クロック名の文字列。新しい入力の既定値はutc |
| CLOCK_SESSION | 非UTCの実行セッション。非UTCでは必須で、NULLは不可 |
| ORIGINAL_TIMEとRECEIVED_TIME | 元の時刻と受信時刻のDATETIME。未指定はNULL |
| CLOCK_VERSION | 外部の時刻補正バージョンを示すスカラー |
| CLOCK_ERROR | 0以上の整数ナノ秒。省略とNULLはunknown |

SOURCEには、その入力が公開する列と許可されたスカラー式を使います。IDには集約、
ウィンドウ、サブクエリ、ARRAY、JSON、VECTORを使えません。異なる元の行に同じIDを
与えないでください。domain/sessionが異なれば結合エラーです。CLOCK_ERRORは許容差に
自動加算されません。domainを指定するだけでは時刻は変換されません。派生SAMPLEは
クロックを継承しますが、実測のないバケットはunknownのままになる場合があります。

WITH PROVENANCEはSUBSAMPLEの後、最終ORDER BY/LIMITの前に記述します。追加する
JSON列の既定名は`_provenance`で、既存の列名と重複するとエラーです。データの行数と
値は変わりません。sourcesとcolumnsのordinalは1から、JSON配列の添字は0から始まります。
時刻、期間、deltaは、正確な10進ナノ秒文字列です。`delta_ns`は選択時刻−基準時刻です。
selected、left、right、status、observed、reasonで実測NULL、未一致、補間の両端、
補完を区別します。

## 実行例

[共通の実習準備](../../../../time-series-sql/#실습-준비)を済ませてから実行します。

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
ASOF JOIN TS13_MOTOR m WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
ON e.NAME=m.NAME TOLERANCE 5s WHERE e.ID=2
WITH PROVENANCE AS P;
```

[13.9のJSONの読み方とREADの出所](../../../../time-series-sql/provenance/)を参照してください。
