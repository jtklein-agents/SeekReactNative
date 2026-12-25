import { addMonths, isEqual } from "date-fns";

import type { EarnedBadges } from "../../../localCollection/badges";
import { earnedBadges } from "../../../localCollection/badges";
import { challenges } from "../../../localCollection/challenges";
import type { ChallengePOJO } from "../../../localCollection/types";
import type { AsyncResult, LocalCollectionError } from "../../../types/asyncResult";
import { settleLocal } from "../../../utility/asyncResult";
import { useAsyncResult } from "../../../utility/customHooks/useAsyncResult";

const loadAchievements = ( ) => settleLocal( earnedBadges( ), "achievements" );

const useFetchAchievements = ( ): AsyncResult<EarnedBadges, LocalCollectionError> => useAsyncResult( loadAchievements );

// a month whose challenge is not released yet, shown as an empty badge
interface PlaceholderBadge {
  name: string;
  availableDate: Date;
  index: number;
}

type ChallengeBadge = ChallengePOJO | PlaceholderBadge;

const createBadge = ( latestBadge: ChallengeBadge, numOfMonths: number ): PlaceholderBadge => ( {
  name: "",
  // every stored challenge has an availableDate; the schema just allows null
  availableDate: addMonths( latestBadge.availableDate ?? new Date( ), numOfMonths ),
  index: latestBadge.index + numOfMonths,
} );

const createPlaceholderBadges = ( badges: ChallengeBadge[] ): ChallengeBadge[] => {
  const remainderOfBadges = badges.length % 5;

  if ( remainderOfBadges === 0 || remainderOfBadges === 3 ) {
    // no placeholders needed
    return badges;
  }

  const badgePlaceholders = badges;
  const latestBadge = badges[badges.length - 1];

  let nextBadge = createBadge( latestBadge, 1 );

  // next challenge after June 2021 will be released Aug 2021
  if ( latestBadge.availableDate && isEqual( new Date( 2021, 5, 1 ), latestBadge.availableDate ) ) {
    nextBadge = createBadge( latestBadge, 2 );
  }

  const badgeAfterNext = createBadge( nextBadge, 1 );

  if ( remainderOfBadges === 2 || remainderOfBadges === 4 ) {
    badgePlaceholders.push( nextBadge );
  }

  if ( remainderOfBadges === 1 ) {
    badgePlaceholders.push( nextBadge, badgeAfterNext );
  }

  return badgePlaceholders;
};

const loadChallenges = ( ) => settleLocal( challenges( ).then( createPlaceholderBadges ), "challenge badges" );

const useFetchChallenges = ( ): AsyncResult<ChallengeBadge[], LocalCollectionError> => useAsyncResult( loadChallenges );

export type { ChallengeBadge };
export {
  useFetchAchievements,
  useFetchChallenges,
};
