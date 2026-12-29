/************************************************************
 AGE 418 – MVOMERO PRECISION AGRICULTURE
 STEP 5: NDMI SEASONAL MAPS

 Study Area: Mvomero, Morogoro, Tanzania
 Farms: F01–F06
 Period: 2021–2025
 Satellite: Sentinel-2 Level-2A Harmonized
 Index: NDMI
************************************************************/

// ==========================================================
// 1. LOAD FARM BOUNDARIES
// ==========================================================

var farms = ee.FeatureCollection(
  'projects/age418-mvomero-2026/assets/AGE418_Farms_GEE'
);

var studyArea = farms.geometry();

print('TOTAL FARMS:', farms.size());
print('FARM IDs:', farms.aggregate_array('Farm_ID').distinct());

// ==========================================================
// 2. MAP SETTINGS
// ==========================================================

Map.setOptions('HYBRID');
Map.centerObject(farms, 12);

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
// 4. NDMI CALCULATION
// ==========================================================

function calculateNDMI(image) {

  var nir = image.select('B8');
  var swir = image.select('B11');

  var ndmi = nir.subtract(swir)
    .divide(nir.add(swir))
    .rename('NDMI');

  return ndmi.copyProperties(
    image,
    ['system:time_start']
  );
}

// ==========================================================
// 5. YEARS AND SEASONS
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

// NDMI visualization
var ndmiVis = {
  min: -0.5,
  max: 0.8,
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
// 6. SEASONAL NDMI PROCESSING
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

    // Sentinel-2 image collection
    var s2 = ee.ImageCollection(
      'COPERNICUS/S2_SR_HARMONIZED'
    )
    .filterBounds(studyArea)
    .filterDate(startDate, endDate)
    .filter(
      ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 80)
    )
    .map(maskS2Clouds);

    print(
      'SENTINEL-2 IMAGE COUNT – ' + year + ' ' + season.name,
      s2.size()
    );

    // Calculate NDMI
    var ndmiCollection = s2.map(calculateNDMI);

    // Seasonal median composite
    var seasonalNDMI = ndmiCollection
      .median()
      .rename('NDMI')
      .clip(farms);

    // ======================================================
    // 7. DISPLAY NDMI MAP
    // ======================================================

    var showLayer = (
      year === 2021 && season.name === 'Masika'
    );

    Map.addLayer(
      seasonalNDMI,
      ndmiVis,
      year + ' – ' + season.name + ' NDMI',
      showLayer
    );

    // ======================================================
    // 8. FARM-LEVEL NDMI STATISTICS
    // ======================================================

    var farmStats = seasonalNDMI.reduceRegions({
      collection: farms,
      reducer: ee.Reducer.mean(),
      scale: 20
    }).map(function(feature) {

      return feature.set({
        Year: year,
        Season: season.name,
        Index: 'NDMI'
      });

    });

    print(
      'FARM NDMI MEAN – ' + year + ' ' + season.name,
      farmStats
    );

    // ======================================================
    // 9. EXPORT NDMI MAP TO GOOGLE DRIVE
    // ======================================================

    Export.image.toDrive({
      image: seasonalNDMI,
      description: 'AGE418_NDMI_' + year + '_' + season.name,
      folder: 'AGE418_Results',
      fileNamePrefix: 'AGE418_NDMI_' + year + '_' + season.name,
      region: studyArea.bounds(),
      scale: 20,
      maxPixels: 1e13,
      fileFormat: 'GeoTIFF'
    });

  });

});

// ==========================================================
// 10. NDMI LEGEND
// ==========================================================

var legend = ui.Panel({
  style: {
    position: 'bottom-left',
    padding: '10px',
    width: '210px'
  }
});

legend.add(ui.Label({
  value: 'NDMI – VEGETATION MOISTURE',
  style: {
    fontWeight: 'bold',
    fontSize: '13px'
  }
}));

var legendColors = [
  {color: '8B0000', label: 'Very low / negative'},
  {color: 'FF4500', label: 'Low moisture'},
  {color: 'FFFF00', label: 'Moderate moisture'},
  {color: 'ADFF2F', label: 'Moderately high'},
  {color: '32CD32', label: 'High moisture'},
  {color: '006400', label: 'Very high moisture'}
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
// 11. COMPLETION MESSAGE
// ==========================================================

print('----------------------------------------');
print('STEP 5: NDMI MAPS COMPLETED');
print('YEARS: 2021–2025');
print('SEASONS: Masika and Vuli');
print('EXPECTED MAPS: 10');
print('EXPORT FOLDER: AGE418_Results');
print('OUTPUT FORMAT: GeoTIFF');
print('SPATIAL RESOLUTION: 20 METRES');
print('----------------------------------------');
