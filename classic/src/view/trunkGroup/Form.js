/**
 * Classe que define o form de "Campaign"
 *
 * =======================================
 * ###################################
 * MagnusBilling
 *
 * @package MagnusBilling
 * @author Adilson Leffa Magnus.
 * @copyright Copyright (C) 2005 - 2021 MagnusBilling. All rights reserved.
 * ###################################
 *
 * This software is released under the terms of the GNU Lesser General Public License v3
 * A copy of which is available from http://www.gnu.org/copyleft/lesser.html
 *
 * Please submit bug reports, patches, etc to https://github.com/magnussolution/magnusbilling7/issues
 * =======================================
 * Magnusbilling.org <info@magnussolution.com>
 * 28/10/2012
 */
Ext.define('MBilling.view.trunkGroup.Form', {
    extend: 'Ext.ux.form.Panel',
    alias: 'widget.trunkgroupform',
    fieldsHideUpdateLot: ['name', 'id_trunk', 'type', 'weight'],
    initComponent: function() {
        var me = this;
        me.items = [{
            name: 'name',
            fieldLabel: t('Name'),
            hidden: App.user.isClient
        }, {
            xtype: 'combobox',
            name: 'type',
            fieldLabel: t('Type'),
            forceSelection: true,
            editable: false,
            value: 1,
            store: window.dialC == true ? [
                [1, t('Order')],
                [2, t('Random')],
                [3, t('LCR')],
                [5, 'Percentage'],
                [4, t('Weight')]
            ] : [
                [1, t('Order')],
                [2, t('Random')],
                [3, t('LCR')],
                [5, 'Percentage']
            ]
        }, {
            name: 'weight',
            fieldLabel: t('Weight'),
            allowBlank: true,
            hidden: true
        }, {
            xtype: 'fieldset',
            itemId: 'percentageEditor',
            title: 'Traffic allocation',
            hidden: true,
            layout: 'anchor',
            defaults: {anchor: '100%'},
            items: [{
                xtype: 'component',
                margin: '0 0 10 0',
                html: 'Shares must total 100%. A trunk at 0% receives no calls.'
            }, {
                xtype: 'container', itemId: 'routeRows', layout: 'anchor',
                defaults: {anchor: '100%'}
            }, {
                xtype: 'container', layout: {type: 'hbox', align: 'middle'},
                margin: '4 0 10 0',
                items: [{
                    xtype: 'button', itemId: 'addRoute', text: '+ Add trunk',
                    handler: function(btn) { btn.up('trunkgroupform').addRoute(); }
                }, {
                    xtype: 'component', itemId: 'routeTotal', flex: 1,
                    style: 'font-weight:600;text-align:right'
                }]
            }, {
                xtype: 'component', itemId: 'routeError', margin: '0 0 8 0',
                style: 'color:#dc5353'
            }]
        }, {
            xtype: 'fieldset',
            itemId: 'standardTrunks',
            style: 'margin-top:10px; overflow: visible;',
            title: t('Select one or more trunks'),
            collapsible: false,
            collapsed: false,
            height: 300,
            items: [{
                xtype: 'trunktag',
                name: 'id_trunk',
                getModelData: function() {
                    var panel = this.up('trunkgroupform');
                    if (panel && panel.routeIds) return {id_trunk: panel.routeIds};
                    return Ext.form.field.Tag.prototype.getModelData.apply(this, arguments);
                },
                fieldLabel: t('Trunks'),
                labelWidth: 70,
                anchor: '100%',
                allowBlank: true
            }]
        }];
        me.callParent(arguments);
    },

    allocation: function(rows) {
        var data = {ids: [], weights: [], total: 0, error: ''};
        rows.forEach(function(row) {
            var empty = row.id == null || row.id === '', raw = row.share == null ? '' : String(row.share);
            if (empty && !raw) return;
            if (empty || !/^(0|[1-9][0-9]?|100)$/.test(raw)) {
                data.error = 'Choose a trunk and enter a whole percentage from 0 to 100.';
                return;
            }
            if (data.ids.indexOf(row.id) !== -1) data.error = 'Choose each trunk only once.';
            data.ids.push(row.id);
            data.weights.push(raw);
            data.total += Number(raw);
        });
        if (!data.error && data.total !== 100) {
            data.error = data.total < 100 ? (100 - data.total) + '% left to allocate.' :
                'Reduce the total by ' + (data.total - 100) + '%.';
        }
        return data;
    },

    addRoute: function(id, share) {
        var me = this, rows = me.down('#routeRows');
        if (rows.items.length >= 17) return;
        if (!me.routeStore) {
            me.routeStore = Ext.create('MBilling.store.Trunk', {
                proxy: {type: 'uxproxy', module: 'trunk', limitParam: undefined}
            });
            me.routeStore.load();
        }
        function changed() { if (!me.buildingRows) me.updateAllocation(); }
        me.buildingRows = true;
        rows.add({
            xtype: 'container', layout: {type: 'hbox', align: 'bottom'}, margin: '0 0 8 0',
            items: [{
                xtype: 'combobox', itemId: 'carrier', allowBlank: true, flex: 1, minWidth: 80,
                fieldLabel: t('Trunk'), labelAlign: 'top', emptyText: 'Select trunk',
                store: me.routeStore, displayField: 'trunkcode', valueField: 'id',
                queryMode: 'local', editable: false, forceSelection: true,
                value: id || null, submitValue: false, getModelData: function() { return null; },
                listeners: {change: changed}
            }, {
                xtype: 'textfield', itemId: 'share', allowBlank: true, width: 100, margin: '0 6 0 8',
                fieldLabel: 'Share (%)', labelAlign: 'top', emptyText: '0?100',
                inputType: 'text', maskRe: /[0-9]/, value: share == null ? '' : String(share),
                submitValue: false, getModelData: function() { return null; },
                listeners: {change: changed}
            }, {
                xtype: 'button', text: '?', width: 30, tooltip: 'Remove trunk',
                handler: function(btn) {
                    rows.remove(btn.up('container'), true);
                    changed();
                }
            }]
        });
        me.buildingRows = false;
        me.updateAllocation();
    },

    updateAllocation: function() {
        var me = this, rows = me.down('#routeRows').items.items,
            data = me.allocation(rows.map(function(row) {
                return {id: row.down('#carrier').getValue(), share: row.down('#share').getValue()};
            }));
        me.down('#routeTotal').update('Total: ' + data.total + '% / 100%');
        me.down('#routeError').update(data.error);
        me.down('#addRoute').setDisabled(rows.length >= 17);
        return data;
    },

    onDestroy: function() {
        Ext.destroy(this.routeStore);
        this.callParent(arguments);
    }
});