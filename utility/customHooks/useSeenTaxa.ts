import { useCallback } from "react";

import { observationOfTaxon } from "../../localCollection/observations";
import type { ObservationPOJO } from "../../localCollection/types";
import type { AsyncResult, LocalCollectionError } from "../../types/asyncResult";
import { settleLocal } from "../asyncResult";
import { useAsyncResult } from "./useAsyncResult";

// data is null for a taxon the user has not seen
const useSeenTaxa = ( id: number | undefined ): AsyncResult<ObservationPOJO | null, LocalCollectionError> => {
  const result = useAsyncResult( useCallback( ( ) => ( id === undefined
    ? null
    : settleLocal( observationOfTaxon( id ).then( ( seen ) => ( { id, seen } ) ), "seen taxon" )
  ), [id] ) );

  if ( result.status !== "loaded" ) { return result; }
  // a result for a previous id is never returned
  return result.data.id === id ? { status: "loaded", data: result.data.seen } : { status: "loading" };
};

export { useSeenTaxa };
