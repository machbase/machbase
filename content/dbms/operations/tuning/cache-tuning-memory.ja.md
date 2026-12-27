---
type: dbms
title: "PVO キャッシュとメモリ使用量の診断"
weight: 60
toc: true
description: "同じ SQL を繰り返すときは、実行計画を作り直す負荷と毎回データを読み取る負荷のどちらが問題かを切り分けます。"
aliases:
  - /dbms/performance-tuning/cache-tuning-memory/
  - /dbms/tag-table-usage/tag-cache-operations/
  - /dbms-9.0/performance-tuning/cache-tuning-memory/
  - /dbms-9.0/tag-table-usage/tag-cache-operations/
---

{{< dbms_since >}}

<a id="pvo-cache"></a>

## PVO Cache の運用 {#pvo-cache-operations}

Standard Edition の PVO キャッシュは、SQL を解析、検証、最適化して作成した実行計画を再利用します。例えばダッシュボードが同じ検索を繰り返すと、初回の計画を次の実行で利用できます。実際に返る行はその都度読み取るデータに応じて変わります。

{{< dbms-path "繰り返し実行する SQL の処理" "クエリ要求" "計画の作成または再利用" "データの読み取り" "結果の返却" >}}

| 症状 | 確認先 | 解釈 |
|---|---|---|
| 同じ検索を繰り返しても計画作成が増える | `V$PVO_CACHE_STAT` の `CACHE_HIT`、`CACHE_MISS`、`BUILD_COUNT` | 同じ時間帯の増加量を比較し、SQL とパラメーターの型が同じかを確認 |
| キャッシュ使用量が上限に近い | `CACHE_MEMORY_USAGE`, `CACHE_MAX_MEMORY_SIZE`, `EVICT_COUNT` | 繰り返し使う計画が追い出されていないかを照合 |
| 特定の SQL だけキャッシュの利用が少ない | `V$PVO_CACHE_LIST` の `HANDLE_COUNT` と `HIT_COUNT` | バインド型、日付書式、セッションのタイムゾーンなど計画を区別する条件を確認 |
| キャッシュにヒットしても検索が遅い | [実行計画](/ja/dbms/operations/tuning/performance-query-tuning/#use-explain) | 時間範囲、読み取った行数、ソート、結果の転送量を優先して確認 |

比較前に二つの測定時点の間に再起動や統計の初期化がなかったか確認します。SQL 内の識別情報や実際の入力値を伏せてから共有します。[仮想テーブルの列](/ja/dbms/reference/system-catalog/virtual-table-full/#pvo-statement-cache) · [PVO 設定](/ja/dbms/reference/configuration/pvo-cache/)

[FLUSH PVO_CACHE](/ja/dbms/operations/admin/alter-system/#flush-pvo-cache) により後続の検索で計画が再作成される場合があります。新しいデータの表示が遅いときは、入力完了、トランザクションの読み取り時点、ROLLUP の状態を先に確認します。

<a id="tuning-memory-configuration"></a>

## メモリ設定のチューニング {#memory-configuration-tuning}

物理メモリのうち OS と他サービスが必要とする量を考慮し、DB プロセスの実使用量と同時実行中の一時メモリ使用量をあわせて記録します。

| 範囲 | 確認する設定 | 間違いやすい点 |
|---|---|---|
| プロセス | `PROCESS_MAX_SIZE` | [エディションごとの固定値](/ja/dbms/operations/license/)がある場合がある |
| 計画キャッシュ | `PVO_CACHE_MAX_MEMORY_SIZE` | シャード別上限とキャッシュ全体の予算の混同 |
| TAG キャッシュ | `TAG_CACHE_MAX_MEMORY_SIZE`, `TAG_CACHE_POOL_COUNT` | 前者は 1 プールの上限。総量はプール数も含めて計算 |
| Min-Max キャッシュ | `DISK_COLUMNAR_TABLE_COLUMN_MINMAX_CACHE_SIZE` | 検索したい列と実際の設定対象を先に確認 |
| TRANSACTION | [`TX_TABLE_BUFFER_SIZE`](/ja/dbms/reference/configuration/configuration/#tx-table-buffer-size) | 起動時にプロセスごとに 1 回確保します。接続数を掛けずに見積もり、縮小後は同じ負荷でディスク I/O を比較します。 |
| ソート・集計 | `MAX_QPX_MEM` | 個別クエリのソートの問題と同時要求によるメモリ不足を区別 |

各設定上限の合計が現在の使用量とは限りません。[OS とサーバーのメモリ](/ja/dbms/operations/admin/diagnosis-observability/#memory-capacity)を同じ時刻に観測し、[メモリ不足時の対処](/ja/dbms/troubleshooting/performance/#memory-out-of)を確認します。

### 変更前後の確認 {#compare-before-and-after-the-change}

1. 同じ SQL、入力範囲、同時要求数にそろえます。
2. 初回と繰り返し実行を別々に比較します。運用サーバーのキャッシュは消去せず、隔離した環境で比較します。
3. 一つずつ調整し、計画の再利用、結果行数、ソート、メモリ使用量をあわせて確認します。
4. 応答が速くなっても入力やほかの画面の検索に大きな負荷がかかる場合は、変更前の値に戻します。

## Result Cache {#result-cache}

{{< dbms_version_status "unsupported" "v8.7.0" >}} 8.5 では `ALTER SYSTEM FLUSH RESULT_CACHE` で検索結果のキャッシュを消去しました。状態は `V$RS_CACHE_LIST` と `V$RS_CACHE_STAT` で確認します。引き続き利用できる PVO キャッシュは実行計画を再利用し、検索結果を保存しません。

[8.5 からの移行](/ja/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-870)
