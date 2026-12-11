/**
 * Classe que define o panel de "dashboard"
 *
 * MagnusSolution.com <info@magnussolution.com>
 * 17/08/2012
 */
Ext.define('MBilling.view.dashboard.Module', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.dashboardmodule',
    autoShow: true,
    xtype: 'container',
    bodyPadding: 5,
    scrollable: 'y',
    requires: ['Ext.ux.layout.ResponsiveColumn', 'MBilling.view.dashboard.Network', 'MBilling.view.dashboard.TrendChart', 'MBilling.view.dashboard.DashboardController'],
    layout: 'responsivecolumn',
    controller: 'dashboard',
    listeners: {
        render: 'onRenderModule',
        resize: 'onDashboardResize'
    },
    initComponent: function() {
        var me = this;
        if (window.customDashboard && !App.user.isAdmin) {
            me.items = [{
                header: false,
                bodyPadding: 0,
                style: 'background-color:transparent;',
                bodyStyle: 'background-color:transparent !important;',
                html: '<br><iframe src="index.php/notice/read" scrolling="yes" frameborder="0" style="border:none; overflow:hidden; width:100%; height:600px; margin-top:0px" allowTransparency="true"></iframe>',
                collapseDirection: 'bottom',
                collapsible: true,
                autoScroll: true,
                height: Ext.Element.getViewportHeight()
            }];
        } else {
            //verifica se a opção comprar credito e did estao ativos
            showDid = showBuy = showCampaignDashBoad = false;
            if (!App.user.isAdmin) {
                Ext.each(App.user.menu, function(menuItem) {
                    if (!Ext.isEmpty(menuItem.rows)) {
                        Ext.each(menuItem.rows, function(item) {
                            if (item.module == 'didbuy') {
                                showDid = true;
                            }
                            if (item.module == 'buycredit') {
                                showBuy = true;
                            }
                            if (item.module == 'campaign') {
                                showCampaignDashBoad = true;
                            }
                        }, me);
                    }
                }, me);
                if (App.user.social_media_network.length > 10) {
                    facebookhtml = '<br><iframe src="' + App.user.social_media_network + '" scrolling="no" frameborder="0" style="border:none; overflow:hidden; width:100%; height:600px; margin-top:0px" allowTransparency="true"></iframe>';
                }
            }
            var height = Math.max(260, (Ext.Element.getViewportHeight() - 130) / 2);
            if (App.user.isAdmin) {
                me.items = [{
                    xtype: 'network',
                    // 60% width when viewport is big enough,
                    // 100% when viewport is small
                    height: height,
                    userCls: 'big-60 small-100'
                }, {
                    xtype: 'component',
                    bodyPadding: 5,
                    baseCls: 'weather-panel',
                    border: false,
                    height: (height - 60) / 4,
                    reference: 'totalusersdiv',
                    cls: 'weather-panel shadow',
                    userCls: 'big-40 small-100'
                }, {
                    xtype: 'component',
                    baseCls: 'weather-panel',
                    border: false,
                    height: (height - 60) / 4,
                    reference: 'maximumcc',
                    cls: 'weather-panel shadow',
                    userCls: 'big-40 small-100'
                }, {
                    xtype: 'component',
                    baseCls: 'weather-panel',
                    border: false,
                    height: (height - 60) / 4,
                    reference: 'monthprofitdiv',
                    cls: 'weather-panel shadow',
                    userCls: 'big-40 small-100',
                    hidden: App.user.hidden_prices == 1
                }, {
                    xtype: 'component',
                    baseCls: 'weather-panel',
                    border: false,
                    height: (height - 60) / 4,
                    reference: 'totalrefill',
                    cls: 'weather-panel shadow',
                    userCls: 'big-40 small-100',
                    hidden: App.user.hidden_prices == 1
                }, {
                    xtype: 'dashboardtrendchart',
                    reference: 'callsTrend',
                    chartLabel: t('Simultaneous & CPS'),
                    title: t('Simultaneous & CPS'),
                    cls: 'dashboard-main-chart shadow',
                    height: height,
                    secondaryAxis: t('CPS'),
                    series: [{
                        field: 'total',
                        label: t('Total'),
                        color: '#f87925',
                        fill: 'rgba(248, 121, 37, 0.14)'
                    }, {
                        field: 'answer',
                        label: t('Answered'),
                        color: '#24658c'
                    }, {
                        field: 'cps',
                        label: t('CPS'),
                        axis: 'rate',
                        color: '#22394b'
                    }],
                    tbar: [{
                        xtype: 'combobox',
                        ariaLabel: t('Time range'),
                        width: 126,
                        editable: false,
                        forceSelection: true,
                        queryMode: 'local',
                        displayField: 'label',
                        valueField: 'hours',
                        value: 1,
                        store: {
                            fields: ['hours', 'label'],
                            data: [
                                {hours: 1, label: '1 ' + t('hour')},
                                {hours: 6, label: '6 ' + t('hours')},
                                {hours: 12, label: '12 ' + t('hours')},
                                {hours: 24, label: '1 ' + t('Day')},
                                {hours: 48, label: '2 ' + t('days')},
                                {hours: 72, label: '3 ' + t('days')},
                                {hours: 168, label: '1 ' + t('week')}
                            ]
                        },
                        listeners: {change: 'onCallRangeChange'}
                    }],
                    userCls: 'big-100 small-100',
                    tools: [{
                        type: 'maximize',
                        tooltip: t('Maximize'),
                        callback: function(panel, tool) {
                            panel.up('dashboardmodule').getController().toggleCallsChart(panel, tool);
                        }
                    }]
                }]
            } else {
                if (App.user.showMCDashBoard == true && showCampaignDashBoad) {
                    me.items = [{
                        xtype: 'campaigndashboardlist',
                        header: true,
                        title: t('DashBoard callcenter'),
                        height: Ext.Element.getViewportHeight() - 130,
                        userCls: 'big-100 small-100',
                        cls: 'dashboard-main-chart shadow'
                    }]
                } else {
                    me.items = [{
                        xtype: 'buycreditmodule',
                        header: true,
                        title: t('Buy credit'),
                        // 60% width when viewport is big enough,
                        // 100% when viewport is small
                        height: height,
                        userCls: 'big-50 small-100',
                        hidden: !showBuy,
                        cls: 'dashboard-main-chart shadow'
                    }, {
                        xtype: 'didbuymodule',
                        header: true,
                        title: t('Buy DID'),
                        height: height,
                        userCls: 'big-50 small-100',
                        hidden: !showDid || !App.user.isClient,
                        cls: 'dashboard-main-chart shadow'
                    }]
                }
            }
        }
        me.callParent(arguments);
    }
});
