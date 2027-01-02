---
type: dbms
title: 時系列 JOIN の選び方
weight: 10
toc: true
description: 21 秒時点の同じアラームでも、直前の実測値、最も近い実測値、補間値では結果が異なります。
aliases:
  - /dbms/time-series-sql/joins/
  - /dbms-9.0/time-series-sql/joins/
---

{{< dbms_since "v9.0.0" >}}

**時系列 JOIN** は 2 つのデータの行を時刻の関係で結びます。警報時刻と観測時刻が一致しないとき、直前の実測値、前後で最も近い値、警報時点の推定値のどれが必要かで結合規則を選びます。

{{< dbms-lab "join" "1 つのイベントで 7 種類の JOIN を比較" >}}

アラーム 2 が発生した **21 秒** を選び、結合方法を切り替えてみましょう。直前の測定は 18 秒の 324、直後は 22 秒の 484 です。何を知りたいかによって、次のように結果が変わります。

| 21 秒時点で知りたいこと | 方式 | 実習での結果 |
|---|---|---|
| この時刻までの最後の実測値は？ | [ASOF](/ja/dbms/query/joins/asof/) | 18 秒の 324 |
| 同時刻の測定を除外すると？ | [LT](/ja/dbms/query/joins/lt/) | 18 秒の 324。10 秒で試すと ASOF との差が分かる |
| 時間差が最小の実測値は？ | [NEAREST](/ja/dbms/query/joins/nearest/) | 1 秒後、22 秒の 484 |
| 2 つの実測値を直線で結ぶと？ | [INTERPOLATE](/ja/dbms/query/joins/interpolate/) | 18 秒から 22 秒の間の推定値 444 |
| 直前 60 秒間の平均は？ | [WINDOW](/ja/dbms/query/joins/window/) | 7 件の平均は約 129.143 |
| 1 分前、発生時、1 分後の状態は？ | [HORIZON](/ja/dbms/query/joins/horizon/) | それぞれの時刻までに得られた最後の値は NULL、324、2500 |
| 次のアラームまでにどのような測定があったか？ | [SPLICE](/ja/dbms/query/joins/splice/) | 開始時の状態 324 と新しい実測値 484、576、784 |
| 時刻が完全に一致するすべての組は？ | [通常の JOIN](/ja/dbms/query/joins/ordinary/) | 名前と時刻が一致する行に絞ると 21 秒には該当なし |

結合方法を変える前に、**それぞれの時刻が何を表しているか** を確認してください。一方が機器の測定時刻、もう一方がサーバーの受信時刻なら、通信遅延の分だけ時間差が変わります。結合前に単位、タイムゾーン、機器の時計が同じ基準にそろっていることを確認します。

## 共通の実習データ {#common-exercise-data}

まず[共通の実習準備](/ja/dbms/query/#exercise-setup)の `setup.sql` を実行します。`TS13_EVENT` と `TS13_MOTOR` の `NAME` はどちらも `edu27_main` です。表の秒数は 2027 年 1 月 1 日 00:00:00（+09:00）からの経過時間です。EVENT の VALUE は発生順に 1～6、MOTOR の VALUE は経過秒数を二乗した実習用の値です。元の ID と時刻は異なります。たとえばアラーム 2 は 21 秒、モーターの観測 107 は 18 秒です。

| EVENT_S | VALUE |
| --- | --- |
| 10 | 1 |
| 21 | 2 |
| 30 | 3 |
| 41 | 4 |
| 46 | 5 |
| 60 | 6 |

| MOTOR_S | VALUE |
| --- | --- |
| 0 | 0 |
| 4 | 16 |
| 8 | 64 |
| 10 | 100 |
| 12 | 144 |
| 16 | 256 |
| 18 | 324 |
| 22 | 484 |
| 24 | 576 |
| 28 | 784 |
| 30 | 900 |
| 32 | 1024 |
| 36 | 1296 |
| 38 | 1444 |
| 42 | 1764 |
| 44 | 1936 |
| 48 | 2304 |
| 50 | 2500 |


## 入力の時間軸 {#input-time-axis}

TAG テーブルでは既定で BASETIME を使います。LOG テーブルや派生 SELECT では別名の後に `TIMESTAMP(時刻列)` を指定します。たとえば `TS13_TIES r TIMESTAMP(TIME)` の `r` は入力の別名、`TIME` は DATETIME 列です。文字列型や整数型の列に TIME と名前を付けても自動的に時間軸にはなりません。元の観測 ID や時刻の補正情報を明示するには、[SOURCE と PROVENANCE](/ja/dbms/query/provenance/) を使用します。

## 方式を選ぶ {#choosing-a-method}

| 目的 | 方式 | 基準イベントごとの結果 |
|---|---|---|
| イベント時刻までの最後の実測値 | ASOF | 右側の 1 行、または NULL |
| イベントと同時刻の測定を除いた直前の値 | LT | 右側の 1 行、または NULL |
| 前後で最も近い実測値 | NEAREST | 右側の 1 行、または NULL |
| 実測値の間の推定値 | INTERPOLATE | 同時刻の実測値、補間値、または NULL |
| イベント前後の区間の統計 | WINDOW | 時間窓内の集計値 |
| 複数のオフセットでの状態 | HORIZON | オフセットごとに 1 行 |
| 条件を満たす全組み合わせ | 通常の JOIN | 条件に合う組み合わせ |
| どちらかが変化するたびの状態 | SPLICE | 両側の変化時刻を合わせた行 |

## キーと許容時間 {#keys-and-tolerance}

ASOF、LT、NEAREST、INTERPOLATE、WINDOW、HORIZON、SPLICE の ON は、両側キーの等価比較を AND でつなぎます。入力値の条件は入力サブクエリで絞り、最終 WHERE は結果の絞り込みに使います。NULL キーは等価一致しません。SPLICE は NULL キーや NULL 時刻の元の変化行も、反対側を NULL にして保持します。

ASOF、LT、NEAREST の TOLERANCE は観測間の許容時間差で、境界を含みます。 `5s`、`200ms`、`1ns` などの固定期間を使います。括弧内の整数式はナノ秒です。時間軸の基本単位はナノ秒で、単位のない整数を秒として解釈しないでください。

| 時間条件 | 比較対象 | 片側しかない場合 |
|---|---|---|
| `NEAREST … TOLERANCE` | 基準時刻と最も近い観測の距離 | 許容範囲内なら実測値を選択 |
| `INTERPOLATE … MAX GAP` | 前後の観測間の時間差全体 | 完全一致がなければ NULL |

[同じデータで両方式を比較](/ja/dbms/query/joins/interpolate/#nearest-or-interpolate)

INTERPOLATE JOIN で右側 TAG の時間条件が補間候補を制限する場合は[時間範囲の例](/ja/dbms/query/joins/interpolate/#prefilter)を確認してください。

左の基準時刻ごとに、ASOF は直前または一致する実測、NEAREST は最も近い実測、INTERPOLATE は補間値または一致する実測を求めます。[SPLICE](/ja/dbms/query/joins/splice/#single-key) は右側だけで観測があった時刻も含め、左右の実測値と元の時刻を保ちます。

工場ごとに機器番号が重複する場合は工場と機器の両方をキーにします。INTERPOLATE JOIN は幅や符号が異なる整数列も直接比較できます。 [工場と機器を組み合わせて識別する](/ja/dbms/query/joins/interpolate/#factory-device)

`ASOF`、`LT`、`NEAREST` のようにある時刻で 1 行を選ぶ処理では、候補が複数あると `ERR-02391` が発生することがあります。`TIE ERROR` で重複を検出するか、`TIE FIRST BY` または `TIE LAST BY` に NULL のない一意な順序キーを指定します。連番が重複する場合は ID を補助キーに加えてください。

[WINDOW の時間窓内](/ja/dbms/query/joins/window/)では同時刻の観測もすべて集計します。[SPLICE の同順位の扱い](/ja/dbms/query/joins/splice/#splice-tie)は左右別々に指定します。[同順位の解消方法](/ja/dbms/troubleshooting/tie-conflict/#tie-policies)

## READ 入力と保存テーブルを結合する {#combining-a-read-input-with-a-stored-table}

READ の DATETIME 列を `TIMESTAMP(列名)` で指定し、機器とセッションのキーを ON に含めます。同時刻の候補には、論理的な順序を示すキーで TIE の規則を指定します。[ファイルの観測と保存済みテーブルの結合実習](/ja/dbms/files/read/analysis-load/#read-storage-join)を参照してください。

## リファレンス {#reference}

句の順序と引数の制約は、[時系列 JOIN、TIMESTAMP、TIE の BNF](/ja/dbms/sql/syntax/time-series-join-syntax/)を参照してください。
