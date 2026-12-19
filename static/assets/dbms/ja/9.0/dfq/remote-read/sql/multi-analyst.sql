-- 2 番目のエンドポイントの権限を確認
SELECT COUNT(*) AS n
FROM READ(
    '${DFQ_OTHER}/multi-1.csv',
    '${DFQ_HTTP}/multi-2.csv',
    'header=true'
);
