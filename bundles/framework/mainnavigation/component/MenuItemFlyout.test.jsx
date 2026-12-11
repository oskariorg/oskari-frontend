import React from 'react';
import { beforeEach } from '@jest/globals';
import { showFlyout } from 'oskari-ui/components/window';
import { MenuItemFlyout } from './MenuItemFlyout';
import { MenuItemActivationResult } from './MenuItemActivationResult';

const BUNDLE_ID = 'test-bundle';
const TITLE = 'Title';
const UPDATED_TITLE = 'Updated title';
const CONTENT = 'content';
const LEGACY_ATTACH = 'attach';
const LEGACY_CLOSE = 'close';

jest.mock('oskari-ui/components/window', () => ({ showFlyout: jest.fn() }));

describe('MenuItemFlyout', () => {
    let calls;
    let extension;
    let service;
    let onClose;
    let controls;
    let flyout;

    const createControls = () => ({
        update: jest.fn(),
        close: jest.fn(() => calls.push('controls.close'))
    });

    const getUserCloseHandler = () => showFlyout.mock.calls[showFlyout.mock.calls.length - 1][2];

    beforeEach(() => {
        calls = [];
        extension = {};
        service = {
            notifyLegacyFlyoutState: jest.fn((ext, state) => calls.push(state))
        };
        onClose = jest.fn(() => calls.push('onClose'));
        controls = createControls();
        showFlyout.mockReset();
        showFlyout.mockImplementation(() => controls);
        flyout = new MenuItemFlyout({
            extension,
            service,
            id: BUNDLE_ID,
            onClose
        });
    });

    test('opens the flyout with padded content and notifies attach', () => {
        const content = <span>content</span>;
        expect(flyout.open(TITLE, content)).toBe(MenuItemActivationResult.OK);
        expect(showFlyout).toHaveBeenCalledTimes(1);
        const [title, padded, , options] = showFlyout.mock.calls[0];
        expect(title).toBe(TITLE);
        expect(padded.props.children).toBe(content);
        expect(padded.props.$padding).toBe('1.5em 1.5em 1.5em 1.75em');
        expect(padded.props.$maxWidth).toBeUndefined();
        expect(options).toEqual({ id: BUNDLE_ID });
        expect(service.notifyLegacyFlyoutState).toHaveBeenCalledWith(extension, LEGACY_ATTACH);
    });

    test('passes custom padding and max width to the padding container', () => {
        flyout = new MenuItemFlyout({
            extension,
            service,
            id: BUNDLE_ID,
            onClose,
            padding: '0em 1em',
            maxWidth: '44em'
        });
        flyout.open(TITLE, CONTENT);
        const padded = showFlyout.mock.calls[0][1];
        expect(padded.props.$padding).toBe('0em 1em');
        expect(padded.props.$maxWidth).toBe('44em');
    });

    test('does not open a second flyout when already open', () => {
        flyout.open(TITLE, CONTENT);
        expect(flyout.open(TITLE, CONTENT)).toBe(MenuItemActivationResult.OK);
        expect(showFlyout).toHaveBeenCalledTimes(1);
        expect(service.notifyLegacyFlyoutState).toHaveBeenCalledTimes(1);
    });

    test('returns failed when the flyout could not be shown', () => {
        showFlyout.mockImplementation(() => null);
        expect(flyout.open(TITLE, CONTENT)).toBe(MenuItemActivationResult.FAILED);
        expect(service.notifyLegacyFlyoutState).not.toHaveBeenCalled();
    });

    test('closes programmatically and notifies close after closing the window', () => {
        flyout.open(TITLE, CONTENT);
        calls = [];
        expect(flyout.close()).toBe(MenuItemActivationResult.OK);
        expect(calls).toEqual(['controls.close', LEGACY_CLOSE]);
        expect(onClose).not.toHaveBeenCalled();
    });

    test('close does nothing when the flyout is not open', () => {
        expect(flyout.close()).toBe(MenuItemActivationResult.OK);
        expect(service.notifyLegacyFlyoutState).not.toHaveBeenCalled();
    });

    test('calls onClose before notifying close when the user closes the flyout', () => {
        flyout.open(TITLE, CONTENT);
        calls = [];
        getUserCloseHandler()();
        expect(calls).toEqual(['onClose', LEGACY_CLOSE]);
        expect(flyout.close()).toBe(MenuItemActivationResult.OK);
        expect(controls.close).not.toHaveBeenCalled();
    });

    test('ignores the close callback of a previous window', () => {
        flyout.open(TITLE, CONTENT);
        const previousClose = getUserCloseHandler();
        flyout.close();
        controls = createControls();
        flyout.open(TITLE, CONTENT);
        calls = [];
        previousClose();
        expect(calls).toEqual([]);
        expect(onClose).not.toHaveBeenCalled();
    });

    test('restores the controls when closing the window throws', () => {
        const error = new Error('close failed');
        flyout.open(TITLE, CONTENT);
        controls.close.mockImplementation(() => {
            throw error;
        });
        expect(() => flyout.close()).toThrow(error);
        expect(service.notifyLegacyFlyoutState).not.toHaveBeenCalledWith(extension, LEGACY_CLOSE);
        controls.close.mockImplementation(() => calls.push('controls.close'));
        calls = [];
        flyout.close();
        expect(calls).toEqual(['controls.close', LEGACY_CLOSE]);
    });

    test('updates an open flyout with padded content', () => {
        flyout.update(TITLE, CONTENT);
        expect(controls.update).not.toHaveBeenCalled();
        flyout.open(TITLE, CONTENT);
        const content = <span>updated</span>;
        flyout.update(UPDATED_TITLE, content);
        expect(controls.update).toHaveBeenCalledTimes(1);
        const [title, padded] = controls.update.mock.calls[0];
        expect(title).toBe(UPDATED_TITLE);
        expect(padded.props.children).toBe(content);
    });
});
