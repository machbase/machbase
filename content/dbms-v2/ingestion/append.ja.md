---
type: dbms-v2
toc: true
title: SDK の Append で測定値を連続収集する
weight: 20
description: 連続するセンサーデータでは、アプリが送信した行数とサーバーが受け付けた行数を区別します。
---

{{< dbms_since >}}

## 収集プログラムが 1 バッチを処理する流れ {#how-a-collector-processes-one-batch}

{{< v2-path "バッチの処理" "接続" "対象列を確認" "行を送信" "flush·close" "成功・失敗を照合" >}}

10 台のセンサーから毎秒 1 行ずつ収集すると、1 分で 600 行を読み取ります。そのまま DB への登録も 600 行成功と記録してはいけません。ネットワーク転送、型変換、テーブル制約、バッファー処理でエラーが発生することがあります。

| 時点 | 記録する情報 |
|---|---|
| 収集 | 機器キー、最初と最後の連番、元の件数 |
| Append を開くとき | 接続先 DB、対象名、入力列の順序と型 |
| 行を送信 | SDK の戻り値、エラーコールバック、失敗行の元の位置 |
| 終了 | flush と close の結果、成功件数、拒否件数 |
| 照合 | DB で確認した時刻範囲と元のキー、再処理する行 |

## SDK を選ぶ {#choose-an-sdk}

[言語別の対応表](/ja/dbms-v2/connect/sdk-support-scope/)で対象テーブルとサーバーバージョンを確認します。たとえば JDBC では [Append API](/ja/dbms-v2/connect/jdbc/append-api/) に列の対応付けと終了手順があります。一部の列だけを送る場合や波形を保存する場合は[選択列と配列の制約](/ja/dbms-v2/connect/data-input-load-export/array-append/)も確認します。

## 失敗した場合 {#recover-from-failure}

切断前に最後の要求が処理されている可能性があります。機器と連番の組み合わせで保存済みの行を照合し、足りない範囲だけを再入力します。Append のエラーは SDK の結果で確認します。SQL 取込用の [V$INSERT_ERRORS](/ja/dbms-v2/reference/system-catalog/virtual-table-full/#insert-errors) に自動では記録されません。
