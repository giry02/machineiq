/* Vehicle registration lookup rules. The catalog is a local fixture, not an ERP response. */
(function (root, factory) {
  var common = typeof module === 'object' && module.exports ? require('./common-logic.js') : root.MIQCommon;
  var api = factory(common.vehicle.serial);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MIQVehicleRegistration = api;
})(typeof window !== 'undefined' ? window : globalThis, function (formatSerial) {
  'use strict';
  function normalize(value) { return String(value == null ? '' : value).trim().toUpperCase(); }
  function formatNameplateInput(value, typing) {
    var compact = /^([A-Z0-9]{5})([0-9]{4})([0-9]{5})$/i.exec(value);
    if (compact) return compact.slice(1).join('-');
    if (!typing) return value;
    var boundary = /^([A-Z0-9]{5}(?:-[0-9]{4})?)-{0,2}$/i.exec(value);
    return boundary ? boundary[1] + '-' : value;
  }
  function lookupSerial(value) {
    var serial = formatSerial(normalize(value));
    var parts = serial.split('-').map(function (part) { return part.trim(); });
    if (parts.length < 3 || parts.some(function (part) { return !part; }) || !/^\d+$/.test(parts[1])) return serial;
    var model = parts[0];
    var tail = parts.slice(2).join('-');
    var nameplate = /^[A-Z0-9]{5}$/.test(model) && /^\d{4}$/.test(parts[1]) && /^\d{5}$/.test(tail);
    return model + '-' + (nameplate ? '0' + tail : tail);
  }
  function failure(code, message, field) { return { ok:false, code:code, message:message, field:field || '' }; }
  function initialMeterValue(value, multiplier) {
    var text = String(value == null ? '' : value).trim();
    if (!/^\d+(?:\.\d+)?$/.test(text)) return null;
    var result = Math.round(Number(text) * multiplier);
    return Number.isSafeInteger(result) && result >= 0 ? result : null;
  }
  function initialDistanceMeters(value) { return initialMeterValue(value, 1000); }
  function initialTimeSeconds(value) { return initialMeterValue(value, 3600); }
  function sameVehicle(record, serial, terminal) {
    return formatSerial(normalize(record.vin)) === serial || (terminal !== '' && normalize(record.terminal) === terminal);
  }
  function lookup(catalog, requests, vehicles, serial) {
    serial = lookupSerial(serial);
    if (!serial) return failure('SERIAL_REQUIRED', '차량 일련번호를 입력해 주세요.', 'serial');
    var matches = catalog.filter(function (item) {
      return formatSerial(normalize(item.vin)) === serial;
    });
    if (!matches.length) return failure('NOT_FOUND', '등록 가능한 차량 정보를 찾을 수 없습니다. 일련번호를 다시 확인해 주세요. 현재 지원하지 않는 기종은 추후 지원될 예정입니다.');
    if (matches.length !== 1) return failure('AMBIGUOUS', '차량 정보가 중복되어 담당 딜러를 확인할 수 없습니다. 관리자에게 문의해 주세요.');
    var item = matches[0];
    serial = formatSerial(normalize(item.vin));
    // Internal terminal mapping comes from the resolved catalog record, never user input.
    var terminal = normalize(item.terminal);
    if (!item.model || !item.dealer || !item.dealerCompanyId) return failure('INCOMPLETE', '차량 기종 또는 담당 딜러 정보가 없습니다. 관리자에게 문의해 주세요.');
    if (vehicles.some(function (vehicle) { return sameVehicle(vehicle, serial, terminal); }) || requests.some(function (record) { return record.status === 'APRV' && sameVehicle(record, serial, terminal); })) {
      return failure('REGISTERED', '이미 등록된 차량입니다.');
    }
    if (requests.some(function (record) { return record.status === 'REQ' && sameVehicle(record, serial, terminal); })) {
      return failure('PENDING', '이미 등록 신청한 차량입니다. 내 차량신청 진행 현황을 확인해 주세요.');
    }
    return { ok:true, item:Object.assign({}, item), message:'조회된 차량 정보와 담당 딜러를 확인한 후 등록해 주세요.' };
  }
  function create(catalog, readRequests, readVehicles) {
    var confirmedSerial = null;
    function invalidate() { confirmedSerial = null; }
    function search(serial) {
      invalidate();
      var result = lookup(catalog, readRequests(), readVehicles(), serial);
      if (result.ok) confirmedSerial = normalize(serial);
      return result;
    }
    function confirm(serial) {
      if (confirmedSerial === null || confirmedSerial !== normalize(serial)) {
        invalidate();
        return failure('LOOKUP_REQUIRED', '차량 정보를 다시 조회한 후 등록해 주세요.');
      }
      // Recheck pending/approved state immediately before registration.
      var result = lookup(catalog, readRequests(), readVehicles(), serial);
      if (!result.ok) invalidate();
      return result;
    }
    return { search:search, confirm:confirm, invalidate:invalidate };
  }
  return { formatSerial:formatSerial, formatNameplateInput:formatNameplateInput, initialDistanceMeters:initialDistanceMeters, initialTimeSeconds:initialTimeSeconds, lookup:lookup, create:create };
});
