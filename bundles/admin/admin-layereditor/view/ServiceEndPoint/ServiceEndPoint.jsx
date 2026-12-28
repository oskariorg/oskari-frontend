import React, { Fragment } from 'react';
import PropTypes from 'prop-types';
import { Message } from 'oskari-ui';
import { Controller } from 'oskari-ui/util';
import { styled } from 'styled-components';
import { StyledFormField } from '../AdminLayerForm/styled';
import { ApiKey } from './ApiKey';
import { ServiceUrlInput } from './ServiceUrlInput';
import { MandatoryIcon } from '../AdminLayerForm/Mandatory';
import { CopyButton } from 'oskari-ui/components/buttons';
import { getFullServiceUrl } from './ServiceUrlInputHelper';

const {
    API_KEY,
    URL
} = Oskari.clazz.get('Oskari.mapframework.domain.LayerComposingModel');

const HeaderRow = styled('div')`
    display: flex;
    align-items: center;
    gap: 0.5em;
`;

const HeaderActions = styled('div')`
    margin-left: auto;
`;

export const ServiceEndPoint = ({ layer, propertyFields, disabled, credentialsCollapseOpen, controller }) => {
    const fullServiceUrl = getFullServiceUrl(layer);

    let serviceUrlInput = null;
    if (propertyFields.includes(URL)) {
        serviceUrlInput = (
            <ServiceUrlInput
                layer={layer}
                credentialsCollapseOpen={credentialsCollapseOpen}
                controller={controller}
                disabled={disabled}
                propertyFields={propertyFields} />
        );
    }
    return (
        <Fragment>
            { serviceUrlInput &&
                <Fragment>
                    <HeaderRow>
                        <Message messageKey='fields.url' /> (<Message messageKey={`layertype.${layer.type}`} defaultMsg={layer.type} />) <MandatoryIcon />
                        <HeaderActions>
                            <CopyButton value={fullServiceUrl} disabled={!fullServiceUrl} />
                        </HeaderActions>
                    </HeaderRow>
                    <StyledFormField>
                        {serviceUrlInput}
                    </StyledFormField>
                </Fragment>
            }
            { propertyFields.includes(API_KEY) &&
                <ApiKey layer={layer} controller={controller} />
            }
        </Fragment>
    );
};
ServiceEndPoint.propTypes = {
    layer: PropTypes.object.isRequired,
    propertyFields: PropTypes.arrayOf(PropTypes.string).isRequired,
    disabled: PropTypes.bool,
    credentialsCollapseOpen: PropTypes.bool,
    controller: PropTypes.instanceOf(Controller).isRequired
};
