const { test } = require('node:test'),
  assert = require('node:assert/strict'),
  vm = require('node:vm'),
  fs = require('node:fs'),
  path = require('node:path');
test('all Android assistant topics, original wording and formatting are preserved', () => {
  const context = {};
  vm.runInNewContext(
    fs.readFileSync(path.join(__dirname, '../js/reference-data.js'), 'utf8') +
      ';globalThis.topics=assistantTopics',
    context,
  );
  const actual = JSON.parse(JSON.stringify(context.topics)),
    expected = require('./android-assistant-topics.json');
  for (const topic of expected)
    assert.deepEqual(
      actual.find((x) => x.title === topic.title),
      topic,
      topic.title,
    );
  assert.equal(expected.length, 10);
});

test('winter operation guide keeps all approved situations and conclusions', () => {
  const context = {};
  vm.runInNewContext(
    fs.readFileSync(path.join(__dirname, '../js/reference-data.js'), 'utf8') +
      ';globalThis.topics=assistantTopics',
    context,
  );
  const topic = JSON.parse(JSON.stringify(context.topics.find((item) => item.title === 'Работа в зимний период')));
  assert.ok(topic);
  assert.deepEqual(
    topic.sections.filter((section) => section.title.startsWith('Практическая ситуация')).map((section) => section.title),
    ['Практическая ситуация № 1', 'Практическая ситуация № 2', 'Практическая ситуация № 3'],
  );
  const text = JSON.stringify(topic);
  assert.match(text, /уравнительной-затрубной задвижки/);
  assert.match(text, /Непроход находится дальше по выкидной линии/);
  assert.match(text, /один раз в 2–3 суток на 30 минут/);
  assert.match(text, /резинотехнических изделий/);
  assert.doesNotMatch(text, /передавать сменщику и технологической службе/);
});
