jest.mock( "react-native-localize", () => jest.requireActual<object>( "react-native-localize/mock/jest" ) );

import * as Exify from "@lodev09/react-native-exify";
import * as fc from "fast-check";
import { getTimeZone } from "react-native-localize";

import { formatGMTTimeWithTimeZone, requiresParent, yearRange } from "../../../utility/dateHelpers";
import { parseObservationDate } from "../../../utility/observationDate";
import readPhotoExif from "../../../utility/parseExif";
import { setToday } from "../../helpers/setToday";
import { anyTimeZone, setTimeZone } from "../../helpers/timeZone";

// When a property fails, fast-check prints { seed, path }. Pass that to fc.assert as its second argument to replay the failure.

const DAY = 24 * 60 * 60 * 1000;
const EPOCH_RESET = "1970:01:01 00:00:00";

const wholeSeconds = ( min: number, max: number ) => (
  fc.integer( { min: min / 1000, max: max / 1000 } ).map( seconds => new Date( seconds * 1000 ) )
);

// half of them within two days of epoch zero
const anyMoment = fc.oneof(
  wholeSeconds( Date.UTC( 1901, 0, 1 ), Date.UTC( 2099, 11, 31 ) ),
  wholeSeconds( -2 * DAY, 2 * DAY ),
);

// what a camera in that zone writes, from Intl and not from the code under test
const exifText = ( date: Date, timeZone: string ) => {
  const parts = new Intl.DateTimeFormat( "en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  } ).formatToParts( date );
  const part = ( type: string ) => parts.find( p => p.type === type )?.value;
  return `${part( "year" )}:${part( "month" )}:${part( "day" )} ${part( "hour" )}:${part( "minute" )}:${part( "second" )}`;
};

const number = ( max: number, digits: number ) => fc.nat( max ).map( n => String( n ).padStart( digits, "0" ) );

// looks like EXIF, but often names no real time
const exifLike = fc.tuple(
  fc.oneof( fc.constantFrom( "0000", "1970", "1969" ), number( 9999, 4 ) ),
  number( 14, 2 ),
  number( 33, 2 ),
  number( 25, 2 ),
  number( 61, 2 ),
  number( 61, 2 ),
).map( ( [year, month, day, hour, minute, second] ) => `${year}:${month}:${day} ${hour}:${minute}:${second}` );

const anyTag = fc.oneof( exifLike, fc.string(), fc.constantFrom( undefined, "", "    :  :     :  :  ", EPOCH_RESET ) );

const inZone = ( timeZone: string ) => {
  setTimeZone( timeZone );
  jest.mocked( getTimeZone ).mockReturnValue( timeZone );
};

afterEach( () => {
  setTimeZone( "UTC" );
} );

describe( "the date of a photo", () => {
  it( "is the time the camera wrote, in every time zone", async () => {
    await fc.assert( fc.property( anyMoment, anyTimeZone, ( moment, timeZone ) => {
      inZone( timeZone );
      const text = exifText( moment, timeZone );
      // a camera whose clock was reset
      fc.pre( text !== EPOCH_RESET && moment.getTime() !== 0 );

      const parsed = parseObservationDate( text, "a test" );

      expect( parsed.status === "loaded" && parsed.data && exifText( parsed.data, timeZone ) ).toBe( text );
    } ), { numRuns: 1000 } );
  } );

  it( "is never one the photo does not name, such as 1970 for a missing or malformed date", async () => {
    await fc.assert( fc.asyncProperty( anyTag, anyTag, anyTimeZone, async ( DateTimeOriginal, DateTime, timeZone ) => {
      inZone( timeZone );
      jest.mocked( Exify.read ).mockResolvedValue( { DateTimeOriginal, DateTime } );

      const exif = await readPhotoExif( "file://photo.jpg" );

      const date = exif.status === "loaded" ? exif.data.date : null;
      if ( date ) {
        expect( [DateTimeOriginal, DateTime] ).toContain( exifText( date, timeZone ) );
        expect( date.getTime() ).not.toBe( 0 );
      }
    } ), { numRuns: 1000 } );
  } );
} );

describe( "the date posted to iNaturalist", () => {
  // Hermes keeps the zone the app started in when the device moves to another
  it( "is the same moment, in the local time of the device, whatever zone the app started in", async () => {
    await fc.assert( fc.property( anyMoment, anyTimeZone, anyTimeZone, ( moment, timeZone, startZone ) => {
      setTimeZone( startZone );
      jest.mocked( getTimeZone ).mockReturnValue( timeZone );

      const { dateForServer } = formatGMTTimeWithTimeZone( moment );

      const [localTime] = String( dateForServer ).split( " GMT" );
      expect( exifText( new Date( `${localTime} UTC` ), "UTC" ) ).toBe( exifText( moment, timeZone ) );
      // the text has no seconds in its offset, which some zones had until 1972
      expect( Math.abs( new Date( String( dateForServer ) ).getTime() - moment.getTime() ) ).toBeLessThan( 60 * 1000 );
    } ), { numRuns: 1000 } );
  } );
} );

describe( "yearRange", () => {
  it( "puts every moment in its own year only, in every time zone", async () => {
    await fc.assert( fc.property( anyMoment, anyTimeZone, fc.integer( { min: -1, max: 1 } ), ( moment, timeZone, offset ) => {
      inZone( timeZone );
      const localTime = exifText( moment, timeZone );
      // the range leaves out the last second of the year
      fc.pre( !localTime.endsWith( "12:31 23:59:59" ) );

      const [start, end] = yearRange( Number( localTime.slice( 0, 4 ) ) + offset );

      expect( start <= moment && moment < end ).toBe( offset === 0 );
    } ), { numRuns: 1000 } );
  } );
} );

describe( "requiresParent", () => {
  it( "is true until the thirteenth birthday, in every time zone", async () => {
    const today = wholeSeconds( Date.UTC( 2020, 0, 1 ), Date.UTC( 2060, 0, 1 ) );
    // days from the thirteenth birthday, about
    await fc.assert( fc.property( today, fc.integer( { min: -400, max: 400 } ), anyTimeZone, ( now, days, timeZone ) => {
      inZone( timeZone );
      const [year, month, day] = exifText( now, timeZone ).slice( 0, 10 ).split( ":" ).map( Number );
      const birthday = new Date( Date.UTC( year - 13, month - 1, day + days ) );
      const hadBirthday = birthday.getUTCMonth() + 1 < month
        || ( birthday.getUTCMonth() + 1 === month && birthday.getUTCDate() <= day );
      const age = year - birthday.getUTCFullYear() - ( hadBirthday ? 0 : 1 );
      setToday( now.toISOString() );

      expect( requiresParent( birthday.toISOString().slice( 0, 10 ) ) ).toBe( age < 13 );
    } ), { numRuns: 1000 } );
  } );
} );
