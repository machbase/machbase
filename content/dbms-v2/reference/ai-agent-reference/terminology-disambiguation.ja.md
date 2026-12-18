---
type: dbms-v2
title: "混同しやすい用語"
weight: 70
toc: true
original: /ja/dbms/reference/ai-agent-reference/terminology-disambiguation/
description: "似た用語が異なる操作や動作を指す場合の違いを確認します。"
nextstep: reference/ai-agent-reference/sql-generation-rules
---

{{< dbms_since >}}

「サンプリングしてください」と依頼されたら、まず **新しい統計値を計算するか、実際に観測した値を残すか** を決めます。1 時間ごとの平均を出すレポートと元の 100 点を表示するグラフでは、必要な SQL が異なります。

| 要求 | 意味 | 検算方法 |
|---|---|---|
| 「5 秒ごとの平均を表示してください。」 | [SAMPLE BY](/ja/dbms-v2/query/sample/) で区間内の値を集計 | 0 秒の 0 と 4 秒の 16 が最初の区間に入る場合、平均は 8 |
| 「グラフの点を減らし、測定した時刻と値はそのまま残してください。」 | [SUBSAMPLE](/ja/dbms-v2/query/subsample/) で元の行の一部を選択 | 残った各点の時刻と値が元データの同じ行にあるか照合 |

平均の 8 は計算値なので、元データに 8 という観測がなくても正しい結果です。元の行の一部を選ぶグラフでは、この 2 測定だけから 8 という新しい観測を作ることはありません。

## 同じ言葉が異なる作業を指す場合 {#when-one-term-can-mean-different-tasks}

| 用語 | 意味を区別するための質問 | 詳細文書 |
|---|---|---|
| TAG, LOG, LOOKUP, VOLATILE, TRANSACTION | 保存するのはセンサー別の履歴、イベント記録、変更する基準値、再作成できる一時状態のどれですか。複数の変更をまとめて確定する必要がありますか。 | [基本概念](/ja/dbms-v2/concepts/)と[テーブルタイプの選択](/ja/dbms-v2/schema-design/) |
| Append と SQL INSERT | SDK で連続入力を開始しましたか、それとも SQL 文を 1 件実行しましたか。入力件数と終了応答をどこで確認しますか。 | [連携の共通概念](/ja/dbms-v2/connect/concepts-common/) |
| ROLLUP | 保存済みの集計を読んでいますか、それとも検索のたびに元データから統計値を計算していますか。 | [ROLLUP の利用](/ja/dbms-v2/tables/rollup/) |
| BASETIME, BASE DISTANCE, SUMMARIZED | 測定時刻を指定しますか、距離の軸を指定しますか、それとも要約する測定値を決めますか。 | [TAG の構造とスキーマ](/ja/dbms-v2/tables/tag/table-structure-schema/) |
| AUTH KEY | 接続ユーザーを認証するキーですか、それともテーブルの 1 行を識別するキーですか。 | [認証と AUTH KEY](/ja/dbms-v2/operations/security/authentication-auth-key/) |
| Broker, Warehouse | アプリの接続先に問題がありますか、それともデータを保存するノードに問題がありますか。 | [エディションと Cluster](/ja/dbms-v2/concepts/concepts-edition/) |
| database, owner, tablespace | 接続する論理データベース、オブジェクトの所有者、保存領域のどれを変更したいのですか。 | [複数データベース](/ja/dbms-v2/operations/admin/multi-database/) |

表で意味を選んだら、SQL で使う実際のオブジェクト名とキーワードを質問に添えてください。たとえば「キーを変えたい」より「接続ユーザーの AUTH KEY を交換したい」の方が正確です。秘密鍵の値は質問に含めないでください。

## 状態と日時の区別 {#model-status-and-time}

{{< dbms_since "v9.0.0" >}}

「午前 9 時から稼働」という表現には、複数の値が含まれます。

| 記録対象 | 使用する型 | 例 |
|---|---|---|
| 稼働状態 | `BOOLEAN` | 稼働中、停止中、状態をまだ受信していない |
| 生産日 | `DATE` | 2026 年 3 月 1 日 |
| 毎日の開始時刻 | `TIME` | 午前 9 時 |
| 予定表上の現地日時 | `TIMESTAMP WITHOUT TIME ZONE` | 2026 年 3 月 1 日午前 9 時というカレンダー上の日時 |
| センサーが実際に測定した瞬間 | `DATETIME` | 複数の地域で同じ出来事を比較できる時点 |

[型別の範囲](/ja/dbms-v2/sql/types/)と[タイムゾーンの処理](/ja/dbms-v2/query/time-zones/)を確認します。停止中の装置と状態を受信できていない装置を区別するときは、[BOOLEAN と NULL](/ja/dbms-v2/sql/types/boolean/) の条件別の結果を比較してください。
