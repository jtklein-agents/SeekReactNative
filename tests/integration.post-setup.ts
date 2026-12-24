import AsyncStorage from "@react-native-async-storage/async-storage";
import { cleanup } from "@testing-library/react-native/pure";
import type Realm from "realm";

import { emptyLocalCollection } from "./helpers/localCollection";

// holding the realm open keeps the in-memory data alive between module calls
let realm: Realm;

// every test starts as a new install
beforeEach( async () => {
  await AsyncStorage.clear();
  realm = await emptyLocalCollection();
} );

// unmounts right after the test: the library's own cleanup first waits a tick, in which a navigation transition that
// just finished would update outside act()
afterEach( cleanup );

afterAll( () => realm?.close() );
