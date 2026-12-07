import { AdminPermissionsView } from './view/AdminPermissionsView';
import { MenuItem } from '../../framework/mainnavigation/component/MenuItem';
import { MenuItemFlyout } from '../../framework/mainnavigation/component/MenuItemFlyout';
import { MenuItemActivationResult } from '../../framework/mainnavigation/component/MenuItemActivationResult';

const MAIN_NAVIGATION_SERVICE = 'Oskari.mapframework.bundle.mainnavigation.service.MainNavigationService';
const FLYOUT_ID = 'AdminPermissions';
const FLYOUT_TITLE_KEY = 'flyout.title';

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
        this.flyout = null;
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
            this.registerMenuItem();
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
            const result = this.unregisterMenuItem();
            if (result !== MenuItemActivationResult.OK) {
                return result;
            }

            this.sandbox.unregister(this);
            this.started = false;
        },
        registerMenuItem: function () {
            this.mainNavigationService = this.getSandbox().getService(MAIN_NAVIGATION_SERVICE);
            if (!this.mainNavigationService) {
                Oskari.log(this.getName()).warn('MainNavigationService not found, bundle is not added to navigation');
                return;
            }
            this.adminPermissionsView = new AdminPermissionsView(this, () => this.updateFlyout());
            this.flyout = new MenuItemFlyout({
                extension: this,
                service: this.mainNavigationService,
                id: FLYOUT_ID,
                onClose: () => this.menuItem?.onClose?.()
            });
            this.menuItem = this.createMenuItem();
            this.mainNavigationService.addMenuItem(this.menuItem);
        },
        unregisterMenuItem: function () {
            if (!this.mainNavigationService) {
                return MenuItemActivationResult.OK;
            }
            const result = this.mainNavigationService.removeMenuItem(this.menuItem.getMenuItemId());
            if (result !== MenuItemActivationResult.OK) {
                return result;
            }
            this.flyout.close();
            this.flyout = null;
            this.adminPermissionsView = null;
            this.menuItem = null;
            this.mainNavigationService = null;
            return result;
        },
        createMenuItem: function () {
            return new MenuItem({
                bundleId: this.mediator.bundleId,
                sortOrder: 100,
                name: this.getTitle(),
                setActive: (isActive) => {
                    if (isActive) {
                        return this.flyout.open(this.loc(FLYOUT_TITLE_KEY), this.adminPermissionsView.getContent());
                    }
                    const result = this.flyout.close();
                    this.adminPermissionsView.reset();
                    return result;
                }
            });
        },
        updateFlyout: function () {
            this.flyout?.update(this.loc(FLYOUT_TITLE_KEY), this.adminPermissionsView.getContent());
        },

        /**
         * @method getTitle
         * @return {String} localized text for the title of the component
         */
        getTitle: function () {
            return this.loc('title');
        },

        deactivateMenuItem: function () {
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
