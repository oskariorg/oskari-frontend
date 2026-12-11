import React from 'react';
import PropTypes from 'prop-types';
import { LocaleProvider } from 'oskari-ui/util';
import { FlyoutContent } from './flyout/FlyoutContent';

const BUNDLE_KEY = 'announcements';

export const AnnouncementsView = ({ handler }) => {
    if (!handler) {
        return null;
    }
    return (
        <LocaleProvider value={{ bundleKey: BUNDLE_KEY }}>
            <FlyoutContent
                { ...handler.getState() }
                toolController={handler.getToolController()}
                controller={handler.getController()}
            />
        </LocaleProvider>
    );
};

AnnouncementsView.propTypes = {
    handler: PropTypes.object
};
