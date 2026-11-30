import { useEffect, useState } from "react";

import realmConfig from "../../models";

interface UserSettings {
  autoCapture?: boolean;
  localSeasonality?: boolean;
  scientificNames?: boolean;
  appVersion?: string;
}

const useFetchUserSettings = ( ) => {
  const [settings, setSettings] = useState<UserSettings>( { } );

  useEffect( ( ) => {
    let isCurrent = true;

    const fetchUserSettings = async ( ) => {
      const realm = await Realm.open( realmConfig );
      const userSettings = realm.objects<UserSettings>( "UserSettingsRealm" );
      if ( isCurrent ) {
        setSettings( userSettings[0] );
      }
    };

    fetchUserSettings( );
    return ( ) => {
      isCurrent = false;
    };
  }, [] );

  return settings;
};

export { useFetchUserSettings };
