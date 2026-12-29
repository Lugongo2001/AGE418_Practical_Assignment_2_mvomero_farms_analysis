
/************************************************************
 AGE 418 – MVOMERO PRECISION AGRICULTURE
 STEP 6: SENTINEL-1 RADAR MAPS

 Study Area: Mvomero, Morogoro, Tanzania
 Farms: F01–F06
 Period: 2021–2025
 Satellite: Sentinel-1 GRD
 Polarization: VV and VH
 Index: Dual-polarization RVI
 Orbit: ASCENDING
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
// 3. SENTINEL-1 IMAGE COLLECTION
// ==========================================================

var sentinel1 = ee.ImageCollection('COPERNICUS/S1_GRD')
  .filterBounds(studyArea)
  .filter(ee.Filter.eq('instrumentMode', 'IW'))
  .filter(ee.Filter.eq('orbitProperties_pass', 'ASCENDING'))
  .filter(ee.Filter.eq('resolution_meters', 10))
  .filter(
    ee.Filter.listContains(
      'transmitterReceiverPolarisation', 'VV'
    )
  )
  .filter(
    ee.Filter.listContains(
      'transmitterReceiverPolarisation', 'VH'
    )
  );

print('SENTINEL-1 TOTAL IMAGES:', sentinel1.size());

print(
  'SENTINEL-1 FIRST IMAGE:',
  sentinel1.first()
);

// ==========================================================
// 4. CONVERT dB TO LINEAR POWER AND FILTER SPECKLE
// ==========================================================

function prepareRadar(image) {

  // Convert dB backscatter to linear power
  var vvLinear = ee.Image(10)
    .pow(image.select('VV').divide(10))
    .rename('VV_linear');

  var vhLinear = ee.Image(10)
    .pow(image.select('VH').divide(10))
    .rename('VH_linear');

  // Apply spatial median speckle filtering in linear power
  var filtered = ee.Image.cat([
    vvLinear,
    vhLinear
  ]).focal_median({
    radius: 30,
    kernelType: 'circle',
    units: 'meters'
  });

  return filtered.copyProperties(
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

// Visualization parameters
var vvVis = {
  min: -25,
  max: 0,
  palette: ['000000', '555555', 'AAAAAA', 'FFFFFF']
};

var vhVis = {
  min: -32,
  max: -5,
  palette: ['000000', '555555', 'AAAAAA', 'FFFFFF']
};

var rviVis = {
  min: 0,
  max: 2,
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
// 6. SEASONAL RADAR PROCESSING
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

    // Filter Sentinel-1 by season
    var seasonalCollection = sentinel1
      .filterDate(startDate, endDate);

    print(
      'SENTINEL-1 IMAGE COUNT – ' +
      year + ' ' + season.name,
      seasonalCollection.size()
    );

    // Convert to linear power and apply speckle filtering
    var preparedCollection = seasonalCollection.map(
      prepareRadar
    );

    // Seasonal median in linear power
    var seasonalLinear = preparedCollection.median();

    var vvLinear = seasonalLinear.select('VV_linear');
    var vhLinear = seasonalLinear.select('VH_linear');

    // Convert seasonal median back to dB
    var vvDb = vvLinear.log()
      .divide(Math.LN10)
      .multiply(10)
      .rename('VV_dB')
      .clip(farms);

    var vhDb = vhLinear.log()
      .divide(Math.LN10)
      .multiply(10)
      .rename('VH_dB')
      .clip(farms);

    // Dual-polarization Radar Vegetation Index
    // Calculated using linear power, not dB
    var rvi = vhLinear.multiply(4)
      .divide(vvLinear.add(vhLinear))
      .rename('RVI')
      .clip(farms);

    // ======================================================
    // 7. DISPLAY VV, VH AND RVI MAPS
    // ======================================================

    var showFirst = (
      year === 2021 && season.name === 'Masika'
    );

    Map.addLayer(
      vvDb,
      vvVis,
      year + ' – ' + season.name + ' VV (dB)',
      showFirst
    );

    Map.addLayer(
      vhDb,
      vhVis,
      year + ' – ' + season.name + ' VH (dB)',
      false
    );

    Map.addLayer(
      rvi,
      rviVis,
      year + ' – ' + season.name + ' RVI',
      false
    );

    // ======================================================
    // 8. FARM-LEVEL RADAR STATISTICS
    // ======================================================

    var radarImage = ee.Image.cat([
      vvDb,
      vhDb,
      rvi
    ]);

    var farmStats = radarImage.reduceRegions({
      collection: farms,
      reducer: ee.Reducer.mean(),
      scale: 10
    }).map(function(feature) {

      return feature.set({
        Year: year,
        Season: season.name
      });

    });

    print(
      'FARM RADAR MEAN – ' + year + ' ' + season.name,
      farmStats
    );

    // ======================================================
    // 9. EXPORT VV MAP
    // ======================================================

    Export.image.toDrive({
      image: vvDb,
      description: 'AGE418_S1_VV_' + year + '_' + season.name,
      folder: 'AGE418_Results',
      fileNamePrefix: 'AGE418_S1_VV_' + year + '_' + season.name,
      region: studyArea.bounds(),
      scale: 10,
      maxPixels: 1e13,
      fileFormat: 'GeoTIFF'
    });

    // ======================================================
    // 10. EXPORT VH MAP
    // ======================================================

    Export.image.toDrive({
      image: vhDb,
      description: 'AGE418_S1_VH_' + year + '_' + season.name,
      folder: 'AGE418_Results',
      fileNamePrefix: 'AGE418_S1_VH_' + year + '_' + season.name,
      region: studyArea.bounds(),
      scale: 10,
      maxPixels: 1e13,
      fileFormat: 'GeoTIFF'
    });

    // ======================================================
    // 11. EXPORT RVI MAP
    // ======================================================

    Export.image.toDrive({
      image: rvi,
      description: 'AGE418_S1_RVI_' + year + '_' + season.name,
      folder: 'AGE418_Results',
      fileNamePrefix: 'AGE418_S1_RVI_' + year + '_' + season.name,
      region: studyArea.bounds(),
      scale: 10,
      maxPixels: 1e13,
      fileFormat: 'GeoTIFF'
    });

  });

});

// ==========================================================
// 12. RADAR LEGEND
// ==========================================================

var legend = ui.Panel({
  style: {
    position: 'bottom-left',
    padding: '10px',
    width: '220px'
  }
});

legend.add(ui.Label({
  value: 'SENTINEL-1 RADAR MAPS',
  style: {
    fontWeight: 'bold',
    fontSize: '13px'
  }
}));

legend.add(ui.Label('VV and VH: Backscatter in dB'));
legend.add(ui.Label('RVI: Dual-pol radar vegetation index'));

Map.add(legend);

// ==========================================================
// 13. COMPLETION MESSAGE
// ==========================================================

print('----------------------------------------');
print('STEP 6: SENTINEL-1 RADAR MAPS COMPLETED');
print('YEARS: 2021–2025');
print('SEASONS: Masika and Vuli');
print('VV MAPS: 10');
print('VH MAPS: 10');
print('RVI MAPS: 10');
print('TOTAL EXPECTED MAPS: 30');
print('ORBIT: ASCENDING');
print('EXPORT FOLDER: AGE418_Results');
print('OUTPUT FORMAT: GeoTIFF');
print('----------------------------------------');
