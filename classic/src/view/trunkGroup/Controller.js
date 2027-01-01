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
        this.control({
            '[name=type]': {change: this.refreshRoute},
            '[name=id_trunk]': {change: this.refreshRoute},
            '[name=weight]': {change: this.refreshRoute}
        });
        this.callParent(arguments);
    },
    refreshRoute: function() {
        var panel = this.formPanel;
        if (!panel || panel.destroyed) return;
        var form = panel.getForm(), type = form.findField('type').getValue(),
            weight = form.findField('weight'), trunks = form.findField('id_trunk'),
            preview = panel.down('#routePreview'), percentage = type == 5;
        weight.setVisible(percentage || type == 4);
        weight.setFieldLabel(percentage ? 'Traffic (%)' : t('Weight'));
        preview.setVisible(percentage);
        if (!percentage) return;
        var parts = String(weight.getValue() || '').split(','),
            total = parts.reduce(function(sum, part) { return sum + (Number(part) || 0); }, 0),
            lines = (trunks.getValue() || []).map(function(id, index) {
                var record = trunks.getStore().getById(id),
                    name = record ? record.get('trunkcode') : 'Trunk #' + id;
                return Ext.String.htmlEncode(String(name)) + ': ' +
                    Ext.String.htmlEncode(parts[index] || '?') + '%';
            });
        weight.validate();
        preview.setValue('Enter shares in trunk order, e.g. 30,40,30.<br>' +
            lines.concat(['<b>Total: ' + total + '% / 100%</b>']).join('<br>'));
    },
    onEdit: function() {
        this.formPanel.reset();
        this.callParent(arguments);
        this.refreshRoute();
    },
    onNew: function() {
        this.callParent(arguments);
        this.refreshRoute();
    }
});
