import { AnnouncementsBundleInstance } from './instance';

// register create function for bundleid
Oskari.bundle('announcements', () => new AnnouncementsBundleInstance());
