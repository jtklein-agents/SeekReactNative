import { log } from "../react-native-logs.config";
import type { ObservationDateError, SettledResult } from "../types/asyncResult";

const logger = log.extend( "observationDate" );

declare const brand: unique symbol;
// When an observation was made. Only this module makes them, so never cast to this type.
export type ObservationDate = Date & { readonly [brand]: "observationDate" };

// "2018:03:07 08:19:49", in the local time of the place where the photo was taken, without saying which offset that is
const EXIF_DATE = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})$/;

const dateFromExif = ( text: string ): Date | null => {
  const parts = text.match( EXIF_DATE );
  if ( !parts ) { return null; }
  const [year, month, day, hour, minute, second] = parts.slice( 1 ).map( Number );

  // JavaScript turns a time that doesn't exist, like 0000:00:00, into another one.
  // Compared in UTC, because local time skips an hour when daylight saving starts.
  const utc = new Date( Date.UTC( year, month - 1, day, hour, minute, second ) );
  const exists = utc.toISOString().slice( 0, 19 ).replace( "T", " " ).replace( /-/g, ":" ) === text;
  // a camera whose clock was reset starts at zero
  return exists && utc.getTime() !== 0 ? new Date( year, month - 1, day, hour, minute, second ) : null;
};

// Takes a Date, as the local collection stores it, or the text of a photo's EXIF.
// source says in the app log where an invalid date came from.
const parseObservationDate = (
  value: unknown,
  source: string
): SettledResult<ObservationDate | null, ObservationDateError> => {
  if ( value === null || value === undefined || value === "" ) { return { status: "loaded", data: null }; }

  const date = typeof value === "string" ? dateFromExif( value ) : value;
  // neither NaN, which is an invalid date, nor 0, which is a missing one
  if ( date instanceof Date && date.getTime() ) { return { status: "loaded", data: date as ObservationDate }; }

  logger.error( `invalid observation date from ${source}: ${String( value )}` );
  return { status: "failed", error: { type: "observationDate" } };
};

const observedNow = (): ObservationDate => new Date() as ObservationDate;

export { observedNow, parseObservationDate };
