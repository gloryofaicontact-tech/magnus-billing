/**
 * Classe que define o panel de "dashboardQueue"
 *
 * MagnusSolution.com <info@magnussolution.com>
 * 17/08/2012
 */
Ext.define('MBilling.view.dashboardQueue.Module', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.dashboardqueuemodule',
    requires: ['Ext.ux.layout.ResponsiveColumn', 'MBilling.view.queue.ListDashboard', 'MBilling.view.queueMember.ListDashboard'],
    autoShow: true,
    header: false,
    scrollable: 'y',
    layout: 'responsivecolumn',
    initComponent: function() {
        var me = this,
            monitorHeight = Math.max(320, Math.floor(Ext.Element.getViewportHeight() * 0.65));
        me.items = [{
            xtype: 'panel',
            title: t('Queue monitor'),
            userCls: 'big-50 small-100',
            height: monitorHeight,
            layout: 'fit',
            items: [{
                xtype: 'queuedashboardlist'
            }]
        }, {
            xtype: 'panel',
            title: t('Agent monitor'),
            userCls: 'big-50 small-100',
            height: monitorHeight,
            layout: 'fit',
            items: [{
                xtype: 'queuememberdashboardlist'
            }]
        }];
        me.callParent(arguments);
    }
});
