/* Shared fixture and session storage for the WEB approval screens and the menu count. */
(function (root) {
  'use strict';

  var common = root.MIQCommon;
  var USER_STORAGE_KEY = 'linq.management.userRequests.v2';
  var CHANGE_EVENT = 'miq:management-requests-changed';
  var DEALER_COMPANY_ID = 151;
  var DEALER = '밥캣코리아 중부딜러';

    var principals = {
      dealer_owner: 'dealer.park@sejonglog.co.kr', dealer_staff: 'staff.jung@sejonglog.co.kr',
      customer_owner: 'leader.yoon@customer.co.kr', customer_staff: 'user.oh@customer.co.kr'
    };

  function currentDemoRequests(legacy, ageDays) {
    return legacy.map(function (record, index) {
      var date = common.dates.addDays(common.dates.today(), -ageDays[index]);
      var registered = common.dates.format(date) + record.registered.slice(10);
      var processed = '';
      if (record.processed) {
        var elapsed = Date.parse(record.processed.replace(' ', 'T')) - Date.parse(record.registered.replace(' ', 'T'));
        var completed = new Date(Date.parse(registered.replace(' ', 'T')) + elapsed);
        processed = common.dates.format(completed) + ' ' + String(completed.getHours()).padStart(2, '0') + ':' + String(completed.getMinutes()).padStart(2, '0');
      }
      return Object.assign({}, record, { registered: registered, processed: processed, demoDateRevision: '20260915-current' });
    });
  }

    function seedUserRequests() {
      return [
        { id:'UR-20260706-01', email:'kim.jh@sejong.co.kr', name:'김지훈', role:'고객 직원', company:'(주)세종물류중부지점', phone:'010-****-4821', registered:'2026-07-06 09:41', processed:'', status:'REQ', processor:'', processorRole:'', reason:'', approverId:principals.customer_owner, group:'' },
        { id:'UR-20260705-01', email:'park.sy@sejong.co.kr', name:'박서연', role:'딜러 직원', company:'세종모터스', phone:'010-****-5720', registered:'2026-07-05 16:22', processed:'', status:'REQ', processor:'', processorRole:'', reason:'', approverId:principals.dealer_owner, group:'전체' },
        { id:'UR-20260703-01', email:'ceo@daeyoung-eng.co.kr', name:'정대영', role:'딜러 대표', company:'대영엔지니어링(주)', phone:'010-****-3301', registered:'2026-07-03 11:08', processed:'', status:'REQ', processor:'', processorRole:'', reason:'', approverId:'internal', group:'전체' },
        { id:'UR-20260702-01', email:'lee.ms@minsoo-log.kr', name:'이민수', role:'고객 대표', company:'민수물류', phone:'010-****-6244', registered:'2026-07-02 14:55', processed:'', status:'REQ', processor:'', processorRole:'', reason:'', approverId:principals.dealer_owner, group:'전체' },
        { id:'UR-20260621-01', email:'cho.hj@sejong.co.kr', name:'조현지', role:'고객 직원', company:'(주)세종물류중부지점', phone:'010-****-9018', registered:'2026-06-21 13:20', processed:'2026-06-22 10:14', status:'APRV', processor:'윤태호', processorRole:'고객 대표', reason:'', approverId:principals.customer_owner, group:'테스트그룹' },
        { id:'UR-20260612-01', email:'leader.han@hanbit.co.kr', name:'한지민', role:'고객 대표', company:'한빛산업', phone:'010-****-1184', registered:'2026-06-12 08:44', processed:'2026-06-13 11:08', status:'APRV', processor:'박민아', processorRole:'딜러 대표', reason:'', approverId:principals.dealer_owner, group:'전체' },
        { id:'UR-20260530-01', email:'dealer.temp@sejonglog.co.kr', name:'강도윤', role:'딜러 직원', company:'세종모터스', phone:'010-****-7732', registered:'2026-05-30 16:12', processed:'2026-06-01 09:21', status:'RJCT', processor:'박민아', processorRole:'딜러 대표', reason:'재직 확인 서류가 첨부되지 않았습니다.', approverId:principals.dealer_owner, group:'전체' }
      ];
    }

    function seedVehicleRequests(scope) {
      if (scope.onboarding) return [];
      return [
        { id:'VR-20260706-01', vin:'FBH28_331470041', terminal:'331470041', dealer:scope.dealer, company:scope.company, requesterName:'윤태호', requesterRole:'고객 대표', registered:'2026-07-06 10:05', processed:'', status:'REQ', processorName:'', processorRole:'', reason:'', model:'B28S-7', type:'리튬', year:'2026' },
        { id:'VR-20260704-01', vin:'FBD22_113920233', terminal:'113920233', dealer:scope.dealer, company:scope.company, requesterName:'윤태호', requesterRole:'고객 대표', registered:'2026-07-04 14:26', processed:'', status:'REQ', processorName:'', processorRole:'', reason:'', model:'D22S-9', type:'엔진', year:'2025' },
        { id:'VR-20260703-01', vin:'FBA28_224250512', terminal:'224250512', dealer:scope.dealer, company:scope.company, requesterName:'윤태호', requesterRole:'고객 대표', registered:'2026-07-03 09:12', processed:'', status:'REQ', processorName:'', processorRole:'', reason:'', model:'B28S-7', type:'리튬', year:'2026' },
        { id:'VR-20260616-01', vin:'FBA35_000427', terminal:'224250427', dealer:scope.dealer, company:scope.company, requesterName:'윤태호', requesterRole:'고객 대표', registered:'2026-06-16 11:40', processed:'2026-06-18 09:22', status:'APRV', processorName:'박민아', processorRole:'딜러 대표', reason:'', model:'B35S-7', type:'리튬', year:'2024' },
        { id:'VR-20260610-01', vin:'FBH30_331470028', terminal:'331470028', dealer:scope.dealer, company:scope.company, requesterName:'윤태호', requesterRole:'고객 대표', registered:'2026-06-10 09:30', processed:'2026-06-11 15:08', status:'APRV', processorName:'박민아', processorRole:'딜러 대표', reason:'', model:'B30S-7', type:'리튬', year:'2025' },
        { id:'VR-20260527-01', vin:'FBA22_000388', terminal:'224250388', dealer:scope.dealer, company:scope.company, requesterName:'윤태호', requesterRole:'고객 대표', registered:'2026-05-27 13:12', processed:'2026-05-28 10:44', status:'APRV', processorName:'박민아', processorRole:'딜러 대표', reason:'', model:'B22S-7', type:'납산', year:'2021' },
        { id:'VR-20260513-01', vin:'FBA20_000203', terminal:'224250203', dealer:scope.dealer, company:scope.company, requesterName:'윤태호', requesterRole:'고객 대표', registered:'2026-05-13 10:05', processed:'2026-05-14 16:30', status:'APRV', processorName:'박민아', processorRole:'딜러 대표', reason:'', model:'B20S-7', type:'리튬', year:'2025' },
        { id:'VR-20260428-01', vin:'FBD18_000156', terminal:'113920156', dealer:scope.dealer, company:scope.company, requesterName:'윤태호', requesterRole:'고객 대표', registered:'2026-04-28 15:40', processed:'2026-04-29 09:18', status:'APRV', processorName:'박민아', processorRole:'딜러 대표', reason:'', model:'D18S-9', type:'엔진', year:'2023' },
        { id:'VR-20260414-01', vin:'FBA16_000311', terminal:'224250311', dealer:scope.dealer, company:scope.company, requesterName:'윤태호', requesterRole:'고객 대표', registered:'2026-04-14 15:03', processed:'2026-04-16 10:11', status:'RJCT', processorName:'박민아', processorRole:'딜러 대표', reason:'동일 단말기 ID가 다른 차량에 연결되어 있습니다.', model:'B16S-7', type:'납산', year:'2022' },
        { id:'VR-20260401-01', vin:'FBD25_000901', terminal:'113920901', dealer:scope.dealer, company:scope.company, requesterName:'윤태호', requesterRole:'고객 대표', registered:'2026-04-01 17:22', processed:'2026-04-02 11:26', status:'RJCT', processorName:'박민아', processorRole:'딜러 대표', reason:'일련번호와 등록 장비 정보가 일치하지 않습니다.', model:'D25S-9', type:'엔진', year:'2022' }
      ].map(function (record) {
        record.companyId = scope.companyId;
        record.dealerCompanyId = scope.dealerCompanyId;
        record.rentalCompanyId = null;
        record.rentalCompanyName = '해당 없음';
        record.groupId = null;
        record.requesterId = scope.requesterIds.customer_owner;
        return record;
      });
    }

  function vehicleScope(onboarding) {
    var companyId = onboarding ? onboarding.companyId : 33767;
    return {
      onboarding: !!onboarding,
      company: onboarding ? onboarding.company : '(주)세종물류중부지점',
      companyId: companyId,
      dealer: DEALER,
      dealerCompanyId: DEALER_COMPANY_ID,
      storageKey: 'linq.management.vehicleRequests.v5:' + companyId + ':' + DEALER_COMPANY_ID,
      requesterIds: { customer_owner: 'CUS-OWNER-' + companyId, customer_staff: 'CUS-STAFF-' + companyId + '-01' }
    };
  }

  function write(key, records) {
    try {
      root.sessionStorage.setItem(key, JSON.stringify(records));
      return true;
    } catch (error) {
      return false;
    }
  }

  function load(key, legacy, ages) {
    var current = currentDemoRequests(legacy, ages);
    try {
      var stored = JSON.parse(root.sessionStorage.getItem(key) || 'null');
      if (!Array.isArray(stored)) return current;
      var changed = false;
      var migrated = stored.map(function (record) {
        var index = legacy.findIndex(function (seed) { return seed.id === record.id; });
        var seed = legacy[index];
        // Refresh untouched fixture dates and preserve processed records.
        if (!seed || record.demoDateRevision || record.registered !== seed.registered ||
            record.processed !== seed.processed || record.status !== seed.status) return record;
        changed = true;
        return Object.assign({}, record, {
          registered: current[index].registered,
          processed: current[index].processed,
          demoDateRevision: current[index].demoDateRevision
        });
      });
      if (changed) write(key, migrated);
      return migrated;
    } catch (error) {
      return current;
    }
  }

  function save(key, records) {
    if (!write(key, records)) return false;
    root.dispatchEvent(new CustomEvent(CHANGE_EVENT));
    return true;
  }

  function loadUserRequests() {
    return load(USER_STORAGE_KEY, seedUserRequests(), [1, 2, 3, 4, 10, 16, 22]);
  }

  function loadVehicleRequests(scope, empty) {
    return empty ? [] : load(scope.storageKey, seedVehicleRequests(scope), [1, 3, 4, 7, 10, 13, 16, 19, 22, 25]);
  }

  function vehicleDistanceKey(scope, vin) {
    return scope.storageKey + ':initial-distance:' + encodeURIComponent(String(vin));
  }

  function vehicleMetersKey(scope, vin) {
    return scope.storageKey + ':initial-meters:' + encodeURIComponent(String(vin));
  }

  function validMeter(value) {
    return Number.isSafeInteger(value) && value >= 0;
  }

  function loadVehicleInitialMetrics(scope, vin, registrationMeters, registrationSeconds) {
    var distance = registrationMeters;
    try {
      var metrics = JSON.parse(root.sessionStorage.getItem(vehicleMetersKey(scope, vin)) || 'null');
      if (metrics && validMeter(metrics.distance) && validMeter(metrics.seconds)) return metrics;
      var stored = root.sessionStorage.getItem(vehicleDistanceKey(scope, vin));
      if (stored != null && validMeter(Number(stored))) distance = Number(stored);
    } catch (error) { /* The registration baseline remains the fallback. */ }
    return { distance: validMeter(distance) ? distance : 0, seconds: validMeter(registrationSeconds) ? registrationSeconds : 0 };
  }

  function saveVehicleInitialMetrics(scope, vin, distance, seconds) {
    if (!validMeter(distance) || !validMeter(seconds)) return false;
    try {
      root.sessionStorage.setItem(vehicleMetersKey(scope, vin), JSON.stringify({ distance: distance, seconds: seconds }));
      return true;
    } catch (error) {
      return false;
    }
  }

  function isUserInScope(record, role) {
    return !!record && record.approverId === (principals[role] || '') &&
      (role !== 'dealer_owner' || record.role === '딜러 직원');
  }

  function isDealerVehicle(record, scope) {
    return !!record && (record.dealerCompanyId != null ?
      Number(record.dealerCompanyId) === scope.dealerCompanyId : record.dealer === scope.dealer);
  }

  function dealerPendingCount(emptyVehicles) {
    var scope = vehicleScope(null);
    var users = loadUserRequests().filter(function (record) {
      return isUserInScope(record, 'dealer_owner') && record.status === 'REQ';
    });
    var vehicles = loadVehicleRequests(scope, emptyVehicles).filter(function (record) {
      return isDealerVehicle(record, scope) && record.status === 'REQ';
    });
    return users.length + vehicles.length;
  }

  root.MIQManagementRequests = {
    changeEvent: CHANGE_EVENT,
    principals: principals,
    vehicleScope: vehicleScope,
    isUserInScope: isUserInScope,
    isDealerVehicle: isDealerVehicle,
    dealerPendingCount: dealerPendingCount,
    loadUserRequests: loadUserRequests,
    loadVehicleRequests: loadVehicleRequests,
    loadVehicleInitialMetrics: loadVehicleInitialMetrics,
    saveVehicleInitialMetrics: saveVehicleInitialMetrics,
    saveUserRequests: function (records) { return save(USER_STORAGE_KEY, records); },
    saveVehicleRequests: function (scope, records) { return save(scope.storageKey, records); }
  };
})(window);
