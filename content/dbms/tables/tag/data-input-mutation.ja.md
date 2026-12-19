---
type: dbms
title: TAG の測定値を入力して確認する
weight: 40
toc: true
description: 温度を 2 回、厚さを 2 地点で測った値を入力し、登録タグ数とデータ行数を区別します。
nextstep: tables/tag/query-analysis
aliases:
  - /dbms/tag-table-usage/data-input-mutation/
  - /dbms-9.0/tag-table-usage/data-input-mutation/
---

{{< dbms_since >}}

温度計 1 台と配管検査 1 回についてそれぞれ 2 行ずつ入力します。タグを事前登録せずに最初の測定値を送り、データが増えたときに同じ名前がどのように表示されるかを確認してください。
継続的なセンサー信号やファイルの一括ロードは[入力方法の選択](/ja/dbms/ingestion/)も参照してください。

<a id="original-85-inserting-data"></a>

## SQL INSERT {#sql-insert}

この例では時間軸と距離軸の TAG をそれぞれ作成し、データを確認してから削除します。実習名が既存のテーブルと重複しないことを先に確認します。時間軸の名前はセンサーを、距離軸の名前は検査対象と検査回を識別します。

```sql
CREATE TAG TABLE ch5_input_time (
    name  VARCHAR(32) PRIMARY KEY,
    time  DATETIME BASETIME,
    value DOUBLE
);

INSERT INTO ch5_input_time
VALUES ('TEMP_001', TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'), 25.5);
INSERT INTO ch5_input_time
VALUES ('TEMP_001', TO_DATE('2026-01-01 10:01:00', 'YYYY-MM-DD HH24:MI:SS'), 25.7);

CREATE TAG TABLE ch5_input_distance (
    name     VARCHAR(32) PRIMARY KEY,
    distance DOUBLE BASEDISTANCE,
    value    DOUBLE,
    quality  INTEGER
);

INSERT INTO ch5_input_distance VALUES ('PIPE_A', 0.0, 10.1, 100);
INSERT INTO ch5_input_distance VALUES ('PIPE_A', 500.5, 11.2, 100);

EXEC TABLE_FLUSH(ch5_input_time);
EXEC TABLE_FLUSH(ch5_input_distance);

SELECT name, time, value FROM ch5_input_time ORDER BY time;
SELECT name, distance, value, quality
  FROM ch5_input_distance
 ORDER BY distance;

SELECT COUNT(*) FROM ch5_input_time;
SELECT COUNT(*) FROM ch5_input_distance;

DROP TABLE ch5_input_distance;
DROP TABLE ch5_input_time;
```

| テーブル | 名前 | 軸と値 | `COUNT(*)` |
|---|---|---|---|
| `ch5_input_time` | `TEMP_001` | 10 時 00 分に 25.5、10 時 01 分に 25.7 | 2 |
| `ch5_input_distance` | `PIPE_A` | 距離 0.0 で 10.1、距離 500.5 で 11.2、どちらも品質 100 | 2 |

両テーブルとも最初の DATA 入力で名前が 1 回自動登録されます。同じ名前の 2 番目の測定値も履歴に残ります。再送を見分けるには[重複チェック期間](/ja/dbms/tables/tag/operations-lifecycle/#original-85-duplication-removal)と収集時刻を確認してください。

この実習の `TABLE_FLUSH` は保留中の入力バッファを処理するコマンドです。トランザクションはコミットせず、すべてのクエリで結果が見えるタイミングも保証しません。
行ごとに実行しないでください。[入力と照会のタイミング](/ja/dbms/architecture/visibility/)と [TABLE_FLUSH の引数](/ja/dbms/sql/syntax/execute-procedure-syntax/#table-flush)を参照してください。

## メタデータとともに入力 {#ingest-with-metadata}

ユーザーメタデータのある TAG でも、DATA だけを入力して新しいタグを自動登録できます。位置・単位などを先に指定する必要がある場合は、`INSERT ... METADATA`で登録してから DATA を入力します。
データとメタデータを一緒に渡す構文もサポートされています。通常の DATA 入力のたびに登録済み属性が更新されるとは限りません。システム管理列は入力一覧に含めないでください。

メタデータ値の登録・更新・削除は[TAG メタデータ](/ja/dbms/tables/tag/tag-metadata/)を参照してください。

## 入力経路の選択 {#choose-an-input-path}

| パス | 適している場合 | 確認事項 |
| --- | --- | --- |
| SQL `INSERT` | 機能確認、低頻度の入力 | 文ごとの解析・往復コスト |
| SDK Append | 継続的な高スループット入力 | バッチサイズ、フラッシュ、エラー処理 |
| `csvimport` / `machloader` | クライアントファイルの一括ロード | 列順序、日付形式、bad ファイル |
| `LOAD DATA INFILE` | サーバーからアクセスできるファイル | サーバー上のパス・権限、エラーポリシー |

SDK ごとの接続と Append の例は[開発ツール連携](/ja/dbms/connect/)、ファイル形式とコマンドは [データの入力・ロード・エクスポート](/ja/dbms/connect/data-input-load-export/)を参照してください。

## データの訂正 {#correct-data}

TAG data UPDATE は Standard Edition で、タグの選択条件と BASETIME の範囲をともに指定して実行します。タグ名、軸、メタデータ列は通常の data UPDATE の対象にしません。
訂正後も計算済みの ROLLUP は自動変更されないため、ROLLUP がある場合は対象範囲を明示的に再構築します。手順は[ROLLUP_REBUILD](/ja/dbms/tables/rollup/rollup-rebuild/)を参照してください。

成功応答・失敗行数と再試行ポリシーは、選択した入力 API で確認します。SQL の NULL、SDK の NULL 表現、数値の 0 を区別し、同じ観測を再送する場合の重複ポリシーも定めます。
数値 ARRAY・スパース入力には[ARRAY Append の例](/ja/dbms/connect/data-input-load-export/array-append/)を使用します。

詳しい手順は[TAG データの訂正](/ja/dbms/tables/tag/tag-data-update-correction/)を参照してください。
