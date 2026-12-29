/************************************************************
 AGE 418 – MVOMERO PRECISION AGRICULTURE
 STEP 3: NDVI SEASONAL MAPS

 Study Area: Mvomero, Morogoro, Tanzania
 Farms: F01–F06
 Period: 2021–2025
 Satellite: Sentinel-2 Level-2A Harmonized
 Index: NDVI
************************************************************/

// ==========================================================
// 1. LOAD FARM BOUNDARIES
// ==========================================================

var farms = ee.FeatureCollection(
  'projects/age418-mvomero-2026/assets/AGE418_Farms_GEE'
);

print('TOTAL FARMS:', farms.size());
print('FARM IDs:', farms.aggregate_array('Farm_ID').distinct());

// ==========================================================
// 2. STUDY AREA AND MAP SETTINGS
// ==========================================================

var studyArea = farms.geometry();

Map.setOptions('HYBRID');
Map.centerObject(farms, 12);

// Farm boundaries
Map.addLayer(
  farms.style({
    color: 'FFFFFF',
    fillColor: '00000000',
    width: 2
  }),
  {},
  'Farm Boundaries F01–F06',
  true
);

// ==========================================================
// 3. SENTINEL-2 CLOUD MASKING
// ==========================================================

function maskS2Clouds(image) {

  var scl = image.select('SCL');

  // Remove no-data, saturated, shadow, cloud and snow pixels
  var mask = scl.neq(0)
    .and(scl.neq(1))
    .and(scl.neq(3))
    .and(scl.neq(8))
    .and(scl.neq(9))
    .and(scl.neq(10))
    .and(scl.neq(11));

  return image.updateMask(mask)
    .copyProperties(image, ['system:time_start']);
}

// ==========================================================
// 4. NDVI CALCULATION
// ==========================================================

function calculateNDVI(image) {

  var ndvi = image.normalizedDifference(['B8', 'B4'])
    .rename('NDVI');

  return ndvi.copyProperties(
    image,
    ['system:time_start']
  );
}

// ==========================================================
// 5. SEASONAL NDVI PROCESSING
// ==========================================================

var years = [2021, 2022, 2023, 2024, 2025];

var seasons = [
  {
    name: 'Masika',
    startMonth: 3,
    startDay: 1,
    endMonth: 8,
    endDay: 1
  },
  {
    name: 'Vuli',
    startMonth: 10,
    startDay: 1,
    endMonth: 3,
    endDay: 1,
    nextYear: true
  }
];

var ndviVis = {
  min: 0,
  max: 0.9,
  palette: [
    '8B0000',
    'FF4500',
    'FFFF00',
    'ADFF2F',
    '32CD32',
    '006400'
  ]
};

// ==========================================================
// 6. CREATE MAPS FOR EACH YEAR AND SEASON
// ==========================================================

years.forEach(function(year) {

  seasons.forEach(function(season) {

    var startDate = ee.Date.fromYMD(
      year,
      season.startMonth,
      season.startDay
    );

    var endYear = season.nextYear ? year + 1 : year;

    var endDate = ee.Date.fromYMD(
      endYear,
      season.endMonth,
      season.endDay
    );

    // Sentinel-2 collection
    var s2 = ee.ImageCollection(
      'COPERNICUS/S2_SR_HARMONIZED'
    )
    .filterBounds(studyArea)
    .filterDate(startDate, endDate)
    .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 80))
    .map(maskS2Clouds);

    print(
      'SENTINEL-2 IMAGE COUNT – ' + year + ' ' + season.name,
      s2.size()
    );

    // Calculate seasonal median NDVI
    var ndviCollection = s2.map(calculateNDVI);

    var seasonalNDVI = ndviCollection
      .median()
      .rename('NDVI')
      .clip(farms);

    // Add map layer
    var layerName = year + ' – ' + season.name + ' NDVI';

    var showLayer = (year === 2021 && season.name === 'Masika');

    Map.addLayer(
      seasonalNDVI,
      ndviVis,
      layerName,
      showLayer
    );

    // ======================================================
    // 7. FARM-LEVEL NDVI SUMMARY
    // ======================================================

    var farmStats = seasonalNDVI.reduceRegions({
      collection: farms,
      reducer: ee.Reducer.mean(),
      scale: 10
    });

    print(
      'FARM NDVI MEAN – ' + year + ' ' + season.name,
      farmStats
    );

    // ======================================================
    // 8. EXPORT NDVI MAP TO GOOGLE DRIVE
    // ======================================================

    Export.image.toDrive({
      image: seasonalNDVI,
      description: 'AGE418_NDVI_' + year + '_' + season.name,
      folder: 'AGE418_Results',
      fileNamePrefix: 'AGE418_NDVI_' + year + '_' + season.name,
      region: studyArea.bounds(),
      scale: 10,
      maxPixels: 1e13,
      fileFormat: 'GeoTIFF'
    });

  });

});

// ==========================================================
// 9. NDVI LEGEND
// ==========================================================

var legend = ui.Panel({
  style: {
    position: 'bottom-left',
    padding: '10px',
    width: '210px'
  }
});

legend.add(ui.Label({
  value: 'NDVI VEGETATION CONDITION',
  style: {
    fontWeight: 'bold',
    fontSize: '13px'
  }
}));

var legendColors = [
  {color: '8B0000', label: 'Very low vegetation'},
  {color: 'FF4500', label: 'Low vegetation'},
  {color: 'FFFF00', label: 'Moderate vegetation'},
  {color: 'ADFF2F', label: 'Moderately high'},
  {color: '32CD32', label: 'High vegetation'},
  {color: '006400', label: 'Very high vegetation'}
];

legendColors.forEach(function(item) {

  var colorBox = ui.Label('', {
    backgroundColor: '#' + item.color,
    padding: '8px',
    margin: '0 8px 5px 0'
  });

  var label = ui.Label(item.label, {
    margin: '0 0 5px 0'
  });

  legend.add(ui.Panel({
    widgets: [colorBox, label],
    layout: ui.Panel.Layout.Flow('horizontal')
  }));

});

Map.add(legend);

// ==========================================================
// 10. COMPLETION MESSAGE
// ==========================================================

print('----------------------------------------');
print('STEP 3: NDVI MAPS COMPLETED');
print('YEARS: 2021–2025');
print('SEASONS: Masika and Vuli');
print('EXPECTED MAPS: 10');
print('EXPORT FOLDER: AGE418_Results');
print('OUTPUT FORMAT: GeoTIFF');
print('----------------------------------------');
