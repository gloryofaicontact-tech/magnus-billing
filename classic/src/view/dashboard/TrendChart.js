Ext.define('MBilling.view.dashboard.TrendChart', {
    extend: 'Ext.panel.Panel',
    xtype: 'dashboardtrendchart',
    bodyCls: 'voxinnova-trend-chart',
    series: [],

    afterRender: function() {
        var me = this;
        me.callParent(arguments);
        me.body.update(
            '<div class="voxinnova-chart-frame"><canvas role="img"></canvas></div>' +
            '<div class="voxinnova-chart-status" role="status"></div>'
        );
        var canvas = me.body.down('canvas', true);
        canvas.setAttribute('aria-label', me.chartLabel);
        me.statusElement = me.body.down('.voxinnova-chart-status', true);
        me.statusElement.textContent = t('Loading...');

        if (!window.Chart) {
            me.statusElement.textContent = t('Chart unavailable');
            return;
        }
        var scales = {
            x: {
                grid: {display: false},
                ticks: {maxTicksLimit: 6, maxRotation: 0}
            },
            y: {
                beginAtZero: true,
                border: {display: false},
                grid: {},
                ticks: {
                    maxTicksLimit: 5,
                    callback: function(value) {
                        return value + (me.unit ? ' ' + me.unit : '');
                    }
                }
            }
        };
        if (me.secondaryAxis) {
            scales.rate = {
                position: 'right',
                beginAtZero: true,
                border: {display: false},
                grid: {drawOnChartArea: false},
                ticks: {maxTicksLimit: 5},
                title: {display: true, text: me.secondaryAxis}
            };
        }
        me.chartInstance = new window.Chart(canvas, {
            type: 'line',
            data: {
                labels: [],
                datasets: Ext.Array.map(me.series, function(series) {
                    return {
                        label: series.label,
                        data: [],
                        yAxisID: series.axis || 'y',
                        borderColor: series.color,
                        backgroundColor: series.fill || series.color,
                        borderWidth: 2,
                        pointRadius: 2,
                        pointHoverRadius: 5,
                        tension: 0.3,
                        fill: !!series.fill,
                        spanGaps: false
                    };
                })
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                animation: false,
                interaction: {mode: 'index', intersect: false},
                scales: scales,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {usePointStyle: true, boxWidth: 8, padding: 14}
                    },
                    tooltip: {backgroundColor: '#22394b', padding: 10}
                }
            }
        });
        me.onAppearanceChange = me.syncAppearance.bind(me);
        window.addEventListener('voxinnovaappearancechange', me.onAppearanceChange);
        me.syncAppearance();
        if (me.pendingRecords) {
            me.setRecords(me.pendingRecords.records, me.pendingRecords.success);
            me.pendingRecords = null;
        }
    },

    syncAppearance: function() {
        var chart = this.chartInstance,
            options = chart.config.options,
            scales = options.scales,
            palette = window.getComputedStyle(document.documentElement),
            ink = palette.getPropertyValue('--vox-navy').trim(),
            muted = palette.getPropertyValue('--vox-muted').trim(),
            dark = window.VoxinnovaAppearance.isDark();

        Object.keys(scales).forEach(function(name) {
            var scale = scales[name];
            scale.ticks.color = muted;
            if (scale.title) {
                scale.title.color = muted;
            }
        });
        scales.y.grid.color = palette.getPropertyValue('--vox-divider').trim();
        options.plugins.legend.labels.color = ink;
        Ext.Array.each(this.series, function(series, index) {
            var dataset = chart.data.datasets[index],
                color = dark && series.darkColor ? series.darkColor : series.color;
            dataset.borderColor = color;
            dataset.backgroundColor = series.fill || color;
        });
        chart.update('none');
    },

    setRecords: function(records, success) {
        var me = this,
            chart = me.chartInstance;
        if (!me.rendered) {
            me.pendingRecords = {records: records, success: success};
            return;
        }
        if (!chart) {
            return;
        }
        var points = [];
        if (success) {
            points = Ext.Array.filter(records, function(point) {
                return !!point.get('date');
            }).reverse();
            chart.data.labels = Ext.Array.map(points, function(point) {
                var date = point.get('date');
                return Ext.isDate(date) ? Ext.Date.format(date, 'H:i') : date;
            });
            Ext.Array.each(me.series, function(series, index) {
                chart.data.datasets[index].data = Ext.Array.map(points, function(point) {
                    return point.get(series.field);
                });
            });
            chart.update('none');
        }
        me.statusElement.hidden = success && points.length > 0;
        me.statusElement.textContent = success ? t('No record found') : t('Unable to load chart data');
    },

    onDestroy: function() {
        if (this.chartInstance) {
            window.removeEventListener('voxinnovaappearancechange', this.onAppearanceChange);
            this.chartInstance.destroy();
        }
        this.callParent(arguments);
    }
});
