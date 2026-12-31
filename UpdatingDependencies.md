# Updating dependencies

List of some recognized fragile points on the code that could break when updating dependencies.

## OpenLayers

See notes: https://github.com/openlayers/openlayers/releases

Timeseries implementation tries to preload the "next" image to be shown (the next "time" on the timeseries) for showing WMS-T layers and tinkers with some internals of OpenLayers: https://github.com/oskariorg/oskari-frontend/pull/2732

## AntD

Usually styles tend to break when updating AntD. However in the 5.x version AntD introduced theming using props on components. This might make it easier to update.
