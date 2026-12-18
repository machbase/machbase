---
type: dbms-v2
toc: true
title: ロボットカメラの記録の先頭バイトを確認する
weight: 190
description: 画像配列をアプリケーションに渡す前に、先頭レコードのデータ長と形式を確認します。
nextstep: cookbook/array-export
---

{{< dbms_since "v9.0.0" >}} Standard

## 入力データと実行条件 {#inputs-and-prerequisites}

[frame.mcap の ZIP](/assets/dbms-9.0/dfq/frame.zip) をサーバーの `/tmp/` に展開し、`/frame` トピックの `data` フィールドを選びます。

## SQL の実行 {#run-the-sql}

[この例の SQL](/assets/dbms-v2/cookbook/mcap-image.sql)

```sql
SELECT LENGTH(d) AS bytes, TO_HEX(d) AS first_frame
FROM READ('/tmp/frame.mcap', 'format=mcap', 'topic=/frame',
          'project.d=data', 'type.d=VARBINARY')
LIMIT 1;
```

## 結果の解釈 {#reading-the-result}

| 元のバイト数 | 16 進表記 |
|---:|---|
| 4 | FFD8FFE0 |

先頭レコードには JPEG のシグネチャで始まる **4 バイトのサンプル**が入っています。これだけでは完全な画像として開けません。カメラの画像全体を取り出すには、詳細実習の `robot.mcap` を使ってください。

## 自分のデータに適用するには {#apply-this-to-your-data}

TO_HEX は目視で比較するための表現です。画像をファイルに保存する場合は、BINARY または VARBINARY で取得したバイト列をそのまま書き込みます。

[実際の JPEG と PNG の抽出](/ja/dbms-v2/files/read/formats/mcap/#mcap-images)
