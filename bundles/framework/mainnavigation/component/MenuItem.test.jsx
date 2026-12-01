import { MenuItemActivationResult } from './MenuItemActivationResult';
import React, { useEffect, useState } from 'react';
import { beforeEach, afterEach } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MenuItem } from './MenuItem';
import { MainNavigationService } from '../service/MainNavigationService';

const SUB_ITEMS_MENU_ID = 'sub-items-menu';
const SUB_ITEMS_MENU_TITLE = 'Sub items menu';
const SUB_ITEM_TITLE = 'Bundle action';
const UPDATED_SUB_ITEM_TITLE = 'Updated bundle action';

jest.mock('oskari-ui/BasicBundleInstance', () => ({ BasicBundleInstance: class {} }));
jest.mock('oskari-ui', () => ({ Badge: 'span' }));

describe('MenuItem activation', () => {
    let service;
    let onActiveChange;

    beforeEach(() => {
        service = new MainNavigationService();
        onActiveChange = (id, isActive) => service.setActive(id, isActive);
    });

    afterEach(cleanup);

    const createItem = (options) => new MenuItem({
        setActive: jest.fn(() => MenuItemActivationResult.OK),
        onChange: () => service.notifyListeners(),
        onClose: (id) => service.setActive(id, false),
        ...options
    });

    const Navigation = () => {
        const [items, setItems] = useState(service.getMenuItems());
        useEffect(() => {
            const listener = { handleMenuItemsChanged: setItems };
            service.addListener(listener);
            return () => service.removeListener(listener);
        }, []);
        return items.map(item => item.render(onActiveChange, service.isMenuItemActive(item.id)));
    };

    test('synchronizes closing from the constructor callback with the service', () => {
        const item = service.addMenuItem(createItem({ id: 'first', name: 'First' }));
        render(<Navigation />);
        fireEvent.click(screen.getByRole('button', { name: 'First' }));
        expect(item.setActive).toHaveBeenLastCalledWith(true);
        expect(service.getActiveMenuItemIds()).toEqual(['first']);
        expect(screen.getByRole('button').getAttribute('aria-pressed')).toBe('true');
        act(() => item.onClose('first'));
        expect(service.getActiveMenuItemIds()).toEqual([]);
        expect(screen.getByRole('button').getAttribute('aria-pressed')).toBe('false');
    });

    test('closes the previous item when switching items and does not reactivate on badge changes', () => {
        const first = service.addMenuItem(createItem({ id: 'first', name: 'First' }));
        const second = service.addMenuItem(createItem({ id: 'second', name: 'Second' }));
        render(<Navigation />);
        fireEvent.click(screen.getByRole('button', { name: 'First' }));
        act(() => service.setBadge('first', 2));
        expect(first.setActive).toHaveBeenCalledTimes(1);
        fireEvent.click(screen.getByRole('button', { name: 'Second' }));
        expect(first.setActive).toHaveBeenLastCalledWith(false, { switching: true });
        expect(second.setActive).toHaveBeenLastCalledWith(true);
        expect(service.getActiveMenuItemIds()).toEqual(['second']);
    });

    test('uses the item callback for activation', () => {
        const setActive = jest.fn(() => MenuItemActivationResult.OK);
        service.addMenuItem(createItem({ id: 'custom', name: 'Custom', setActive }));
        render(<Navigation />);
        const button = screen.getByRole('button', { name: 'Custom' });
        fireEvent.keyDown(button, { key: 'Enter' });
        expect(setActive).toHaveBeenLastCalledWith(true);
        fireEvent.keyDown(button, { key: ' ' });
        expect(setActive).toHaveBeenLastCalledWith(false);
        expect(setActive).toHaveBeenCalledTimes(2);
    });

    test('deactivates the item when it is removed', () => {
        const item = service.addMenuItem(createItem({ id: 'first', name: 'First' }));
        render(<Navigation />);
        act(() => service.setActive('first'));
        act(() => service.removeMenuItem('first'));
        expect(item.setActive).toHaveBeenLastCalledWith(false);
        expect(service.getActiveMenuItemIds()).toEqual([]);
        expect(screen.queryByRole('button')).toBeNull();
    });
    test('renders badge changes from the service and removes a cleared badge', () => {
        service.addMenuItem(createItem({ id: 'first', name: 'First' }));
        render(<Navigation />);
        const button = screen.getByRole('button');
        act(() => service.setBadge('first', 0));
        expect(button.querySelector('[count]').getAttribute('count')).toBe('0');
        act(() => service.setBadge('first', 9));
        expect(button.querySelector('[count]').getAttribute('count')).toBe('9');
        act(() => service.setBadge('first', null));
        expect(button.querySelector('[count]')).toBeNull();
    });

    test('renders bundle-owned subitems with independent state, styles and callbacks', () => {
        const onClick = jest.fn();
        const onKeyDown = jest.fn();
        const SubItems = () => {
            const [count, setCount] = useState(0);
            return (
                <button style={{ color: 'red' }} onKeyDown={onKeyDown} onClick={() => {
                    setCount(count + 1);
                    onClick();
                }}>{SUB_ITEM_TITLE} {count}</button>
            );
        };
        const item = createItem({ id: SUB_ITEMS_MENU_ID, name: SUB_ITEMS_MENU_TITLE, subItems: <SubItems /> });
        service.addMenuItem(item);
        render(<Navigation />);
        const menuButton = screen.getByRole('button', { name: SUB_ITEMS_MENU_TITLE });
        const subButton = screen.getByRole('button', { name: `${SUB_ITEM_TITLE} 0` });
        expect(subButton.parentElement).toBe(menuButton.parentElement);
        expect(menuButton.nextElementSibling).toBe(subButton);
        expect(subButton.style.color).toBe('red');
        fireEvent.click(subButton);
        fireEvent.keyDown(subButton, { key: 'Enter' });
        fireEvent.keyDown(subButton, { key: ' ' });
        expect(onClick).toHaveBeenCalledTimes(1);
        expect(onKeyDown).toHaveBeenCalledTimes(2);
        expect(screen.getByRole('button', { name: `${SUB_ITEM_TITLE} 1` })).toBe(subButton);
        expect(service.getActiveMenuItemIds()).toEqual([]);
        expect(item.setActive).not.toHaveBeenCalled();
        act(() => service.setBadge(SUB_ITEMS_MENU_ID, 3));
        expect(screen.getByRole('button', { name: `${SUB_ITEM_TITLE} 1` })).toBe(subButton);
    });

    test('replaces and clears subitems without changing activation', () => {
        const item = createItem({ id: SUB_ITEMS_MENU_ID, name: SUB_ITEMS_MENU_TITLE });
        item.setSubItems(<span>{SUB_ITEM_TITLE}</span>);
        service.addMenuItem(item);
        render(<Navigation />);
        expect(screen.getByText(SUB_ITEM_TITLE)).toBeTruthy();
        act(() => service.setActive(SUB_ITEMS_MENU_ID));
        const updated = <span>{UPDATED_SUB_ITEM_TITLE}</span>;
        act(() => item.setSubItems(updated));
        expect(screen.queryByText(SUB_ITEM_TITLE)).toBeNull();
        expect(screen.getByText(UPDATED_SUB_ITEM_TITLE)).toBeTruthy();
        expect(item.setSubItems(updated)).toBe(false);
        act(() => {
            item.update({ id: SUB_ITEMS_MENU_ID, name: SUB_ITEMS_MENU_TITLE });
            service.addMenuItem(item);
        });
        expect(screen.getByText(UPDATED_SUB_ITEM_TITLE)).toBeTruthy();
        act(() => item.setSubItems(null));
        expect(screen.queryByText(UPDATED_SUB_ITEM_TITLE)).toBeNull();
        expect(service.getActiveMenuItemIds()).toEqual([SUB_ITEMS_MENU_ID]);
        expect(item.setActive).toHaveBeenCalledTimes(1);
    });

    test('allows replacing badge behavior without running its default setter', () => {
        const setBadge = jest.fn();
        service.addMenuItem(createItem({ id: 'custom', name: 'Custom', badge: 2, setBadge }));
        render(<Navigation />);
        act(() => service.setBadge('custom', 9));
        expect(setBadge).toHaveBeenCalledWith(9);
        expect(service.getMenuItems()[0].badge).toBe(2);
    });

    test('keeps activation and badge before mounting and across metadata updates', () => {
        const item = service.addMenuItem(createItem({ id: 'first', name: 'First' }));
        service.setActive('first');
        service.setBadge('first', 3);
        item.update({ id: 'first', name: 'First', tooltip: 'Updated' });
        service.addMenuItem(item);
        render(<Navigation />);
        expect(item.setActive).toHaveBeenCalledTimes(1);
        expect(screen.getByRole('button').getAttribute('aria-pressed')).toBe('true');
        expect(service.getMenuItems()[0].badge).toBe(3);
        act(() => service.removeMenuItem('first'));
        expect(item.setActive).toHaveBeenLastCalledWith(false);
    });

    test('replaces an active item instance and deactivates the previous one', () => {
        const original = createItem({ id: 'first', name: 'First' });
        service.addMenuItem(original);
        render(<Navigation />);
        act(() => service.setActive('first'));
        const replacement = createItem({ id: 'first', name: 'Replacement' });
        act(() => service.addMenuItem(replacement));
        expect(original.setActive).toHaveBeenLastCalledWith(false);
        expect(replacement.setActive).toHaveBeenCalledWith(true);
        expect(service.getActiveMenuItemIds()).toEqual(['first']);
        act(() => service.addMenuItem(replacement));
        expect(replacement.setActive).toHaveBeenCalledTimes(1);
        act(() => service.removeMenuItem('first'));
    });

    test('can replace rendering directly in the item settings', () => {
        const item = service.addMenuItem(createItem({
            id: 'custom',
            name: 'Custom',
            render (onActiveChange, isActive) {
                return <button key={this.id} data-testid="custom-item" onClick={() => onActiveChange(this.id, !isActive)}>{this.name}</button>;
            }
        }));
        render(<Navigation />);
        expect(screen.getByTestId('custom-item')).toBe(screen.getByRole('button'));
        fireEvent.click(screen.getByRole('button'));
        expect(item.setActive).toHaveBeenLastCalledWith(true);
        fireEvent.click(screen.getByRole('button'));
        expect(item.setActive).toHaveBeenLastCalledWith(false);
    });

    test('replaces methods directly without changing the settings prototype or other items', () => {
        const customActive = jest.fn();
        const customBadge = jest.fn();
        const options = {
            id: 'inline',
            name: 'Inline',
            onChange: () => service.notifyListeners(),
            setActive (isActive) {
                customActive(isActive);
                return MenuItemActivationResult.OK;
            },
            setBadge (badge) {
                const nextBadge = badge * 2;
                if (this.badge === nextBadge) {
                    return false;
                }
                this.badge = nextBadge;
                customBadge(badge);
                this.onChange?.();
                return true;
            }
        };
        const prototype = Object.getPrototypeOf(options);
        const item = new MenuItem(options);
        expect(Object.getPrototypeOf(options)).toBe(prototype);
        expect(item.setActive).toBe(options.setActive);
        expect(item.setBadge).toBe(options.setBadge);
        const other = createItem({ id: 'other', name: 'Other' });
        service.addMenuItem(item);
        service.addMenuItem(other);
        render(<Navigation />);
        fireEvent.click(screen.getByRole('button', { name: 'Inline' }));
        expect(customActive).toHaveBeenCalledWith(true);
        act(() => service.setBadge('inline', 3));
        expect(customBadge).toHaveBeenCalledWith(3);
        expect(item.badge).toBe(6);
        expect(other.badge).toBeUndefined();
        expect(screen.getByRole('button', { name: 'Inline' }).querySelector('[count]').getAttribute('count')).toBe('6');
        fireEvent.click(screen.getByRole('button', { name: 'Other' }));
        expect(customActive).toHaveBeenLastCalledWith(false);
    });
});
