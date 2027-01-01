/**
 * Classe que define a lista de "CallShopCdr"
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
 * 01/10/2013
 */
Ext.define('MBilling.view.trunkGroup.Controller', {
    extend: 'Ext.ux.app.ViewController',
    alias: 'controller.trunkgroup',
    init: function() {
        this.control({'combobox[name=type]': {change: this.changeType}});
        this.callParent(arguments);
    },

    changeType: function(combo, type, oldType) {
        if (this.loadingRoute || !this.formPanel) return;
        var panel = this.formPanel, form = panel.getForm();
        if (oldType == 5) {
            var data = panel.updateAllocation();
            form.findField('id_trunk').setValue(data.ids);
            form.findField('weight').setValue(data.weights.join(','));
        }
        this.showRoute();
    },

    showRoute: function(record) {
        var panel = this.formPanel, form = panel.getForm(),
            type = form.findField('type').getValue(), percentage = type == 5,
            rows = panel.down('#routeRows'), ids, weights, i;
        panel.down('#standardTrunks').setVisible(!percentage);
        panel.down('#percentageEditor').setVisible(percentage);
        form.findField('weight').setVisible(type == 4);
        panel.buildingRows = true;
        rows.removeAll(true);
        panel.buildingRows = false;
        if (!percentage) return;
        ids = (record ? record.get('id_trunk') : form.findField('id_trunk').getValue()) || [];
        weights = String((record ? record.get('weight') : form.findField('weight').getValue()) || '').split(',');
        Ext.suspendLayouts();
        try {
            for (i = 0; i < Math.max(4, ids.length); i++) {
                panel.addRoute(ids[i], ids[i] ? weights[i] : '');
            }
        } finally {
            Ext.resumeLayouts(true);
        }
    },

    onEdit: function() {
        this.loadingRoute = true;
        try {
            this.formPanel.reset();
            this.callParent(arguments);
        } finally {
            this.loadingRoute = false;
        }
        this.showRoute(this.list.getSelectionModel().getSelection()[0]);
    },

    onNew: function() {
        this.loadingRoute = true;
        try {
            this.callParent(arguments);
        } finally {
            this.loadingRoute = false;
        }
        this.showRoute();
    },

    onSave: function() {
        var panel = this.formPanel, form = panel.getForm(), data, tag;
        if (form.findField('type').getValue() == 5 && !panel.isUpdateLot) {
            data = panel.updateAllocation();
            if (data.error) {
                Ext.ux.Alert.alert(this.titleWarning, data.error, 'warning');
                return;
            }
            tag = form.findField('id_trunk');
            tag.setValue(data.ids);
            form.findField('weight').setValue(data.weights.join(','));
            // Keep the submitted ID order paired with the visible rows even
            // while the original tag picker is still loading its own store.
            panel.routeIds = data.ids;
            try {
                return this.callParent(arguments);
            } finally {
                delete panel.routeIds;
            }
        }
        return this.callParent(arguments);
    }
});
