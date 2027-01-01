const assert = require('node:assert/strict');
let form, controller;
global.Ext = {define(name, config) {
    if (name.endsWith('.Form')) form = config;
    else controller = config;
}, suspendLayouts() {}, resumeLayouts() {}};
global.t = x => x;
global.App = {user: {isClient: false}};
global.window = {};
require('../classic/src/view/trunkGroup/Form.js');
require('../classic/src/view/trunkGroup/Controller.js');
form.callParent = () => {};
form.initComponent();
const allocate = rows => form.allocation(rows.map(([id,share]) => ({id,share})));
for (const rows of [[], [[1,'99']], [[1,'100'],[2,'1']], [[1,'50'],[1,'50']],
    [[1,'50.5'],[2,'49.5']], [[1,'100'],[2,'']], [[null,'100']], [[1,'-1'],[2,'101']]]) {
    assert.ok(allocate(rows).error);
}
assert.equal(allocate([[1,'100'],[null,'']]).error,'');
let rows = [], stored = {}, type = 5;
const fields = Object.fromEntries(['type','weight','id_trunk'].map(name => [name, {
    setVisible() {}, getValue: () => name === 'type' ? type : stored[name],
    setValue(v) { stored[name] = v; }
}]));
const panel = controller.formPanel = {
    getForm: () => ({findField: key => fields[key]}),
    down: () => ({removeAll() { rows = []; }, setVisible() {}}),
    addRoute(id, share) { rows.push([id, share]); },
    updateAllocation: () => allocate(rows)
};
const tag = form.items.find(i => i.itemId === 'standardTrunks').items[0];
controller.callParent = () => {
    const payload = tag.getModelData.call({up: () => panel});
    assert.deepEqual(payload.id_trunk, [3,1,2]);
    assert.equal(stored.weight, '50,50,0');
};
rows = [[3,'50'],[1,'50'],[2,'0'],[null,'']];
controller.onSave();
assert.equal(panel.routeIds, undefined);
controller.showRoute({get: key => stored[key]});
assert.deepEqual(rows.slice(0,3), [[3,'50'],[1,'50'],[2,'0']]);
assert.equal(rows.length,4);
assert.equal(allocate(rows).error,'');
controller.showRoute({get: key => key === 'weight' ? '20,20,20,20,20' : [8,9,2,3,1]});
assert.equal(rows.length,5);
assert.deepEqual(allocate(rows).ids,[8,9,2,3,1]);
console.log('Allocation, validation and editor serialization tests passed');
