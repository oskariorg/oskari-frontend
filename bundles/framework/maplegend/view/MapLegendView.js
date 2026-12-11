import React from 'react';
import PropTypes from 'prop-types';
import { Message } from 'oskari-ui';
import { LocaleProvider } from 'oskari-ui/util';
import { MapLegendList } from '../components/MapLegendList';

const showMetadataFlyout = (sandbox, event, layerId) => {
    event.stopPropagation();
    sandbox.postRequestByName('catalogue.ShowMetadataRequest', [{ layerId: layerId }]);
};

/**
 * Renders legend images as an accordion for the selected layers.
 */
export const MapLegendView = ({ sandbox }) => {
    const layers = sandbox.findAllSelectedMapLayers();

    // populate selected layer list
    const showMetadata = (event, layerId) => showMetadataFlyout(sandbox, event, layerId);
    const legends = layers
        .filter(layer => typeof layer.getLegendImage === 'function' && !!layer.getLegendImage())
        .map(layer => {
            const uuid = layer.getMetadataIdentifier();
            const layerId = layer.getId();
            return {
                title: layer.getName(),
                uuid,
                layerId,
                legendImageURL: layer.getLegendImage(),
                metadataUrl: layer.getAttributes().metadataUrl,
                loadError: false,
                showMetadataCallback: layerId ? showMetadata : null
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
    sandbox: PropTypes.object.isRequired
};
