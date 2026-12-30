const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const listFixtures = require('../web/_shared/admin-raw-source-fixtures.js');
const schema = require('../web/_shared/admin-raw-source-schema.js');
const detail = require('../web/_shared/admin-raw-source-details.js');

const tables = [
  ['hour', 'equipment-hour-data-schema.sql', 47],
  ['lithium', 'lithium-hour-data-schema.sql', 30],
  ['events', 'equipment-working-schema.sql', 47]
];
const excluded = /^(?:shock_|nfc_|(?:start|end)_(?:latitude|longitude)_ciphertext$)/;
const ddlDirectory = process.env.MIQ_RAW_SOURCE_DDL_DIR;

for (const [key, file, count] of tables) {
  test(`${key}: the synthetic rows match every visible physical column`, () => {
    const names = schema[key].map(([name]) => name);
    assert.equal(names.length, count);
    assert.equal(new Set(names).size, count);
    assert.equal(names.some(name => excluded.test(name)), false);
    for (const name of ['event_code', 'received_at', 'vehicle_id']) assert.ok(!names.includes(name));
    for (const [name, unit, label] of schema[key]) {
      assert.match(name, /^[a-z][a-z_0-9]*$/);
      assert.ok(typeof unit === 'string' && unit.trim());
      assert.match(label, /[가-힣]/, `${key}.${name} has a Korean logical label`);
    }
    for (const row of listFixtures[key]) {
      const values = detail(key, row);
      assert.deepEqual(Object.keys(values).sort(), [...names].sort(), row.id);
      assert.equal(values.terminal_id, Number(row.terminalId));
      assert.equal(values.equipment_id_snapshot, row.vehicleId);
      assert.ok(Object.values(values).every(value => value === null || typeof value === 'string' || Number.isFinite(value)), row.id);
    }
  });

  test(`${key}: DDL column order and coverage`, {skip: !ddlDirectory}, () => {
    const ddl = readFileSync(join(ddlDirectory, file), 'utf8');
    const names = [...ddl.matchAll(/^ {4}([a-z][a-z_0-9]*)\s+[A-Z][A-Z0-9]*(?:\(\d+\))?\s+(?:NOT NULL|DEFAULT|NULL)\b/gm)]
      .map(([,name]) => name).filter(name => !excluded.test(name));
    assert.deepEqual(schema[key].map(([name]) => name), names);
  });
}

test('detail preserves known zero, missing data, decimal, and separate event timestamps', () => {
  const withSocZero = listFixtures.lithium.find(row => row.soc === 0);
  const withoutSoc = listFixtures.lithium.find(row => row.soc === null);
  assert.equal(detail('lithium', withSocZero).state_of_charge, 0);
  assert.equal(detail('lithium', withoutSoc).state_of_charge, null);
  const rawEvent = detail('events', listFixtures.events.find(row => row.distanceRaw === 315.5));
  assert.equal(rawEvent.distance, 315.5);
  const keyOn = detail('events', listFixtures.events.find(row => row.eventCode === 'KEYON'));
  const keyOff = detail('events', listFixtures.events.find(row => row.eventCode === 'KEYOFF'));
  assert.ok(keyOn.started_at && !keyOn.measured_at);
  assert.ok(!keyOff.started_at && keyOff.measured_at);
});

test('logical names distinguish operational data from record timestamps and IDs', () => {
  const label = (table, key) => schema[table].find(([name]) => name === key)[2];
  assert.equal(label('hour', 'working_seconds'), '작업 시간');
  assert.equal(label('lithium', 'state_of_charge'), '배터리 잔량');
  assert.equal(label('events', 'measured_at'), '측정 시각');
  const eventTimes = ['started_at','key_on_at','measured_at','created_at','updated_at'];
  assert.equal(new Set(eventTimes.map(key => label('events', key))).size, eventTimes.length);
});
