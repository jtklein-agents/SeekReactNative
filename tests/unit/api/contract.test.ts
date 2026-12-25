// Checks the api/ module against answers of the iNaturalist API. `npm run typecheck` checks the answers against the
// types too, because each is passed as the expected result of a typed call.
// `npm run api:record` records them again from the live API.

// inaturalistjs keeps the fetch it finds when it loads
jest.mock( "inaturalistjs", ( ) => {
  global.fetch = ( url, init ) => mockAnswer( String( url ), init );
  return jest.requireActual<object>( "inaturalistjs" );
} );

import histogram from "tests/fixtures/api/histogram.json";
import observations from "tests/fixtures/api/observations.json";
import similarSpecies from "tests/fixtures/api/similarSpecies.json";
import speciesCounts from "tests/fixtures/api/speciesCounts.json";
import speciesNearby from "tests/fixtures/api/speciesNearby.json";
import taxaAutocomplete from "tests/fixtures/api/taxaAutocomplete.json";
import taxon from "tests/fixtures/api/taxon.json";

import { dismissAnnouncement, searchAnnouncements } from "../../../api/announcements";
import { createUser, fetchOAuthToken, requestParentalConsent, requestPasswordReset } from "../../../api/auth";
import { fetchSimilarSpecies } from "../../../api/identifications";
import { fetchJSONWebToken } from "../../../api/jwt";
import { LogLevels, logToApi } from "../../../api/log";
import { createObservationPhoto } from "../../../api/observationPhotos";
import { createObservation, fetchObservationsHistogram, fetchSpeciesCounts, searchObservations } from "../../../api/observations";
import { configureApi } from "../../../api/setup";
import { autocompleteTaxa, fetchSpeciesNearby, fetchTaxon } from "../../../api/taxa";
import { fetchUserMe } from "../../../api/users";
import { makeTaxonId } from "../../factories";
import * as byHand from "../../fixtures/api/byHand";
import { record } from "../../helpers/recordApi";
import { setToday } from "../../helpers/setToday";

interface Answer { request: string; status: number; body?: unknown }

const isRecording = Boolean( process.env.RECORD_API );
let requests: string[] = [];
let mockAnswer: ( url: string, init?: RequestInit ) => Promise<Response>;

// tests use the staging servers, like a debug build
const live = ( url: string ) => url.replace( "stagingapi.", "api." ).replace( "staging.", "www." );
const describeRequest = ( url: string, init?: RequestInit ) => `${( init?.method ?? "GET" ).toUpperCase( )} ${live( url )}`;

beforeEach( ( ) => {
  configureApi( );
  requests = [];
} );

// expected is typed as what the call resolves with, so an answer that doesn't fit the type fails the type check
const itAccepts = <T>( name: string, { request, status, body }: Answer, call: ( ) => Promise<T>, expected: NoInfer<T> ) => {
  it( `accepts ${name}`, async ( ) => {
    mockAnswer = ( url, init ) => {
      requests.push( describeRequest( url, init ) );
      const text = typeof body === "string" ? body : JSON.stringify( body );
      return Promise.resolve( new Response( status === 204 ? null : text, { status } ) );
    };

    const result = await call( );

    expect( requests ).toEqual( [request] );
    if ( typeof expected === "object" && expected !== null ) {
      expect( result ).toMatchObject( expected );
    } else {
      expect( result ).toBe( expected );
    }
  } );
};

const itAcceptsRecorded = <T>( name: string, recording: Answer, call: ( ) => Promise<T>, expected: NoInfer<T> ) => {
  if ( isRecording ) {
    it( `records ${name}`, async ( ) => {
      mockAnswer = ( url, init ) => record( name, describeRequest( url, init ), live( url ), init );
      await call( );
    } );
  } else {
    itAccepts( name, recording, call, expected );
  }
};

describe( "recorded answers", ( ) => {
  const place = { lat: 37.77, lng: -122.42 };
  // Asian lady beetle
  const taxonId = 48484;

  itAcceptsRecorded( "taxon", taxon, ( ) => fetchTaxon( taxonId, { locale: "en" } ), taxon.body );
  itAcceptsRecorded(
    "taxaAutocomplete",
    taxaAutocomplete,
    ( ) => autocompleteTaxa( { q: "lady beetle", per_page: 2, is_active: true, locale: "en" } ),
    taxaAutocomplete.body
  );
  itAcceptsRecorded(
    "speciesNearby",
    speciesNearby,
    ( ) => {
      setToday( "2024-06-01T12:00:00Z" );
      return fetchSpeciesNearby( place );
    },
    {
      status: "loaded",
      data: speciesNearby.body.results.map( r => ( { ...r.taxon, id: makeTaxonId( r.taxon.id ) } ) ),
    }
  );
  itAcceptsRecorded(
    "observations",
    observations,
    ( ) => searchObservations( { ...place, radius: 50, taxon_id: taxonId, per_page: 1 } ),
    observations.body
  );
  itAcceptsRecorded(
    "speciesCounts",
    speciesCounts,
    ( ) => fetchSpeciesCounts( { ...place, radius: 50, per_page: 2 } ),
    speciesCounts.body
  );
  itAcceptsRecorded(
    "histogram",
    histogram,
    ( ) => fetchObservationsHistogram( { date_field: "observed", interval: "month_of_year", taxon_id: taxonId } ),
    histogram.body
  );
  itAcceptsRecorded(
    "similarSpecies",
    similarSpecies,
    ( ) => fetchSimilarSpecies( { taxon_id: taxonId, locale: "en" } ),
    similarSpecies.body
  );
} );

if ( !isRecording ) {
  describe( "answers written after the server's code", ( ) => {
    const token = { api_token: "not-a-real-token" };

    itAccepts(
      "announcements",
      byHand.announcements,
      ( ) => searchAnnouncements( { placement: "mobile", locale: "en" }, token ),
      byHand.announcements.body
    );
    itAccepts( "a dismissed announcement", byHand.dismissedAnnouncement, ( ) => dismissAnnouncement( { id: 1 }, token ), {} );
    itAccepts(
      "an API token",
      byHand.apiToken,
      ( ) => fetchJSONWebToken( "not-a-real-token" ),
      { status: "loaded", data: byHand.apiToken.body.api_token }
    );
    itAccepts( "no API token", byHand.apiTokenSignedOut, async ( ) => ( await fetchJSONWebToken( null ) ).status, "failed" );
    itAccepts( "a login", byHand.oauthToken, ( ) => fetchOAuthToken( "someone", "password" ), byHand.oauthToken.body );
    itAccepts(
      "a wrong password",
      byHand.oauthTokenWrongPassword,
      ( ) => fetchOAuthToken( "someone", "wrong" ),
      byHand.oauthTokenWrongPassword.body
    );
    itAccepts( "a new user", byHand.createdUser, ( ) => createUser( {} ), byHand.createdUser.body );
    itAccepts(
      "a new user who has to confirm their email",
      byHand.createdUserToConfirm,
      ( ) => createUser( {} ),
      byHand.createdUserToConfirm.body
    );
    itAccepts( "a refused user", byHand.refusedUser, ( ) => createUser( {} ), byHand.refusedUser.body );
    itAccepts( "a password reset", byHand.passwordReset, ( ) => requestPasswordReset( "someone@example.com" ), 200 );
    itAccepts( "parental consent", byHand.parentalConsent, ( ) => requestParentalConsent( "someone@example.com" ), 204 );
    itAccepts(
      "a created observation",
      byHand.createdObservation,
      async ( ) => ( await createObservation( {
        observation: {
          captive_flag: false,
          description: null,
          geoprivacy: "open",
          latitude: 0,
          longitude: 0,
          observed_on_string: null,
          owners_identification_from_vision_requested: true,
          place_guess: null,
          positional_accuracy: null,
          taxon_id: 48484,
          uuid: byHand.createdObservation.body[0].uuid,
        },
      }, token ) )[0],
      byHand.createdObservation.body[0]
    );
    itAccepts(
      "a created observation photo",
      byHand.createdObservationPhoto,
      ( ) => createObservationPhoto(
        { "observation_photo[observation_id]": 1, "observation_photo[uuid]": "1" },
        "file:///photo.jpg",
        token
      ),
      byHand.createdObservationPhoto.body
    );
    itAccepts( "the signed-in user", byHand.userMe, ( ) => fetchUserMe( token ), byHand.userMe.body );
    itAccepts(
      "a log message",
      byHand.log,
      async ( ) => ( await logToApi( { level: LogLevels.INFO, message: "Hello", context: "a test" } ) ).status,
      "loaded"
    );
  } );
}
