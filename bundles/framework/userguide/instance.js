import React from 'react';
import { Message } from 'oskari-ui';
import { UserGuideHandler } from './handler/UserGuideHandler';
import { showUserGuideFlyout } from './view/UserGuideFlyout';
import { MenuItem } from '../mainnavigation/component/MenuItem';
import { MenuItemActivationResult } from '../mainnavigation/component/MenuItemActivationResult';
import './request/ShowUserGuideRequest';

const EXTENSION_NAME = 'userinterface.UserGuide';
const MAIN_NAVIGATION_SERVICE = 'Oskari.mapframework.bundle.mainnavigation.service.MainNavigationService';
const ATTACH = 'attach';
const CLOSE = 'close';
const DefaultExtension = Oskari.clazz.get('Oskari.userinterface.extension.DefaultExtension');

export class UserGuideBundleInstance extends DefaultExtension {
    constructor () {
        super();
        this.flyoutControls = null;
        this.contentLoaded = false;
        this.handler = new UserGuideHandler();
        this.mainNavigationService = null;
        this.menuItem = null;

        const conf = this.getConfiguration();
        conf.name = EXTENSION_NAME;
        this.defaultConf = conf;

        this.guidedTourDelegateTemplate = {
            priority: 70,
            show: function () {
                this.scheduleShowUserGuide();
            },
            hide: function () {
                this.scheduleCloseUserGuide();
            },
            getTitle: function () {
                return Oskari.getMsg(this.getName(), 'guidedTour.title');
            },
            getContent: function () {
                return (
                    <Message bundleKey={this.getName()} messageKey='guidedTour.message' allowHTML />
                );
            },
            getLinks: function () {
                return [
                    {
                        title: Oskari.getMsg(this.getName(), 'guidedTour.openLink'),
                        onClick: () => this.scheduleShowUserGuide(),
                        visible: false
                    },
                    {
                        title: Oskari.getMsg(this.getName(), 'guidedTour.closeLink'),
                        onClick: () => this.scheduleCloseUserGuide(),
                        visible: true
                    }
                ];
            }
        };
    }

    start () {
        const conf = this.getConfiguration();
        const sandbox = Oskari.getSandbox(conf.sandbox || 'sandbox');
        this.sandbox = sandbox;
        sandbox.register(this);
        if (conf.stateful === true) {
            sandbox.registerAsStateful(this.mediator.bundleId, this);
        }
        this.startMainNavigation();
        this.afterStart(sandbox);
    }

    startMainNavigation () {
        this.mainNavigationService = this.getSandbox().getService(MAIN_NAVIGATION_SERVICE);
        if (!this.mainNavigationService) {
            Oskari.log(this.getName()).warn('MainNavigationService not found, bundle is not added to navigation');
            return;
        }
        this.menuItem = this.createMenuItem();
        this.mainNavigationService.addMenuItem(this.menuItem);
    }

    stopMainNavigation () {
        if (!this.mainNavigationService) {
            return MenuItemActivationResult.OK;
        }
        const result = this.mainNavigationService.removeMenuItem(this.menuItem.getMenuItemId());
        if (result !== MenuItemActivationResult.OK) {
            return result;
        }
        this.closeMainNavigationFlyout();
        this.menuItem = null;
        this.mainNavigationService = null;
        return result;
    }

    afterStart (sandbox) {
        sandbox.requestHandler('userguide.ShowUserGuideRequest', (request) => this.scheduleShowUserGuide(request));

        this.handler.addStateListener((state) => this.onStateUpdate(state));
        this.registerForGuidedTour();
    }

    createMenuItem () {
        const menuItem = new MenuItem({
            bundleId: this.mediator.bundleId,
            sortOrder: 30,
            name: this.getTitle(),
            tooltip: this.getDescription(),
            keepActive: true,
            onChange: () => this.mainNavigationService?.notifyListeners(),
            onClose: (id) => this.mainNavigationService?.setActive(id, false),
            setActive: (isActive, { switching = false } = {}) => {
                if (isActive) {
                    this.showMainNavigationFlyout(() => menuItem.onClose?.(menuItem.getMenuItemId()));
                    return MenuItemActivationResult.OK;
                }
                if (switching && this.mainNavigationService?.isMenuItemActive(menuItem.getMenuItemId())) {
                    return MenuItemActivationResult.KEEP_OPEN;
                }
                this.closeMainNavigationFlyout();
                return MenuItemActivationResult.OK;
            }
        });
        return menuItem;
    }

    loadContent () {
        if (this.contentLoaded) {
            return;
        }
        this.contentLoaded = true;
        this.handler.loadContent(
            this.conf || {},
            Oskari.getLocalization(this.getName()) || {}
        );
    }

    showMainNavigationFlyout (onClose) {
        if (this.flyoutControls) {
            return;
        }
        this.loadContent();
        const controls = showUserGuideFlyout(this.handler.getState(), () => {
            if (this.flyoutControls !== controls) {
                return;
            }
            this.flyoutControls = null;
            onClose();
            this.mainNavigationService.notifyLegacyFlyoutState(this, CLOSE);
        });
        this.flyoutControls = controls;
        this.mainNavigationService.notifyLegacyFlyoutState(this, ATTACH);
    }

    closeMainNavigationFlyout () {
        const controls = this.flyoutControls;
        this.flyoutControls = null;
        controls?.close();
        if (controls) {
            this.mainNavigationService.notifyLegacyFlyoutState(this, CLOSE);
        }
    }

    openFlyout () {
        if (!this.mainNavigationService) {
            return;
        }
        return this.mainNavigationService.setActive(this.menuItem.getMenuItemId(), true);
    }

    closeFlyout () {
        if (!this.mainNavigationService) {
            return;
        }
        return this.mainNavigationService.setActive(this.menuItem.getMenuItemId(), false);
    }

    onStateUpdate (state) {
        this.flyoutControls?.update(state);
    }

    scheduleCloseUserGuide () {
        this.closeFlyout();
    }

    scheduleShowUserGuide () {
        this.openFlyout();
    }

    stop () {
        const sandbox = this.sandbox;
        this.closeFlyout();
        const result = this.stopMainNavigation();
        if (result !== MenuItemActivationResult.OK) {
            return result;
        }
        sandbox.removeRequestHandler('userguide.ShowUserGuideRequest', null);
        sandbox.unregisterStateful(this.mediator.bundleId);
        sandbox.unregister(this);
        this.sandbox = null;
        this.started = false;
    }

    registerForGuidedTour () {
        const sendRegister = () => {
            const requestBuilder = Oskari.requestBuilder('Guidedtour.AddToGuidedTourRequest');
            if (requestBuilder && this.sandbox.hasHandler('Guidedtour.AddToGuidedTourRequest')) {
                const delegate = { bundleName: this.getName() };
                for (const prop in this.guidedTourDelegateTemplate) {
                    if (typeof this.guidedTourDelegateTemplate[prop] === 'function') {
                        delegate[prop] = this.guidedTourDelegateTemplate[prop].bind(this);
                    } else {
                        delegate[prop] = this.guidedTourDelegateTemplate[prop];
                    }
                }
                this.sandbox.request(this, requestBuilder(delegate));
            }
        };

        const tourInstance = this.sandbox.findRegisteredModuleInstance('GuidedTour');
        if (tourInstance) {
            sendRegister();
        } else {
            Oskari.on('bundle.start', (msg) => {
                if (msg.id === 'guidedtour') {
                    sendRegister();
                }
            });
        }
    }
}
