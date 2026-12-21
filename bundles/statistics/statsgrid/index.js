import { StatsGridBundleInstance } from './instance';

// register create function for bundleid
Oskari.bundle('statsgrid', () => new StatsGridBundleInstance());
