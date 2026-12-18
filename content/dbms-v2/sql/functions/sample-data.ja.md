---
type: dbms-v2
toc: true
title: 関数の共通サンプルデータ
weight: 1
description: 測定値 10、20、20、50、NULL の 5 件で、件数、合計、順位の違いを比較します。
---

{{< dbms_since "v9.0.0" >}} Standard

## 5 件の測定値で始める {#start-with-five-readings}

空の実習用データベースで[準備用 SQL](/assets/dbms-v2/functions/setup.sql)を一度だけ実行します。`V2_FN` がすでにある場合は既存のテーブルを削除せず、別の名前を選んで例のテーブル参照も変更してください。

```sql
CREATE TRANSACTION TABLE V2_FN (
    id INTEGER PRIMARY KEY, v DOUBLE, label VARCHAR(12)
);
INSERT INTO V2_FN VALUES (1, 10, 'A');
INSERT INTO V2_FN VALUES (2, 20, 'B');
INSERT INTO V2_FN VALUES (3, 20, 'C');
INSERT INTO V2_FN VALUES (4, 50, 'D');
INSERT INTO V2_FN VALUES (5, NULL, 'E');
```

## 期待する結果と照合する {#compare-with-the-expected-results}

| 確認する項目 | 結果 | 理由 |
|---|---|---|
| [COUNT](/ja/dbms-v2/sql/functions/count/) | 全 5 行、値があるのは 4 件 | 測定値が NULL の行は 1 件 |
| [AVG](/ja/dbms-v2/sql/functions/avg/) | 25 | 有効な 4 件の合計 100 を 4 で割る |
| [ARG_MAX](/ja/dbms-v2/sql/functions/arg-max/) | ID 4 | 最大値 50 に対応する行 |
| [LAST](/ja/dbms-v2/sql/functions/last/) | NULL | ID 5 の値は NULL |
| [LAST_NOT_NULL](/ja/dbms-v2/sql/functions/last-not-null/) | 50 | 値がある最後の行は ID 4 |
| [RANK](/ja/dbms-v2/sql/functions/rank/) | 1, 2, 2, 4, 5 | 値が 20 の 2 行が同率 2 位 |
| [DENSE_RANK](/ja/dbms-v2/sql/functions/dense-rank/) | 1, 2, 2, 3, 4 | 同順位の次の番号を飛ばさない |

結果の型は入力式とバージョンによって異なります。各関数ページの短い例には、その式で得られる結果型を示しています。近似値や浮動小数点数の末尾は表示精度によって変わることがあります。

複数の関数の最初の例で同じテーブルを使います。`V2_FN` を準備した後は `setup.sql` を再実行する必要はありません。`SELECT COUNT(*), COUNT(v), SUM(v) FROM V2_FN;` でまとめて確認できます。結果は 5、4、100 です。

## 参考例で使う追加の入力データ {#additional-data-for-the-reference-examples}

最初の例に `FROM` がなければ準備は不要です。`V2_FN` を読む例には上の 5 件で十分です。関数リファレンスの**構文と使用条件**で別のテーブルを参照する場合だけ、次の資料をダウンロードしてください。`Mach>` で始まるブロックは実行記録です。手入力する場合はプロンプトと出力行を除き、SQL だけを入力します。

各準備ファイルは空の実習環境で一度だけ実行します。同名のテーブルがすでにあれば別の実習環境を使用してください。入力を共有するすべての例が終わるまでテーブルは残しておきます。

各ファイルをダウンロードしたディレクトリで次のように実行します。`127.0.0.1`、`5656`、`SYS` は実習用 DB のアドレス、ポート、アカウントに置き換えます。別のファイルを使う場合は `sensors.sql` の代わりにそのファイル名を指定してください。

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS -f sensors.sql
```

以下のサンプルテーブルの名前にはすべて `V2F_` が付きます。例えば `SENSOR_LOG` の実際の名前は `V2F_SENSOR_LOG` です。

| ファイル | `V2F_` に続く名前 |
|---|---|
| `sensors.sql` | SENSOR_LOG, EVENT_LOG, POWER_LOG, API_LOG, WEB_LOG, HOST_METRIC, RAW_TAB, SENSOR_TEXT, LOG_TABLE, USERS |
| `stats.sql` | SUM_TABLE, AVG_TABLE, MIN_TABLE, MAX_TABLE, STDDEV_TABLE, VAR_TABLE, FIRSTLAST_TABLE, SUMSQ_TABLE, CONCAT_TABLE, IPCOUNT_TABLE |
| `clocks.sql` | DATETIME_TABLE, TIME_BINS, EXTRACT_TABLE, DATETIME_TBL, UNIX_TABLE |

### 設備・イベントのサンプル {#sensors}

[設備・イベントの準備用 SQL](/assets/dbms-v2/ja/functions/sensors.sql)

1 秒間隔のセンサー測定値 20、25、27、20、28 を保存します。`V2F_SENSOR_LOG` の各行には装置の時刻と、温度・状態を含む JSON も格納します。保守ログ、API の遅延時間、電力などの例に必要な別の入力も同じファイルで準備します。

| 質問 | テーブル | 確認する結果 |
|---|---|---|
| 温度の中央値は？ | `V2F_SENSOR_LOG` | [MEDIAN](/ja/dbms-v2/sql/functions/median/) 25 |
| 24 を超える連続区間は？ | `V2F_SENSOR_LOG` | [SERIES BY](/ja/dbms-v2/sql/functions/series/)で抽出した 2 区間の平均は 26 と 28 |
| 最も多いアラームは？ | `V2F_EVENT_LOG` | [MODE](/ja/dbms-v2/sql/functions/mode/)で求めたアラームコードは 2 |
| 電力曲線の下の面積は？ | `V2F_POWER_LOG` | [AREA](/ja/dbms-v2/sql/functions/area/) 48 kW·s |

### 集計結果の検算用サンプル {#stats}

[集計用の準備 SQL](/assets/dbms-v2/ja/functions/stats.sql)

[集約関数の選び方](/ja/dbms-v2/sql/functions/aggregation/)で同じデータから複数の統計量を求めてみましょう。`V2F_STDDEV_TABLE` ではグループ 1 の値が 1 と 2、グループ 2 が 5 と 6 です。平均は異なりますが、値の間隔は等しいので、どちらのグループも母標準偏差は 0.5、標本標準偏差は約 0.707107 です。

### 時刻変換のサンプル {#clocks}

[日付・時間区間の準備 SQL](/assets/dbms-v2/ja/functions/clocks.sql)

`V2F_TIME_BINS` にある時刻は 09:00:00、09:00:01、09:00:03、09:01:03 です。[DATE_TRUNC](/ja/dbms-v2/sql/functions/datetime/#date_trunc)で 2 秒ごとにまとめると、00 秒と 01 秒は同じ区間に入ります。同じ 4 行を 2 分単位でまとめると 1 区間になります。

## クリーンアップ {#clean-up}

実行した準備ファイルに対応する削除用 SQL だけを選びます。テーブル名を確認し、自分で作成したものだけを削除してください。`V2F_SENSOR_LOG` を参照するビューがあれば、先にビューを削除します。

- [基本の 5 件と V2_FN](/assets/dbms-v2/functions/cleanup.sql)
- [設備・イベントのサンプルテーブル 10 個](/assets/dbms-v2/ja/functions/sensors-cleanup.sql)
- [集計検算用のサンプルテーブル 10 個](/assets/dbms-v2/ja/functions/stats-cleanup.sql)
- [時刻変換のサンプルテーブル 5 個](/assets/dbms-v2/ja/functions/clocks-cleanup.sql)
