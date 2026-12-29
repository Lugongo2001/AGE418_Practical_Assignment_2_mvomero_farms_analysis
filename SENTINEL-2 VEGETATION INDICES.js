/***************************************************************
 AGE 418 - MVOMERO FARM-LEVEL ANALYSIS
 SENTINEL-2 VEGETATION INDICES
 Period: 2021-01-01 to 2026-03-01

 Farms: 6
 Indices: 8
 Output: Separate CSV files in Google Drive

 STEP 5  = NDVI
 STEP 6  = EVI
 STEP 7  = SAVI
 STEP 8  = MSAVI2
 STEP 9  = GNDVI
 STEP 10 = NDRE
 STEP 11 = CIre
 STEP 12 = NDMI
***************************************************************/


// =============================================================
// STEP 0: SELECT EXPORT
// =============================================================

var STEP = 5;


// =============================================================
// STEP 1: LOAD FARM BOUNDARIES
// =============================================================

var farms = ee.FeatureCollection(table);

print('NUMBER OF FARMS:', farms.size());
print('FARM ATTRIBUTES:', farms.first());

Map.centerObject(farms, 11);

Map.addLayer(
  farms,
  {color: 'red'},
  'Mvomero Six Farms'
);


// =============================================================
// STEP 2: DATE SETTINGS
// =============================================================

var startDate = '2021-01-01';
var endDate = '2026-03-01';


// =============================================================
// STEP 3: LOAD SENTINEL-2 AND CLOUD SCORE+
// =============================================================

var cloudScore = ee.ImageCollection(
  'GOOGLE/CLOUD_SCORE_PLUS/V1/S2_HARMONIZED'
);

var sentinel2 = ee.ImageCollection(
  'COPERNICUS/S2_SR_HARMONIZED'
)
.filterBounds(farms)
.filterDate(startDate, endDate)
.filter(
  ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 80)
)
.linkCollection(
  cloudScore,
  ['cs_cdf']
);

print('SENTINEL-2 IMAGE COUNT:', sentinel2.size());


// =============================================================
// STEP 4: CLOUD MASKING AND VEGETATION INDICES
// =============================================================

function calculateIndices(image) {

  // Cloud and shadow masking
  var clearMask = image.select('cs_cdf').gte(0.60);

  // Reflectance scaling
  var bands = image.select([
    'B2',
    'B3',
    'B4',
    'B5',
    'B7',
    'B8',
    'B11'
  ]).multiply(0.0001);

  var blue = bands.select('B2');
  var green = bands.select('B3');
  var red = bands.select('B4');
  var redEdge1 = bands.select('B5');
  var redEdge3 = bands.select('B7');
  var nir = bands.select('B8');
  var swir = bands.select('B11');


  // 1. NDVI
  var ndvi = nir.subtract(red)
    .divide(nir.add(red))
    .rename('NDVI');


  // 2. EVI
  var evi = nir.subtract(red)
    .multiply(2.5)
    .divide(
      nir.add(red.multiply(6))
      .subtract(blue.multiply(7.5))
      .add(1)
    )
    .rename('EVI');


  // 3. SAVI
  var savi = nir.subtract(red)
    .multiply(1.5)
    .divide(nir.add(red).add(0.5))
    .rename('SAVI');


  // 4. MSAVI2
  var msavi2 = nir.multiply(2)
    .add(1)
    .subtract(
      nir.multiply(2)
      .add(1)
      .pow(2)
      .subtract(
        nir.subtract(red).multiply(8)
      )
      .sqrt()
    )
    .divide(2)
    .rename('MSAVI2');


  // 5. GNDVI
  var gndvi = nir.subtract(green)
    .divide(nir.add(green))
    .rename('GNDVI');


  // 6. NDRE
  var ndre = nir.subtract(redEdge1)
    .divide(nir.add(redEdge1))
    .rename('NDRE');


  // 7. Chlorophyll Index Red Edge
  var cire = nir.divide(redEdge1)
    .subtract(1)
    .rename('CIre');


  // 8. NDMI
  var ndmi = nir.subtract(swir)
    .divide(nir.add(swir))
    .rename('NDMI');


  // Combine all eight indices
  var result = ee.Image.cat([
    ndvi,
    evi,
    savi,
    msavi2,
    gndvi,
    ndre,
    cire,
    ndmi
  ]);

  return result
    .updateMask(clearMask)
    .copyProperties(image, ['system:time_start']);
}


// Process Sentinel-2 images
var indexCollection = sentinel2.map(calculateIndices);

print('PROCESSED IMAGE COUNT:', indexCollection.size());


// =============================================================
// STEP 5: CHOOSE THE INDEX TO EXPORT
// =============================================================

var indexName;
var fileName;

if (STEP === 5) {

  indexName = 'NDVI';
  fileName = 'AGE418_NDVI';

}
else if (STEP === 6) {

  indexName = 'EVI';
  fileName = 'AGE418_EVI';

}
else if (STEP === 7) {

  indexName = 'SAVI';
  fileName = 'AGE418_SAVI';

}
else if (STEP === 8) {

  indexName = 'MSAVI2';
  fileName = 'AGE418_MSAVI2';

}
else if (STEP === 9) {

  indexName = 'GNDVI';
  fileName = 'AGE418_GNDVI';

}
else if (STEP === 10) {

  indexName = 'NDRE';
  fileName = 'AGE418_NDRE';

}
else if (STEP === 11) {

  indexName = 'CIre';
  fileName = 'AGE418_CIre';

}
else if (STEP === 12) {

  indexName = 'NDMI';
  fileName = 'AGE418_NDMI';

}
else {

  throw new Error('PLEASE SELECT STEP 5 TO 12');

}

print('SELECTED INDEX:', indexName);
print('OUTPUT FILE:', fileName);


// =============================================================
// STEP 6: CREATE FARM-LEVEL TIME SERIES
// =============================================================

// Convert ImageCollection to a list
var imageCount = indexCollection.size();

var imageList = indexCollection.toList(imageCount);

// Create sequence of image positions
var imagePositions = ee.List.sequence(
  0,
  imageCount.subtract(1)
);

// Process each image separately
var perImageTables = imagePositions.map(function(position) {

  var image = ee.Image(
    imageList.get(position)
  );

  var imageDate = ee.Date(
    image.get('system:time_start')
  ).format('YYYY-MM-dd');

  // Calculate mean and valid pixel count per farm
  var reduced = image.select(indexName).reduceRegions({

    collection: farms,

    reducer: ee.Reducer.mean().combine({

      reducer2: ee.Reducer.count(),

      sharedInputs: true

    }),

    scale: 20,

    tileScale: 4

  });

  // Add date and image ID
  var output = reduced.map(function(feature) {

    return feature.set({

      'date': imageDate,

      'image_id': image.get('system:index')

    });

  });

  return output;

});


// Combine all image tables into one FeatureCollection
var farmTimeSeries = ee.FeatureCollection(
  perImageTables
).flatten();

print('TOTAL TIME SERIES RECORDS:', farmTimeSeries.size());

print(
  'SAMPLE OUTPUT RECORD:',
  farmTimeSeries.first()
);


// =============================================================
// STEP 7: EXPORT CSV DIRECTLY TO GOOGLE DRIVE
// =============================================================

Export.table.toDrive({

  collection: farmTimeSeries,

  description: fileName,

  folder: 'AGE418_Mvomero_Results',

  fileNamePrefix: fileName,

  fileFormat: 'CSV'

});

print('====================================');

print('EXPORT TASK CREATED:', fileName);

print('OPEN TASKS AND CLICK RUN');

print('====================================');

