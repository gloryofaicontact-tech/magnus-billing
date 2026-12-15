Ext.define('Ext.ux.button.Appearance', {
    extend: 'Ext.button.Button',
    xtype: 'voxinnovaappearance',
    cls: 'voxinnova-appearance-button',
    width: 42,
    height: 42,
    enableToggle: true,

    initComponent: function () {
        var dark = window.VoxinnovaAppearance.isDark();
        this.pressed = dark;
        this.ariaLabel = t('Dark mode');
        this.tooltip = dark ? t('Switch to light mode') : t('Switch to dark mode');
        this.iconCls = dark ? 'x-fa fa-sun-o' : 'x-fa fa-moon-o';
        this.callParent(arguments);

        this.onAppearanceChange = this.syncAppearance.bind(this);
        window.addEventListener('voxinnovaappearancechange', this.onAppearanceChange);
    },

    toggleHandler: function (button, pressed) {
        window.VoxinnovaAppearance.setDark(pressed);
    },

    syncAppearance: function () {
        var dark = window.VoxinnovaAppearance.isDark();
        if (this.rendered) {
            this.toggle(dark, true);
        } else {
            this.pressed = dark;
        }
        this.setIconCls(dark ? 'x-fa fa-sun-o' : 'x-fa fa-moon-o');
        this.setTooltip(dark ? t('Switch to light mode') : t('Switch to dark mode'));
    },

    onDestroy: function () {
        window.removeEventListener('voxinnovaappearancechange', this.onAppearanceChange);
        this.callParent(arguments);
    }
});
