---
type: dbms-v2
toc: true
title: CSV の空文字列と未収集のデータを区別する
weight: 170
description: 空欄が本当に空の文字列なのか、センサーが送らなかった欠損値なのかで件数が変わります。
nextstep: cookbook/remote-files
---

{{< dbms_since "v9.0.0" >}} Standard

## 入力データと実行条件 {#inputs-and-prerequisites}

サーバーの `/srv/dfq/` に [empty.csv](/assets/dbms-9.0/dfq/validation/empty.csv) を置きます。空欄を含む 2 行の入力は `1,` と `2,""` です。最後の行の LABEL は abc です。

## SQL の実行 {#run-the-sql}

[この例の SQL](/assets/dbms-v2/cookbook/null-count.sql)

```sql
SELECT COUNT(*) AS n, COUNT(label) AS labels
FROM READ('/srv/dfq/empty.csv', 'format=csv', 'header=true');
SELECT COUNT(*) AS n, COUNT(label) AS labels
FROM READ('/srv/dfq/empty.csv', 'format=csv', 'header=true',
          'null_values=""', 'allow_quoted_nulls=true');
```

## 結果の解釈 {#reading-the-result}

| 読み取り方 | 総行数 | COUNT(label) |
|---|---:|---:|
| 既定の読み取り | 3 | 3 |
| 引用符付きの空欄も NULL として扱う | 3 | 1 |

`COUNT(*)` はどちらも 3 行を数えます。引用符の有無にかかわらず空欄を NULL に変換すると、列の集計に残るのは abc だけです。下の操作例では数値 0 と文字の 0 も比較するため、4 行を使います。

{{< v2-lab "nulls" "数値 0、空文字列、NULL の比較" "" >}}

## 自分のデータに適用するには {#apply-this-to-your-data}

新しい TRANSACTION テーブルと従来の保存形式の違いを確認します。LOG では空文字列をそのまま保持できないため、業務規則に従って代替値を選ぶか行を修正してください。

[空の値を保持できるテーブルと変換方法](/ja/dbms-v2/files/read/formats/csv/#empty-load)
