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
Ext.define('MBilling.view.main.Main', {
    extend: 'Ext.container.Viewport',
    alias: 'widget.main',
    requires: ['Ext.ux.menu.Appearance'],
    layout: 'border',
    controller: 'main',
    cls: 'voxinnova-shell',
    compactWidth: 880,
    listeners: {
        boxready: 'syncWorkspaceLayout',
        resize: 'syncWorkspaceLayout'
    },
    initComponent: function() {
        var me = this,
            isMobileLayout = window.isMobileLayout || window.isTablet || window.isTablets,
            viewportWidth = Ext.Element.getViewportWidth(),
            compact = viewportWidth < me.compactWidth;
        me.items = [{
            region: 'north',
            border: false,
            reference: 'header',
            cls: 'voxinnova-header',
            dockedItems: [{
                xtype: 'toolbar',
                padding: compact ? '6 8' : '10 18',
                reference: 'workspaceToolbar',
                overflowHandler: 'menu',
                items: [{
                    xtype: 'button',
                    reference: 'navigationToggle',
                    cls: 'mb-mobile-menu-button',
                    iconCls: 'x-fa fa-bars',
                    tooltip: t('Menu'),
                    ariaLabel: t('Menu'),
                    enableToggle: true,
                    width: 44,
                    height: 44,
                    hidden: !compact,
                    handler: 'toggleNavigationMenu'
                }, {
                    xtype: 'component',
                    reference: 'workspaceLogo',
                    cls: 'voxinnova-workspace-logo',
                    html: '<span class="voxinnova-brand-mark"><img src="' +
                        Ext.String.htmlEncode(window.logo || 'resources/images/voxinnova-logo.png') +
                        '" alt="' + Ext.String.htmlEncode(window.agentTitle || 'Voxinnova') + '"></span>',
                    width: compact ? 104 : 152,
                    height: 40
                }, {
                    xtype: 'tbtext',
                    reference: 'activeSectionTitle',
                    cls: 'voxinnova-section-title',
                    html: Ext.String.htmlEncode(t('Home')),
                    hidden: compact
                }, '->', {
                    xtype: 'credit',
                    cls: 'voxinnova-credit',
                    height: 38,
                    minWidth: compact ? 96 : 120
                }, {
                    xtype: 'locale',
                    hidden: window.isTablets || window.isTable
                }, {
                    xtype: 'splitbutton',
                    cls: 'voxinnova-account',
                    scale: compact ? 'small' : 'medium',
                    maxWidth: 144,
                    iconAlign: 'left',
                    glyph: window.isTablet || window.isTablets ? '' : icons.user,
                    handler: function() {
                        this.showMenu()
                    },
                    text: App.user.username,
                    menu: [{
                        handler: 'openChangePassword',
                        iconCls: 'icon-change-password',
                        text: t('Change password'),
                        hidden: !App.user.isAdmin
                    }, {
                        text: t('Import logo'),
                        glyph: icons.cog,
                        handler: 'importLogo',
                        hidden: App.user.isClient || window.isTablet || window.isTablets
                    }, {
                        text: t('Import Login Background'),
                        glyph: icons.cog,
                        handler: 'importLoginBackground',
                        hidden: !App.user.isAdmin || window.isTablet || window.isTablets
                    }, {
                        xtype: 'voxinnovaappearancemenu'
                    }, {
                        text: t('About'),
                        glyph: icons.info,
                        handler: 'openAbout',
                        hidden: window.isTablets || App.user.l.slice(4, 7) == 'syn'
                    }, '-', {
                        glyph: icons.exit,
                        text: t('Exit'),
                        handler: 'logout'
                    }]
                }]
            }]
        }, {
            xtype: 'treepanel',
            reference: 'tabPanelMenu',
            region: 'west',
            width: compact ? Math.min(300, Math.floor(viewportWidth * 0.84)) : 248,
            minWidth: 150,
            hidden: compact,
            cls: isMobileLayout ? 'voxinnova-sidebar mb-mobile-main-menu' : 'voxinnova-sidebar',
            bodyCls: isMobileLayout ? 'mb-mobile-main-menu-body' : '',
            scrollable: true,
            title: t('Menu'),
            header: true,
            rootVisible: false,
            lines: false,
            useArrows: true,
            root: {
                expanded: true,
                children: []
            },
            viewConfig: {
                cls: isMobileLayout ? 'mb-mobile-main-menu-view' : '',
                toggleOnDblClick: false,
                getRowClass: function(record) {
                    if (record.getDepth() === 1) {
                        return record.isLeaf() ? 'voxinnova-nav-home' : 'voxinnova-nav-category';
                    }
                    return 'voxinnova-nav-page';
                }
            },
            listeners: {
                itemclick: 'onNavigationClick',
                itemkeydown: 'onNavigationKeyDown',
                render: 'loadMenuStandard',
                afterrender: 'enableMobileMenuTouchScroll'
            }
        }, {
            xtype: 'tabpanel',
            region: 'center',
            reference: 'tabPanelCenter',
            cls: 'voxinnova-workspace',
            margin: compact ? 0 : 12,
            tabBar: {
                hidden: true
            },
            listeners: {
                tabchange: 'changeActivatedTab'
            },
            items: [{
                xtype: 'dashboardmodule',
                itemId: 'voxinnovaHome',
                glyph: icons.home,
                title: t('Home'),
                stateful: false
            }]
        }];
        me.callParent(arguments);
    }
});
