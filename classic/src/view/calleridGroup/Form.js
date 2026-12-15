Ext.define('MBilling.view.calleridGroup.Form', {
    extend: 'Ext.ux.form.Panel',
    alias: 'widget.calleridgroupform',
    initComponent: function () {
        var me = this;

        me.items = [{
            name: 'name',
            fieldLabel: t('Name'),
            allowBlank: false
        }, {
            xtype: 'textareafield',
            name: 'description',
            fieldLabel: t('Description'),
            allowBlank: true
        }, {
            xtype: 'booleancombo',
            name: 'status',
            fieldLabel: t('Status'),
            allowBlank: false
        }];

        me.callParent(arguments);
    }
});
