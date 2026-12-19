// Expo Widgets 57 adds APNs even with enablePushNotifications set to false.
// Maki uses local notifications only, with no remote delivery or Live Activities.
const { withEntitlementsPlist, withInfoPlist } = require('expo/config-plugins');
module.exports = (config) =>
  withInfoPlist(
    withEntitlementsPlist(config, (mod) => {
      delete mod.modResults['aps-environment'];
      return mod;
    }),
    (mod) => {
      delete mod.modResults.NSSupportsLiveActivities;
      delete mod.modResults.NSSupportsLiveActivitiesFrequentUpdates;
      return mod;
    },
  );
