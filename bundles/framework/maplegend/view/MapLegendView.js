import React from 'react';
import PropTypes from 'prop-types';
import { Message } from 'oskari-ui';
import { LocaleProvider } from 'oskari-ui/util';
import { MapLegendList } from '../components/MapLegendList';

/**
 * Renders legend images as an accordion for the selected layers.
 */
export const MapLegendView = ({ layers }) => {
    // populate selected layer list
    const legends = layers
        .filter(layer => typeof layer.getLegendImage === 'function' && !!layer.getLegendImage())
        .map(layer => {
            const uuid = layer.getMetadataIdentifier();
            const layerId = layer.getId();
            return {
                title: layer.getName(),
                uuid,
                layerId,
                legendImageURL: layer.getLegendImage()
            };
        }).reverse();

    return (
        <LocaleProvider value={{ bundleKey: 'maplegend' }}>
            { legends.length === 0
                ? <Message messageKey='noLegendsText' />
                : <MapLegendList legendList={ legends } />
            }
        </LocaleProvider>
    );
};

MapLegendView.propTypes = {
    layers: PropTypes.array.isRequired
};
