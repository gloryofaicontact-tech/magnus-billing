Ext.define('MBilling.view.calleridGroup.List', {
    extend: 'Ext.ux.grid.Panel',
    alias: 'widget.calleridGrouplist',
    store: 'CalleridGroup',
    initComponent: function () {
        var me = this;

        me.columns = [{
            header: t('ID'),
            dataIndex: 'id',
            flex: 1,
            hidden: true,
            hideable: App.user.isAdmin
        }, {
            header: t('Name'),
            dataIndex: 'name',
            flex: 3
        }, {
            header: t('Description'),
            dataIndex: 'description',
            flex: 4
        }, {
            header: t('Status'),
            dataIndex: 'status',
            renderer: Helper.Util.formatBooleanActive,
            comboRelated: 'booleancombo',
            flex: 2,
            filter: {
                type: 'list',
                options: [
                    [1, t('Active')],
                    [0, t('Inactive')]
                ]
            }
        }];

        me.callParent(arguments);
    }
});
