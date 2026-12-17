---
type: docs
title: '14.1 時系列JOIN'
weight: 10
toc: true
aliases:
  - /dbms-9.0/time-series-sql/joins/
---

{{< dbms_since "v9.0.0" >}}

設備イベントとセンサー測定は別の時刻に記録され、完全に同時刻の行はほとんどありません。
「アラーム発生時の回転数」を通常のJOINで求めるには、グループごとの最大時刻を求めて再結合します。
時系列JOINなら、キーと指定時刻に基づいて2つの観測を直接結び付けられます。
必要なのが**その時点の状態1行**、**計算した推定値**、**区間全体の統計**のどれかで方式を選びます。
下の「方式を選ぶ」の表を参照してください。

| 主題 |
|---|
| [14.1.1 ASOF JOIN: イベント時点の直前の状態](./asof/) |
| [14.1.2 LT JOIN: 同時刻を除いた直前の状態](./lt/) |
| [14.1.3 NEAREST JOIN: 最も近い観測値](./nearest/) |
| [14.1.4 INTERPOLATE JOIN: 実測値の間を線形補間する](./interpolate/) |
| [14.1.5 WINDOW JOIN: イベントの時間窓を集計する](./window/) |
| [14.1.6 HORIZON JOIN: 複数のオフセット時刻で取得する](./horizon/) |
| [14.1.7 通常のJOINと時系列JOINを比較する](./ordinary/) |
| [14.1.8 SPLICE JOIN: 両側の観測の変化時点を並べる](./splice/) |

## 共通の実習データ

[共通の実習準備](../#실습-준비)のsetup.sqlを先に実行します。
TS13_EVENTとTS13_MOTORのNAMEはすべてedu27_mainです。
EVENTのVALUEは発生順の1〜6、MOTORのVALUEは基準からの経過秒の2乗です。

| EVENT_S | VALUE |
|---|---|
| 10 | 1 |
| 21 | 2 |
| 30 | 3 |
| 41 | 4 |
| 46 | 5 |
| 60 | 6 |

| MOTOR_S | VALUE |
|---|---|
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

## 入力の時間軸

TAGは既定でBASETIMEを使います。LOGと派生SELECTでは別名の後に `TIMESTAMP(DATETIME列)` を宣言します。
TIMEという名前でも、文字列や整数の列を自動で時間軸にはしません。
元の観測IDと時刻補正情報は[SOURCEとPROVENANCE](../provenance/)で指定できます。

## 方式を選ぶ

| 目的 | 方式 | 基準イベントごとの結果 |
|---|---|---|
| その時点までに分かっていた状態 | ASOF | 右の1行またはNULL |
| 完全に同時刻の観測を除外 | LT | 右の1行またはNULL |
| 前後で最も近い実測 | NEAREST | 右の1行またはNULL |
| 実測の間の推定値 | INTERPOLATE | 補間値またはNULL |
| 前後の区間統計 | WINDOW | 窓内の集計 |
| 複数オフセットの状態 | HORIZON | オフセットごとに1行 |
| 条件を満たす全組み合わせ | 通常のJOIN | 条件に合う組み合わせ |
| どちらかが変化するたびの状態 | SPLICE | 両側の変化時刻を合わせた行 |

## キーと許容時間

ASOF、LT、NEAREST、INTERPOLATE、WINDOW、HORIZON、SPLICEのONは、両側キーの等価比較をANDでつなぎます。
入力値の条件は入力サブクエリーで絞り、最終WHEREは結果の絞り込みに使います。
NULLキーは等価一致しません。SPLICEはNULLキーやNULL時刻の元の変化行も、反対側をNULLにして保持します。

ASOF、LT、NEARESTのTOLERANCEは観測間の許容時間差で、境界を含みます。
`5s`、`200ms`、`1ns` などの固定期間を使います。括弧内の整数式はナノ秒です。
時間軸の基本単位はナノ秒で、単位のない整数を秒として解釈しないでください。

| 時間条件 | 比較対象 | 片側しかない場合 |
|---|---|---|
| `NEAREST … TOLERANCE` | 基準時刻と最も近い観測の距離 | 許容範囲内なら実測値を選択 |
| `INTERPOLATE … MAX GAP` | 前後の観測間の時間差全体 | 完全一致がなければ NULL |

[同じデータで両方式を比較](./interpolate/#nearest-or-interpolate)

INTERPOLATE JOIN で右側 TAG の時間条件が補間候補を制限する場合は[時間範囲の例](./interpolate/#prefilter)を確認してください。

左の基準時刻ごとに、ASOF は直前または一致する実測、NEAREST は最も近い実測、INTERPOLATE
は補間値または一致する実測を求めます。[SPLICE](./splice/#single-key) は右側だけで観測があった時刻も含め、左右の実測値と元の時刻を保ちます。

工場ごとに装置番号が重複する場合は工場と装置の両方をキーにします。INTERPOLATE JOIN は幅や符号が異なる整数列も直接比較できます。
[工場と装置を組み合わせて識別する](./interpolate/#factory-device)

同時刻の代表を決められない場合は `ERR-02391` が発生します。`TIE ERROR` で検出するか、`TIE FIRST BY` または `TIE LAST BY` で NULL
を含まない一意な順序キーを指定します。連番も重複する場合は ID を追加します。
[同順位の解消方法](../../troubleshooting/tie-conflict/#tie-policies)

## READ入力と保存テーブルを結合する

READのDATETIME列を `TIMESTAMP(列)` に指定し、装置とセッションのキーをONに含めます。
同時刻の候補には論理順序キーでTIE方針を指定します。
[ファイルの観測と保存テーブルのJOIN実習](../../dfq/analysis-load/#read-storage-join)を参照してください。

## リファレンス

句の順序と引数の制約は、[時系列JOIN、TIMESTAMP、TIEのBNF](../../reference/sql/syntax/time-series-join-syntax/)を参照してください。
