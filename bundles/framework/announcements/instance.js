import React from 'react';
import { BasicBundleInstance } from 'oskari-ui/BasicBundleInstance';
import './service/AnnouncementsService';
import './plugin//AnnouncementsPlugin';
import { AnnouncementsHandler, showAnnouncementsPopup, showAnnouncementsBanner, showBannerDescriptionPopup } from './view/';
import { AnnouncementsView } from './view/AnnouncementsView';
import { MenuItem } from '../mainnavigation/component/MenuItem';
import { MenuItemFlyout } from '../mainnavigation/component/MenuItemFlyout';
import { MenuItemActivationResult } from '../mainnavigation/component/MenuItemActivationResult';

const BUNDLE_NAME = 'announcements';
const MAIN_NAVIGATION_SERVICE = 'Oskari.mapframework.bundle.mainnavigation.service.MainNavigationService';
const HIDDEN_MENU_ITEM_STYLE = {
    display: 'none'
};
/**
 * @class Oskari.framework.bundle.announcements.AnnouncementsBundleInstance
 *
 * Main component and starting point for the announcements functionality.
 *
 * See Oskari.framework.bundle.announcements.AnnouncementsBundleInstance for bundle definition.
 */
export class AnnouncementsBundleInstance extends BasicBundleInstance {
    constructor () {
        super(BUNDLE_NAME);
        this.service = null;
        this.handler = null;
        this.popupControls = null;
        this.bannerControls = null;
        this.descriptionPopupControls = null;
        this.flyout = null;
        this.mainNavigationService = null;
        this.menuItem = null;
        this.eventHandlers = {
            MapSizeChangedEvent: (event) => {
                this.renderBanner(this.handler.getState());
            }
        };
    }

    start (sandbox) {
        super.start(sandbox);
        if (this.conf?.stateful === true) {
            sandbox.registerAsStateful(this.mediator.bundleId, this);
        }
        this.registerMenuItem();
        this.afterStart();
    }

    getTitle () {
        return this.loc('title');
    }

    getDescription () {
        return this.loc('desc');
    }

    afterStart () {
        const me = this;
        if (me.started) {
            return;
        }
        const sandbox = me.getSandbox();
        me.service = Oskari.clazz.create('Oskari.framework.announcements.service.AnnouncementsService', sandbox);
        sandbox.registerService(me.service);
        if (me.conf && me.conf.plugin) {
            const mapModule = sandbox.findRegisteredModuleInstance('MainMapModule');
            const plugin = Oskari.clazz.create('Oskari.framework.announcements.plugin.AnnouncementsPlugin', me.conf.plugin.config);
            mapModule.registerPlugin(plugin);
            mapModule.startPlugin(plugin);
        } else if (this.mainNavigationService) {
            // It looks like plugin (embedded map) handles announcements differently so render popups only if flyout is present
            this.handler = new AnnouncementsHandler(this.service);
            this.handler.addStateListener(state => this.stateChanged(state));
            this.handler.addStateListener(() => this.updateFlyout());
        }

        // RPC function to get announcements
        Oskari.on('app.start', function (details) {
            const rpcService = Oskari.getSandbox().getService('Oskari.mapframework.bundle.rpc.service.RpcService');
            if (!rpcService) {
                return;
            }
            rpcService.addFunction('getAnnouncements', function () {
                return new Promise((resolve) => {
                    me.service.fetchAnnouncements((errorMsg, announcements) => resolve(announcements));
                });
            });
        });
    }

    stateChanged (state) {
        this.renderPopup(state);
        this.renderBanner(state);
        this.setTileVisibility(state);
    }

    setTileVisibility (state) {
        const isMobile = Oskari.util.isMobile();
        // mobile mode and no active announcements
        const shouldHide = isMobile && !(state?.active?.length);
        this.setMenuItemVisibility(shouldHide);
    }

    setMenuItemVisibility (shouldHide) {
        const menuItem = this.menuItem;
        const style = shouldHide ? HIDDEN_MENU_ITEM_STYLE : undefined;
        if (!menuItem || menuItem.options.style === style) {
            return;
        }
        menuItem.update({
            ...menuItem.options,
            style
        });
        menuItem.onChange?.();
    }

    registerMenuItem () {
        this.mainNavigationService = this.getSandbox().getService(MAIN_NAVIGATION_SERVICE);
        if (!this.mainNavigationService) {
            Oskari.log(this.getName()).warn('MainNavigationService not found, bundle is not added to navigation');
            return;
        }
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
        this.menuItem = null;
        this.mainNavigationService = null;
        return result;
    }

    createMenuItem () {
        return new MenuItem({
            bundleId: this.mediator.bundleId,
            sortOrder: 90,
            name: this.getTitle(),
            tooltip: this.getDescription(),
            setActive: (isActive) => isActive
                ? this.flyout.open(this.getTitle(), <AnnouncementsView handler={this.handler} />)
                : this.flyout.close()
        });
    }

    updateFlyout () {
        this.flyout?.update(this.getTitle(), <AnnouncementsView handler={this.handler} />);
    }

    renderPopup (state) {
        if (!state.popupAnnouncements || !state.popupAnnouncements.length) {
            return;
        }
        if (this.popupControls) {
            this.popupControls.update(state);
            return;
        }
        const controller = this.handler.getController();
        const onClose = () => {
            controller.onPopupClose();
            this.popupCleanup();
        };
        this.popupControls = showAnnouncementsPopup(state, controller, onClose);
    }

    renderBanner (state) {
        if (!state.bannerAnnouncements || !state.bannerAnnouncements.length) {
            return;
        }

        if (this.bannerControls) {
            this.bannerControls.update(state);
            return;
        }
        const controller = this.handler.getController();
        const onClose = () => {
            controller.onBannerClose();
            this.bannerCleanup();
        };
        const renderDescriptionPopup = (announcement) => this.renderDescriptionPopup(announcement);
        this.bannerControls = showAnnouncementsBanner(state, controller, onClose, renderDescriptionPopup);
    }

    renderDescriptionPopup (announcement) {
        if (this.descriptionPopupControls) {
            this.descriptionPopupControls.close();
        }

        const onClose = () => {
            this.descriptionPopupCleanup();
        };
        this.descriptionPopupControls = showBannerDescriptionPopup(announcement, onClose);
    }

    popupCleanup () {
        if (this.popupControls) {
            this.popupControls.close();
        }
        this.popupControls = null;
    }

    bannerCleanup () {
        if (this.bannerControls) {
            this.bannerControls.close();
        }
        this.bannerControls = null;
    }

    descriptionPopupCleanup () {
        if (this.descriptionPopupControls) {
            this.descriptionPopupControls.close();
        }
        this.descriptionPopupControls = null;
    }

    /**
     * @method update
     * implements BundleInstance protocol update method - does nothing atm
     */
    stop () {
        return this.unregisterMenuItem();
    }

    onEvent (event) {
        const handler = this.eventHandlers[event.getName()];
        if (!handler) {
            return;
        }

        return handler.apply(this, [event]);
    }
}
