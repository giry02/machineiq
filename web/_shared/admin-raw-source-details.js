/* GitHub review only. Exact-column detail fixtures; all values and IDs are synthetic. */
(function (root, factory) {
  'use strict';
  var detail = factory();
  if (typeof module === 'object' && module.exports) module.exports = detail;
  else root.MIQAdminRawSourceDetails = detail;
})(globalThis.window || globalThis, function () {
  'use strict';

  var zone = 'Asia/Seoul';
  var hourMs = 3600000;
  var collector = 'SYSTEM:DEMO_COLLECTOR';
  var batch = 'SYSTEM:DEMO_BATCH';
  var types = {hour:1, equipment_hour_data:1, lithium:2, lithium_hour_data:2, events:3, equipment_working:3};

  function sqlUtc(value) {
    return value == null ? null : new Date(value).toISOString().replace('T',' ').replace(/Z$/,'');
  }

  function local(moment) {
    // The fixed December 2026 demo packets use Seoul (UTC+09:00), not the browser's zone.
    var time = new Date(Date.parse(moment) + 9 * hourMs).toISOString();
    return {date:time.slice(0,10).replace(/-/g,''), hour:Number(time.slice(11,13))};
  }

  function previous(moment, milliseconds) {
    return sqlUtc(Date.parse(moment) - milliseconds);
  }

  function scale(value, factor) {
    return value == null ? null : Math.floor(value * factor);
  }

  function total(a, b) {
    return a == null || b == null ? null : a + b;
  }

  function received(row, index) {
    return {at:sqlUtc(row.receivedAt), by:row.receivedAt == null ? null : collector, index:index};
  }

  function storedContext(row, type) {
    var index = Number(row.id.slice(-3));
    var engine = row.vehicleId.indexOf('DEMO-ENGINE-') === 0;
    var audit = received(row, index);
    return {
      id:type * 1000 + index,
      equipmentId:row.vehicleId,
      terminalId:Number(row.terminalId),
      company:910001,
      group:row.receivedAt == null ? null : engine ? 920001 : 920002,
      fuel:engine ? 'LM' : 'LI',
      engine:engine,
      when:local(row.utcTime),
      audit:audit
    };
  }

  function hourDetail(row, context) {
    var audit = context.audit;
    var working = row.workingSeconds;
    var distance = row.distanceMeters;
    var loaded = scale(distance,0.35);
    var applied = audit.at == null ? null : context.when.date === '20261229' ? 0 : 1;
    var updated = applied === 0 ? sqlUtc('2026-12-30T00:00:00Z') : audit.at;
    return {
      id:context.id,
      company_id_snapshot:context.company,
      group_id_snapshot:context.group,
      key_on_at:audit.at == null ? null : previous(row.utcTime,hourMs),
      measured_at:sqlUtc(row.utcTime),
      equipment_id_snapshot:context.equipmentId,
      terminal_id:context.terminalId,
      gauge_rate:context.engine && audit.at != null ? 74 - audit.index : null,
      battery_used_amount:null,
      used_fuel:context.engine ? scale(working,0.8) : null,
      distance:distance,
      brake_value:scale(working,0.008),
      event_count:null,
      fault_count:null,
      operating_time:null,
      working_seconds:working,
      idle_seconds:row.idleSeconds,
      actuator_seconds:scale(working,0.5),
      travel_seconds:row.travelSeconds,
      service_count:null,
      engine_total_hours:context.engine && row.odometerKm != null ? 1240 + audit.index : null,
      drive_motor_hours:context.engine ? 0 : 174 + audit.index,
      pump_motor_hours:context.engine ? 0 : 140 + audit.index,
      odometer_km:row.odometerKm,
      lift_operation_count:null,
      loaded_move_distance:loaded,
      unloaded_move_distance:distance == null ? null : distance - loaded,
      weight_sum:scale(working,0.65),
      weight_count:scale(working,0.003),
      seat_off_time:scale(row.idleSeconds,0.05),
      schedule_source_snapshot:context.group == null ? null : 'G',
      work_start_time_snapshot:context.group == null ? null : '08:00',
      work_end_time_snapshot:context.group == null ? null : '17:00',
      break_minutes_snapshot:context.group == null ? null : 60,
      holiday_type_snapshot:context.group == null ? null : 0,
      scheduled_seconds_snapshot:context.group == null ? null : 28800,
      timezone_id:zone,
      local_working_date:context.when.date,
      local_hour:context.when.hour,
      battery_charge_count:null,
      fuel_type_code:context.fuel,
      lift_operation_time:null,
      created_at:audit.at,
      created_by:audit.by,
      updated_at:updated,
      updated_by:applied === 0 ? batch : audit.by,
      daily_aggregation_pending:applied
    };
  }

  function lithiumDetail(row, context) {
    var audit = context.audit;
    var haveRange = row.minTemperature != null && row.maxTemperature != null;
    var average = haveRange ? Math.round((row.minTemperature + row.maxTemperature) / 2) : null;
    return {
      id:context.id,
      company_id_snapshot:context.company,
      group_id_snapshot:context.group,
      key_on_at:audit.at == null ? null : previous(row.utcTime,hourMs),
      measured_at:sqlUtc(row.utcTime),
      equipment_id_snapshot:context.equipmentId,
      terminal_id:context.terminalId,
      timezone_id:zone,
      local_working_date:context.when.date,
      local_hour:context.when.hour,
      fuel_type_code:context.fuel,
      charge_value:row.chargeValue,
      discharge_value:row.dischargeValue,
      low_temperature_seconds:row.minTemperature == null ? null : 0,
      min_temperature:row.minTemperature,
      max_temperature:row.maxTemperature,
      min_voltage:row.packVoltage == null ? null : Number((row.packVoltage / 16 - 0.03).toFixed(3)),
      max_voltage:row.packVoltage == null ? null : Number((row.packVoltage / 16 + 0.04).toFixed(3)),
      average_temperatures:average == null ? null : (average - 1) + ',' + average,
      charge_status_flags:row.chargeValue == null ? null : 1,
      battery_status_flags:row.packCurrent == null ? null : row.packCurrent < 0 ? 2 : 1,
      pack_voltage:row.packVoltage,
      pack_current:row.packCurrent,
      smart_charge_flag:null,
      max_average_temperature:average,
      state_of_charge:row.soc,
      created_at:audit.at,
      created_by:audit.by,
      updated_at:audit.at,
      updated_by:audit.by
    };
  }

  function eventDetail(row, context) {
    var audit = context.audit;
    var working = row.workingSeconds;
    var idle = row.idleSeconds;
    var isStart = row.eventCode === 'KEYON';
    var isSample = row.eventCode === 'TEN' || row.eventCode === 'KEYOFF';
    var distance = row.distanceRaw;
    var loaded = scale(distance,0.35);
    return {
      id:context.id,
      equipment_id_snapshot:context.equipmentId,
      terminal_id:context.terminalId,
      terminal_model_code:audit.at == null ? null : 'DEMO-TMS-01',
      company_id_snapshot:context.company,
      group_id_snapshot:context.group,
      started_at:isStart ? sqlUtc(row.utcTime) : null,
      local_working_date:context.when.date,
      key_on_at:sqlUtc(row.keyOnAt),
      measured_at:isSample ? sqlUtc(row.utcTime) : null,
      timezone_id:zone,
      fuel_efficiency:isSample && context.engine ? 4.2 : null,
      distance:distance,
      gauge_rate:context.engine && audit.at != null ? 64 : null,
      used_fuel:context.engine ? scale(working,0.8) : null,
      battery_gauge:!context.engine && isSample ? 8 : null,
      battery_used_amount:!context.engine && isSample ? 1.8 : null,
      battery_charge_count:isStart ? 0 : null,
      operating_time:total(working,idle),
      working_time:working,
      idle_time:idle,
      actuator_time:scale(working,0.5),
      travel_time:scale(working,0.65),
      brake_count:scale(working,0.008),
      pre_operation_check_code:isStart ? '0' : null,
      pre_operation_checked_at:null,
      lcd_use_flag:null,
      process_status:row.processStatus,
      memo:null,
      engine_total_hours:isSample && context.engine ? 1248 : null,
      drive_motor_hours:isSample && !context.engine ? 180.5 : null,
      pump_motor_hours:isSample && !context.engine ? 145.25 : null,
      odometer_km:isSample ? context.engine ? 4127 : 853 : null,
      pallet_count:null,
      total_weight:null,
      lift_operation_count:null,
      loaded_move_distance:loaded,
      unloaded_move_distance:distance == null ? null : Math.round(distance) - loaded,
      weight_sum:scale(working,0.65),
      weight_count:scale(working,0.003),
      weight_case_2:null,
      seat_off_time:scale(idle,0.05),
      fuel_type_code:context.fuel,
      created_at:audit.at,
      created_by:audit.by,
      updated_at:audit.at,
      updated_by:audit.by
    };
  }

  return function rawDetail(tableKey, listFixtureRow) {
    var type = Object.hasOwn(types,tableKey) && types[tableKey];
    if (!type || !listFixtureRow) return null;
    var context = storedContext(listFixtureRow,type);
    var row = type === 1 ? hourDetail(listFixtureRow,context) :
      type === 2 ? lithiumDetail(listFixtureRow,context) : eventDetail(listFixtureRow,context);
    return Object.freeze(row);
  };
});
