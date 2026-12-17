import React from 'react';
import { showFlyout } from 'oskari-ui/components/window';
import { styled } from 'styled-components';
import { MenuItemActivationResult } from './MenuItemActivationResult';

const LEGACY_ATTACH = 'attach';
const LEGACY_CLOSE = 'close';
const DEFAULT_PADDING = '1.5em 1.5em 1.5em 1.75em';

const FlyoutPadding = styled('div')`
    margin: 0;
    padding: ${({ $padding }) => $padding};
    ${({ $maxWidth }) => $maxWidth ? `max-width: ${$maxWidth};` : ''}
`;

export class MenuItemFlyout {
    constructor ({ extension, service, id, onClose, padding = DEFAULT_PADDING, maxWidth }) {
        this.extension = extension;
        this.service = service;
        this.id = id;
        this.onClose = onClose;
        this.padding = padding;
        this.maxWidth = maxWidth;
        this.controls = null;
    }

    getPaddedContent (content) {
        return (
            <FlyoutPadding $padding={this.padding} $maxWidth={this.maxWidth}>
                {content}
            </FlyoutPadding>
        );
    }

    open (title, content) {
        if (this.controls) {
            return MenuItemActivationResult.OK;
        }
        const controls = showFlyout(title, this.getPaddedContent(content), () => {
            if (this.controls !== controls) {
                return;
            }
            this.controls = null;
            this.onClose();
            this.service.notifyLegacyFlyoutState(this.extension, LEGACY_CLOSE);
        }, { id: this.id });
        if (!controls) {
            return MenuItemActivationResult.FAILED;
        }
        this.controls = controls;
        this.service.notifyLegacyFlyoutState(this.extension, LEGACY_ATTACH);
        return MenuItemActivationResult.OK;
    }

    close () {
        const controls = this.controls;
        this.controls = null;
        try {
            controls?.close();
        } catch (error) {
            this.controls = controls;
            throw error;
        }
        if (controls) {
            this.service.notifyLegacyFlyoutState(this.extension, LEGACY_CLOSE);
        }
        return MenuItemActivationResult.OK;
    }

    update (title, content) {
        this.controls?.update(title, this.getPaddedContent(content));
    }
}
