COPY (
    SELECT DEVICE, TEMP_C
    FROM READ('@~/source.csv', 'header=true', 'type.TEMP_C=DOUBLE')
    ORDER BY DEVICE
) TO FILE '@~/result.parquet' FORMAT PARQUET;

SELECT DEVICE, TEMP_C FROM READ('@~/result.parquet') ORDER BY DEVICE;
