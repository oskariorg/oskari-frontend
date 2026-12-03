import React from 'react';
import { styled } from 'styled-components';
import { showFlyout } from 'oskari-ui/components/window';
import { BasicBundleInstance } from 'oskari-ui/BasicBundleInstance';
import { ADD_TAB_NAME } from './request/AddTabRequest.js';
import { AdminView } from './view/AdminView.js';
import { MenuItem } from '../../framework/mainnavigation/component/MenuItem';
import { MenuItemActivationResult } from '../../framework/mainnavigation/component/MenuItemActivationResult';
const MAIN_NAVIGATION_SERVICE = 'Oskari.mapframework.bundle.mainnavigation.service.MainNavigationService';
const BUNDLE_NAME = 'GenericAdmin';
const FLYOUT_ID = 'GenericAdmin';
const FlyoutPadding = styled('div')`
    margin: 0;
    padding: 1.5em 1.5em 1.5em 1.75em;
`;

export class GenericAdmin extends BasicBundleInstance {
    constructor () {
        super(BUNDLE_NAME);
        this.flyoutControls = null;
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
        this.closeFlyout();
        this.adminView = null;
        this.menuItem = null;
        this.mainNavigationService = null;
        return result;
    }

    createMenuItem () {
        const menuItem = new MenuItem({
            bundleId: this.mediator.bundleId,
            sortOrder: 110,
            name: this.getTitle(),
            tooltip: this.getDescription(),
            onChange: () => this.mainNavigationService?.notifyListeners(),
            onClose: (id) => this.mainNavigationService?.setActive(id, false),
            setActive: (isActive) => {
                if (isActive) {
                    const opened = this.openFlyout(() => menuItem.onClose?.(menuItem.getMenuItemId()));
                    return opened ? MenuItemActivationResult.OK : MenuItemActivationResult.FAILED;
                }
                this.closeFlyout();
                return MenuItemActivationResult.OK;
            }
        });
        return menuItem;
    }

    openFlyout (onClose) {
        if (this.flyoutControls) {
            return true;
        }
        const controls = showFlyout(this.getTitle(), this.getPaddedFlyoutContent(), () => {
            if (this.flyoutControls !== controls) {
                return;
            }
            this.flyoutControls = null;
            onClose();
            this.mainNavigationService.notifyLegacyFlyoutState(this, 'close');
        }, { id: FLYOUT_ID });
        if (!controls) {
            return false;
        }
        this.flyoutControls = controls;
        this.mainNavigationService.notifyLegacyFlyoutState(this, 'attach');
        return true;
    }

    closeFlyout () {
        const controls = this.flyoutControls;
        this.flyoutControls = null;
        controls?.close();
        if (controls) {
            this.mainNavigationService.notifyLegacyFlyoutState(this, 'close');
        }
    }

    getPaddedFlyoutContent () {
        return (
            <FlyoutPadding>
                {this.adminView.getContent()}
            </FlyoutPadding>
        );
    }

    updateFlyout () {
        this.flyoutControls?.update(this.getTitle(), this.getPaddedFlyoutContent());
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
