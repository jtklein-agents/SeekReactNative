import { exists } from "@dr.pogodin/react-native-fs";
import { Dimensions } from "react-native";

import * as taxaApi from "../../api/taxa";
import type { ApiPhoto, ApiTaxon, ApiTaxonDetails } from "../../api/types";
import { makeObservation, makeTaxon } from "../factories";
import { seedLocalCollection } from "../helpers/localCollection";
import { fireEvent, photoUris, renderApp, screen, waitFor } from "../helpers/renderApp";

const oak = makeTaxon( {
  name: "Quercus alba",
  preferredCommonName: "White Oak",
  defaultPhoto: { mediumUrl: "file:///my-oak.jpg", backupUri: null, lastUpdated: null },
} );

const makePhoto = ( overrides: Partial<ApiPhoto> ): ApiPhoto => ( {
  attribution: "",
  id: 1,
  license_code: null,
  medium_url: "",
  original_dimensions: null,
  url: "",
  ...overrides,
} );

const apiOak: ApiTaxon = {
  ancestor_ids: [],
  default_photo: null,
  iconic_taxon_id: oak.iconicTaxonId,
  iconic_taxon_name: "Plantae",
  id: oak.id,
  is_active: true,
  name: oak.name,
  observations_count: 42,
  rank: "species",
  rank_level: 10,
};

const oakDetails: ApiTaxonDetails = {
  ...apiOak,
  ancestors: [],
  current_synonymous_taxon_ids: null,
  taxon_photos: [
    makePhoto( {
      attribution: "(c) Craig K. Hunt, some rights reserved (CC BY-NC-ND), uploaded by Craig K. Hunt",
      license_code: "cc-by-nc-nd",
      medium_url: "https://example.org/hunt.jpg",
    } ),
    makePhoto( {
      attribution: "(c) Gary McDonald, all rights reserved, uploaded by Gary McDonald",
      medium_url: "https://example.org/mcdonald.jpg",
    } ),
  ].map( ( photo ) => ( { photo, taxon: apiOak } ) ),
  wikipedia_summary: null,
  wikipedia_url: null,
};

describe( "Species in landscape", () => {
  beforeEach( () => {
    jest.spyOn( Dimensions, "get" ).mockReturnValue( { width: 1334, height: 750, scale: 2, fontScale: 2 } );
  } );

  it( "shows the user's photo first, then iNaturalist's photos with their credits", async () => {
    // no photo left over from Seek version 1, which would be shown instead
    jest.mocked( exists ).mockResolvedValue( false );
    jest.spyOn( taxaApi, "fetchTaxon" )
      .mockResolvedValue( { page: 1, per_page: 1, results: [oakDetails], total_results: 1 } );
    await seedLocalCollection( { observations: [makeObservation( { taxon: oak } )] } );
    renderApp( "Drawer", { screen: "Observations" } );

    fireEvent.press( await screen.findByText( "White Oak" ) );

    expect( await screen.findByText( "© Craig K. Hunt (CC-BY-NC-ND)" ) ).toBeVisible();
    expect( screen.getByText( "© Gary McDonald" ) ).toBeVisible();
    await waitFor( () => expect( photoUris( screen.getByTestId( "species-photos-landscape" ) ) ).toEqual( [
      "file:///my-oak.jpg",
      "https://example.org/hunt.jpg",
      "https://example.org/mcdonald.jpg",
    ] ) );
  } );
} );
