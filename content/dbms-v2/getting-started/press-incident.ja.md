---
type: dbms-v2
toc: true
title: 実習 · 停止アラームから整備記録をたどる
weight: 3
description: 設備の停止時刻を基準に、モーターの温度と振動、設備台帳、作業履歴、点検文書を順に確認します。
nextstep: cookbook
---

{{< dbms_since "v9.0.0" >}} Standard Edition

2026 年 3 月 1 日午前 10 時、`PRESS-07` のモーターが停止しました。アラームが鳴ったときの監視画面は **72°C** でしたが、後日の報告書では停止直前の温度が **79°C** です。誰も記録を書き換えていないのに値が異なる理由を調べます。

{{< v2-lab "press" "停止時刻を固定し、受信の締切を変える" >}}

停止の 2 秒後（10:00:02）、3 秒後（10:00:03）の順に選んでください。横軸は停止からの時間差です。丸は測定、四角は現場アプリでの受信、破線はまだ届いていない記録を示します。測定した順番と到着する順番が異なります。

## 1. 1 台分の記録を準備する {#prepare}

接続とタイムゾーンを変えずに進めます。次の 3 ファイルのうち、**最初のファイルだけ**を先に実行します。下表と同名のテーブルがあれば別の実習用 DB を使ってください。`machsql` の使い方は[初めての接続と SQL 実行](/ja/dbms-v2/getting-started/quick-start/)を参照してください。

| 手順 | SQL ファイル | 確認内容 |
|---|---|---|
| 準備 | [press-setup.sql](/assets/dbms-v2/ja/start/press-setup.sql) | テーブルを 5 個作成し、10 行を挿入します。初回のみ実行します。 |
| 照会 | [press-inspect.sql](/assets/dbms-v2/ja/start/press-inspect.sql) | 手順 2～5 と同じ SQL です。データを追加せずに繰り返し実行できます。 |
| 後片付け | [press-finish.sql](/assets/dbms-v2/ja/start/press-finish.sql) | 実習をすべて終えてから実行します。 |

| テーブル | 実習で保存する内容 | 選択した理由 |
|---|---|---|
| `ED9_EVENT` · LOG | 停止イベント 701 の 1 件 | アラームが発生するたびに 1 行追加します。 |
| `ED9_READING` · TAG | 温度と 3 軸の振動を記録した 3 件 | 設備ごとに測定時刻と受信時刻を記録します。 |
| `ED9_MACHINE` · LOOKUP | PRESS-07 の機種と設置場所の 1 件 | 設備コードで現在の情報を検索します。 |
| `ED9_WORK` · TRANSACTION | 部品に関する作業 2 件 | 作業番号をキーに処理状況を更新します。 |
| `ED9_NOTES` · TRANSACTION | 機種別の保守文書 3 件 | 機種、文書の改訂番号、検索用ベクトルを同じ行に保存します。 |

<details>
<summary>テーブル定義を見る</summary>

以下の定義は準備用 SQL に含まれています。先に実行した場合は、もう一度作成しないでください。

```sql
CREATE LOOKUP TABLE ED9_MACHINE (
    code VARCHAR(24) PRIMARY KEY, model VARCHAR(16), cell VARCHAR(16)
);
CREATE LOG TABLE ED9_EVENT (
    event_id INTEGER, code VARCHAR(24), occurred_at DATETIME, kind VARCHAR(16)
);
CREATE TAG TABLE ED9_READING (
    name VARCHAR(24) PRIMARY KEY, ts DATETIME BASETIME,
    temp DOUBLE SUMMARIZED, received_at DATETIME, vib DOUBLE[3]
);
CREATE TRANSACTION TABLE ED9_WORK (
    job_id INTEGER PRIMARY KEY, code VARCHAR(24), closed_at DATETIME, part VARCHAR(32)
);
CREATE TRANSACTION TABLE ED9_NOTES (
    doc_id INTEGER PRIMARY KEY, model VARCHAR(16), revision INTEGER, body TEXT,
    embedding VECTOR(3) PROPERTY(EMBEDDING_SPACE='press-demo')
);
```

</details>

### 3 件の測定値を比較する {#compare-the-three-readings}

| 行 | 測定時刻 `ts` | 受信時刻 `received_at` | 温度 | X ・ Y ・ Z 軸の振動速度（mm/s） |
|---|---|---|---:|---|
| A | 09:59:55 | 09:59:56 | 72°C | `[1.2, 1.8, 0.7]` |
| B | 09:59:59 | 10:00:03 | 79°C | `[1.3, 2.9, 0.8]` |
| C | 10:00:01 | 10:00:02 | 82°C | `[1.4, 3.2, 0.8]` |

`received_at` は実習用に固定した**現場アプリの受信時刻**です。SQL の実行時刻や DB 内部の `_ARRIVAL_TIME` は使いません。ここではアプリが測定値を受信した時点で画面に反映できるものとします。

## 2. 停止時点の画面を再現する {#visible}

まず停止時刻までに受信した行だけを残します。その中から停止時刻を含む直前 5 分間の最後の測定を [ASOF JOIN](/ja/dbms-v2/query/joins/asof/) で選びます。

```sql
SELECT e.event_id, r.ts, r.received_at, r.temp, vib[1] AS y_axis
FROM ED9_EVENT e TIMESTAMP(occurred_at)
ASOF JOIN (
    SELECT * FROM ED9_READING
    WHERE received_at <= TO_DATE('2026-03-01 10:00:00')
) r TIMESTAMP(ts)
ON e.code = r.name TOLERANCE 5m
WHERE e.event_id = 701;
```

| アラーム | 測定時刻 | 受信時刻 | 温度 | Y 軸 |
|---:|---|---|---:|---:|
| 701 | 09:59:55 | 09:59:56 | 72°C | 1.8 mm/s |

- `TIMESTAMP(occurred_at)` で LOG 入力の基準時刻にアラームの発生時刻を指定します。
- 受信時刻の条件は**右側のサブクエリ内**に置きます。結合後にフィルターをかけて遅延行を除外しても、A は選び直されません。
- `vib[1]` は 3 軸のうち 2 番目の要素です。配列名の直後に添字を書きます。列名が重複する場合の扱いは[配列の位置指定](/ja/dbms-v2/sql/types/array/)を参照してください。

## 3. 遅れて届いた値を含める {#history}

受信時刻の制限を外し、3 行すべてを対象にします。元の TAG テーブルでは `ts` が時間軸に指定されています。

```sql
SELECT e.event_id, r.ts, r.received_at, r.temp, vib[1] AS y_axis
FROM ED9_EVENT e TIMESTAMP(occurred_at)
ASOF JOIN ED9_READING r
ON e.code = r.name TOLERANCE 5m
WHERE e.event_id = 701;
```

| アラーム | 測定時刻 | 受信時刻 | 温度 | Y 軸 |
|---:|---|---|---:|---:|
| 701 | 09:59:59 | 10:00:03 | 79°C | 2.9 mm/s |

B はアラームの 1 秒前に測定されました。C は B より先に届いても、停止後に測定されたため両方の照会で除外されます。**当時の判断根拠を確認するとき**は受信時刻、**機器の過去の状態を分析するとき**は測定時刻に注目してください。

## 4. 停止前の最後の作業を探す {#work}

設備コードでアラームと台帳を結び付け、停止前に完了した作業のうち最新の 1 件を選びます。

```sql
SELECT e.code, m.model, m.cell, w.job_id, w.part, w.closed_at
FROM ED9_EVENT e
JOIN ED9_MACHINE m ON e.code = m.code
JOIN ED9_WORK w ON w.code = e.code AND w.closed_at <= e.occurred_at
WHERE e.event_id = 701
ORDER BY w.closed_at DESC, w.job_id DESC
LIMIT 1;
```

| コード | 機種 | 設置場所 | 作業番号 | 部品 | 完了時刻 |
|---|---|---|---:|---|---|
| PRESS-07 | MX7 | LINE-A | 21 | ベアリング | 2026-02-28 15:00:00 |

フィルターの作業 22 は 11 時に完了したので除外されます。ここではアラーム 1 件だけを照会しています。複数件の場合、`LIMIT 1` では全体から 1 行しか残りません。アラームごとに 1 件を選ぶには[グループ別の照会](/ja/dbms-v2/query/latest/)が必要です。

## 5. この機種の点検文書を探す {#notes}

前の手順で確認した `MX7` 用の文書に候補を絞ります。ベクトルの 3 つの数値は距離計算を試すための例です。外部モデルも API キーも必要ありません。

```sql
SELECT r.doc_id, r.revision, r.body, r.__SEARCH_VECTOR_DISTANCE AS distance
FROM VECTOR_SEARCH(
    TABLE ED9_NOTES, VECTOR embedding, QUERY_VECTOR TO_VECTOR('[1,0,0]', 3),
    SPACE 'press-demo', METRIC COSINE, MODE EXACT, FILTER(model='MX7'), TOP_K 2
) r ORDER BY r.__SEARCH_VECTOR_DISTANCE, r.doc_id;
```

| 文書番号 | 改訂番号 | 文書の内容 | コサイン距離 |
|---:|---:|---|---:|
| 301 | 4 | モーターの振動とベアリングの点検履歴 | 約 0.02986 |
| 302 | 2 | 電源表示と通信状態 | 1 |

文書 303 は質問ベクトルと一致しますが、`MX8` 用なので除外されます。実運用では[同じモデルで質問と文書をベクトル化](/ja/dbms-v2/ai-search/document-rag/)し、閲覧権限と有効な改訂版を確認してください。検索順位だけでは原因を断定できません。

## 6. 必要に応じて報告用ファイルを保存する {#report}

[press-export.sql](/assets/dbms-v2/ja/start/press-export.sql) のパス 2 か所を、サーバーから書き込める同じ新規ファイルのパスに変更します。ここでは手順 3 で選んだ値だけを CSV に出力します。元の振動配列と文書本文は含めません。

```sql
COPY (
    SELECT e.event_id, e.code, r.temp, vib[1] AS y_axis
    FROM ED9_EVENT e TIMESTAMP(occurred_at)
    ASOF JOIN ED9_READING r
    ON e.code = r.name TOLERANCE 5m
    WHERE e.event_id = 701
) TO FILE '/srv/export/press-701.csv' FORMAT CSV;

SELECT event_id, code, temp, y_axis
FROM READ('/srv/export/press-701.csv', 'format=csv', 'header=true');
```

[ファイルを再度読み取り](/ja/dbms-v2/files/read/formats/csv/)、`701, PRESS-07, 79, 2.9` の 1 行が得られることを確認します。報告書の共有時には、遅れて受信した値を反映したことを明記してください。

## 実習の後片付け {#clean-up}

5 個のテーブルが自分で作成したものか確認してから[後片付け用 SQL](/assets/dbms-v2/ja/start/press-finish.sql)を実行してください。CSV は残ります。出力をやり直すときは新しいファイルパスを指定します。

[発生時刻と受信時刻](/ja/dbms-v2/concepts/concepts/) · [モーター別の温度変化](/ja/dbms-v2/getting-started/first-query/) · [保守文書のハイブリッド検索](/ja/dbms-v2/cookbook/hybrid-search/)
