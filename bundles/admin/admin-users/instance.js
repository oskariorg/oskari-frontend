import React from 'react';
import { showFlyout } from 'oskari-ui/components/window';
import { styled } from 'styled-components';
import { AdminUsersView } from './view/AdminUsersView';
import { MenuItem } from '../../framework/mainnavigation/component/MenuItem';
import { MenuItemActivationResult } from '../../framework/mainnavigation/component/MenuItemActivationResult';

const MAIN_NAVIGATION_SERVICE = 'Oskari.mapframework.bundle.mainnavigation.service.MainNavigationService';
const FLYOUT_ID = 'AdminUsers';
const FLYOUT_TITLE_KEY = 'flyout.title';
const FlyoutPadding = styled('div')`
    margin: 0;
    padding: 1.5em 1.5em 1.5em 1.75em;
`;

/**
 * @class Oskari.mapframework.bundle.admin-users.AdminUsersBundleInstance
 *
 * User control for admins
 *
 * See Oskari.mapframework.bundle.admin-users.AdminUsersBundle for bundle definition.
 *
 */
Oskari.clazz.define('Oskari.mapframework.bundle.admin-users.AdminUsersBundleInstance',

    /**
     * @method create called automatically on construction
     * @static
     */
    function () {
        this.sandbox = null;
        this.started = false;
        this.loc = Oskari.getMsg.bind(null, this.getName());
        this.adminUsersView = null;
        this.mainNavigationControls = null;
        this.mainNavigationService = null;
        this.menuItem = null;
    }, {
        /**
         * @static
         * @property __name
         */
        __name: 'AdminUsers',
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

            const sandboxName = this.conf?.sandbox || 'sandbox';
            const sandbox = Oskari.getSandbox(sandboxName);
            sandbox.register(this);
            this.sandbox = sandbox;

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
         * implements BundleInstance protocol update method - does nothing atm
         */
        update: function () {

        },
        /**
         * @method onEvent
         * @param {Oskari.mapframework.event.Event} event a Oskari event object
         * Event is handled forwarded to correct #eventHandlers if found or discarded if not.
         */
        onEvent: function (event) {},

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
            this.adminUsersView = new AdminUsersView(this, () => this.updateMainNavigationFlyout());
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
            this.adminUsersView = null;
            this.menuItem = null;
            this.mainNavigationService = null;
            return result;
        },
        createMenuItem: function () {
            const menuItem = new MenuItem({
                bundleId: this.mediator.bundleId,
                sortOrder: 110,
                name: this.getTitle(),
                tooltip: this.getDescription(),
                onChange: () => this.mainNavigationService?.notifyListeners(),
                onClose: (id) => this.mainNavigationService?.setActive(id, false),
                setActive: (isActive) => {
                    if (isActive) {
                        const opened = this.showMainNavigationFlyout(() => menuItem.onClose?.(menuItem.getMenuItemId()));
                        if (!opened) {
                            return MenuItemActivationResult.FAILED;
                        }
                        this.adminUsersView.fetchData();
                        return MenuItemActivationResult.OK;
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
                onClose();
                this.mainNavigationService.notifyLegacyFlyoutState(this, 'close');
            }, { id: FLYOUT_ID });
            if (!controls) {
                return false;
            }
            this.mainNavigationControls = controls;
            this.mainNavigationService.notifyLegacyFlyoutState(this, 'attach');
            return true;
        },
        closeMainNavigationFlyout: function () {
            const controls = this.mainNavigationControls;
            this.mainNavigationControls = null;
            controls?.close();
            if (controls) {
                this.mainNavigationService.notifyLegacyFlyoutState(this, 'close');
            }
        },
        getPaddedFlyoutContent: function () {
            return (
                <FlyoutPadding>
                    {this.adminUsersView.getContent()}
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
        /**
         * @method getDescription
         * @return {String} localized text for the description of the component
         */
        getDescription: function () {
            return this.loc('desc');
        }
    }, {
        /**
         * @property {String[]} protocol
         * @static
         */
        protocol: ['Oskari.bundle.BundleInstance', 'Oskari.mapframework.module.Module']
    });
