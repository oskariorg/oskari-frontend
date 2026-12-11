import { MenuItemActivationResult } from '../component/MenuItemActivationResult';

const MENU_ITEM_METHODS = ['render', 'setActive', 'setBadge'];
const EXTENSION_UPDATED_EVENT = 'userinterface.ExtensionUpdatedEvent';

export class MainNavigationService {
    constructor () {
        this.menuItems = [];
        this.listeners = [];
        this.activeMenuItems = [];
        this.activationInProgress = false;
    }

    getQName () {
        return 'Oskari.mapframework.bundle.mainnavigation.service.MainNavigationService';
    }

    addMenuItem (menuItem) {
        if (!this.isValidMenuItem(menuItem)) {
            return null;
        }
        const existingItem = this.menuItems.find((item) => item.id === menuItem.id);
        if (existingItem && existingItem !== menuItem) {
            return this.replaceMenuItem(existingItem, menuItem);
        }
        this.bindMenuItemCallbacks(menuItem);
        if (!existingItem) {
            this.menuItems.push(menuItem);
        }
        this.notifyListeners();
        return menuItem;
    }

    isValidMenuItem (menuItem) {
        return !!menuItem && typeof menuItem === 'object' && !!menuItem.id &&
            MENU_ITEM_METHODS.every((method) => typeof menuItem[method] === 'function');
    }

    replaceMenuItem (existingItem, item) {
        Oskari.log('MainNavigationService').warn('Overwriting existing menu item ', existingItem.id);
        const wasActive = this.activeMenuItems.includes(existingItem);
        if (wasActive && this.setActive(existingItem.id, false) !== MenuItemActivationResult.OK) {
            return null;
        }
        this.bindMenuItemCallbacks(item);
        this.menuItems[this.menuItems.indexOf(existingItem)] = item;
        if (wasActive) {
            this.setActive(item.id, true);
        }
        this.notifyListeners();
        return item;
    }

    bindMenuItemCallbacks (item) {
        const bundleOnChange = item.options?.onChange;
        item.onChange = () => {
            bundleOnChange?.();
            this.notifyListeners();
        };
        const bundleOnClose = item.options?.onClose;
        item.onClose = (id = item.id) => {
            bundleOnClose?.(id);
            return this.setActive(id, false);
        };
    }

    getMenuItems () {
        return [...this.menuItems];
    }

    getActiveMenuItems () {
        return [...this.activeMenuItems];
    }

    getActiveMenuItemIds () {
        return this.activeMenuItems.map(item => item.id);
    }

    isMenuItemActive (id) {
        return this.activeMenuItems.some((item) => item.id === id);
    }

    setBadge (id, badge) {
        const item = this.menuItems.find((menuItem) => menuItem.id === id);
        return item ? item.setBadge(badge) : false;
    }

    setActive (id, isActive = true) {
        const nextItem = this.menuItems.find((item) => item.id === id);
        if (!nextItem || this.activationInProgress) {
            return MenuItemActivationResult.FAILED;
        }
        const wasActive = this.activeMenuItems.includes(nextItem);
        if (wasActive === isActive) {
            return MenuItemActivationResult.OK;
        }
        const previousActiveItems = [...this.activeMenuItems];
        this.activationInProgress = true;
        try {
            if (isActive && !nextItem.options?.keepActive) {
                for (const item of [...this.activeMenuItems]) {
                    if (item === nextItem) {
                        continue;
                    }
                    const result = this.applyActive(item, false, { switching: true });
                    if (result !== MenuItemActivationResult.OK && result !== MenuItemActivationResult.KEEP_OPEN) {
                        return result;
                    }
                }
            }
            return this.applyActive(nextItem, isActive);
        } finally {
            this.activationInProgress = false;
            if (previousActiveItems.length !== this.activeMenuItems.length ||
                previousActiveItems.some((item, index) => item !== this.activeMenuItems[index])) {
                this.notifyListeners();
            }
        }
    }

    applyActive (item, isActive, context) {
        const wasActive = this.activeMenuItems.includes(item);
        let result;
        try {
            result = context ? item.setActive(isActive, context) : item.setActive(isActive);
        } catch (error) {
            result = MenuItemActivationResult.FAILED;
        }
        if (result === MenuItemActivationResult.OK) {
            if (isActive && !wasActive) {
                this.activeMenuItems.push(item);
            } else if (!isActive) {
                this.activeMenuItems = this.activeMenuItems.filter(activeItem => activeItem !== item);
            }
        } else if (result === MenuItemActivationResult.KEEP_OPEN && (!context?.switching || isActive || !wasActive)) {
            return MenuItemActivationResult.FAILED;
        }
        return Object.values(MenuItemActivationResult).includes(result) ? result : MenuItemActivationResult.FAILED;
    }

    removeMenuItem (id) {
        const item = this.menuItems.find(item => item.id === id);
        if (this.activeMenuItems.includes(item)) {
            const result = this.setActive(id, false);
            if (result !== MenuItemActivationResult.OK) {
                return result;
            }
        }
        this.menuItems = this.menuItems.filter((item) => item.id !== id);
        this.notifyListeners();
        return MenuItemActivationResult.OK;
    }

    addListener (listener) {
        if (!listener || typeof listener.handleMenuItemsChanged !== 'function') {
            return;
        }

        this.listeners.push(listener);
    }

    removeListener (listener) {
        this.listeners = this.listeners.filter((currentListener) => currentListener !== listener);
    }

    notifyListeners () {
        const menuItems = this.getMenuItems();
        this.listeners.forEach((listener) => listener.handleMenuItemsChanged(menuItems));
    }

    /**
     * Legacy compatibility: sends userinterface.ExtensionUpdatedEvent ('attach'/'close') like divmanazer did
     * when the tile opened or closed the flyout, so existing listeners (e.g. telemetry) keep working.
     * The event is only sent when divmanazer has registered it.
     * @param {Object} extension bundle instance that divmanazer used as the extension (its getName() identifies the event)
     * @param {String} state 'attach' or 'close'
     */
    notifyLegacyFlyoutState (extension, state) {
        const eventBuilder = Oskari.eventBuilder(EXTENSION_UPDATED_EVENT);
        if (eventBuilder) {
            Oskari.getSandbox().notifyAll(eventBuilder(extension, state));
        }
    }
}
