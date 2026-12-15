Ext.define('MBilling.view.calleridGroup.Form', {
    extend: 'Ext.ux.form.Panel',
    alias: 'widget.calleridGroupform',
    layout: {type: 'vbox', align: 'stretch'},
    initComponent: function () {
        var me = this;

        me.items = [{
            xtype: 'tabpanel',
            flex: 1,
            items: [{
                title: t('General'),
                bodyPadding: 12,
                layout: 'anchor',
                defaultType: 'textfield',
                defaults: {anchor: '100%'},
                items: [{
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
                }, {
                    xtype: 'hiddenfield',
                    itemId: 'outboundValue',
                    name: 'outbound_numbers',
                    listeners: {
                        change: function (field, value) {
                            if (!me.syncingNumbers) {
                                me.loadNumbers(value);
                            }
                        }
                    }
                }]
            }, {
                title: t('Outbound numbers'),
                bodyPadding: 12,
                scrollable: 'y',
                layout: 'anchor',
                items: [{
                    xtype: 'container',
                    itemId: 'outboundRows',
                    anchor: '100%',
                    layout: {type: 'vbox', align: 'stretch'}
                }],
                bbar: {overflowHandler: 'menu', items: [{
                    text: t('Add number'),
                    iconCls: 'x-fa fa-plus',
                    handler: function () { me.addNumber().down('textfield').focus(); }
                }, {
                    text: t('Import CSV'),
                    handler: function () { me.importNumbers(); }
                }, {
                    text: t('Export CSV'),
                    handler: function () { me.exportNumbers(); }
                }]}
            }]
        }];

        me.callParent(arguments);
        me.loadNumbers('');
    },

    loadNumbers: function (value) {
        var rows = this.down('#outboundRows');
        if (!rows) {
            return;
        }
        rows.removeAll(true);
        Ext.Array.each(value ? value.split(/\r?\n/) : [''], this.addNumber, this);
    },

    addNumber: function (number) {
        var me = this,
            rows = me.down('#outboundRows');
        return rows.add({
            xtype: 'container',
            layout: {type: 'hbox', align: 'middle'},
            margin: '0 0 8 0',
            items: [{
                xtype: 'textfield',
                excludeForm: true,
                flex: 1,
                value: number || '',
                emptyText: t('Outbound number'),
                ariaLabel: t('Outbound number'),
                regex: /^\+?[0-9]{1,15}$/,
                listeners: {change: function () { me.syncNumbers(); }}
            }, {
                xtype: 'button',
                margin: '0 0 0 8',
                iconCls: 'x-fa fa-trash',
                tooltip: t('Remove number'),
                ariaLabel: t('Remove number'),
                handler: function (button) {
                    rows.remove(button.up('container'), true);
                    if (!rows.items.getCount()) {
                        me.addNumber();
                    }
                    me.syncNumbers();
                }
            }]
        });
    },

    getNumbers: function () {
        return Ext.Array.unique(this.down('#outboundRows').query('textfield').map(function (field) {
            return field.getValue().trim();
        }).filter(Boolean));
    },

    syncNumbers: function () {
        this.syncingNumbers = true;
        try {
            this.down('#outboundValue').setValue(this.getNumbers().join('\n'));
        } finally {
            this.syncingNumbers = false;
        }
    },

    importNumbers: function () {
        var me = this,
            input = document.createElement('input'),
            valueField = me.down('#outboundValue'),
            currentValue = valueField.getValue(),
            record = me.getForm().getRecord();
        input.type = 'file';
        input.accept = '.csv,text/csv';
        input.onchange = function () {
            var file = input.files[0];
            if (!file) {
                return;
            }
            file.text().then(function (content) {
                if (me.destroyed || me.getForm().getRecord() !== record || valueField.getValue() !== currentValue) {
                    return;
                }
                var numbers = content.trim().split(/\r\n|\n|\r/).map(function (line) {
                    return line.trim().replace(/^"([^"\r\n]*)"$/, '$1');
                }).filter(Boolean);
                if (/^number$/i.test(numbers[0])) {
                    numbers.shift();
                }
                if (!numbers.length || numbers.some(function (number) { return !/^\+?[0-9]{1,15}$/.test(number); })) {
                    throw new Error('Invalid outbound numbers CSV');
                }
                valueField.setValue(Ext.Array.unique(me.getNumbers().concat(numbers)).join('\n'));
            }).catch(function () {
                if (!me.destroyed) {
                    Ext.Msg.alert(t('Import CSV'), t('Use a single number column with digits and an optional leading +.'));
                }
            });
        };
        input.click();
    },

    exportNumbers: function () {
        var numbers = this.getNumbers();
        if (numbers.some(function (number) { return !/^\+?[0-9]{1,15}$/.test(number); })) {
            Ext.Msg.alert(t('Export CSV'), t('Correct the invalid outbound numbers before exporting.'));
            return;
        }
        var url = URL.createObjectURL(new Blob(['number\r\n' + numbers.join('\r\n') + '\r\n'], {type: 'text/csv'})),
            link = document.createElement('a');
        link.href = url;
        link.download = 'outbound-numbers.csv';
        link.click();
        Ext.defer(function () { URL.revokeObjectURL(url); }, 1000);
    }
});
