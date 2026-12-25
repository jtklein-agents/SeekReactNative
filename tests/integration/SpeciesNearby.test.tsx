import Geolocation from "react-native-geolocation-service";

import * as taxaApi from "../../api/taxa";
import icons from "../../assets/icons";
import type { NearbyTaxon } from "../../types/domain";
import { makeObservation, makeTaxon } from "../factories";
import { seedLocalCollection } from "../helpers/localCollection";
import { act, fireEvent, imageSources, renderApp, screen, waitFor } from "../helpers/renderApp";
import { setToday } from "../helpers/setToday";

const makeNearbyTaxon = ( id: number, name: string ): NearbyTaxon => ( {
  id,
  name,
  iconic_taxon_id: 3,
  default_photo: { medium_url: `https://example.org/${id}.jpg`, license_code: "cc-by" },
  taxonPhotos: [],
  taxon_photos: [],
} );

describe( "Species nearby", () => {
  it( "shows each species near the user with its photo, by common name when it has one", async () => {
    const hawk = makeTaxon( { id: 5212, name: "Buteo jamaicensis", preferredCommonName: "Red-tailed Hawk" } );
    // also brings the hawk's common name into the local collection
    await seedLocalCollection( { observations: [makeObservation( { taxon: hawk } )] } );
    const fetchSpeciesNearby = jest.spyOn( taxaApi, "fetchSpeciesNearby" )
      .mockResolvedValue( {
        status: "loaded",
        data: [makeNearbyTaxon( 5212, "Buteo jamaicensis" ), makeNearbyTaxon( 5305, "Cathartes aura" )],
      } );
    renderApp( "Drawer", { screen: "Home" } );

    // the hawk is in the user's observations, so it is checked off
    await waitFor( () => expect( imageSources( screen.getByRole( "button", { name: "Red-tailed Hawk" } ) ) )
      .toEqual( [{ uri: "https://example.org/5212.jpg" }, icons.speciesObserved] ) );
    expect( screen.queryByText( "Buteo jamaicensis" ) ).not.toBeOnTheScreen();
    expect( imageSources( screen.getByRole( "button", { name: "Cathartes aura" } ) ) )
      .toEqual( [{ uri: "https://example.org/5305.jpg" }] );
    // the device is at 42.42, 42.42
    expect( fetchSpeciesNearby ).toHaveBeenCalledWith( expect.objectContaining( { lat: 42.42, lng: 42.42 } ) );
  } );

  it( "shows a loading wheel until the server answers, and a hint when there are no species", async () => {
    let answer: ( taxa: Awaited<ReturnType<typeof taxaApi.fetchSpeciesNearby>> ) => void = () => {};
    jest.spyOn( taxaApi, "fetchSpeciesNearby" ).mockReturnValue( new Promise( ( resolve ) => { answer = resolve; } ) );
    renderApp( "Drawer", { screen: "Home" } );

    await waitFor( () => expect( taxaApi.fetchSpeciesNearby ).toHaveBeenCalled() );
    expect( screen.queryByTestId( "species-nearby-list" ) ).not.toBeOnTheScreen();

    answer( { status: "loaded", data: [] } );
    expect( await screen.findByText( /there haven’t been many species observed nearby/ ) ).toBeVisible();
  } );

  it( "says when the server is down", async () => {
    jest.spyOn( taxaApi, "fetchSpeciesNearby" )
      .mockResolvedValue( { status: "failed", error: { type: "downtime" } } );
    renderApp( "Drawer", { screen: "Home" } );

    expect( await screen.findByText( /server is undergoing maintenance/ ) ).toBeVisible();
  } );

  it( "loads the species on tap once the user is back online", async () => {
    jest.spyOn( taxaApi, "fetchSpeciesNearby" )
      .mockResolvedValueOnce( { status: "failed", error: { type: "offline" } } )
      .mockResolvedValue( { status: "loaded", data: [makeNearbyTaxon( 5305, "Cathartes aura" )] } );
    renderApp( "Drawer", { screen: "Home" } );

    fireEvent.press( await screen.findByText( /We need the Internet to generate nearby species/ ) );

    expect( await screen.findByRole( "button", { name: "Cathartes aura" } ) ).toBeVisible();
  } );

  it( "asks for the location when the device does not give it", async () => {
    jest.spyOn( Geolocation, "getCurrentPosition" ).mockImplementationOnce( ( _success, fail ) => {
      fail?.( { code: 1, message: "denied" } );
    } );
    renderApp( "Drawer", { screen: "Home" } );

    expect( await screen.findByText( /Species nearby requires your location/ ) ).toBeVisible();
    expect( screen.getByText( "CHOOSE LOCATION ON MAP" ) ).toBeVisible();
  } );

  it( "shows the species of the taxon picked last, also when an earlier answer comes later", async () => {
    let answerAll: ( taxa: Awaited<ReturnType<typeof taxaApi.fetchSpeciesNearby>> ) => void = () => {};
    jest.spyOn( taxaApi, "fetchSpeciesNearby" )
      .mockReturnValueOnce( new Promise( ( resolve ) => { answerAll = resolve; } ) )
      .mockResolvedValue( { status: "loaded", data: [makeNearbyTaxon( 5305, "Cathartes aura" )] } );
    renderApp( "Drawer", { screen: "Home" } );
    await waitFor( () => expect( taxaApi.fetchSpeciesNearby ).toHaveBeenCalledTimes( 1 ) );

    fireEvent.press( screen.getByText( "ALL SPECIES" ) );
    fireEvent( screen.getByTestId( "ios_picker" ), "valueChange", "birds", 7 );
    expect( await screen.findByRole( "button", { name: "Cathartes aura" } ) ).toBeVisible();
    await act( async () => {
      answerAll( { status: "loaded", data: [makeNearbyTaxon( 47851, "Quercus" )] } );
      await Promise.resolve();
    } );

    expect( screen.queryByRole( "button", { name: "Quercus" } ) ).not.toBeOnTheScreen();
    expect( screen.getByRole( "button", { name: "Cathartes aura" } ) ).toBeVisible();
  } );

  describe( "in a challenge", () => {
    const openChallenge = async () => {
      setToday( "2019-04-15" );
      renderApp( "Drawer", { screen: "Challenges" } );
      fireEvent.press( await screen.findByText( "START NOW" ) );
      fireEvent.press( await screen.findByText( "Tap to load species nearby" ) );
    };

    it( "shows the species the user can still find", async () => {
      jest.spyOn( taxaApi, "fetchSpeciesNearby" )
        .mockResolvedValue( { status: "loaded", data: [makeNearbyTaxon( 5305, "Cathartes aura" )] } );
      await openChallenge();

      expect( await screen.findByRole( "button", { name: "Cathartes aura" } ) ).toBeVisible();
    } );

    it( "says when there are none", async () => {
      await openChallenge();

      expect( await screen.findByText( /We found no species nearby in this challenge/ ) ).toBeVisible();
    } );

    it( "says when they could not be loaded", async () => {
      jest.spyOn( taxaApi, "fetchSpeciesNearby" ).mockResolvedValue( { status: "failed", error: { type: "offline" } } );
      await openChallenge();

      expect( await screen.findByText( "We need the Internet to generate nearby species." ) ).toBeVisible();
    } );
  } );
} );
