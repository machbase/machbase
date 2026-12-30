COPY (SELECT CAST(42 AS LONG) AS ID)
TO FILE '@~/part-01.csv' FORMAT CSV;

SELECT ID FROM READ('@~/part-01.csv', 'header=true');
