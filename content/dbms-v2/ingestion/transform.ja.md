---
type: dbms-v2
toc: true
title: INSERT SELECT で必要な行だけを保存する
weight: 40
description: 入力元と格納先で列名が異なる場合や一部の行だけを取り込む場合は、SELECT で先に結果を確認します。
---

{{< dbms_since "v9.0.0" >}} Standard

## 入力元と格納先の列名が異なる例 {#map-a-source-column-to-a-different-name}

[最初の CSV](/ja/dbms-v2/getting-started/first-file/) から ID と測定値 `v` だけを読み、値が 30 以上の行を `V2_ALERT` に挿入します。入力元の `v` に SELECT で格納先の列名 `reading` を別名として付けます。

```sql
CREATE TRANSACTION TABLE V2_ALERT (
    id LONG PRIMARY KEY, reading LONG
);

VALIDATE INSERT INTO V2_ALERT BY NAME
SELECT v AS reading, id
FROM READ('/srv/dfq/sensor.csv',
          'format=csv', 'header=true',
          'type.id=LONG', 'type.v=LONG')
WHERE v >= 30;
```

3 行が格納先の検査に進みます。フィルターで除かれた 2 行は格納先のエラーにはなりません。実際の取込前に `TARGET_REJECTED` と `READ_REJECTED` を確認します。

```sql
INSERT INTO V2_ALERT BY NAME
SELECT v AS reading, id
FROM READ('/srv/dfq/sensor.csv',
          'format=csv', 'header=true',
          'type.id=LONG', 'type.v=LONG')
WHERE v >= 30;

SELECT COUNT(*), SUM(reading) FROM V2_ALERT;
```

結果は **3 件、合計 120** です。入力は reading、id の順ですが、名前が対応するため格納先の id、reading に正しく入ります。同じファイルを再度取り込むと、既存の主キーと競合します。

## クリーンアップ {#clean-up}

```sql
DROP TABLE V2_ALERT;
```

[BY NAME の例](/ja/dbms-v2/sql/syntax/validate/#mapping) · [主キーの競合処理](/ja/dbms-v2/ingestion/retry/)
