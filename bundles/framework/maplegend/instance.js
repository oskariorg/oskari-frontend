import React from 'react';
import { Message } from 'oskari-ui';
import { showFlyout } from 'oskari-ui/components/window';
import { styled } from 'styled-components';
import { MapLegendView } from './view/MapLegendView';
import { MenuItem } from '../mainnavigation/component/MenuItem';
import { MenuItemActivationResult } from '../mainnavigation/component/MenuItemActivationResult';

import './plugin/MapLegendPlugin';
import './publisher/MapLegendTool';
import './resources/scss/style.scss';

const FLYOUT_ID = 'MapLegend';
const MAIN_NAVIGATION_SERVICE = 'Oskari.mapframework.bundle.mainnavigation.service.MainNavigationService';
const ATTACH = 'attach';
const CLOSE = 'close';
const FlyoutPadding = styled('div')`
    margin: 0;
    padding: 1.5em 1.5em 1.5em 1.75em;
`;

/**
 * @class Oskari.mapframework.bundle.maplegend.MapLegendBundleInstance
 *
 * Main component and starting point for the "map legend" functionality.
 * Lists legends of maplayers that are currently on the map.
 * Note! Not all layers have legends.
 *
 * See Oskari.mapframework.bundle.maplegend.MapLegendBundle for bundle definition.
 */
Oskari.clazz.define('Oskari.mapframework.bundle.maplegend.MapLegendBundleInstance',

    /**
     * @method create called automatically on construction
     * @static
     */

    function () {
        this.sandbox = null;
        this.started = false;
        this.plugin = null;
        this.loc = Oskari.getMsg.bind(null, this.getName());
        this.mapLegendView = null;
        this.mainNavigationControls = null;
        this.mainNavigationService = null;
        this.menuItem = null;
    }, {
        /**
         * @static
         * @property __name
         */
        __name: 'maplegend',
        /**
         * @method getName
         * @return {String} the name for the component
         */
        getName: function () {
            return this.__name;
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
         * implements BundleInstance protocol start method
         */
        start: function (sandbox) {
            if (this.started) {
                return;
            }
            this.started = true;
            this.sandbox = sandbox;
            sandbox.register(this);
            Object.keys(this.eventHandlers).forEach(event => sandbox.registerForEventByName(this, event));

            if (this.isEmbedded()) {
                this.createPlugin();
            } else {
                // Let's extend UI
                this.startMainNavigation();
            }
            this._setupLayerTools();
            this._registerForGuidedTour();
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
        onEvent: function (event) {
            const handler = this.eventHandlers[event.getName()];
            if (!handler) {
                return;
            }

            return handler.apply(this, [event]);
        },
        /**
         * @property {Object} eventHandlers
         * @static
         */
        eventHandlers: {
            AfterMapLayerRemoveEvent: function () {
                this.refreshUI();
            },
            AfterMapLayerAddEvent: function () {
                this.refreshUI();
            },
            AfterChangeMapLayerStyleEvent: function () {
                this.refreshUI();
            },
            AfterRearrangeSelectedMapLayerEvent: function () {
                this.refreshUI();
            },
            MapLayerEvent: function (event) {
                // do refresh ui in any case so we get the metadata - icon in case it was missing
                this.refreshUI();

                if (event.getOperation() !== 'add') {
                    // only handle add layer
                    return;
                }

                if (event.getLayerId()) {
                    this._addTool(event.getLayerId());
                } else {
                    // ajax call for all layers
                    this._setupLayerTools();
                }
            }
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
            const sandbox = this.sandbox;
            Object.keys(this.eventHandlers).forEach(event => sandbox.unregisterFromEventByName(this, event));

            this.stopPlugin();
            sandbox.unregister(this);
            this.started = false;
        },
        startMainNavigation: function () {
            this.mainNavigationService = this.getSandbox().getService(MAIN_NAVIGATION_SERVICE);
            if (!this.mainNavigationService) {
                Oskari.log(this.getName()).warn('MainNavigationService not found, bundle is not added to navigation');
                return;
            }
            this.mapLegendView = new MapLegendView(this);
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
            this.mapLegendView = null;
            this.menuItem = null;
            this.mainNavigationService = null;
            return result;
        },
        createMenuItem: function () {
            const menuItem = new MenuItem({
                bundleId: this.mediator.bundleId,
                sortOrder: 40,
                name: this.getTitle(),
                tooltip: this.getDescription(),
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
                this.mainNavigationService.notifyLegacyFlyoutState(this, CLOSE);
            }, { id: FLYOUT_ID });
            if (!controls) {
                return false;
            }
            this.mainNavigationControls = controls;
            this.mainNavigationService.notifyLegacyFlyoutState(this, ATTACH);
            return true;
        },
        closeMainNavigationFlyout: function () {
            const controls = this.mainNavigationControls;
            this.mainNavigationControls = null;
            controls?.close();
            if (controls) {
                this.mainNavigationService.notifyLegacyFlyoutState(this, CLOSE);
            }
        },
        getPaddedFlyoutContent: function () {
            return <FlyoutPadding>{this.mapLegendView.getContent()}</FlyoutPadding>;
        },
        updateMainNavigationFlyout: function () {
            this.mainNavigationControls?.update(this.getTitle(), this.getPaddedFlyoutContent());
        },
        getPlugin: function () {
            return this.plugin;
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
        },
        isEmbedded: function () {
            return Oskari.dom.isEmbedded();
        },
        refreshUI: function () {
            if (this.mainNavigationService) {
                this.updateMainNavigationFlyout();
                return;
            }
            if (this.isEmbedded() && this.plugin) {
                this.plugin.refresh();
            }
        },
        createPlugin: function () {
            if (this.plugin) {
                return;
            }
            const plugin = Oskari.clazz.create('Oskari.mapframework.bundle.maplegend.plugin.MapLegendPlugin', this.conf);
            const mapmodule = this.getSandbox().findRegisteredModuleInstance('MainMapModule');
            mapmodule.registerPlugin(plugin);
            mapmodule.startPlugin(plugin);
            this.plugin = plugin;
        },
        stopPlugin: function () {
            if (!this.plugin) {
                return;
            }
            const mapmodule = this.getSandbox().findRegisteredModuleInstance('MainMapModule');
            mapmodule.unregisterPlugin(this.plugin);
            mapmodule.stopPlugin(this.plugin);
            this.plugin = null;
        },
        /**
         * Fetches reference to the map layer service
         * @return {Oskari.mapframework.service.MapLayerService}
         */
        getLayerService: function () {
            return this.sandbox.getService('Oskari.mapframework.service.MapLayerService');
        },
        /**
         * Adds tools for all layers
         */
        _setupLayerTools: function () {
            // add tools for feature data layers
            const layers = this.getLayerService().getAllLayers();
            layers.forEach(layer => this._addTool(layer, true));
            // update all layers at once since we suppressed individual events
            const event = Oskari.eventBuilder('MapLayerEvent')(null, 'tool');
            this.sandbox.notifyAll(event);
        },
        /**
         * Adds the maplegend tool for layer
         * @param  {String| Number} layerId layer to process
         * @param  {Boolean} suppressEvent true to not send event about updated layer (optional)
         */
        _addTool: function (layer, suppressEvent) {
            const service = this.getLayerService();
            if (typeof layer !== 'object') {
                // detect layerId and replace with the corresponding layer
                layer = service.findMapLayer(layer);
            }
            if (!layer || !layer.getLegendImage()) {
                return;
            }

            const tool = Oskari.clazz.create('Oskari.mapframework.domain.Tool');
            tool.setName('show-layer-legend-tool');
            tool.setIconCls('show-layer-legend-tool');
            tool.setTitle(this.loc('title'));
            tool.setTooltip(this.loc('tooltip'));
            tool.setCallback(() => this.toggleFlyout(true));

            service.addToolForLayer(layer, tool, suppressEvent);
        },

        toggleFlyout: function (show) {
            if (!this.mainNavigationService) {
                return;
            }
            return this.mainNavigationService.setActive(this.menuItem.getMenuItemId(), show);
        },
        /**
         * @static
         * @property __guidedTourDelegateTemplate
         * Delegate object given to guided tour bundle instance. Handles content & actions of guided tour popup.
         * Function "this" context is bound to bundle instance
         */
        __guidedTourDelegateTemplate: {
            priority: 60,
            show: function () {
                this.toggleFlyout(true);
            },
            hide: function () {
                this.toggleFlyout(false);
            },
            getTitle: function () {
                return this.loc('guidedTour.title');
            },
            getContent: function () {
                return <Message bundleKey={this.getName()} messageKey='guidedTour.message' allowHTML />;
            },
            getLinks: function () {
                return [
                    {
                        title: this.loc('guidedTour.openLink'),
                        onClick: () => this.toggleFlyout(true),
                        visible: false
                    },
                    {
                        title: this.loc('guidedTour.closeLink'),
                        onClick: () => this.toggleFlyout(false),
                        visible: true
                    }
                ];
            }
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
                    for (const prop in me.__guidedTourDelegateTemplate) {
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
        protocol: ['Oskari.bundle.BundleInstance', 'Oskari.mapframework.module.Module']
    });
