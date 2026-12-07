import './service/AnnouncementsService';
import './plugin//AnnouncementsPlugin';
import { AnnouncementsHandler, showAnnouncementsPopup, showAnnouncementsBanner, showBannerDescriptionPopup } from './view/';
import { AnnouncementsView } from './view/AnnouncementsView';
import { MenuItem } from '../mainnavigation/component/MenuItem';
import { MenuItemFlyout } from '../mainnavigation/component/MenuItemFlyout';
import { MenuItemActivationResult } from '../mainnavigation/component/MenuItemActivationResult';

const FLYOUT_ID = 'Announcements';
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
Oskari.clazz.define('Oskari.framework.bundle.announcements.AnnouncementsBundleInstance',

    /**
     * @method create called automatically on construction
     * @static
     */
    function () {
        const conf = this.getConfiguration();
        conf.name = 'announcements';
        this.service = null;
        this.handler = null;
        this.popupControls = null;
        this.bannerControls = null;
        this.descriptionPopupControls = null;
        this.announcementsView = null;
        this.flyout = null;
        this.mainNavigationService = null;
        this.menuItem = null;
    }, {
        __name: 'announcements',
        getName: function () {
            return this.__name;
        },
        start: function () {
            const conf = this.getConfiguration();
            const sandbox = Oskari.getSandbox(conf.sandbox || 'sandbox');
            this.sandbox = sandbox;
            sandbox.register(this);
            if (conf.stateful === true) {
                sandbox.registerAsStateful(this.mediator.bundleId, this);
            }
            this.registerMenuItem();
            this.afterStart(sandbox);
        },
        afterStart: function () {
            const me = this;
            if (me.started) {
                return;
            }
            me.service = Oskari.clazz.create('Oskari.framework.announcements.service.AnnouncementsService', me.sandbox);
            me.sandbox.registerService(me.service);
            if (me.conf && me.conf.plugin) {
                const mapModule = me.sandbox.findRegisteredModuleInstance('MainMapModule');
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
        },
        stateChanged: function (state) {
            this.renderPopup(state);
            this.renderBanner(state);
            this.setTileVisibility(state);
        },
        setTileVisibility: function (state) {
            const isMobile = Oskari.util.isMobile();
            // mobile mode and no active announcements
            const shouldHide = isMobile && !(state?.active?.length);
            this.setMenuItemVisibility(shouldHide);
        },
        setMenuItemVisibility: function (shouldHide) {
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
        },
        registerMenuItem: function () {
            this.mainNavigationService = this.getSandbox().getService(MAIN_NAVIGATION_SERVICE);
            if (!this.mainNavigationService) {
                Oskari.log(this.getName()).warn('MainNavigationService not found, bundle is not added to navigation');
                return;
            }
            this.announcementsView = new AnnouncementsView(this);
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
            this.announcementsView = null;
            this.menuItem = null;
            this.mainNavigationService = null;
            return result;
        },
        createMenuItem: function () {
            return new MenuItem({
                bundleId: this.mediator.bundleId,
                sortOrder: 90,
                name: this.getTitle(),
                tooltip: this.getDescription(),
                setActive: (isActive) => isActive
                    ? this.flyout.open(this.getTitle(), this.announcementsView.getContent(this.handler?.getState()))
                    : this.flyout.close()
            });
        },
        updateFlyout: function () {
            this.flyout?.update(this.getTitle(), this.announcementsView.getContent(this.handler?.getState()));
        },
        renderPopup: function (state) {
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
        },
        renderBanner: function (state) {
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
        },
        renderDescriptionPopup: function (announcement) {
            if (this.descriptionPopupControls) {
                this.descriptionPopupControls.close();
            }

            const onClose = () => {
                this.descriptionPopupCleanup();
            };
            this.descriptionPopupControls = showBannerDescriptionPopup(announcement, onClose);
        },
        popupCleanup: function () {
            if (this.popupControls) {
                this.popupControls.close();
            }
            this.popupControls = null;
        },
        bannerCleanup: function () {
            if (this.bannerControls) {
                this.bannerControls.close();
            }
            this.bannerControls = null;
        },
        descriptionPopupCleanup: function () {
            if (this.descriptionPopupControls) {
                this.descriptionPopupControls.close();
            }
            this.descriptionPopupControls = null;
        },
        /**
         * @method update
         * implements BundleInstance protocol update method - does nothing atm
         */
        stop: function () {
            return this.unregisterMenuItem();
        },
        onEvent: function (event) {
            const handler = this.eventHandlers[event.getName()];
            if (!handler) {
                return;
            }

            return handler.apply(this, [event]);
        },
        eventHandlers: {
            MapSizeChangedEvent: function (event) {
                this.renderBanner(this.handler.getState());
            }
        }
    }, {
        extend: ['Oskari.userinterface.extension.DefaultExtension']
    }
);
