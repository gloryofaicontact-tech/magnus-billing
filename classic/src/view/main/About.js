/**
 * Class to window about
 *
 * Adilson L. Magnus <info@magnussolution.com>
 * 12/12/2012
 */
Ext.define('MBilling.view.main.About', {
    extend: 'Ext.window.Window',
    alias: 'widget.about',
    title: t('About') + ' Voxinnova',
    resizable: false,
    autoShow: true,
    initComponent: function() {
        var me = this;
        me.bodyPadding = 24;
        me.html = '<img height="36" src="resources/images/voxinnova-logo.png" alt="Voxinnova">' +
            '<p>' + Ext.String.htmlEncode(t('VoIP billing and routing')) + '</p>' +
            '<p>' + Ext.String.htmlEncode(t('Version')) + ' ' +
            Ext.String.htmlEncode(String(App.user.version || '')) + '</p>';
        me.callParent(arguments);
    }
});