import './view/DefaultSearchView';
import './event/TabChangedEvent';
import './request/AddTabRequest';
import './request/AddTabRequestHandler';
import './request/AddSearchResultActionRequest';
import './request/RemoveSearchResultActionRequest';
import './request/SearchResultActionRequestHandler';
import '../../service/search/searchservice';
import React from 'react';
import { Message } from 'oskari-ui';
import { showFlyout } from 'oskari-ui/components/window';
import { styled } from 'styled-components';
import { MenuItem } from '../mainnavigation/component/MenuItem';
import { MenuItemActivationResult } from '../mainnavigation/component/MenuItemActivationResult';

const MAIN_NAVIGATION_SERVICE = 'Oskari.mapframework.bundle.mainnavigation.service.MainNavigationService';
const FLYOUT_ID = 'Search';
const DEFAULT_VIEW_CLASS = 'Oskari.mapframework.bundle.search.DefaultView';
const FlyoutPadding = styled('div')`
    margin: 0;
    padding: 0em 1.5em 1.5em 1.75em;
`;

/**
 * @class Oskari.mapframework.bundle.search.SearchBundleInstance
 *
 * Main component and starting point for the "search" functionality.
 * Provides search functionality for the map.
 *
 * See Oskari.mapframework.bundle.search.SearchBundle for bundle definition.
 *
 */
Oskari.clazz.define(
    'Oskari.mapframework.bundle.search.SearchBundleInstance',

    /**
     * @static @method create called automatically on construction
     *
     *
     */
    function () {
        this.sandbox = null;
        this.started = false;
        this._localization = null;
        this.service = null;
        this.tabPriority = 1.0;
        this.disableDefault = false;
        this.safeChars = false;
        this.searchView = null;
        this.mainNavigationControls = null;
        this.mainNavigationService = null;
        this.menuItem = null;
    }, {
        /**
         * @static
         * @property __name
         */
        __name: 'Search',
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
         * Returns JSON presentation of bundles localization data for
         * current language.
         * If key-parameter is not given, returns the whole localization
         * data.
         *
         * @param {String} key (optional) if given, returns the value for
         *         key
         * @return {String/Object} returns single localization string or
         *      JSON object for complete data depending on localization
         *      structure and if parameter key is given
         */
        getLocalization: function (key) {
            if (!this._localization) {
                this._localization = Oskari.getLocalization(this.getName());
            }
            if (key && this._localization[key]) {
                return this._localization[key];
            }
            if (!this._localization) {
                return {};
            }
            return this._localization;
        },

        /**
         * @method start
         * implements BundleInstance protocol start methdod
         */
        start: function () {
            var me = this;

            if (me.started) {
                return;
            }

            me.started = true;

            var conf = this.conf || {},
                sandboxName = (conf ? conf.sandbox : null) || 'sandbox',
                sandbox = Oskari.getSandbox(sandboxName);

            me.sandbox = sandbox;

            // Default tab priority
            if (this.conf && typeof this.conf.priority === 'number') {
                this.tabPriority = this.conf.priority;
            }

            // Create default UI or not?
            if (this.conf && this.conf.disableDefault === true) {
                this.disableDefault = true;
            }

            // Filter special characters?
            if (this.conf && this.conf.safeChars === true) {
                this.safeChars = true;
            }

            var servName = 'Oskari.service.search.SearchService';
            this.service = Oskari.clazz.create(servName, sandbox, conf.url);

            sandbox.register(me);

            // Let's extend UI
            this.startMainNavigation();

            sandbox.registerAsStateful(this.mediator.bundleId, this);

            // UI exists and we can hook up the request handler
            if (this.searchView) {
                this.requestHandlers = {
                    addTabRequestHandler: Oskari.clazz.create(
                        'Oskari.mapframework.bundle.search.request.AddTabRequestHandler',
                        sandbox, this.searchView),
                    addSearchResultActionRequestHandler: Oskari.clazz.create(
                        'Oskari.mapframework.bundle.search.request.SearchResultActionRequestHandler',
                        sandbox, this.searchView)
                };
                sandbox.requestHandler(
                    'Search.AddTabRequest',
                    this.requestHandlers.addTabRequestHandler);
                sandbox.requestHandler(
                    'Search.AddSearchResultActionRequest',
                    this.requestHandlers.addSearchResultActionRequestHandler);
                sandbox.requestHandler(
                    'Search.RemoveSearchResultActionRequest',
                    this.requestHandlers.addSearchResultActionRequestHandler);
            }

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
         * implements BundleInstance protocol update method - does
         * nothing atm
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

            this.sandbox.unregisterStateful(this.mediator.bundleId);
            this.sandbox.unregister(this);
            this.started = false;
        },

        startMainNavigation: function () {
            this.mainNavigationService = this.getSandbox().getService(MAIN_NAVIGATION_SERVICE);
            if (!this.mainNavigationService) {
                Oskari.log(this.getName()).warn('MainNavigationService not found, bundle is not added to navigation');
                return;
            }
            this.searchView = this.createSearchView();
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
            const handler = this.searchView.handler;
            Object.keys(handler.eventHandlers)
                .forEach((name) => this.sandbox.unregisterFromEventByName(handler, name));
            this.searchView = null;
            this.menuItem = null;
            this.mainNavigationService = null;
            return result;
        },
        createSearchView: function () {
            return Oskari.clazz.create(DEFAULT_VIEW_CLASS, this);
        },
        createMenuItem: function () {
            const menuItem = new MenuItem({
                bundleId: this.mediator.bundleId,
                sortOrder: 0,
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
            return <FlyoutPadding>{this.searchView.getContent()}</FlyoutPadding>;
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

        /**
         * @method getTitle
         * @return {String} localized text for the title of the component
         */
        getTitle: function () {
            return Oskari.getMsg(this.getName(), 'title');
        },

        /**
         * @method getDescription
         * @return {String} localized text for the description of the
         * component
         */
        getDescription: function () {
            return Oskari.getMsg(this.getName(), 'desc');
        },

        /**
         * @method setState
         * @param {Object} state bundle state as JSON
         */
        setState: function (state) {
            if (!this.searchView) {
                return;
            }
            this.searchView.setState(state);
        },

        /**
         * @method getState
         * @return {Object} bundle state as JSON
         */
        getState: function () {
            if (!this.searchView) {
                return {};
            }
            return this.searchView.getState();
        },

        /**
         * @static
         * @property __guidedTourDelegateTemplate
         * Delegate object given to guided tour bundle instance. Handles content & actions of guided tour popup.
         * Function "this" context is bound to bundle instance
         */
        __guidedTourDelegateTemplate: {
            priority: 10,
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
                var me = this;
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

        /**
         * @method _registerForGuidedTour
         * Registers bundle for guided tour help functionality. Waits for guided tour load if not found
         */
        _registerForGuidedTour: function () {
            var me = this;
            function sendRegister () {
                var requestBuilder = Oskari.requestBuilder('Guidedtour.AddToGuidedTourRequest');
                if (requestBuilder && me.sandbox.hasHandler('Guidedtour.AddToGuidedTourRequest')) {
                    var delegate = {
                        bundleName: me.getName()
                    };
                    for (var prop in me.__guidedTourDelegateTemplate) {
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

            var tourInstance = me.sandbox.findRegisteredModuleInstance('GuidedTour');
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
