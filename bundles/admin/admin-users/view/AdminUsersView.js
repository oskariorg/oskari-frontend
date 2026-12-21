import React from 'react';
import { LocaleProvider } from 'oskari-ui/util';
import { AdminUsersHandler } from '../handler/AdminUsersHandler';
import { AdminUsersFlyout } from './AdminUsersFlyout';

const BUNDLE_KEY = 'AdminUsers';

export class AdminUsersView {
    constructor (instance, consumer) {
        this.instance = instance;
        this.handler = new AdminUsersHandler(instance.conf, consumer);
    }

    fetchData () {
        this.handler.fetchUsers();
        this.handler.fetchRoles();
    }

    getContent () {
        return (
            <LocaleProvider value={{ bundleKey: BUNDLE_KEY }}>
                <AdminUsersFlyout
                    state={this.handler.getState()}
                    controller={this.handler.getController()}
                    isExternal={this.instance?.conf?.isExternal}
                />
            </LocaleProvider>
        );
    }
}
