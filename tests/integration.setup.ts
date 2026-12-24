import { NativeModules } from "react-native";

import type * as FakeApi from "./helpers/fakeApi";

// Runs after jest.setup.ts, for tests/integration only: undoes the fakes above the boundary modules,
// so only the network and native modules stay fake.
jest.unmock( "@react-navigation/native" );
jest.unmock( "realm" );

// dev tool that looks for its desktop client and logs an error without one
jest.mock( "@rozenite/react-navigation-plugin", () => ( { useReactNavigationDevTools: () => {} } ) );

// the local collection opens the app's config, so point it at a fresh in-memory Realm for each test file
jest.mock( "../localCollection/models", () => jest.requireActual<object>( "./helpers/inMemoryRealmConfig" ) );

// __esModule keeps `import * as` pointing at this object, so a test's spy reaches the app's calls
const mockApi = ( name: keyof typeof FakeApi ) => ( {
  __esModule: true,
  ...jest.requireActual<typeof FakeApi>( "./helpers/fakeApi" )[name],
} );
jest.mock( "../api/announcements", () => mockApi( "announcements" ) );
jest.mock( "../api/auth", () => mockApi( "auth" ) );
jest.mock( "../api/identifications", () => mockApi( "identifications" ) );
jest.mock( "../api/jwt", () => mockApi( "jwt" ) );
jest.mock( "../api/log", () => mockApi( "log" ) );
jest.mock( "../api/observationPhotos", () => mockApi( "observationPhotos" ) );
jest.mock( "../api/observations", () => mockApi( "observations" ) );
jest.mock( "../api/taxa", () => mockApi( "taxa" ) );
jest.mock( "../api/users", () => mockApi( "users" ) );

// Like the device, report the value an animation ended on. The preset's fake leaves it out, so a screen that fades in
// would stay invisible.
interface AnimatedModule {
  startAnimatingNode: (
    animationId: number,
    nodeTag: number,
    config: { toValue: number },
    onEnd: ( result: { finished: boolean; value: number } ) => void
  ) => void;
}
const { NativeAnimatedModule } = NativeModules as { NativeAnimatedModule: AnimatedModule };
NativeAnimatedModule.startAnimatingNode = ( _animationId, _nodeTag, { toValue }, onEnd ) => {
  setTimeout( () => onEnd( { finished: true, value: toValue } ), 16 );
};
