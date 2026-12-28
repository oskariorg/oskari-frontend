import PropTypes from 'prop-types';
import React, { Fragment } from 'react';
import { Icon, Tooltip, Message } from 'oskari-ui';

const defaultColor = '#979797';

const TimeSerieSvg = ({ fill = defaultColor }) => (
    <svg width="20px" height="20px" viewBox="0 0 20 20">
        <g stroke="none" strokeWidth="1" fill="none" fillRule="evenodd">
            <g transform="translate(-10.000000, -10.000000)" fill={fill}>
                <path d="M20,12 C24.418278,12 28,15.581722 28,20 C28,24.418278 24.418278,28 20,28 C15.581722,28 12,24.418278 12,20 C12,15.581722 15.581722,12 20,12 Z M20.6,14.5 L19.4,14.5 L19.4,21.3211103 L22.6671799,23.4992302 L23.3328201,22.5007698 L20.6,20.6788897 L20.6,14.5 Z" id="Combined-Shape"></path>
            </g>
        </g>
    </svg>
);
TimeSerieSvg.propTypes = {
    fill: PropTypes.string
};

const OwnSvg = ({ fill = defaultColor }) => (
    <svg width="20px" height="20px" viewBox="0 0 20 20">
        <g stroke="none" strokeWidth="1" fill="none" fillRule="evenodd">
            <g transform="translate(-10.000000, -10.000000)" fill={fill}>
                <path d="M23.2384325,20.6447688 C25.9714488,21.8622653 27.8995418,24.574266 27.9961932,27.7495405 L28,28 L12,28 C12,24.7173706 13.9569452,21.8941583 16.7621746,20.64472 C17.6594302,21.3354466 18.7820371,21.7458119 20,21.7458119 C21.2179629,21.7458119 22.3405698,21.3354466 23.2384325,20.6447688 Z M20.0942872,12 C22.3294629,12 24.1414309,13.8212767 24.1414309,16.0679353 C24.1414309,18.3145939 22.3294629,20.1358706 20.0942872,20.1358706 C17.8591115,20.1358706 16.0471436,18.3145939 16.0471436,16.0679353 C16.0471436,13.8212767 17.8591115,12 20.0942872,12 Z" id="Combined-Shape"></path>
            </g>
        </g>
    </svg>
);
OwnSvg.propTypes = {
    fill: PropTypes.string
};

const ThemeMapSvg = ({ fill = defaultColor }) => (
    <svg width="20px" height="20px" viewBox="0 0 20 20">
        <g stroke="none" strokeWidth="1" fill="none" fillRule="evenodd">
            <g transform="translate(-10.000000, -10.000000)" fill={fill}>
                <path d="M15.2,12 L15.2,28 L12,28 L12,12 L15.2,12 Z M21.6,16.6222222 L21.6,28 L18.4,28 L18.4,16.6222222 L21.6,16.6222222 Z M28,21.1733333 L28,28 L24.8,28 L24.8,21.1733333 L28,21.1733333 Z" id="Combined-Shape"></path>
            </g>
        </g>
    </svg>
);
ThemeMapSvg.propTypes = {
    fill: PropTypes.string
};

const VectorSvg = ({ fill = defaultColor }) => (
    <svg width="20px" height="20px" viewBox="0 0 20 20">
        <g stroke="none" strokeWidth="1" fill="none" fillRule="evenodd">
            <g transform="translate(-10.000000, -10.000000)" fill={fill}>
                <path d="M28.000002,22.9528477 C28.000002,24.6357435 24.4180795,26 19.9995567,26 C15.6973108,26 12.1882149,24.7066017 12.006505,23.0850269 C12.0036156,21.6431212 12.001448,20.561692 12.000002,19.8407392 C11.9997071,19.6925972 12.0328457,19.69913 12.0978016,19.8446606 C12.7021948,21.1987764 16.0098219,22.1910597 19.9995567,22.1910597 C24.0052208,22.1910597 27.316733,21.0511896 27.9018351,19.6718554 C27.9451564,19.5697287 27.9929938,19.5817649 27.9931865,19.6744906 C27.9947006,20.4030144 27.9969724,21.4958001 28.000002,22.9528477 Z M20.000002,14 C24.4182784,14 28.000002,15.4326888 28.000002,17.2 C28.000002,18.9673112 24.4182784,20.4 20.000002,20.4 C15.5817235,20.4 12.000002,18.9673112 12.000002,17.2 C12.000002,15.4326888 15.5817235,14 20.000002,14 Z" id="Shape-Copy"></path>
            </g>
        </g>
    </svg>
);
VectorSvg.propTypes = {
    fill: PropTypes.string
};

const RasterSvg = ({ fill = defaultColor }) => (
    <svg width="20px" height="20px" viewBox="0 0 20 20">
        <g stroke="none" strokeWidth="1" fill="none" fillRule="evenodd">
            <g transform="translate(-10.000000, -10.000000)" fill={fill}>
                <path d="M26.822,20.6490471 L27.6897848,21.1075254 C27.9339631,21.2364889 28.0273631,21.5389801 27.8983996,21.7831583 C27.8514267,21.8720963 27.7787228,21.9448002 27.6897848,21.9917731 L20.4670182,25.8064996 C20.1747992,25.960836 19.8252008,25.960836 19.5329818,25.8064996 L12.3102152,21.9917731 C12.0660369,21.8628096 11.9726369,21.5603184 12.1016004,21.3161402 C12.1485733,21.2272022 12.2212772,21.1544983 12.3102152,21.1075254 L13.178,20.6490471 L20,24.2517537 L26.822,20.6490471 Z M20.4670182,14.1403437 L27.6897848,17.9550702 C27.9339631,18.0840337 28.0273631,18.3865249 27.8983996,18.6307031 C27.8514267,18.7196411 27.7787228,18.792345 27.6897848,18.8393179 L20.4670182,22.6540444 C20.1747992,22.8083808 19.8252008,22.8083808 19.5329818,22.6540444 L12.3102152,18.8393179 C12.0660369,18.7103544 11.9726369,18.4078632 12.1016004,18.163685 C12.1485733,18.074747 12.2212772,18.0020431 12.3102152,17.9550702 L19.5329818,14.1403437 C19.8252008,13.9860073 20.1747992,13.9860073 20.4670182,14.1403437 Z" id="Combined-Shape-Copy-2"></path>
            </g>
        </g>
    </svg>
);
RasterSvg.propTypes = {
    fill: PropTypes.string
};

const TimeSerieIcon = ({ fill, ...rest }) => <Icon component={() => <TimeSerieSvg fill={fill}/>} {...rest} />;
TimeSerieIcon.propTypes = {
    fill: PropTypes.string
};

const UserDataIcon = ({ fill, ...rest }) => <Icon component={() => <OwnSvg fill={fill}/>} {...rest} />;
UserDataIcon.propTypes = {
    fill: PropTypes.string
};

const ThemeMapIcon = ({ fill, ...rest }) => <Icon component={() => <ThemeMapSvg fill={fill}/>} {...rest} />;
ThemeMapIcon.propTypes = {
    fill: PropTypes.string
};

const DataLayerIcon = ({ fill, ...rest }) => <Icon component={() => <VectorSvg fill={fill}/>} {...rest} />;
DataLayerIcon.propTypes = {
    fill: PropTypes.string
};

const ImageLayerIcon = ({ fill, ...rest }) => <Icon component={() => <RasterSvg fill={fill}/>} {...rest} />;
ImageLayerIcon.propTypes = {
    fill: PropTypes.string
};

export const LayerIcon = ({ type, hasTimeseries = false, additionalTooltip, ...rest }) => {
    const getIcon = (type, rest) => {
        if (hasTimeseries) {
            return <TimeSerieIcon {...rest} />;
        }
        if (['wmts', 'wms', 'arcgis93', 'arcgis', 'vectortile', 'bingmaps'].includes(type)) {
            return <ImageLayerIcon {...rest} />;
        }
        if (['wfs'].includes(type)) {
            return <DataLayerIcon {...rest} />;
        }
        if (['myf'].includes(type)) {
            return <UserDataIcon {...rest} />;
        }
        return <DataLayerIcon {...rest} />;
    };

    let tooltipTitle = (<Message messageKey={ `layerTooltipTitle.${type}`  } bundleKey='oskariui' />);
    if (additionalTooltip) {
        tooltipTitle = (<Fragment>
            { tooltipTitle }. { additionalTooltip }
        </Fragment>);
    }

    return (
        <Tooltip title={ tooltipTitle }>
            { getIcon(type, rest) }
        </Tooltip>
    );
};

LayerIcon.propTypes = {
    type: PropTypes.string.isRequired,
    additionalTooltip: PropTypes.any,
    hasTimeseries: PropTypes.bool
};
