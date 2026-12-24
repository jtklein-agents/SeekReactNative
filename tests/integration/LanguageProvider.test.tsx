import * as commonNames from "../../localCollection/commonNames";
import { act, renderApp, screen } from "../helpers/renderApp";

describe( "LanguageProvider", () => {
  beforeEach( () => { jest.useFakeTimers(); } );
  afterEach( () => { jest.useRealTimers(); } );

  // reading the preferred language schedules the load, 5 seconds later
  const waitForLanguage = () => act( () => jest.advanceTimersByTimeAsync( 1000 ) );
  const waitForCommonNames = () => act( () => jest.advanceTimersByTimeAsync( 6000 ) );

  it( "loads the common names shortly after the app starts", async () => {
    const setupCommonNames = jest.spyOn( commonNames, "setupCommonNames" ).mockReturnValue();
    renderApp( "Drawer", { screen: "About" } );

    await waitForLanguage();
    await waitForCommonNames();

    expect( setupCommonNames ).toHaveBeenCalledWith( "device" );
  } );

  it( "does not load them once the app is unmounted", async () => {
    const setupCommonNames = jest.spyOn( commonNames, "setupCommonNames" ).mockReturnValue();
    renderApp( "Drawer", { screen: "About" } );
    await waitForLanguage();

    screen.unmount();
    await waitForCommonNames();

    expect( setupCommonNames ).not.toHaveBeenCalled();
  } );
} );
