---
type: dbms
title: tagmetaimport でセンサー一覧を登録する
weight: 120
toc: true
description: センサー 3 台の設置場所と状態を CSV から取り込み、初回と再実行時の成功・失敗件数を比較します。
nextstep: tables/tag/data-input-mutation
aliases:
  - /dbms/tag-table-usage/tagmetaimport/
  - /dbms-9.0/tag-table-usage/tagmetaimport/
---

{{< dbms_since >}}

最初の測定を始める前にセンサーの一覧を登録します。正常に登録されると**センサー 3 台、測定 0 件**です。同じファイルを同じテーブルに再入力すると既存の名前と競合します。

| 段階 | 使用する対象 | 確認する結果 |
|---|---|---|
| テーブル作成 | `ch5_meta_import` | `location`、`status` の順序を確認 |
| CSV 入力 | `-t _CH5_META_IMPORT_META` | ヘッダーを除き 3 件成功 |
| 登録一覧の照会 | `ch5_meta_import METADATA` | センサーごとに 1 行、合計 3 行 |
| 属性の再設定 | METADATA の UPDATE または UPSERT | 変更対象だけを新しい値に更新 |

<a id="metadata-import-tagmetaimport-tag"></a>

## tagmetaimport によるメタデータの登録 {#register-metadata-with-tagmetaimport}

`tagmetaimport` は指定した `-t` を `machloader` にそのまま渡します。この実習では `-t _CH5_META_IMPORT_META` を明示してください。`-t ch5_meta_import` だけでは METADATA は自動選択されません。
SQL の照会や変更では `ch5_meta_import METADATA` を使います。

## 1. テーブルの準備 {#1-prepare-the-table}

既存オブジェクトのない実習用データベースで次の SQL を実行します。

```sql
CREATE TAG TABLE ch5_meta_import (
    name VARCHAR(40) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE
) METADATA (
    location VARCHAR(40),
    status VARCHAR(20)
);
```

## 2. CSV の準備 {#2-prepare-csv}

次の内容をクライアントの`ch5_metadata.csv`に保存します。

```csv
name,location,status
TEMP_001,Building-A/F1,READY
TEMP_002,Building-A/F2,STOP
TEMP_003,Building-B/F3,READY
```

ファイルにはタグ名に続いて METADATA の宣言順で値を記載します。DATA の time・value とシステム列`_ID`・`_LAST_UPDATE_TIME`は含めません。
ヘッダーがある場合は`-H`を指定します。ヘッダーが任意の列順序を自動的に対応付けるとは考えないでください。

## 3. 入力と結果の確認 {#3-import-and-verify}

{{< callout type="info" >}}
この手順の最初のコマンドは **SQL の実行画面ではなくクライアントのシェル**で実行します。テーブルを作成しただけで下のクエリを実行すると、登録一覧も 0 行です。
ツールの実行に失敗したら次の更新実習に進まないでください。
{{< /callout >}}

アドレス・アカウントを実際の実習用サーバーに合わせ、使用する 9.0 パッケージの`MACHBASE_HOME`とライブラリ環境で実行します。

```bash
tagmetaimport -s 127.0.0.1 -P 5656 -u SYS -p MANAGER \
  -t _CH5_META_IMPORT_META -d ch5_metadata.csv -H \
  -l ch5_import.log -b ch5_import.bad
```

初回実行の成功 3 件と失敗 0 件を確認し、同じ DB に接続した SQL 画面に戻ってください。次の METADATA クエリには `TEMP_001`、`TEMP_002`、`TEMP_003` の 3 行が表示されます。
まだ測定値を入力していないため、2 番目のクエリの `COUNT(*)` は 0 です。

```sql
SELECT name, location, status, _last_update_time
  FROM ch5_meta_import METADATA ORDER BY name;
SELECT COUNT(*) FROM ch5_meta_import;
```

## 4. 既存タグと再実行 {#4-existing-tags-and-reruns}

先に上の METADATA クエリで **3 行すべて**を確認してから進みます。CSV 登録を省略すると `TEMP_001` を更新できず、その後の重複キー入力で `TEMP_002` が新規作成されます。
最後に 1 行しか表示されないため、既存の登録情報が更新されたかを検証できません。

同じファイルを再入力しても既存のタグは自動更新されません。ここでは通常の METADATA INSERT を使うため、重複タグはエラー行として集計されます。
2 回目の実行は成功 0 件、失敗 3 件で、既存の属性は変わりません。終了ステータスに加えて成功件数と失敗件数、bad ファイルと log ファイルを確認します。

新しい行と不正な行が混在するファイルも、全体が 1 トランザクションだと仮定しないでください。反映済みのタグを確認し、失敗した行だけを修正して再処理します。
既存の属性は明示的な UPDATE または対応する UPSERT で変更します。

```sql
UPDATE ch5_meta_import METADATA SET status = 'DONE' WHERE name = 'TEMP_001';
INSERT INTO ch5_meta_import METADATA VALUES ('TEMP_002', 'Building-C/F2', 'READY')
ON DUPLICATE KEY UPDATE;
SELECT name, location, status FROM ch5_meta_import METADATA ORDER BY name;
```

TEMP_001 は DONE に、TEMP_002 は Building-C/F2 と READY に変わります。実際に値が変わると更新時刻が更新され、同じ値を指定し直した場合は維持されます。`tagmetaimport` による自動 UPSERT ではありません。

## 後片付けと関連ドキュメント {#cleanup-and-related-documentation}

結果の確認後、`DROP TABLE ch5_meta_import;`で今回の実習テーブルだけを削除します。CSV・ログ・bad ファイルは、再処理に不要であることを確認してから削除します。

詳細なオプションは[tagmetaimport コマンドリファレンス](/ja/dbms/reference/command-line-tools/tagmetaimport/)、SQL での登録・変更規則は[TAG メタデータ](/ja/dbms/tables/tag/tag-metadata/)を参照してください。
