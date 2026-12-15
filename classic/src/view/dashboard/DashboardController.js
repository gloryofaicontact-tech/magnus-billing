Ext.define('MBilling.view.dashboard.DashboardController', {
    extend: 'Ext.app.ViewController',
    alias: 'controller.dashboard',
    onHideView: function() {
        //
    },
    onRenderModule: function() {
        var me = this;
        if (!App.user.isAdmin) {
            return;
        }
        me.statusStore = Ext.create('MBilling.store.StatusSystem');
        me.callsStore = Ext.create('MBilling.store.CallOnlineChart');
        me.loadServerStatus();
        me.loadCalls();
        me.statusRefresh = setInterval(function() { me.loadServerStatus(); }, 5000);
        me.callsRefresh = setInterval(function() { me.loadCalls(); }, 30000);
    },
    loadServerStatus: function() {
        var me = this,
            store = me.statusStore;
        if (store.isLoading()) {
            return;
        }
        store.load({
            callback: function(records, operation, success) {
                if (store !== me.statusStore) {
                    return;
                }
                me.lookupReference('networkTrend').setRecords(records, success);
                if (success && records.length) {
                    me.onUpdateDashboardNetWork(records);
                }
            }
        });
    },
    onCallRangeChange: function(combo, hours) {
        if (hours) {
            this.callRange = hours;
            if (this.callsStore) {
                this.loadCalls();
            }
        }
    },
    loadCalls: function() {
        var me = this,
            store = me.callsStore,
            hours = me.callRange || 1;
        if (store.isLoading()) {
            return;
        }
        store.getProxy().setExtraParam('filter', Ext.encode([{property: 'hours', value: hours}]));
        store.load({
            callback: function(records, operation, success) {
                if (store !== me.callsStore) {
                    return;
                }
                if (hours !== (me.callRange || 1)) {
                    me.loadCalls();
                    return;
                }
                me.lookupReference('callsTrend').setRecords(records, success);
            }
        });
    },
    destroy: function() {
        var statusStore = this.statusStore,
            callsStore = this.callsStore;
        clearInterval(this.statusRefresh);
        clearInterval(this.callsRefresh);
        this.statusStore = this.callsStore = null;
        Ext.destroy(statusStore, callsStore);
        this.callParent(arguments);
    },
    toggleCallsChart: function(chart, tool) {
        var me = this,
            view = me.getView();
        Ext.suspendLayouts();
        if (me.maximizedCallsChart) {
            chart.setHeight(me.callsChartHeight);
            Ext.each(me.hiddenDashboardItems, function(item) {
                if (!item.destroyed) {
                    item.show();
                }
            });
            me.maximizedCallsChart = null;
            me.hiddenDashboardItems = null;
            tool.setType('maximize');
            tool.setTooltip(t('Maximize'));
        } else {
            me.callsChartHeight = chart.getHeight();
            me.hiddenDashboardItems = [];
            view.items.each(function(item) {
                if (item !== chart && !item.hidden) {
                    me.hiddenDashboardItems.push(item);
                    item.hide();
                }
            });
            me.maximizedCallsChart = chart;
            me.onDashboardResize();
            tool.setType('restore');
            tool.setTooltip(t('Restore'));
        }
        Ext.resumeLayouts(true);
    },
    onDashboardResize: function() {
        var me = this,
            view = me.getView();
        if (me.maximizedCallsChart && view.body) {
            me.maximizedCallsChart.setHeight(Math.max(250, view.body.getHeight() - 30));
        }
    },
    onUpdateDashboardNetWork: function(record) {
        var me = this,
            data = record[0].data,
            diskAvailable = Ext.isEmpty(data.disk_free) ? '&mdash;' : Ext.String.htmlEncode(String(data.disk_free)) + '&nbsp;GB',
            memoryTotal = Ext.isEmpty(data.memTotal) ? '&mdash;' : Ext.String.htmlEncode(String(data.memTotal)) + '&nbsp;GB',
            diskUsage = Number(data.disk_perc) || 0;

        me.lookupReference('cpuMediaUso').update('<span class="x-fa fa-hdd-o "> &nbsp;' + t('CPU actual usage') + ': ' + data.cpuPercent + '% </span> &nbsp;&nbsp;&nbsp;&nbsp;<span class="x-fa fa-hdd-o" style="text-align: right;"> ' + t('Load Average') + ': ' + data.cpuMediaUso + '%</span>');
        me.lookupReference('cpuPercent').setValue(data.cpuPercent / 100);
        me.lookupReference('diskFree').update('<span class="x-fa fa-server" aria-hidden="true"></span> ' + t('Disk Avail') + ' ' + diskAvailable +
            (diskUsage > 90 ? ' <strong class="voxinnova-hardware-warning">' + diskUsage + '% ' + t('Used') + '</strong>' : ''));
        me.lookupReference('diskPerc').setValue(diskUsage / 100);
        me.lookupReference('memTotal').update(memoryTotal);
        me.lookupReference('memUsed').update(data.memUsed + '&nbsp;GB');
        me.lookupReference('uptime').update(data.uptime || '&mdash;');
        me.renderMetric('totalusersdiv', 'fa-users', data.totalActiveUsers, t('Active users'));
        me.renderMetric('maximumcc', 'fa-phone', data.maximumcc, t('Today peak'));
        me.renderMetric('monthprofitdiv', 'fa-line-chart', App.user.currency + ' ' + data.monthprofit, t('Month profit'));
        me.renderMetric('totalrefill', 'fa-credit-card', App.user.currency + ' ' + data.monthRefill, t('Month refill'));
    },
    renderMetric: function(reference, icon, value, label) {
        this.lookupReference(reference).update(
            '<div class="voxinnova-metric">' +
                '<span class="voxinnova-metric-icon x-fa ' + icon + '" aria-hidden="true"></span>' +
                '<div class="voxinnova-metric-details">' +
                    '<div class="voxinnova-metric-label">' + Ext.String.htmlEncode(label) + '</div>' +
                    '<div class="voxinnova-metric-value">' + Ext.String.htmlEncode(String(value)) + '</div>' +
                '</div>' +
            '</div>'
        );
    }
});
