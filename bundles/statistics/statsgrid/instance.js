import React from 'react';
import { BasicBundleInstance } from 'oskari-ui/BasicBundleInstance';
import { MyIndicatorsHandler } from './handler/MyIndicatorsHandler';
import { ViewHandler } from './handler/ViewHandler';
import { SearchHandler } from './handler/SearchHandler';
import { StateHandler } from './handler/StatisticsHandler';
import { IndicatorFormHandler } from './handler/IndicatorFormHandler';
import { MyIndicatorsTab } from './MyIndicatorsTab';
import { initConfig, getDatasources } from './helper/ConfigHelper';
import { getDataProviderKey } from './helper/StatisticsHelper';
import { LAYER_ID, DATA_PROVIDER } from './constants';
import { MenuSubItems } from './MenuSubItems';
import { MenuItem } from '../../framework/mainnavigation/component/MenuItem';
import { MenuItemActivationResult } from '../../framework/mainnavigation/component/MenuItemActivationResult';

import './components/SeriesControl.js';
import './components/RegionsetViewer.js';
import './plugin/TogglePlugin.js';
import './plugin/SeriesControlPlugin.js';

import './publisher/AbstractStatsPluginTool.js';
import './publisher/StatsTableTool.js';
import './publisher/ClassificationTool';
import './publisher/ClassificationToggleTool.js';
import './publisher/OpacityTool.js';
import './publisher/DiagramTool.js';
import './publisher/SeriesToggleTool.js';
import './publisher/StatisticsTool.js';
import './publisher/StatsgridPanel.js';

const BUNDLE_NAME = 'StatsGrid';
const SEARCH_VIEW = 'search';
const MAIN_NAVIGATION_SERVICE = 'Oskari.mapframework.bundle.mainnavigation.service.MainNavigationService';
const ATTACH = 'attach';
const CLOSE = 'close';

/**
 * @class Oskari.statistics.statsgrid.StatsGridBundleInstance
 *
 * Sample extension bundle definition which inherits most functionalty
 * from BasicBundleInstance class.
 */
export class StatsGridBundleInstance extends BasicBundleInstance {
    constructor () {
        super(BUNDLE_NAME);
        this.loc = Oskari.getMsg.bind(null, BUNDLE_NAME);
        this.log = Oskari.log('Oskari.statistics.statsgrid.StatsGridBundleInstance');

        this.stateHandler = null;
        this.searchHandler = null;
        this.regionsetViewer = null;
        this.activeNavigationViews = new Set();
        this.mainNavigationService = null;
        this.menuItem = null;
        this.eventHandlers = {
            'UIChangeEvent': (evt) => {
                if (!this.mainNavigationService) {
                    return;
                }
                this.mainNavigationService.setActive(this.menuItem.getMenuItemId(), false);
            },
            'AfterMapLayerRemoveEvent': (event) => {
                if (event.getMapLayer().getId() !== LAYER_ID) {
                    return;
                }
                this.getViewHandler()?.updateLayer('onMap', false);
                this.regionsetViewer.clearRegions();
            },
            'MapLayerEvent': (event) => {
                if (event.getOperation() !== 'add' || event.getLayerId() !== LAYER_ID) {
                    // only handle add layer
                    return;
                }
                this.__addTool();
            },
            'AfterMapLayerAddEvent': (event) => {
                if (event.getMapLayer().getId() !== LAYER_ID) {
                    return;
                }
                this.getViewHandler().updateLayer('onMap', true);
                const isAttached = this.mainNavigationService?.isMenuItemActive(this.menuItem?.getMenuItemId());
                if (!isAttached && this.stateHandler.getState().indicators.length < 1) {
                    // layer has added from layerlist and doesn't have indicators
                    this.showSearchFlyout();
                }
            },
            'MapLayerVisibilityChangedEvent': (event) => {
                const layer = event.getMapLayer();
                if (!layer || layer.getId() !== LAYER_ID) {
                    return;
                }
                this.getViewHandler()?.updateLayer('visible', layer.isVisible());
            },
            'AfterChangeMapLayerOpacityEvent': (evt) => {
                if (evt.getMapLayer().getId() !== LAYER_ID) {
                    return;
                }
                const opacity = evt.getMapLayer().getOpacity();
                this.getStateHandler().onLayerOpacityChange(opacity);
            },
            'FeatureEvent': (event) => {
                if (event.getParams().operation !== 'click' || !event.hasFeatures() || !this.stateHandler) {
                    return;
                }
                // resolve region
                const topmostFeature = event.getParams().features[0];
                if (topmostFeature.layerId !== LAYER_ID) {
                    return;
                }
                const region = topmostFeature.geojson.features[0].properties.id;
                this.getStateHandler().setActiveRegion(region);
            }
        };
    }

    start (sandbox) {
        super.start(sandbox);
        if ((this.conf?.stateful ?? true) === true) {
            sandbox.registerAsStateful(this.mediator.bundleId, this);
        }
        Object.keys(this.eventHandlers)
            .forEach((name) => this.on(name, this.eventHandlers[name]));
        this.registerMenuItem();
        this.afterStart(sandbox);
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
        this.getViewHandler()?.closeAll();
        this.activeNavigationViews.clear();
        this.menuItem = null;
        this.mainNavigationService = null;
        return result;
    }

    createMenuItem () {
        const title = this.loc('flyout.title');
        return new MenuItem({
            bundleId: this.mediator.bundleId,
            sortOrder: 60,
            name: title,
            tooltip: title,
            setActive: (isActive) => {
                if (!isActive) {
                    this.getViewHandler()?.close(SEARCH_VIEW);
                }
                this.updateSubItems(isActive);
                this.mainNavigationService.notifyLegacyFlyoutState(this, isActive ? ATTACH : CLOSE);
                return MenuItemActivationResult.OK;
            }
        });
    }

    updateSubItems (isActive = this.mainNavigationService?.isMenuItemActive(this.menuItem?.getMenuItemId())) {
        this.menuItem?.setSubItems(isActive
            ? <MenuSubItems
                activeViews={[...this.activeNavigationViews]}
                onToggle={id => this.getViewHandler().toggle(id)}
                loc={this.loc}
            />
            : null);
    }

    setNavigationViewActive (viewId, isOpen) {
        if (isOpen) {
            this.activeNavigationViews.add(viewId);
        } else {
            this.activeNavigationViews.delete(viewId);
        }
        this.updateSubItems();
    }

    afterStart (sandbox) {
        const conf = this.conf || {};
        initConfig(conf);

        // Pass handlers to others to keep right init order
        this.stateHandler = new StateHandler(this);
        this.searchHandler = new SearchHandler(this, this.stateHandler);
        this.viewHandler = new ViewHandler(this, this.stateHandler, this.searchHandler);
        if (Oskari.dom.isEmbedded()) {
            this.viewHandler.setEmbeddedTools(conf);
        }

        // regionsetViewer creation need be there because of start order
        this.regionsetViewer = Oskari.clazz.create('Oskari.statistics.statsgrid.RegionsetViewer', this);

        // Check that user has own indicators datasource
        const userDsId = getDatasources().find(ds => ds.type === 'user')?.id;
        if (userDsId) {
            const formHandler = new IndicatorFormHandler(this);
            this.viewHandler.setIndicatorFormHandler(formHandler);
            this._addIndicatorsTabToMyData(formHandler, userDsId);
        }
        // setup initial state
        this.setState();
        this.addVectorLayer();
    }

    _addIndicatorsTabToMyData (formHandler, userDsId, appStarted) {
        if (!Oskari.user().isLoggedIn()) {
            return;
        }
        const sandbox = this.getSandbox();
        const myDataService = sandbox.getService('Oskari.mapframework.bundle.mydata.service.MyDataService');

        if (myDataService) {
            this.myIndicatorsHandler = new MyIndicatorsHandler(this, formHandler, userDsId);
            myDataService.addTab('indicators', this.loc('tab.title'), MyIndicatorsTab, this.myIndicatorsHandler);
        } else if (!appStarted) {
            // Wait for the application to load all bundles and try again
            Oskari.on('app.start', () => {
                this._addIndicatorsTabToMyData(formHandler, userDsId, true);
            });
        }
    }

    /**
     * Fetches reference to the map layer service
     * @return {Oskari.mapframework.service.MapLayerService}
     */
    getLayerService () {
        return this.getSandbox().getService('Oskari.mapframework.service.MapLayerService');
    }

    getDataProviderInfoService () {
        return this.getSandbox().getService('Oskari.map.DataProviderInfoService');
    }

    getStateHandler () {
        return this.stateHandler;
    }

    getViewHandler () {
        return this.viewHandler;
    }

    getSearchHandler () {
        return this.searchHandler;
    }

    getMyIndicatorsHandler () {
        return this.myIndicatorsHandler;
    }

    removeDataProviverInfo (ind) {
        const service = this.getDataProviderInfoService();
        if (service) {
            const key = getDataProviderKey(ind);
            service.removeItemFromGroup(DATA_PROVIDER, key);
        }
    }

    async addDataProviderInfo (ind) {
        const service = this.getDataProviderInfoService();
        if (!service) {
            return;
        }
        const { name, info: { url } } = getDatasources().find(ds => ds.id === ind.ds) || {};
        const id = getDataProviderKey(ind);
        const data = {
            id,
            name: ind.labels.indicator,
            source: [ind.labels.source, { name, url }]
        };
        if (!service.addItemToGroup(DATA_PROVIDER, data)) {
            // if adding failed, it might because group was not registered.
            service.addGroup(DATA_PROVIDER, this.loc('dataProviderInfoTitle'));
            // Try adding again
            service.addItemToGroup(DATA_PROVIDER, data);
        }
    }

    clearDataProviderInfo () {
        const service = this.getDataProviderInfoService();
        if (service) {
            service.removeGroup(DATA_PROVIDER);
        }
    }

    /**
     * Add vectorlayer to map for features. Layer is empty on module start.
     */
    addVectorLayer () {
        this.getSandbox().postRequestByName(
            'VectorLayerRequest',
            [
                {
                    layerId: LAYER_ID,
                    showLayer: 'registerOnly',
                    layerName: this.loc('layer.name'),
                    layerInspireName: this.loc('layer.inspireName'),
                    layerOrganizationName: this.loc('layer.organizationName'),
                    layerPermissions: {
                        publish: 'publication_permission_ok'
                    }
                }
            ]
        );
    }

    showSearchFlyout () {
        if (this.mainNavigationService) {
            this.mainNavigationService.setActive(this.menuItem.getMenuItemId(), true);
        }
        this.getViewHandler()?.show(SEARCH_VIEW);
    }

    __addTool () {
        const service = this.getLayerService();
        // detect layerId and replace with the corresponding layerModel
        const layerModel = service.findMapLayer(LAYER_ID);
        if (!layerModel) {
            return;
        }
        const tool = Oskari.clazz.create('Oskari.mapframework.domain.Tool');
        tool.setName('table_icon');
        tool.setTitle(this.loc('layerTool.title'));
        tool.setTooltip(this.loc('layerTool.tooltip'));
        tool.setCallback(() => this.showSearchFlyout());
        service.addToolForLayer(layerModel, tool, false);
    }

    setState (newState) {
        const state = newState || this.state || {};
        this.getStateHandler().setStoredState(state);
    }

    getState () {
        return this.getStateHandler().getStateToStore();
    }
}
