---
type: dbms-v2
toc: true
title: HDF5 に保存した振動波形の要素数を照合する
weight: 200
description: 3 軸の測定で、1 軸だけ値が抜けた場合と測定自体がなかった場合を区別します。
nextstep: cookbook/manual-search
---

{{< dbms_since "v9.0.0" >}} Standard

## 入力データと実行条件 {#inputs-and-prerequisites}

HDF5 に対応するビルドと書き込み可能な空の実習用ディレクトリを用意します。出力ファイル `axis-v2.h5` とテーブル `EDGE_AXIS` が存在しないことを確認し、パスを変更します。

## SQL の実行 {#run-the-sql}

[この例の SQL](/assets/dbms-v2/cookbook/array-export.sql)

```sql
CREATE LOG TABLE EDGE_AXIS (id INTEGER, a DOUBLE[3]);
INSERT INTO EDGE_AXIS VALUES (1, [1, NULL, 3]);
INSERT INTO EDGE_AXIS VALUES (2, []);
INSERT INTO EDGE_AXIS VALUES (3, NULL);
INSERT INTO EDGE_AXIS VALUES (4, [1, 2]);
COPY (SELECT id, a FROM EDGE_AXIS ORDER BY id)
TO FILE '/srv/export/axis-v2.h5' FORMAT HDF5;
SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/axis-v2.h5', 'format=hdf5', 'group=/')
ORDER BY id;
```

## 結果の解釈 {#reading-the-result}

| ID | 復元した配列 | 長さ |
|---:|---|---:|
| 1 | `[1, NULL, 3]` | 3 |
| 2 | `[]` | 0 |
| 3 | NULL | NULL |
| 4 | `[1, 2]` | 2 |

配列内の NULL も 1 要素として数えます。測定値のない空配列と配列自体が NULL の場合も、読み戻したときに区別できます。

## 自分のデータに適用するには {#apply-this-to-your-data}

要素を個別の列として出力するには `SELECT id, a[0], a[1], a[2]` と指定します。実際の要素数も復元する場合は別に保存してください。

[形式別の配列復元規則](/ja/dbms-v2/files/export/types/#numeric-arrays)

同じデータを使う実習をすべて終えてから[配列テーブルを削除](/assets/dbms-v2/cookbook/array-cleanup.sql)してください。

後片付け用 SQL は `EDGE_AXIS` だけを削除します。出力ファイルは残るため、再実行するときは新しいファイル名を使い、`COPY` と `READ` の両方のパスを変更してください。
