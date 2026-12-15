Ext.define('Ext.ux.menu.Appearance', {
    extend: 'Ext.menu.CheckItem',
    xtype: 'voxinnovaappearancemenu',
    cls: 'voxinnova-appearance-menu',
    checkboxCls: 'voxinnova-appearance-switch',
    text: t('Dark mode'),

    initComponent: function () {
        this.checked = window.VoxinnovaAppearance.isDark();
        this.callParent(arguments);

        this.onAppearanceChange = this.syncAppearance.bind(this);
        window.addEventListener('voxinnovaappearancechange', this.onAppearanceChange);
    },

    checkHandler: function (item, checked) {
        window.VoxinnovaAppearance.setDark(checked);
    },

    syncAppearance: function () {
        this.setChecked(window.VoxinnovaAppearance.isDark(), true);
    },

    doDestroy: function () {
        window.removeEventListener('voxinnovaappearancechange', this.onAppearanceChange);
        this.callParent(arguments);
    }
});
