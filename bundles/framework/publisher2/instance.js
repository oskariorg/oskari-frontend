import React from 'react';
import { Message } from 'oskari-ui';
import { BasicBundleInstance } from 'oskari-ui/BasicBundleInstance';
import { showInfoPopup } from './view/dialog/InfoPopup';
import { showSnippetPopup } from './view/dialog/SnippetPopup';
import { PublisherService } from './service/PublisherService';
import { PublisherSidebar } from './view/PublisherSidebar';
import { hasPublishRight } from './util/util';
import { PublisherView } from './view/PublisherView';
import { BUNDLE_KEY } from './constants';
import { MenuItem } from '../mainnavigation/component/MenuItem';
import { MenuItemFlyout } from '../mainnavigation/component/MenuItemFlyout';
import { MenuItemActivationResult } from '../mainnavigation/component/MenuItemActivationResult';

import './event/MapPublishedEvent';
import './event/ToolEnabledChangedEvent';
import './event/LayerToolsEditModeEvent';
import './request/PublishMapEditorRequest';
import './request/PublishMapEditorRequestHandler';
import '../../mapping/mapmodule/publisher/tools';

const MENU_ITEM_TITLE_KEY = 'tile.title';
const FLYOUT_TITLE_KEY = 'flyout.title';
const MAP_PUBLISHED_EVENT = 'Publisher.MapPublishedEvent';
const MAIN_NAVIGATION_SERVICE = 'Oskari.mapframework.bundle.mainnavigation.service.MainNavigationService';
const MAP_LAYER_SERVICE = 'Oskari.mapframework.service.MapLayerService';
const LAYERLIST_SERVICE = 'Oskari.mapframework.service.LayerlistService';
const PUBLISH_MAP_EDITOR_REQUEST = 'Publisher.PublishMapEditorRequest';
const PUBLISH_MAP_EDITOR_REQUEST_HANDLER = 'Oskari.mapframework.bundle.publisher.request.PublishMapEditorRequestHandler';
const PUBLISHABLE_FILTER_ID = 'publishable';
const EDIT_PUBLISHED_PARAM = 'editPublished';
const APP_START_EVENT = 'app.start';

/**
 * @class Oskari.mapframework.bundle.publisher2.PublisherBundleInstance
 *
 * Main component and starting point for the "map publisher" functionality. Publisher
 * is a wizardish tool to configure a subset of map functionality. It uses the map
 * plugin functionality to start and stop plugins when the map is running. Also it
 * changes plugin language and map size.
 *
 * See Oskari.mapframework.bundle.publisher2.PublisherBundle for bundle definition.
 *
 */
export class PublisherBundleInstance extends BasicBundleInstance {
    constructor () {
        super(BUNDLE_KEY);
        this.publisher = null;
        this.service = null;
        this.customTileRef = null;
        this.loc = Oskari.getMsg.bind(null, BUNDLE_KEY);
        this.publisherView = null;
        this.flyout = null;
        this.mainNavigationService = null;
        this.menuItem = null;
        /**
         * @property guidedTourDelegateTemplate
         * Delegate object given to guided tour bundle instance. Handles content & actions of guided tour popup.
         * Function "this" context is bound to bundle instance
         */
        this.guidedTourDelegateTemplate = {
            priority: 50,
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
                const me = this;
                return [
                    {
                        title: this.loc('guidedTour.openLink'),
                        onClick: () => me.toggleFlyout(true),
                        visible: false
                    },
                    {
                        title: this.loc('guidedTour.closeLink'),
                        onClick: () => me.toggleFlyout(false),
                        visible: true
                    }
                ];
            }
        };
    }

    init () {
        const { tileElement } = this.conf || {};
        if (!tileElement) {
            return;
        }
        const tileRef = document.querySelector(tileElement);
        if (!tileRef) {
            return;
        }
        tileRef.addEventListener('click', () => this.toggleFlyout());
        this.customTileRef = tileRef;
    }

    start (sandbox) {
        super.start(sandbox);
        if (this.conf?.stateful === true) {
            sandbox.registerAsStateful(this.mediator.bundleId, this);
        }
        this.on(MAP_PUBLISHED_EVENT, (event) => {
            this.showHtmlSnippet(event.getUrl(), event.getWidth(), event.getHeight());
            this.setPublishMode(false);
        });
        this.registerMenuItem();
        this.service = new PublisherService(this);
        this.registerPublishableLayerFilter();
        this.openPublishedMapFromUrl();
        this.registerRequestHandlers();
        this.registerForGuidedTour();
    }

    showHtmlSnippet (url, width, height) {
        const view = {
            published: true,
            url,
            metadata: {
                size: {
                    width,
                    height
                }
            }
        };
        const onClose = () => {
            this.snippet?.close();
            this.snippet = null;
        };
        this.snippet = showSnippetPopup(view, onClose);
    }

    stop () {
        const result = this.unregisterMenuItem();
        if (result !== MenuItemActivationResult.OK) {
            return result;
        }
        this.getSandbox().unregisterStateful(this.mediator.bundleId);
        super.stop();
    }

    registerMenuItem () {
        this.mainNavigationService = this.getSandbox().getService(MAIN_NAVIGATION_SERVICE);
        if (!this.mainNavigationService) {
            Oskari.log(this.getName()).warn('MainNavigationService not found, bundle is not added to navigation');
            return;
        }
        this.publisherView = new PublisherView(this);
        this.flyout = new MenuItemFlyout({
            extension: this,
            service: this.mainNavigationService,
            id: this.mediator.bundleId,
            onClose: () => this.menuItem?.onClose?.()
        });
        this.menuItem = this.createMenuItem();
        this.mainNavigationService.addMenuItem(this.menuItem);
    }

    unregisterMenuItem () {
        if (!this.mainNavigationService) {
            return MenuItemActivationResult.OK;
        }
        const result = this.mainNavigationService.removeMenuItem(this.menuItem.getMenuItemId());
        if (result !== MenuItemActivationResult.OK) {
            return result;
        }
        this.flyout.close();
        this.flyout = null;
        this.publisherView = null;
        this.menuItem = null;
        this.mainNavigationService = null;
        return result;
    }

    createMenuItem () {
        return new MenuItem({
            bundleId: this.mediator.bundleId,
            sortOrder: 50,
            name: Oskari.getMsg(BUNDLE_KEY, MENU_ITEM_TITLE_KEY),
            tooltip: Oskari.getMsg(BUNDLE_KEY, FLYOUT_TITLE_KEY),
            setActive: (isActive) => isActive
                ? this.flyout.open(Oskari.getMsg(BUNDLE_KEY, FLYOUT_TITLE_KEY), this.publisherView.getContent())
                : this.flyout.close()
        });
    }

    updateFlyout () {
        this.flyout?.update(Oskari.getMsg(BUNDLE_KEY, FLYOUT_TITLE_KEY), this.publisherView.getContent());
    }

    toggleFlyout (show) {
        if (!this.mainNavigationService) {
            return;
        }
        const isActive = show === undefined ? !this.mainNavigationService.isMenuItemActive(this.menuItem.getMenuItemId()) : show;
        return this.mainNavigationService.setActive(this.menuItem.getMenuItemId(), isActive);
    }

    /**
     * Adds publishable filter and its button to layerlist if user is logged in
     */
    registerPublishableLayerFilter () {
        if (!Oskari.user().isLoggedIn()) {
            return;
        }
        const sandbox = this.getSandbox();
        sandbox.getService(MAP_LAYER_SERVICE).registerLayerFilter(PUBLISHABLE_FILTER_ID, hasPublishRight);

        const layerlistService = sandbox.getService(LAYERLIST_SERVICE);
        if (layerlistService) {
            layerlistService.registerLayerlistFilterButton(
                this.loc('layerFilter.buttons.publishable'),
                this.loc('layerFilter.tooltips.publishable'),
                {
                    active: 'layer-publishable',
                    deactive: 'layer-publishable-disabled'
                },
                PUBLISHABLE_FILTER_ID);
        }
    }

    registerRequestHandlers () {
        const reqHandler = Oskari.clazz.create(PUBLISH_MAP_EDITOR_REQUEST_HANDLER, this);
        this.getSandbox().requestHandler(PUBLISH_MAP_EDITOR_REQUEST, reqHandler);
    }

    /**
     * Checks from url parameters if publisher should be opened to edit some specific view.
     */
    openPublishedMapFromUrl () {
        const uuid = Oskari.util.getRequestParam(EDIT_PUBLISHED_PARAM);
        if (!uuid) {
            return;
        }
        // Create an info popup. Opening publisher might take a while since we have to wait for the map layers to load.
        const infoDialogControls = this.showOpeningPublisherMsg();
        // Send request on app start
        Oskari.on(APP_START_EVENT, () => {
            if (Oskari.user().isLoggedIn()) {
                const cb = (data) => this.openPublisherOnStart(infoDialogControls, data);
                this.getService().fetchAppSetup(uuid, cb);
            } else {
                infoDialogControls?.close();
                this.showOpeningPublisherErrorMsg('login');
            }
        });
    }

    /**
     * @private @method openPublisherOnStart
     * Function waits for required layers to load and opens the publisher.
     * @param {Object} infoDialogControls
     * @param {Object} data to edit
     */
    openPublisherOnStart (infoDialogControls, data) {
        // Opening on startup
        // Check that the data contains selected layers configuration
        const selectedLayers = data?.configuration?.mapfull?.state?.selectedLayers || [];
        const layerIds = selectedLayers.map(l => l.id);

        if (!layerIds.length) {
            infoDialogControls?.close();
            this.showOpeningPublisherErrorMsg();
            return;
        }
        const mapLayerService = this.getSandbox().getService(MAP_LAYER_SERVICE);
        const timeoutInMillis = 1000; // one second;
        const maxTries = 30;
        let numTries = 0;

        // Interval checks if layers have been loaded.
        const intervalId = setInterval(() => {
            // try until we get the layers...
            if (mapLayerService.hasLayers(layerIds)) {
                infoDialogControls?.close();
                clearInterval(intervalId);
                this.setPublishMode(true, data);
                return;
            }
            numTries++;

            // ...or the max try count is reached
            if (numTries === maxTries) {
                clearInterval(intervalId);
                infoDialogControls?.close();
                this.showOpeningPublisherErrorMsg();
            }
        }, timeoutInMillis);
    }

    /**
     * @return {Oskari.mapframework.bundle.publisher2.PublisherService} service for state holding
     */
    getService () {
        return this.service;
    }

    /**
     * @return {String} reference to element-id to use instead of tile as bundle ui-element, returns null if isn't set in conf
     */
    getCustomTileRef () {
        return this.customTileRef;
    }

    /**
     * @method setPublishMode
     * Transform the map view to publisher mode if parameter is true and back to normal if false.
     * Makes note about the map layers that the user cant publish, removes them for publish mode and
     * returns them when exiting the publish mode.
     *
     * @param {Boolean} blnEnabled true to enable, false to disable/return to normal mode
     * @param {Object} optData View data that is used to prepopulate publisher (optional)
     */
    setPublishMode (blnEnabled, optData) {
        if (blnEnabled === this.getService().getIsActive()) {
            return;
        }

        if (blnEnabled) {
            const data = optData || this.getDefaultData();
            if (data.configuration && Object.keys(data.configuration)?.length > 0) {
                // if there exists some configuration we're calling set state, which is calling UIChangeEvent under the hood.
                const stateRB = Oskari.requestBuilder('StateHandler.SetStateRequest');
                this.getSandbox().request(this, stateRB(data.configuration));
            } else {
                // Otherwise there's no need to update the state and we can just notify everybody of ui change.
                const eventBuilder = Oskari.eventBuilder('UIChangeEvent');
                this.getSandbox().notifyAll(eventBuilder(this.mediator.bundleId));
            }
            if (data.uuid) {
                this.showEditNotification();
            }
            // stop & store plugins before creating publisher handlers
            this.getService().setPublishModeImpl(true, data);
            this.publisher = new PublisherSidebar(this);
            this.publisher.setPublishModeImpl(true, data);
        } else {
            // stop publisher handlers before resuming removed plugins
            this.publisher?.setPublishModeImpl(false);
            this.publisher = null;
            this.getService().setPublishModeImpl(false);
        }
        this.toggleClasses(blnEnabled);
        this.toggleFlyout(false);
    }

    // own function for editing classes because it looks little hacky
    toggleClasses (publishEnabled) {
        const mapClasses = ['mapPublishMode', Oskari.dom.APP_EMBEDDED_CLASS];
        const tileClass = 'activePublish';

        const mapContainer = Oskari.dom.getMapContainerEl();
        const customTile = this.getCustomTileRef();

        if (publishEnabled) {
            mapClasses.forEach(cssClass => mapContainer.classList.add(cssClass));
            customTile?.classList.add(tileClass);
        } else {
            mapClasses.forEach(cssClass => mapContainer.classList.remove(cssClass));
            customTile?.classList.remove(tileClass);
        }
    }

    /**
     * Initial data for publisher to preselect certain tools by default and assume current map state as starting point
     * @return {Object}
     */
    getDefaultData () {
        const config = {
            mapfull: {
                conf: {
                    plugins: [
                        { id: 'Oskari.mapframework.mapmodule.ControlsPlugin' },
                        { id: 'Oskari.mapframework.mapmodule.GetInfoPlugin' }
                    ]
                }
            },
            featuredata: {
                conf: {}
            }
        };
        if (!this.getSandbox().getMap().getSupports3D()) {
            config.mapfull.conf.plugins.push(
                { id: 'Oskari.mapframework.bundle.mapmodule.plugin.ScaleBarPlugin' }
            );
        }
        // setup current mapstate so layers are not removed
        const state = this.getSandbox().getCurrentState();
        // merge state to initial config
        const configuration = Oskari.util.deepClone(config, state);
        return { configuration };
    }

    getAppSetupToPublish (validate) {
        const { handler } = this.publisher || {};
        if (validate && handler?.validate().length) {
            return null;
        }
        return handler?.getAppSetupToPublish() || null;
    }

    /**
     * @method showEditNotification
     * Shows notification that the user starts editing an existing published map
     * @private
     */
    showEditNotification () {
        return showInfoPopup('edit.popup.title', 'edit.popup.msg', { fadeout: true });
    }

    /**
     * @private @method showOpeningPublisherMsg
     * Notify user that we are getting ready to open his map view for editing.
     * @return {function} callback for closing popup later on.
     */
    showOpeningPublisherMsg () {
        return showInfoPopup('edit.popup.title', 'edit.popup.published.msg', { modal: true });
    }

    /**
     * @private @method showOpeningPublisherErrorMsg
     * Notify user that editing url specified view failed.
     * @param {String} errorKey Localization key for the error message (optional)
     */
    showOpeningPublisherErrorMsg (errorKey) {
        const message = 'edit.popup.published.error.' + (errorKey || 'common');
        return showInfoPopup('edit.popup.published.error.title', message, { fadeout: true });
    }

    /**
     * @method registerForGuidedTour
     * Registers bundle for guided tour help functionality. Waits for guided tour load if not found
     */
    registerForGuidedTour () {
        const me = this;
        function sendRegister () {
            const requestBuilder = Oskari.requestBuilder('Guidedtour.AddToGuidedTourRequest');
            if (requestBuilder && me.getSandbox().hasHandler('Guidedtour.AddToGuidedTourRequest')) {
                const delegate = {
                    bundleName: me.getName()
                };
                for (const prop in me.guidedTourDelegateTemplate) {
                    if (typeof me.guidedTourDelegateTemplate[prop] === 'function') {
                        delegate[prop] = me.guidedTourDelegateTemplate[prop].bind(me); // bind methods to bundle instance
                    } else {
                        delegate[prop] = me.guidedTourDelegateTemplate[prop]; // assign values
                    }
                }
                me.getSandbox().request(me, requestBuilder(delegate));
            }
        }

        function handler (msg) {
            if (msg.id === 'guidedtour') {
                sendRegister();
            }
        }

        const tourInstance = me.getSandbox().findRegisteredModuleInstance('GuidedTour');
        if (tourInstance) {
            sendRegister();
        } else {
            Oskari.on('bundle.start', handler);
        }
    }
}
