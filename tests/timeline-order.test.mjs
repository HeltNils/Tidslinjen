import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const context = { window: {} };
vm.runInNewContext(readFileSync(new URL('../events.js', import.meta.url), 'utf8'), context);
vm.runInNewContext(readFileSync(new URL('../learning.js', import.meta.url), 'utf8'), context);
const { TimelineLearning } = context.window;
const events = context.window.TIMELINE_EVENTS;
const event = bankId => events.find(card => card.bankId === bankId);
const eventById = id => events.find(card => card.id === id);

test('WWII-hendelser med presis dato sorteres innenfor samme år', () => {
  assert.ok(TimelineLearning.compareTimelineEvents(event('UT17'), event('UT18')) < 0);
  assert.ok(TimelineLearning.compareTimelineEvents(event('UT30'), event('UT31')) < 0);
  assert.ok(TimelineLearning.compareTimelineEvents(event('UT28'), event('UT29')) < 0);
  assert.ok(TimelineLearning.compareTimelineEvents(event('UT33'), event('N56')) < 0);
});

test('Hendelser på samme dato kan plasseres i begge rekkefølger', () => {
  const poland = event('UT17');
  const warBegins = event('N55');
  assert.equal(TimelineLearning.compareTimelineEvents(poland, warBegins), 0);
  assert.equal(TimelineLearning.isValidTimelinePlacement([poland], warBegins, 0), true);
  assert.equal(TimelineLearning.isValidTimelinePlacement([poland], warBegins, 1), true);
});

test('Plassering kontrolleres mot alle kort, også forbi udaterte årskort', () => {
  const later = { year: 1945, timelineDate: '1945-08-09' };
  const earlier = { year: 1945, timelineDate: '1945-08-06' };
  const undated = { year: 1945 };
  assert.equal(TimelineLearning.isValidTimelinePlacement([later, undated], earlier, 1), false);
  assert.equal(TimelineLearning.findTimelineInsertionIndex([later, undated], earlier), 0);
});

test('Automatisk sortering bevarer rekkefølgen for samme dato', () => {
  const sorted = TimelineLearning.sortTimelineEvents([
    event('UT18'),
    event('UT17'),
    event('N55'),
    event('UT32')
  ]);
  assert.deepEqual(Array.from(sorted, card => card.bankId), ['UT17', 'N55', 'UT18', 'UT32']);
});

test('Presise datoer valideres mot kalenderen og kortets årstall', () => {
  assert.equal(TimelineLearning.validateEvents(events).length, 0);
  const tananger = event('U15');
  assert.equal(tananger.year, 1976);
  assert.equal(tananger.title, 'Tananger ungdomsskole åpner');
  assert.equal(tananger.image, 'assets/events/tananger-ungdomsskole.png');
  assert.equal(tananger.grades.length, 3);
  assert.equal(events.filter(card => card.bankId === 'U15').length, 1);
  const invalid = [
    { bankId: 'X', year: 1945, timelineDate: '1945-02-30', title: 'Ugyldig dato', difficulty: 1 },
    { bankId: 'Y', year: 1944, timelineDate: '1945-02-04', title: 'Feil år', difficulty: 1 }
  ];
  assert.deepEqual(
    Array.from(TimelineLearning.validateEvents(invalid)),
    ['X: ugyldig timelineDate', 'Y: ugyldig timelineDate']
  );
});

test('Kortinformasjon skjuler årstall og datoer, men beholder tall som beskriver mengder', () => {
  const disclosures = [];
  for (const card of events) {
    for (const match of card.info.matchAll(/(?<![\d,])\d{3,4}(?![\d,])/g)) {
      const before = card.info.slice(Math.max(0, match.index - 8), match.index);
      const after = card.info.slice(match.index + match[0].length);
      const isGroupedNumber = /\d\s$/.test(before) || /^\s*(?:,\s*)?\d{3}\b/.test(after);
      const isQuantity = /^\s*(?:mennesker|menn|soldater|brukere|gisler|dollar|millioner|år\b)/i.test(after) ||
        /\bover\s+\d{1,4}\s+tatt\s+som\s+gisler\b/i.test(`${before}${match[0]}${after.slice(0, 30)}`);
      if (!isGroupedNumber && !isQuantity) disclosures.push(`${card.id}: ${match[0]}`);
    }
  }
  assert.deepEqual(disclosures, []);
  assert.match(eventById('nils-blir-fodt-1999').info, /Nils blir født da\./);
  assert.match(eventById('hafrsfjord-tradisjonelt-872').info, /Det er det tradisjonelle årstallet/);
  assert.match(eventById('11-september-2001').info, /3000 mennesker/);
  assert.match(eventById('d-dagen-1944').info, /150 000 soldater/);
  assert.match(eventById('hamas-angriper-israel-2023').info, /1200 mennesker/);
  assert.match(eventById('hamas-angriper-israel-2023').info, /250 tatt som gisler/);
  assert.equal(eventById('hamas-angriper-israel-2023').sourceLabel, 'Wikipedia');
  assert.match(eventById('staten-israel-opprettes-1948').info, /700 000 palestinere/);
});
