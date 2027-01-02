---
type: dbms
title: SUBSAMPLE · 入力から標本を選ぶ
weight: 40
toc: true
description: グラフの点を減らすときに残す行を選びます。実測値と集計結果のどちらを入力に使うかも確認しましょう。
aliases:
  - /dbms/time-series-sql/subsample/
  - /dbms-9.0/time-series-sql/subsample/
---

{{< dbms_since "v9.0.0" >}}

**SUBSAMPLE** は長い時系列から観測を選んで行数を減らします。平均値では一瞬の振動ピークが目立たなくなることがあります。実測時刻と値が重要な場合は、残す点の選び方を指定します。

{{< dbms-lab "samples" "LTTB・MINMAX・M4・UNIFORM・CADENCE・SDT の比較" >}}

モーターの振動グラフの点を減らすときは、最大の振動を必ず残したいのか、全体の傾向を見たいのかを先に決めます。グラフの点線は入力 8 行、塗りつぶした点は選ばれた行です。ID 3 の 7 が最大値、ID 4 の −1 が最小値です。

### 同じ 8 行で比較する {#compare-the-same-eight-rows}

| グラフの選択方法と設定 | 残る元の ID | グラフで確認する点 |
|---|---|---|
| LTTB、目標 4 | 0, 3, 4, 7 | この入力では両端と大きく折れ曲がる点が残る |
| MINMAX、目標 4 | 0, 3, 4, 5 | 2 区間の最小・最大が残り、最後の ID 7 は落ちる |
| M4、目標 4 | 0, 3, 4, 7 | 1 区間の最初と最後、最小と最大を選ぶ |
| UNIFORM、目標 4 | 0, 2, 5, 7 | 行位置を均等に選ぶため、ここでは両方の極値が落ちる |
| CADENCE、行間隔 3 | 0, 3, 6, 7 | 3 行おきに選び、最後の行も残す |
| SDT、許容偏差 4 | 0, 3, 4, 7 | 偏差で選ぶ。目標行数の指定なし |

`SUBSAMPLE` は入力から一部の行を選び、時刻と値をそのまま表示します。[SAMPLE BY](/ja/dbms/query/sample/) で先に平均を求めると、選択対象は **平均を含む行** です。元のピークの値と時刻が必要なら、集計前の測定から選んでください。

[共通の実習準備](/ja/dbms/query/#exercise-setup)の TS13_SUB は、1 秒間隔の 8 行です。

| ID / 経過秒 | V |
| --- | --- |
| 0 | 0 |
| 1 | 4 |
| 2 | 2 |
| 3 | 7 |
| 4 | -1 |
| 5 | 5 |
| 6 | 1 |
| 7 | 3 |


| 節 | 残す観測 | 測定値を使うか |
|---|---|---|
| [LTTB](/ja/dbms/query/subsample/lttb/) | 大きく曲がる点を選び、曲線の形を保つ | はい |
| [MINMAX](/ja/dbms/query/subsample/minmax/) | 区間の最小値と最大値で振幅を保つ | はい |
| [M4](/ja/dbms/query/subsample/m4/) | 先頭・末尾・最小・最大を候補にして目標件数まで返す | はい |
| [UNIFORM](/ja/dbms/query/subsample/uniform/) | 行位置を均等に選び、目標件数まで残す | いいえ |
| [CADENCE](/ja/dbms/query/subsample/cadence/) | 一定の間隔で n 行に 1 行を選ぶ | いいえ |
| [SDT](/ja/dbms/query/subsample/sdt/) | 傾きの許容範囲で圧縮し、線形復元の誤差は最大 `2 × compdev` | はい |

## 選び方 {#choose-a-method}

| 状況 | 選択 |
|---|---|
| チャートの曲線の形を保ちたい | [LTTB](/ja/dbms/query/subsample/lttb/) |
| 両端と極値を候補にする | [M4](/ja/dbms/query/subsample/m4/#target-cap) |
| 振動信号の振幅だけが必要 | [MINMAX](/ja/dbms/query/subsample/minmax/) |
| 十分な入力があり、出力行数を指定したい | [UNIFORM](/ja/dbms/query/subsample/uniform/) |
| 一定の行間隔で 1 行ずつ選びたい | [CADENCE](/ja/dbms/query/subsample/cadence/) |
| 線形復元の誤差上限から圧縮を設定 | [SDT](/ja/dbms/query/subsample/sdt/#linear-error) |

LTTB、MINMAX、M4 は時刻が NULL の行や、値が NULL、NaN、無限大の行を除外します。UNIFORM と CADENCE は値に関係なく位置を数えます。[SDT の既定の動作](/ja/dbms/query/subsample/sdt/#null-handling)では無効な入力を区間の境界として残します。データが途切れた箇所の表示方法を先に決めてください。


## 選択と出力の順序 {#selection-and-output-order}

句形式は WHERE、GROUP/SAMPLE/FILL、ウィンドウ計算の後、最終 ORDER BY/LIMIT の前に適用します。SAMPLE 後の基準時刻は完成したバケットの時刻です。選択時刻列を SELECT に直接含めてください。選択結果に別の条件を組み合わせる場合は、[ウィンドウ形式](/ja/dbms/query/sampling-advanced/)を使います。

## リファレンス {#reference}

構文は[SUBSAMPLE 句とウィンドウ形式の BNF](/ja/dbms/sql/syntax/subsample-syntax/)を参照してください。
