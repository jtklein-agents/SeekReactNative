import * as taxaApi from "../../api/taxa";
import type { NearbyTaxon } from "../../types/domain";
import { makeObservation, makeTaxon } from "../factories";
import { seedLocalCollection } from "../helpers/localCollection";
import { photoUris, renderApp, screen, within } from "../helpers/renderApp";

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
    // brings the hawk's common name into the local collection
    await seedLocalCollection( { observations: [makeObservation( { taxon: hawk } )] } );
    const fetchNearbyTaxa = jest.spyOn( taxaApi, "fetchNearbyTaxa" )
      .mockResolvedValue( [makeNearbyTaxon( 5212, "Buteo jamaicensis" ), makeNearbyTaxon( 5305, "Cathartes aura" )] );
    renderApp( "Drawer", { screen: "Home" } );

    const list = within( await screen.findByTestId( "species-nearby-list" ) );
    expect( await list.findByText( "Red-tailed Hawk" ) ).toBeVisible();
    expect( list.queryByText( "Buteo jamaicensis" ) ).not.toBeOnTheScreen();
    expect( list.getByText( "Cathartes aura" ) ).toBeVisible();
    expect( photoUris( screen.getByTestId( "species-nearby-list" ) ) )
      .toEqual( expect.arrayContaining( ["https://example.org/5212.jpg", "https://example.org/5305.jpg"] ) );
    // the device is at 42.42, 42.42
    expect( fetchNearbyTaxa ).toHaveBeenCalledWith( expect.objectContaining( { lat: 42.42, lng: 42.42 } ) );
  } );
} );
