const assert = require('node:assert/strict');
let form, controller;
global.Ext = {define(name, config) {
    if (name.endsWith('.Form')) form = config;
    else controller = config;
}, String: {htmlEncode: s => s.replace(/</g, '&lt;')}};
global.t = x => x;
global.App = {user: {isClient: false}};
global.window = {};
require('../classic/src/view/trunkGroup/Form.js');
require('../classic/src/view/trunkGroup/Controller.js');
form.callParent = () => {};
form.initComponent();
let type = 5, ids = [3,1,2], csv = '30,40,30', preview;
const weight = form.items.find(x => x.name === 'weight');
const noop = () => {};
Object.assign(weight, {up: () => form, getValue: () => csv, setVisible: noop,
    setFieldLabel: noop, validate: () => weight.validator(csv)});
const fields = {
    type: {getValue: () => type}, weight,
    id_trunk: {getValue: () => ids, getStore: () => ({getById: id => ({get: () => 'Gateway ' + id})})}
};
form.down = key => fields[key.slice(6,-1)];
const panel = {getForm: () => ({findField: name => fields[name]}),
    down: () => ({setVisible: noop, setValue: html => {preview = html;}})};
controller.refreshRoute.call({formPanel: panel});
assert.match(preview, /Gateway 3: 30%.*Gateway 1: 40%.*Gateway 2: 30%.*Total: 100%/);
assert.equal(weight.validate(), true);
for (csv of ['', '99,1', '30,40,31','0,50,50','25.5,44.5,30']) assert.notEqual(weight.validate(), true);
type = 1;
assert.equal(weight.validate(), true);
console.log('Trunk group validation and preview passed');
