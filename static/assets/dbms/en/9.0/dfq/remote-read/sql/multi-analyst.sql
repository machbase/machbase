-- Check privileges for the second endpoint
SELECT COUNT(*) AS n
FROM READ(
    '${DFQ_OTHER}/multi-1.csv',
    '${DFQ_HTTP}/multi-2.csv',
    'header=true'
);
