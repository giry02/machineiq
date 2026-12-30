(function (root, factory) {
  'use strict';
  var fixtures = factory();
  if (typeof module === 'object' && module.exports) module.exports = fixtures;
  else root.MIQAdminRawSourceFixtures = fixtures;
})(globalThis.window || globalThis, function () {
  'use strict';

  // Public GitHub mock only. All identifiers, readings and receipt times are fabricated.
  var days = { 29: '2026-12-29', 30: '2026-12-30' };
  var terminals = {
    engine: ['900000101', 'DEMO-ENGINE-001'],
    lithium: ['900000102', 'DEMO-LITHIUM-001'],
    secondary: ['900000103', 'DEMO-LITHIUM-002']
  };

  function utc(day, time) {
    return time === null ? null : days[day] + 'T' + time + 'Z';
  }

  function row(kind, index, terminal, day, measured, received, values) {
    return Object.freeze(Object.assign({
      id: 'DEMO-' + kind + '-' + String(index + 1).padStart(3, '0'),
      terminalId: terminals[terminal][0],
      vehicleId: terminals[terminal][1],
      localDate: days[day],
      utcTime: utc(day, measured),
      receivedAt: utc(day, received)
    }, values));
  }

  var hour = [
    ['engine', 29, '00:00:00', '00:00:08', 2120, 920, 1335, 1480, 4120, null],
    ['engine', 29, '01:00:00', '01:00:06', 2070, 990, 1220, 1357, 4121, null],
    ['engine', 29, '02:00:00', '02:00:05', 1730, 1320, 960, 1082, 4122, null],
    ['engine', 29, '03:00:00', '03:00:09', 0, 600, 0, 0, 4122, null],
    ['engine', 29, '04:00:00', '04:00:05', 880, 610, 475, 511, 4123, null],
    ['engine', 29, '05:00:00', '05:00:11', 1860, null, 970, 984, 4124, null],
    ['engine', 29, '06:00:00', '06:00:06', 2450, 450, 1590, 1825, 4126, null],
    ['engine', 29, '07:00:00', '07:00:04', 1800, 680, 1130, 1238, 4127, null],
    ['lithium', 29, '07:00:00', '07:00:08', 1610, 720, 820, 863, 852, 41],
    ['engine', 30, '00:00:00', '00:00:07', 1775, 920, 1230, 1204, 4128, null],
    ['engine', 30, '01:00:00', '01:00:05', 2140, 660, 1420, 1596, 4130, null],
    ['engine', 30, '02:00:00', '02:00:06', 1840, 775, 1170, 1240, 4131, null],
    ['engine', 30, '03:00:00', '03:00:11', 1510, 910, 910, 972, 4132, null],
    ['engine', 30, '04:00:00', '04:00:05', 0, 0, 0, 0, 4132, null],
    ['engine', 30, '05:00:00', '05:00:07', 2110, 720, 1350, 1405, 4134, null],
    ['engine', 30, '06:00:00', '06:00:04', 2060, 830, 1360, 1531, 4135, null],
    ['lithium', 30, '06:00:00', '06:00:13', 1410, 800, 767, 813, 853, 0],
    ['engine', 30, '07:00:00', null, 1560, 1050, 950, null, null, null]
  ].map(function (item, index) {
    return row('HOUR', index, item[0], item[1], item[2], item[3], {
      workingSeconds: item[4], idleSeconds: item[5], travelSeconds: item[6],
      distanceMeters: item[7], odometerKm: item[8], batteryGauge: item[9]
    });
  });

  var lithium = [
    ['lithium', 29, '06:00:00', '06:00:04', 49, 51.4, -18.2, 12, 18, 0, 840],
    ['lithium', 29, '07:00:00', '07:00:08', 41, 50.9, -16.1, 13, 20, 0, 792],
    ['secondary', 29, '07:10:00', '07:10:06', 100, 53.1, 0, 11, 16, 0, 0],
    ['lithium', 30, '05:00:00', '05:00:07', 8, 49.1, -8.5, 10, null, 0, 460],
    ['lithium', 30, '06:00:00', '06:00:13', 0, 47.5, -2.4, 9, 15, 0, 120],
    ['secondary', 30, '06:20:00', null, null, null, null, null, null, null, null]
  ].map(function (item, index) {
    return row('LITHIUM', index, item[0], item[1], item[2], item[3], {
      soc: item[4], packVoltage: item[5], packCurrent: item[6], minTemperature: item[7],
      maxTemperature: item[8], chargeValue: item[9], dischargeValue: item[10]
    });
  });

  var events = [
    ['engine', 29, '06:40:00', '06:40:05', 'KEYON', '06:40:00', null, 0, 0, 0],
    ['engine', 29, '06:50:00', '06:50:05', 'TEN', '06:40:00', null, 410, 180, 397],
    ['engine', 29, '07:00:00', '07:00:07', 'TEN', '06:40:00', null, 760, 320, 701],
    ['engine', 29, '07:05:00', '07:05:08', 'KEYOFF', '06:40:00', '1', 1010, 356, 945],
    ['lithium', 30, '06:02:00', null, null, null, null, null, null, null],
    ['lithium', 30, '06:12:00', '06:12:09', 'TEN', '06:02:00', null, 340, 50, 315.5]
  ].map(function (item, index) {
    return row('EVENT', index, item[0], item[1], item[2], item[3], {
      eventCode: item[4], keyOnAt: utc(item[1], item[5]), processStatus: item[6],
      workingSeconds: item[7], idleSeconds: item[8], distanceRaw: item[9]
    });
  });

  return Object.freeze({
    hour: Object.freeze(hour), lithium: Object.freeze(lithium), events: Object.freeze(events)
  });
});
