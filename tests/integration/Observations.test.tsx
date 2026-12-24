import { exists } from "@dr.pogodin/react-native-fs";

import { observations } from "../../localCollection/observations";
import { makeObservation, makeTaxon } from "../factories";
import { seedLocalCollection } from "../helpers/localCollection";
import { fireEvent, photoUris, renderApp, screen, waitFor, within } from "../helpers/renderApp";

const oak = makeObservation( { taxon: makeTaxon( { name: "Quercus alba", preferredCommonName: "White Oak" } ) } );
const maple = makeObservation( { taxon: makeTaxon( { name: "Acer rubrum", preferredCommonName: "Red Maple" } ) } );

const cardWith = ( name: string ) => {
  const card = screen.getAllByTestId( "observation-card" ).find( ( c ) => within( c ).queryByText( name ) );
  if ( !card ) { throw new Error( `No observation card shows ${name}` ); }
  return card;
};

const section = ( name: string ) => within( screen.getByRole( "button", { name } ) );

describe( "Observations", () => {
  it( "groups the observations by kind, each with its names and the user's photo", async () => {
    // no photo left over from Seek version 1, which would be shown instead
    jest.mocked( exists ).mockResolvedValue( false );
    const robin = makeObservation( {
      taxon: makeTaxon( {
        name: "Turdus migratorius",
        preferredCommonName: "American Robin",
        iconicTaxonId: 3,
        defaultPhoto: { mediumUrl: "file:///robin.jpg", backupUri: null, lastUpdated: null },
      } ),
    } );
    await seedLocalCollection( { observations: [oak, maple, robin] } );
    renderApp( "Drawer", { screen: "Observations" } );

    expect( await screen.findByText( "American Robin" ) ).toBeVisible();
    expect( screen.getByText( "Turdus migratorius" ) ).toBeVisible();
    await waitFor( () => expect( photoUris( cardWith( "American Robin" ) ) ).toContain( "file:///robin.jpg" ) );
    expect( section( "PLANTS" ).getByText( "2" ) ).toBeVisible();
    expect( section( "BIRDS" ).getByText( "1" ) ).toBeVisible();
    expect( section( "FUNGI" ).getByText( "0" ) ).toBeVisible();
    expect( screen.getByText( "You haven’t observed any fungi yet!" ) ).toBeVisible();
  } );

  it( "lists the observations in the local collection and deletes the one the user confirms", async () => {
    await seedLocalCollection( { observations: [oak, maple] } );
    renderApp( "Drawer", { screen: "Observations" } );
    expect( await screen.findByText( "White Oak" ) ).toBeVisible();
    expect( screen.getByText( "Red Maple" ) ).toBeVisible();

    fireEvent.press( within( cardWith( "White Oak" ) ).getByLabelText( "Delete species" ) );
    fireEvent.press( await screen.findByText( "YES, DELETE IT FROM MY OBSERVATIONS" ) );

    await waitFor( () => expect( screen.queryByText( "White Oak" ) ).not.toBeOnTheScreen() );
    expect( await screen.findByText( "Red Maple" ) ).toBeVisible();
    // gone from the local collection too, so it stays gone after a restart
    expect( ( await observations() ).map( ( o ) => o.taxon?.name ) ).toEqual( ["Acer rubrum"] );
  } );
} );
