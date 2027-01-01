const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const file = process.env.MULTIINPUT || path.join(__dirname, '../src/js/multiinput.js');
const source = fs.readFileSync(file, 'utf8');

function setup(content, options) {
    const { window } = new JSDOM('<form><textarea id="p">' + content + '</textarea></form>', { runScripts: 'outside-only' });
    window.eval(source);
    const alerts = [];
    window.alert = (message) => alerts.push(message);
    const textarea = window.document.querySelector('textarea');
    const multi = new window.MultiInput(textarea, options);
    const all = (selector) => [...window.document.querySelectorAll(selector)];
    const type = (field, value) => {
        field.value = value;
        field.dispatchEvent(new window.Event('input', { bubbles: true }));
    };
    return { window, textarea, multi, all, type, alerts };
}

const template = '<div class="inputElement"><span class="number"></span>' +
    '<input name="t" type="text"><input name="c" type="checkbox">' +
    '<input name="r" type="radio" value="a"><input name="r" type="radio" value="b">' +
    '<select name="s"><option value="x">X</option><option value="y" selected>Y</option></select></div>';

test('loads and saves JSON data unchanged', () => {
    const data = '[{"t":"A &amp; B","c":"on","r":"b","s":"x"},{"t":"z","c":"","r":"a","s":"y"}]';
    const { multi, textarea, all } = setup(data, { json: true, input: template });
    assert.deepStrictEqual(all('input[type=radio]:checked').map((e) => e.value), ['b', 'a']);
    multi.save();
    assert.strictEqual(textarea.value, data.replace('&amp;', '&'));
});

test('loads and saves separated data unchanged', () => {
    const data = 'x||on||||b||x\nz||||a||||y';
    const { multi, textarea } = setup(data, { input: template });
    multi.save();
    assert.strictEqual(textarea.value, data);
});

test('new rows are empty, numbered and uniquely named', () => {
    const { textarea, all, type } = setup('1\n2\n3', { limit: 9 });
    all('.remove')[0].click();
    all('.add')[1].click();
    assert.deepStrictEqual(all('.multiInput input').map((e) => e.name), ['pInput1', 'pInput2', 'pInput3']);
    type(all('.multiInput input')[2], '4');
    assert.strictEqual(textarea.value, '2\n3\n4');
});

test('inserts a row after the clicked one', () => {
    const { all } = setup('', { input: template });
    all('.add')[0].click();
    all('.add')[0].click();
    assert.deepStrictEqual(all('.number').map((e) => e.textContent), ['1', '2', '3']);
    assert.deepStrictEqual(all('select').map((e) => e.value), ['y', 'y', 'y']);
});

test('respects the limit', () => {
    const { multi, alerts } = setup('1', { limit: 2 });
    assert.ok(multi.add());
    assert.strictEqual(multi.add(), null);
    assert.deepStrictEqual(alerts, ['Limit reached']);
});

test('the last row is cleared, not removed', () => {
    let removed = 0;
    const { textarea, all } = setup('1', { onElementRemove: () => removed++ });
    all('.remove')[0].click();
    assert.strictEqual(textarea.value, '');
    assert.strictEqual(all('.inputWrapper').length, 1);
    assert.strictEqual(removed, 0);
});

test('clear leaves one empty row', () => {
    let removed = 0;
    const { multi, textarea } = setup('[{"t":"1"},{"t":"2"},{"t":"3"}]', {
        json: true, input: template, onElementRemove: () => removed++
    });
    multi.clear();
    assert.strictEqual(textarea.value, '[{"t":"","c":"","r":"","s":"y"}]');
    assert.strictEqual(multi.elementCount, 1);
    assert.strictEqual(removed, 2);
});

test('escapes all MODX tag brackets', () => {
    const { textarea, all, type } = setup('', { json: true, input: '<div><input name="a[b]"></div>' });
    type(all('.multiInput input')[0], '[[x]] [[[y]]]');
    assert.ok(!textarea.value.includes('[[') && !textarea.value.includes(']]'));
});

test('handles a blank textarea in JSON mode', () => {
    assert.strictEqual(setup('\n  ', { json: true, input: template }).multi.elementCount, 1);
});

test('merges partial i18n options', () => {
    const { multi, all } = setup('', { i18n: { addText: 'Neu' } });
    assert.strictEqual(all('.add')[0].textContent, 'Neu');
    assert.strictEqual(all('.remove')[0].textContent, 'Remove');
    assert.strictEqual(multi.options.i18n.limitMessage, 'Limit reached');
});

test('destroy restores the textarea and allows a new instance', () => {
    const { window, textarea, multi, all } = setup('1', {});
    assert.strictEqual(new window.MultiInput(textarea), multi);
    multi.destroy();
    assert.strictEqual(textarea.style.display, '');
    assert.strictEqual(window.MultiInput.get(textarea), null);
    new window.MultiInput(textarea);
    assert.strictEqual(all('.multiInput').length, 1);
});
