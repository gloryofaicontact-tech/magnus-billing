/**
 * Class to view Login
 *
 * Adilson L. Magnus <info@magnussolution.com> 
 * 08/07/2014
 */
Ext.define('MBilling.view.main.Login', {
    extend: 'Ext.window.Window',
    requires: ['MBilling.view.main.ForgetPassword', 'MBilling.view.main.Signup', 'Ext.ux.button.Appearance'],
    xtype: 'login',
    controller: 'login',
    cls: 'voxinnova-login-window',
    header: false,
    closable: false,
    resizable: false,
    autoShow: true,
    maximized: true,
    modal: true,
    scrollable: 'y',
    layout: {
        type: 'vbox',
        align: 'center',
        pack: 'center'
    },

    initComponent: function () {
        var me = this,
            layout = me.getLoginLayout(Ext.Element.getViewportWidth()),
            isDesktopBrand = window.isMac === true || window.isDesktop === true,
            customName = isDesktopBrand && me.getCustomWindowValue(window.cn),
            customLogo = isDesktopBrand && me.getCustomLogoPath(window.cl),
            productName = customName || (window.isDesktop && !window.isMac ? window.productCustom : window.nameCustom) ||
                window.agentTitle || 'Voxinnova',
            loginLogo = customLogo || window.logoCustom || (window.agentTitle ?
                'resources/images/logo_custom_' + encodeURIComponent(window.agentId) + '.png' :
                'resources/images/voxinnova-logo.png');

        me.items = [{
            xtype: 'container',
            itemId: 'loginStage',
            cls: 'voxinnova-login-stage' + (layout.showArtwork ? ' voxinnova-login-with-artwork' : ''),
            width: layout.width,
            margin: '16 0',
            layout: {type: 'vbox', align: 'end'},
            items: [{
                xtype: 'panel',
                itemId: 'loginCard',
                cls: 'voxinnova-login-card',
                width: layout.cardWidth,
                bodyPadding: 28,
                border: false,
                header: false,
                defaultButton: 'loginButton',
                layout: {type: 'vbox', align: 'stretch'},
                defaults: {margin: '5 0'},
                items: [{
                    xtype: 'container',
                    cls: 'voxinnova-login-brand-row',
                    layout: {type: 'hbox', align: 'middle'},
                    items: [{
                        xtype: 'component',
                        cls: 'voxinnova-login-brand',
                        flex: 1,
                        minWidth: 0,
                        html: '<span class="voxinnova-brand-mark"><img src="' + Ext.String.htmlEncode(loginLogo) + '" alt="' +
                            Ext.String.htmlEncode(productName) + '"></span>'
                    }, {
                        xtype: 'voxinnovaappearance'
                    }]
                }, {
                    xtype: 'label',
                    cls: 'voxinnova-login-heading',
                    text: window.loginheader || t('Sign into your account')
                }, {
                    xtype: 'textfield',
                    cls: 'voxinnova-login-field',
                    reference: 'user',
                    name: 'userid',
                    fieldLabel: t('Username or email'),
                    labelAlign: 'top',
                    allowBlank: false,
                    inputAttrTpl: 'autocomplete="username" autocapitalize="none" spellcheck="false"'
                }, {
                    xtype: 'textfield',
                    cls: 'voxinnova-login-field',
                    reference: 'password',
                    name: 'password',
                    fieldLabel: t('Password'),
                    labelAlign: 'top',
                    inputType: 'password',
                    allowBlank: false,
                    inputAttrTpl: 'autocomplete="current-password"'
                }, {
                    xtype: 'button',
                    itemId: 'loginButton',
                    reference: 'loginButton',
                    cls: 'voxinnova-login-submit',
                    scale: 'large',
                    height: 46,
                    text: t('Login'),
                    formBind: true,
                    handler: 'onLogin'
                }, {
                    xtype: 'button',
                    cls: 'voxinnova-login-secondary',
                    height: 44,
                    text: t('Create an account'),
                    handler: 'onSignup',
                    hidden: !window.show_signup_button
                }, {
                    xtype: 'container',
                    cls: 'voxinnova-login-links',
                    layout: {type: 'hbox', align: 'middle'},
                    items: [{
                        xtype: 'locale'
                    }, {
                        xtype: 'button',
                        cls: 'voxinnova-login-recovery',
                        flex: 1,
                        minWidth: 0,
                        height: 44,
                        text: t('Forgot your password?'),
                        handler: function () {
                            Ext.widget('forgetPassword');
                        }
                    }]
                }, {
                    xtype: 'box',
                    id: 'myCaptcha',
                    name: 'captcha',
                    reference: 'captcha',
                    listeners: {
                        afterrender: function () {
                            if (typeof grecaptcha !== 'undefined') {
                                grecaptcha.ready(function () {
                                    grecaptcha.execute(window.reCaptchaKey, {
                                        action: 'homepage'
                                    }).then(function (token) {
                                        window.captcha = token;
                                    });
                                });
                            }
                        }
                    }
                }]
            }]
        }];

        me.callParent(arguments);
        me.on('resize', me.syncLoginSize, me);
    },

    getLoginLayout: function (viewportWidth) {
        var available = Math.max(1, viewportWidth - 32),
            showArtwork = viewportWidth >= 820,
            width = Math.min(available, showArtwork ? 1040 : 440);

        return {
            width: width,
            cardWidth: showArtwork ? 420 : width,
            showArtwork: showArtwork
        };
    },

    syncLoginSize: function (window, width) {
        if (!width || width === this.loginViewportWidth) {
            return;
        }
        var stage = this.down('#loginStage'),
            layout = this.getLoginLayout(width);

        this.loginViewportWidth = width;
        Ext.suspendLayouts();
        try {
            if (layout.showArtwork) {
                stage.addCls('voxinnova-login-with-artwork');
            } else {
                stage.removeCls('voxinnova-login-with-artwork');
            }
            stage.getComponent('loginCard').setWidth(layout.cardWidth);
            stage.setWidth(layout.width);
        } finally {
            Ext.resumeLayouts(true);
        }
    },

    getCustomWindowValue: function (value) {
        value = Ext.String.trim(String(value || ''));
        return value && value !== 'undefined' && value !== 'null' ? value : '';
    },

    getCustomLogoPath: function (value) {
        value = this.getCustomWindowValue(value);
        if (!value) {
            return '';
        }
        if (/^(?:[a-z]+:)?\/\//i.test(value) || value.charAt(0) === '/' || value.indexOf('/') !== -1) {
            return value;
        }
        return 'resources/images/' + value;
    }
});
