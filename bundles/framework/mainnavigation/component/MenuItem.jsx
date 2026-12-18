import React from 'react';
import PropTypes from 'prop-types';
import { Badge } from 'oskari-ui';
import { keyframes, styled } from 'styled-components';
import { ThemeConsumer } from 'oskari-ui/util';
import { getMainNavigationTheme } from 'oskari-ui/theme';

const ACTIVATION_KEYS = ['Enter', ' '];
const MENU_ITEM_ID_SUFFIX = '-menuitem';

const BadgeBlink = keyframes`
    0% { opacity: 1; }
    50% { opacity: 0.25; }
    100% { opacity: 1; }
`;

const MenuItemContainer = styled('div')`
    display: block;
    box-sizing: content-box;
    margin: 0;
    padding: 0;
    width: 100%;
    min-height: 2.214286em;
    border: 0;
    border-top: 0.071429em solid ${({ $theme }) => $theme.getItemBorderTopColor()};
    border-bottom: 0.071429em solid ${({ $isActive, $theme }) => $isActive ? $theme.getActiveBackground() : $theme.getItemBorderBottomColor()};
    background: ${({ $isActive, $theme }) => $isActive ? $theme.getActiveBackground() : $theme.getItemBackground()};
    color: ${({ $isActive, $theme }) => $isActive ? $theme.getActiveTextColor() : $theme.getItemTextColor()};
    font: inherit;
    font-size: 0.875rem;
    line-height: 1.214286em;
    text-align: left;
    cursor: pointer;

    &:hover {
        border-top-color: ${({ $isActive, $theme }) => $isActive ? $theme.getActiveHoverBorderTopColor() : $theme.getItemHoverBorderTopColor()};
        background: ${({ $isActive, $theme }) => $isActive ? $theme.getActiveBackground() : $theme.getItemHoverBackground()};
    }
`;

const Title = styled('span')`
    display: inline-block;
    margin: 0.6364em 0 0.6364em 1.4545em;
    padding: 0;
    width: 10.1818em;
    max-width: calc(100% - 4em);
    font-weight: bold;
    font-size: 0.785714em;
    text-transform: uppercase;
    hyphens: auto;
    overflow-wrap: anywhere;
    user-select: none;
`;

const StyledBadge = styled(Badge)`
    float: right;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    box-sizing: content-box;
    min-width: 1.8182em;
    height: 1.7273em;
    margin: 0.5455em 0.5em 0.0909em 0.0909em;
    padding: 0.0909em;
    font-size: 0.785714em;
    font-weight: bold;
    line-height: 1.7273em;
    text-align: center;
    animation-name: ${BadgeBlink};
    animation-duration: 1s;
    animation-iteration-count: 2;

    .ant-badge-count {
        transition-property: background-color;
    }

    ${MenuItemContainer}[aria-pressed='true'] & .ant-badge-count {
        outline: 0.0909em solid ${({ $theme }) => $theme.getActiveBackground()};
    }
`;

/**
 * Menu item metadata and bundle callbacks, independent of whether the React view is mounted.
 * Id is given as `id` or derived from `bundleId` (bundleId + '-menuitem').
 * setActive is given in the options. Optional onChange and onClose options are read by MainNavigationService
 * when the item is added: it sets item.onChange to also notify its listeners and item.onClose to also deactivate the item.
 * Custom setBadge and render callbacks replace the default methods entirely.
 */
export class MenuItem {
    constructor (options) {
        this.update(options);
        if (typeof options.setActive === 'function') {
            this.setActive = options.setActive;
        }
        if (typeof options.setBadge === 'function') {
            this.setBadge = options.setBadge;
        }
        if (typeof options.render === 'function') {
            this.render = options.render;
        }
    }

    getMenuItemId () {
        return this.id;
    }

    update (options) {
        this.options = { ...options };
        this.id = options.id || options.bundleId + MENU_ITEM_ID_SUFFIX;
        this.name = options.name;
        this.sortOrder = options.sortOrder;
        if (Object.hasOwn(options, 'badge')) {
            this.badge = options.badge;
        }
        if (Object.hasOwn(options, 'subItems')) {
            this.subItems = options.subItems;
        }
    }

    setBadge (badge) {
        if (this.badge === badge) {
            return false;
        }
        this.badge = badge;
        this.onChange?.();
        return true;
    }

    /** Replace bundle-owned JSX without managing its state, callbacks or styles. */
    setSubItems (subItems) {
        if (this.subItems === subItems) {
            return false;
        }
        this.subItems = subItems;
        this.onChange?.();
        return true;
    }

    getState () {
        return {
            ...this.options,
            id: this.id,
            badge: this.badge,
            subItems: this.subItems
        };
    }

    render (onActiveChange, isActive) {
        return <MenuItemView key={this.id} {...this.getState()} isActive={isActive} onActiveChange={onActiveChange} />;
    }
}

const MenuItemView = ThemeConsumer(({ theme, id, name, tooltip, onActiveChange, isActive = false, badge, style, subItems }) => {
    const mainNavigationTheme = getMainNavigationTheme(theme);
    const handleClick = () => {
        onActiveChange(id, !isActive);
    };

    const handleKeyDown = (event) => {
        if (ACTIVATION_KEYS.includes(event.key)) {
            event.preventDefault();
            handleClick();
        }
    };

    return (
        <div>
            <MenuItemContainer
                role="button"
                tabIndex={0}
                title={tooltip}
                style={style}
                onClick={handleClick}
                onKeyDown={handleKeyDown}
                $isActive={isActive}
                $theme={mainNavigationTheme}
                aria-pressed={isActive}
            >
                <Title>{name}</Title>
                {typeof badge === 'number' && (
                    <StyledBadge
                        key={badge}
                        count={badge}
                        $theme={mainNavigationTheme}
                    />
                )}
            </MenuItemContainer>
            {subItems}
        </div>
    );
});

MenuItemView.propTypes = {
    id: PropTypes.string.isRequired,
    name: PropTypes.string.isRequired,
    tooltip: PropTypes.string,
    onActiveChange: PropTypes.func.isRequired,
    isActive: PropTypes.bool,
    badge: PropTypes.number,
    style: PropTypes.object,
    subItems: PropTypes.node
};
