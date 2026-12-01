import './service/layerlist';
import './service/LayerListToolingService';
import './request/ShowFilteredLayerListRequest';
import './request/ShowFilteredLayerListRequestHandler';
import './request/AddLayerListFilterRequest';
import './request/AddLayerListFilterRequestHandler';
import React from 'react';
import { Message } from 'oskari-ui';
import { showFlyout } from 'oskari-ui/components/window';
import { styled } from 'styled-components';
import { LayerListView } from './view/LayerListView';
import { MenuItem } from '../mainnavigation/component/MenuItem';
import { MenuItemActivationResult } from '../mainnavigation/component/MenuItemActivationResult';

const MAIN_NAVIGATION_SERVICE = 'Oskari.mapframework.bundle.mainnavigation.service.MainNavigationService';
const FILTER_NEWEST_COUNT = 20;
const FLYOUT_ID = 'LayerList';
const FlyoutPadding = styled('div')`
    margin: 0;
    padding: 0em 1.5em 1.5em 1.75em;
`;

/**
 * @class Oskari.mapframework.bundle.layerlist.LayerListBundleInstance
 *
 * Main component and starting point for the "all layers" functionality.
 * Lists all the layers available in Oskari.mapframework.service.MapLayerService and updates
 * UI if Oskari.mapframework.event.common.MapLayerEvent is received.
 *
 * See Oskari.mapframework.bundle.layerlist.LayerListBundleInstance for bundle definition.
 */
Oskari.clazz.define('Oskari.mapframework.bundle.layerlist.LayerListBundleInstance',

    /**
     * @method create called automatically on construction
     * @static
     */
    function () {
        this.sandbox = null;
        this.started = false;
        this.localization = null;
        this.layerListView = null;
        this.mainNavigationControls = null;
        this.mainNavigationService = null;
        this.menuItem = null;
    }, {
        /**
         * @static
         * @property __name
         */
        __name: 'LayerList',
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
         * @method getLocalization
         * Returns JSON presentation of bundles localization data for current language.
         * If key-parameter is not given, returns the whole localization data.
         *
         * @param {String} key (optional) if given, returns the value for key
         * @return {String/Object} returns single localization string or
         *     JSON object for complete data depending on localization
         *     structure and if parameter key is given
         */
        getLocalization: function (key) {
            if (!this._localization) {
                this._localization = Oskari.getLocalization(this.getName());
            }
            if (key) {
                return this._localization[key];
            }
            return this._localization;
        },

        /**
         * @method start
         * implements BundleInstance protocol start method
         */
        start: function () {
            const conf = this.conf;
            const sandboxName = conf ? conf.sandbox : 'sandbox';
            const sandbox = Oskari.getSandbox(sandboxName);

            if (this.started) {
                return;
            }

            this.started = true;
            this.sandbox = sandbox;

            sandbox.register(this);

            const layerlistService = Oskari.clazz.create('Oskari.mapframework.service.LayerlistService');
            sandbox.registerService(layerlistService);

            const toolingService = Oskari.clazz.create('Oskari.mapframework.service.LayerListToolingService');
            sandbox.registerService(toolingService);

            Object.keys(this.eventHandlers)
                .forEach(eventName => sandbox.registerForEventByName(this, eventName));

            this._registerFilterButtons(layerlistService);

            // Let's extend UI
            this.startMainNavigation();

            // create and register request handlers
            if (this.layerListView) {
                const reqHandler = Oskari.clazz.create('Oskari.mapframework.bundle.layerlist.request.ShowFilteredLayerListRequestHandler', sandbox, this);
                sandbox.requestHandler('ShowFilteredLayerListRequest', reqHandler);
            }

            const reqHandlerAddLayerListFilter = Oskari.clazz.create('Oskari.mapframework.bundle.layerlist.request.AddLayerListFilterRequestHandler', sandbox, this);
            sandbox.requestHandler('AddLayerListFilterRequest', reqHandlerAddLayerListFilter);

            this._registerForGuidedTour();
        },

        /**
         * @method onEvent
         * @param {Oskari.mapframework.event.Event} event a Oskari event object
         * Event is handled forwarded to correct #eventHandlers if found or discarded if not.
         */
        onEvent: function (event) {
            const handler = this.eventHandlers[event.getName()];
            if (!handler) { return; }

            // Skip events, if internally linked layer
            if (typeof event.getMapLayer === 'function' && event.getMapLayer().isLinkedLayer()) {
                this.refreshLayerCount();
                return;
            }

            return handler.apply(this, [event]);
        },
        /**
         * @property {Object} eventHandlers
         * @static
         */
        eventHandlers: {
            /**
             * @method AfterMapLayerRemoveEvent
             * @param {Oskari.mapframework.event.common.AfterMapLayerRemoveEvent} event
             *
             * Calls flyouts handleLayerSelectionChanged() method
             */
            AfterMapLayerRemoveEvent: function (event) {
                this.refreshLayerCount();
            },
            /**
             * @method AfterMapLayerAddEvent
             * @param {Oskari.mapframework.event.common.AfterMapLayerAddEvent} event
             *
             * Calls flyouts handleLayerSelectionChanged() method
             */
            AfterMapLayerAddEvent: function (event) {
                this.refreshLayerCount();
            },
            /**
             * @method AfterRearrangeSelectedMapLayerEvent
             * @param {Oskari.mapframework.event.common.AfterRearrangeSelectedMapLayerEvent} event
             *
             * Rearranges layers
             */
            AfterRearrangeSelectedMapLayerEvent: function (event) {
                if (event._creator !== this.getName()) {
                    // Layer order has been changed by someone else, resort layers
                    this.refreshLayerCount();
                }
            },
            UIChangeEvent: function () {
                this.closeFlyout();
            }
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
            this.layerListView = this.createLayerListView();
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
            this.layerListView.stop();
            this.layerListView = null;
            this.menuItem = null;
            this.mainNavigationService = null;
            return result;
        },
        createLayerListView: function () {
            return new LayerListView(this, () => this.updateMainNavigationFlyout());
        },
        createMenuItem: function () {
            const menuItem = new MenuItem({
                bundleId: this.mediator.bundleId,
                sortOrder: 5,
                name: this.getTitle(),
                tooltip: this.getDescription(),
                badge: this.sandbox.findAllSelectedMapLayers().length,
                onChange: () => this.mainNavigationService?.notifyListeners(),
                onClose: (id) => this.mainNavigationService?.setActive(id, false),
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
            const controls = showFlyout(this.getTitle(), this.getPaddedFlyoutContent(), () => {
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
            try {
                controls?.close();
            } catch (error) {
                this.mainNavigationControls = controls;
                throw error;
            }
            if (controls) {
                this.mainNavigationService.notifyLegacyFlyoutState(this, 'close');
            }
        },
        getPaddedFlyoutContent: function () {
            return <FlyoutPadding>{this.layerListView.getContent()}</FlyoutPadding>;
        },
        updateMainNavigationFlyout: function () {
            this.mainNavigationControls?.update(this.getTitle(), this.getPaddedFlyoutContent());
        },
        openFlyout: function () {
            if (!this.mainNavigationService) {
                return;
            }
            return this.mainNavigationService.setActive(this.menuItem.getMenuItemId(), true);
        },
        closeFlyout: function () {
            if (!this.mainNavigationService) {
                return;
            }
            return this.mainNavigationService.setActive(this.menuItem.getMenuItemId(), false);
        },
        refreshLayerCount: function () {
            if (!this.mainNavigationService) {
                return;
            }
            this.mainNavigationService.setBadge(this.menuItem.getMenuItemId(), this.sandbox.findAllSelectedMapLayers().length);
        },
        /**
         * @method getTitle
         * @return {String} localized text for the title of the component
         */
        getTitle: function () {
            return Oskari.getMsg(this.getName(), 'title');
        },
        /**
         * @method getDescription
         * @return {String} localized text for the description of the component
         */
        getDescription: function () {
            return Oskari.getMsg(this.getName(), 'desc');
        },

        /**
         * @static
         * @property __guidedTourDelegateTemplate
         * Delegate object given to guided tour bundle instance. Handles content & actions of guided tour popup.
         * Function "this" context is bound to bundle instance
         */
        __guidedTourDelegateTemplate: {
            priority: 20,
            show: function () {
                this.openFlyout();
            },
            hide: function () {
                this.closeFlyout();
            },
            getTitle: function () {
                return Oskari.getMsg(this.getName(), 'guidedTour.title');
            },
            getContent: function () {
                return <Message bundleKey={this.getName()} messageKey='guidedTour.message' allowHTML />;
            },
            getLinks: function () {
                const me = this;
                return [
                    {
                        title: Oskari.getMsg(this.getName(), 'guidedTour.openLink'),
                        onClick: () => me.openFlyout(),
                        visible: false
                    },
                    {
                        title: Oskari.getMsg(this.getName(), 'guidedTour.closeLink'),
                        onClick: () => me.closeFlyout(),
                        visible: true
                    }
                ];
            }
        },
        _registerFilterButtons: function (service) {
            // Add newest layers filter
            const newestTitle = Oskari.getMsg(this.getName(), 'filter.newest.title');
            const newestTooltip = Oskari.getMsg(this.getName(), 'filter.newest.tooltip').replace('##', FILTER_NEWEST_COUNT);
            service.registerLayerlistFilterButton(
                newestTitle,
                newestTooltip,
                {},
                'newest');
            // Add raster layers filter
            const rasterTitle = Oskari.getMsg(this.getName(), 'filter.raster.title');
            const rasterTooltip = Oskari.getMsg(this.getName(), 'filter.raster.tooltip');
            service.registerLayerlistFilterButton(
                rasterTitle,
                rasterTooltip,
                {},
                'raster');
        },
        /**
         * @method _registerForGuidedTour
         * Registers bundle for guided tour help functionality. Waits for guided tour load if not found
         */
        _registerForGuidedTour: function () {
            const me = this;
            function sendRegister () {
                const requestBuilder = Oskari.requestBuilder('Guidedtour.AddToGuidedTourRequest');
                if (requestBuilder && me.sandbox.hasHandler('Guidedtour.AddToGuidedTourRequest')) {
                    const delegate = {
                        bundleName: me.getName()
                    };
                    for (let prop in me.__guidedTourDelegateTemplate) {
                        if (typeof me.__guidedTourDelegateTemplate[prop] === 'function') {
                            delegate[prop] = me.__guidedTourDelegateTemplate[prop].bind(me); // bind methods to bundle instance
                        } else {
                            delegate[prop] = me.__guidedTourDelegateTemplate[prop]; // assign values
                        }
                    }
                    me.sandbox.request(me, requestBuilder(delegate));
                }
            }

            function handler (msg) {
                if (msg.id === 'guidedtour') {
                    sendRegister();
                }
            }

            const tourInstance = me.sandbox.findRegisteredModuleInstance('GuidedTour');
            if (tourInstance) {
                sendRegister();
            } else {
                Oskari.on('bundle.start', handler);
            }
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
