import { PublisherBundleInstance } from './instance';

// register create function for bundleid
Oskari.bundle('publisher2', () => new PublisherBundleInstance());
