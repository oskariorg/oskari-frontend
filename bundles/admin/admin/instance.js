import { BasicBundleInstance } from 'oskari-ui/BasicBundleInstance';
import { ADD_TAB_NAME } from './request/AddTabRequest.js';
import { AdminView } from './view/AdminView.js';
import { MenuItem } from '../../framework/mainnavigation/component/MenuItem';
import { MenuItemFlyout } from '../../framework/mainnavigation/component/MenuItemFlyout';
import { MenuItemActivationResult } from '../../framework/mainnavigation/component/MenuItemActivationResult';
const MAIN_NAVIGATION_SERVICE = 'Oskari.mapframework.bundle.mainnavigation.service.MainNavigationService';
const BUNDLE_NAME = 'GenericAdmin';
const FLYOUT_ID = 'GenericAdmin';

export class GenericAdmin extends BasicBundleInstance {
    constructor () {
        super(BUNDLE_NAME);
        this.flyout = null;
        this.adminView = null;
        this.mainNavigationService = null;
        this.menuItem = null;
    }

    start (sandbox) {
        super.start(sandbox);
        this.registerMenuItem();
        this.addRequestHandler(ADD_TAB_NAME, (req) => this.addTab({
            title: req.getTitle(),
            content: req.getContent(),
            priority: req.getPriority(),
            id: req.getId()
        }));
    }

    registerMenuItem () {
        this.mainNavigationService = this.getSandbox().getService(MAIN_NAVIGATION_SERVICE);
        if (!this.mainNavigationService) {
            Oskari.log(this.getName()).warn('MainNavigationService not found, bundle is not added to navigation');
            return;
        }
        this.adminView = new AdminView();
        this.flyout = new MenuItemFlyout({
            extension: this,
            service: this.mainNavigationService,
            id: FLYOUT_ID,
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
        this.adminView = null;
        this.menuItem = null;
        this.mainNavigationService = null;
        return result;
    }

    createMenuItem () {
        return new MenuItem({
            bundleId: this.mediator.bundleId,
            sortOrder: 110,
            name: this.getTitle(),
            tooltip: this.getDescription(),
            setActive: (isActive) => isActive
                ? this.flyout.open(this.getTitle(), this.adminView.getContent())
                : this.flyout.close()
        });
    }

    updateFlyout () {
        this.flyout?.update(this.getTitle(), this.adminView.getContent());
    }

    addTab (item) {
        if (!this.mainNavigationService) {
            return;
        }
        this.adminView.addTab(item);
        this.updateFlyout();
    }

    getTitle () {
        return Oskari.getMsg(this.getName(), 'title');
    }

    getDescription () {
        return Oskari.getMsg(this.getName(), 'desc');
    }

    stop () {
        const result = this.unregisterMenuItem();
        if (result !== MenuItemActivationResult.OK) {
            return result;
        }
        super.stop();
    }
}
