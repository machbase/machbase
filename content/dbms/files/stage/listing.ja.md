---
type: dbms
title: "一覧と複数ファイルの照会"
weight: 40
toc: true
description: "相対パスで次のページに進み、同じステージの 2 ファイルをまとめます。別のステージとは JOIN で比較します。"
nextstep: files/stage/privileges
---

{{< dbms_since "v9.0.0" >}} Standard Edition

[最初の実習](/ja/dbms/files/stage/quick-start/)の `PLC_DATA` に [part-02.csv](/assets/dbms/stage/part-02.csv) を追加します。最初のファイルは 3 行、次は 2 行です。両方を同じディレクトリに置き、ANALYST で実行します。

## 一覧をページごとに確認する {#pages}

```sql
LIST STAGE SYS.PLC_DATA PREFIX 'part-' LIMIT 1;
LIST STAGE SYS.PLC_DATA PREFIX 'part-' AFTER 'part-01.csv' LIMIT 1;
```

| ページ | RELATIVE_PATH | SIZE_BYTES |
|---:|---|---:|
| 1 | part-01.csv | 123 |
| 2 | part-02.csv | 74 |

サイズはダウンロード時の LF 改行での値です。`LIST` はファイルの内容を読まずに相対パス順で返します。`LAST_MODIFIED` は更新時刻です。`VERSION` は保存先が提供する場合に値が入ります。

- `PREFIX` はパスの先頭に一致する文字列です。`*` は付けません。
- `AFTER` に前ページの最後の相対パスを入れます。その項目は次の結果から除外されます。
- `LIMIT` の既定値は 1,000 件で、1～10,000 件を指定できます。

## 同じステージの行をまとめる {#combine}

```sql
SELECT NAME, COUNT(*) AS N, SUM(VALUE) AS TOTAL
FROM READ('@SYS.PLC_DATA/part-01.csv',
          '@SYS.PLC_DATA/part-02.csv',
          'header=true', 'type.VALUE=DOUBLE')
GROUP BY NAME ORDER BY NAME;
```

| NAME | N | TOTAL |
|---|---:|---:|
| M1 | 3 | 69.0 |
| M2 | 2 | 52.0 |

`sources=` に 2 つのパスをまとめることもできます。ローカルでは glob に一致する全ファイルが対象になります。サンプルだけが一致すれば、次の結果はどちらも 5 です。

```sql
SELECT COUNT(*) FROM READ(
    'sources=@SYS.PLC_DATA/part-01.csv,@SYS.PLC_DATA/part-02.csv',
    'header=true');

SELECT COUNT(*) FROM READ('@SYS.PLC_DATA/part-*.csv', 'header=true');
```

パスに `=` がある場合は `source=` でオプションと区別します。次の例では `day=2026-12-20` サブディレクトリにも最初のファイルを用意します。

```sql
SELECT * FROM READ('source=@SYS.PLC_DATA/day=2026-12-20/part-01.csv',
                   'header=true') LIMIT 5;
```

1 つの入力リストに同じファイルの重複、別のステージの混在、ステージと直接パスの混在は許されません。[形式・列構成・圧縮の条件](/ja/dbms/files/read/multiple-files/)も確認します。

## 異なるステージの値を比較する {#join}

[最初のレポート](/ja/dbms/files/stage/quick-start/#export)の平均と新しい測定値を比較します。両ステージの READ 権限が必要です。ファイルごとに `READ()` を使い、センサー名で結合します。

```sql
SELECT P.NAME, P.VALUE, R.AVG_VALUE, P.VALUE - R.AVG_VALUE AS DELTA
FROM READ('@SYS.PLC_DATA/part-02.csv',
          'header=true', 'type.VALUE=DOUBLE') P
JOIN READ('@SYS.REPORTS/avg.parquet') R ON P.NAME = R.NAME
ORDER BY P.NAME;
```

| NAME | VALUE | AVG_VALUE | DELTA |
|---|---:|---:|---:|
| M1 | 25.0 | 22.0 | 3.0 |
| M2 | 27.0 | 25.0 | 2.0 |
