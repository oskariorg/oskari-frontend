import React from 'react';
import { showFlyout } from 'oskari-ui/components/window';
import { styled } from 'styled-components';
import { AdminPermissionsView } from './view/AdminPermissionsView';
import { MenuItem } from '../../framework/mainnavigation/component/MenuItem';
import { MenuItemActivationResult } from '../../framework/mainnavigation/component/MenuItemActivationResult';

const MAIN_NAVIGATION_SERVICE = 'Oskari.mapframework.bundle.mainnavigation.service.MainNavigationService';
const EXTENSION_UPDATED_EVENT = 'userinterface.ExtensionUpdatedEvent';
const FLYOUT_ID = 'AdminPermissions';
const FLYOUT_TITLE_KEY = 'flyout.title';
const FlyoutPadding = styled('div')`
    margin: 0;
    padding: 1.5em 1.5em 1.5em 1.75em;
`;

/**
 * @class Oskari.admin.bundle.admin-layerrights.AdminLayerRightsBundleInstance
 *
 * Main component and starting point for the layer rights management functionality.
 *
 * See Oskari.admin.bundle.admin-layerrights.AdminLayerRightsBundle for bundle definition.
 *
 */
Oskari.clazz.define('Oskari.admin.bundle.admin-permissions.AdminPermissionsBundleInstance',

    /**
     * @method create called automatically on construction
     * @static
     */

    function () {
        this.sandbox = null;
        this.started = false;
        this.loc = Oskari.getMsg.bind(null, this.getName());
        this.adminPermissionsView = null;
        this.mainNavigationControls = null;
        this.mainNavigationService = null;
        this.menuItem = null;
    }, {

        /**
         * @static
         * @property __name
         */
        __name: 'admin-permissions',

        /**
         * @method getName
         * @return {String} the name for the component
         */
        getName: function () {
            return this.__name;
        },

        /**
         * @method setSandbox
         * @param {Oskari.Sandbox} sandbox
         * Sets the sandbox reference to this component
         */
        setSandbox: function (sandbox) {
            this.sandbox = sandbox;
        },

        /**
         * @method getSandbox
         * @return {Oskari.Sandbox}
         */
        getSandbox: function () {
            return this.sandbox;
        },

        /**
         * @method start
         * implements BundleInstance protocol start methdod
         */
        start: function () {
            if (this.started) {
                return;
            }
            this.started = true;
            const conf = this.conf || {};
            const sandboxName = conf.sandbox || 'sandbox';
            this.sandbox = Oskari.getSandbox(sandboxName);

            this.sandbox.register(this);
            // Let's extend UI
            this.startMainNavigation();
        },

        /**
         * @method init
         * implements Module protocol init method - does nothing atm
         */
        init: function () {
            return null;
        },

        /**
         * @method update
         * implements BundleInstance protocol update method - does
         * nothing atm
         */
        update: function () {

        },

        /**
         * @method stop
         * implements BundleInstance protocol stop method
         */
        stop: function () {
            const result = this.stopMainNavigation();
            if (result !== MenuItemActivationResult.OK) {
                return result;
            }

            this.sandbox.unregister(this);
            this.started = false;
        },
        startMainNavigation: function () {
            this.mainNavigationService = this.getSandbox().getService(MAIN_NAVIGATION_SERVICE);
            if (!this.mainNavigationService) {
                Oskari.log(this.getName()).warn('MainNavigationService not found, bundle is not added to navigation');
                return;
            }
            this.adminPermissionsView = new AdminPermissionsView(this, () => this.updateMainNavigationFlyout());
            this.menuItem = this.createMenuItem();
            this.mainNavigationService.addMenuItem(this.menuItem);
        },
        stopMainNavigation: function () {
            if (!this.mainNavigationService) {
                return MenuItemActivationResult.OK;
            }
            const result = this.mainNavigationService.removeMenuItem(this.menuItem.getMenuItemId());
            if (result !== MenuItemActivationResult.OK) {
                return result;
            }
            this.closeMainNavigationFlyout();
            this.adminPermissionsView = null;
            this.menuItem = null;
            this.mainNavigationService = null;
            return result;
        },
        createMenuItem: function () {
            const menuItem = new MenuItem({
                bundleId: this.mediator.bundleId,
                sortOrder: 70,
                name: this.getTitle(),
                setActive: (isActive) => {
                    if (isActive) {
                        const opened = this.showMainNavigationFlyout(() => menuItem.onClose?.(menuItem.getMenuItemId()));
                        return opened ? MenuItemActivationResult.OK : MenuItemActivationResult.FAILED;
                    }
                    this.closeMainNavigationFlyout();
                    return MenuItemActivationResult.OK;
                }
            });
            return menuItem;
        },
        showMainNavigationFlyout: function (onClose) {
            if (this.mainNavigationControls) {
                return true;
            }
            const controls = showFlyout(this.loc(FLYOUT_TITLE_KEY), this.getPaddedFlyoutContent(), () => {
                if (this.mainNavigationControls !== controls) {
                    return;
                }
                this.mainNavigationControls = null;
                this.adminPermissionsView.reset();
                onClose();
                this.notifyFlyoutState('close');
            }, {
                id: FLYOUT_ID
            });
            if (!controls) {
                return false;
            }
            this.mainNavigationControls = controls;
            this.notifyFlyoutState('attach');
            return true;
        },
        closeMainNavigationFlyout: function () {
            const controls = this.mainNavigationControls;
            this.mainNavigationControls = null;
            controls?.close();
            if (controls) {
                this.adminPermissionsView.reset();
                this.notifyFlyoutState('close');
            }
        },
        notifyFlyoutState: function (state) {
            const eventBuilder = Oskari.eventBuilder(EXTENSION_UPDATED_EVENT);
            if (eventBuilder) {
                this.sandbox.notifyAll(eventBuilder(this, state));
            }
        },
        getPaddedFlyoutContent: function () {
            return (
                <FlyoutPadding>
                    {this.adminPermissionsView.getContent()}
                </FlyoutPadding>
            );
        },
        updateMainNavigationFlyout: function () {
            this.mainNavigationControls?.update(this.loc(FLYOUT_TITLE_KEY), this.getPaddedFlyoutContent());
        },

        /**
         * @method getTitle
         * @return {String} localized text for the title of the component
         */
        getTitle: function () {
            return this.loc('title');
        },

        closeFlyout: function () {
            if (!this.mainNavigationService) {
                return;
            }
            return this.mainNavigationService.setActive(this.menuItem.getMenuItemId(), false);
        }
    }, {

        /**
         * @property {String[]} protocol
         * @static
         */
        protocol: [
            'Oskari.bundle.BundleInstance',
            'Oskari.mapframework.module.Module'
        ]
    }
);
