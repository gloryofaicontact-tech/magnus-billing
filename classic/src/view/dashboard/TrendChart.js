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
                ticks: {color: '#526579', maxTicksLimit: 6, maxRotation: 0}
            },
            y: {
                beginAtZero: true,
                border: {display: false},
                grid: {color: '#e8edf2'},
                ticks: {
                    color: '#526579',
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
                ticks: {color: '#526579', maxTicksLimit: 5},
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
                        labels: {usePointStyle: true, boxWidth: 8, padding: 14, color: '#22394b'}
                    },
                    tooltip: {backgroundColor: '#22394b', padding: 10}
                }
            }
        });
        if (me.pendingRecords) {
            me.setRecords(me.pendingRecords.records, me.pendingRecords.success);
            me.pendingRecords = null;
        }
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
            this.chartInstance.destroy();
        }
        this.callParent(arguments);
    }
});
