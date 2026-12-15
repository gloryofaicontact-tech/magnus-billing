Ext.define('MBilling.model.CalleridGroup', {
    extend: 'Ext.data.Model',
    fields: [{
        name: 'id',
        type: 'int'
    }, {
        name: 'name',
        type: 'string'
    }, {
        name: 'description',
        type: 'string'
    }, {
        name: 'outbound_numbers',
        type: 'string'
    }, {
        name: 'status',
        type: 'int',
        defaultValue: 1
    }, {
        name: 'callerids_count',
        type: 'int',
        persist: false
    }],
    proxy: {
        type: 'uxproxy',
        module: 'calleridGroup'
    }
});
