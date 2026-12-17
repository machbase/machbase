-- Machbase 9.0 Standard. Use an empty test schema and adjust /srv/dfq/ on the server.

-- Step 1
SELECT id, label, LENGTH(label), label IS NULL
FROM READ('/srv/dfq/empty.csv', 'format=csv', 'header=true')
ORDER BY id;

-- Step 2
CREATE TRANSACTION TABLE ZZ_BIM_CSV (
    ID LONG PRIMARY KEY,
    LABEL VARCHAR(16)
);

INSERT INTO ZZ_BIM_CSV
SELECT * FROM READ('/srv/dfq/empty.csv', 'format=csv', 'header=true');

SELECT COUNT(*), COUNT(LABEL) FROM ZZ_BIM_CSV;
SELECT ID, LENGTH(LABEL), LABEL IS NULL FROM ZZ_BIM_CSV ORDER BY ID;

-- Step 3
SELECT ID FROM ZZ_BIM_CSV WHERE LENGTH(LABEL) = 0 ORDER BY ID;
SELECT ID FROM ZZ_BIM_CSV WHERE LABEL IS NULL ORDER BY ID;

-- Step 4
CREATE TRANSACTION TABLE ZZ_MISSING (
    ID LONG PRIMARY KEY,
    LABEL VARCHAR(16)
);

INSERT INTO ZZ_MISSING
SELECT * FROM READ('/srv/dfq/empty.csv', 'format=csv', 'header=true',
                   'null_values=""', 'allow_quoted_nulls=true');

SELECT COUNT(*), COUNT(LABEL) FROM ZZ_MISSING;
SELECT ID FROM ZZ_MISSING WHERE LABEL IS NULL ORDER BY ID;

-- Step 5
SELECT id, CASE WHEN LENGTH(label) = 0 THEN NULL ELSE label END AS label
FROM READ('/srv/dfq/empty.csv', 'format=csv', 'header=true')
ORDER BY id;

-- Step 6
CREATE LOG TABLE ZZ_LOG (ID LONG, LABEL VARCHAR(16));
VALIDATE INSERT INTO ZZ_LOG
SELECT * FROM READ('/srv/dfq/empty.csv', 'format=csv', 'header=true');

SELECT SELECT_ROW, COLUMN_NAME, VALUE_KIND, REASON, HINT
FROM V$INSERT_ERRORS ORDER BY ERROR_NO;
